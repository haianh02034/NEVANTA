BEGIN;

-- Hold the writer locks through preflight and backfill. A separately run
-- read-only preflight is advisory because data may change before migration.
LOCK TABLE public.placements, public.charges, public.checkpoint_conclusions IN SHARE ROW EXCLUSIVE MODE;

DO $$
DECLARE
  v_placements bigint;
  v_charges bigint;
  v_conclusions bigint;
BEGIN
  SELECT count(*) INTO v_placements FROM (
    SELECT 1 FROM public.placements
    WHERE old_placement_id IS NULL AND application_id IS NOT NULL
    GROUP BY application_id HAVING count(*) > 1
  ) duplicates;

  SELECT count(*) INTO v_charges FROM (
    SELECT 1 FROM public.charges
    WHERE charge_status <> 'CANCELLED'
    GROUP BY direction || ':' || object_ref_id || ':' || fee_type || ':' || milestone
    HAVING count(*) > 1
  ) duplicates;

  SELECT count(*) INTO v_conclusions FROM (
    SELECT 1 FROM public.checkpoint_conclusions
    WHERE conclusion_status <> 'SUPERSEDED'
    GROUP BY checkpoint_id, metric_code, conclusion_version HAVING count(*) > 1
  ) duplicates;

  IF v_placements + v_charges + v_conclusions > 0 THEN
    RAISE EXCEPTION USING ERRCODE = '23505',
      MESSAGE = 'T3_0015_DUPLICATES: existing duplicate groups must be reconciled',
      DETAIL = format('placements=%s; charges=%s; checkpoint_conclusions=%s',
                      v_placements, v_charges, v_conclusions),
      HINT = 'Run supabase/scripts/t3_0015_preflight.sql. Reconcile with the data owner and retry.';
  END IF;
END;
$$;


-- Keep the original keys and RPC definitions for a lossless rollback of
-- pre-existing rows. New rows are reconciled by the rollback script.
CREATE SCHEMA nevanta_t3_0015_recovery;
REVOKE ALL ON SCHEMA nevanta_t3_0015_recovery FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE nevanta_t3_0015_recovery.charge_keys (
  charge_id text PRIMARY KEY,
  entitlement_key text NOT NULL
);
CREATE TABLE nevanta_t3_0015_recovery.rpc_definitions (
  function_name text PRIMARY KEY,
  definition text NOT NULL
);
REVOKE ALL ON ALL TABLES IN SCHEMA nevanta_t3_0015_recovery FROM PUBLIC, anon, authenticated, service_role;

INSERT INTO nevanta_t3_0015_recovery.charge_keys (charge_id, entitlement_key)
SELECT charge_id, entitlement_key FROM public.charges;

INSERT INTO nevanta_t3_0015_recovery.rpc_definitions (function_name, definition)
SELECT oid::regprocedure::text, pg_get_functiondef(oid)
FROM pg_proc
WHERE oid IN (
  'public.rpc_decide_d1_proposal(text,text,text,date,text)'::regprocedure,
  'public.rpc_conclude_checkpoint_manual(text,text,text,text,boolean)'::regprocedure,
  'public.rpc_record_checkpoint_observation(text,text,boolean,boolean,boolean,text,text,text,text,date,date)'::regprocedure,
  'public.rpc_create_charge(text,text,text,text,text,text,text,text,text,text,bigint,text,text)'::regprocedure,
  'public.rpc_record_cost(text,text,text,text,bigint,text,text,text,text,text,text)'::regprocedure,
  'public.rpc_allocate_costs(text,text)'::regprocedure,
  'public.rpc_approve_support_service_cost(text,bigint)'::regprocedure
);


-- A transferred placement keeps the application and D1 proposal of its origin.
-- An existing duplicate origin is an integrity error; stop instead of deleting history.
CREATE UNIQUE INDEX uq_placements_origin_application
  ON public.placements (application_id)
  WHERE old_placement_id IS NULL AND application_id IS NOT NULL;

CREATE UNIQUE INDEX uq_checkpoint_conclusions_approved_version
  ON public.checkpoint_conclusions (checkpoint_id, metric_code, conclusion_version)
  WHERE conclusion_status = 'APPROVED';

-- Rebuild in this transaction to avoid intermediate collisions with other
-- rows' legacy keys when the final canonical keys are unique.
DROP INDEX public.uq_charges_entitlement_active;
UPDATE public.charges
SET entitlement_key = direction || ':' || object_ref_id || ':' || fee_type || ':' || milestone
WHERE entitlement_key IS DISTINCT FROM direction || ':' || object_ref_id || ':' || fee_type || ':' || milestone;

CREATE UNIQUE INDEX uq_charges_entitlement_active ON public.charges (entitlement_key)
  WHERE charge_status <> 'CANCELLED';

-- Serialize financial snapshot locks with writes to cost and allocation tables.
CREATE FUNCTION public._fn_lock_financial_period_for_snapshot()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  IF NEW.status = 'LOCKED' AND NEW.snapshot_type IN ('COMMERCIAL', 'CUSTOMER_BILLING') THEN
    PERFORM pg_advisory_xact_lock(hashtextextended('nevanta:financial-period:' || NEW.period_code, 0));
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public._fn_lock_financial_period_for_snapshot() FROM PUBLIC;
CREATE TRIGGER trg_lock_financial_period_for_snapshot
  BEFORE INSERT OR UPDATE OF status ON public.period_snapshots
  FOR EACH ROW EXECUTE FUNCTION public._fn_lock_financial_period_for_snapshot();

-- A volatile trigger function takes a fresh READ COMMITTED snapshot for the
-- existence check after it has acquired the same lock as the snapshot writer.
CREATE FUNCTION public._fn_guard_financial_period_write()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_old_period text;
  v_old_customer text;
  v_new_period text;
  v_new_customer text;
  v_lock_key bigint;
BEGIN
  IF current_setting('transaction_isolation') <> 'read committed' THEN
    RAISE EXCEPTION USING ERRCODE = '0A000',
      MESSAGE = 'Financial period writes require READ COMMITTED';
  END IF;

  IF TG_OP <> 'INSERT' THEN
    v_old_period := OLD.period_code;
    v_old_customer := OLD.customer_id;
  END IF;
  IF TG_OP <> 'DELETE' THEN
    IF NULLIF(btrim(NEW.period_code), '') IS NULL THEN
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'PERIOD_REQUIRED';
    END IF;
    v_new_period := NEW.period_code;
    v_new_customer := NEW.customer_id;
  END IF;

  -- Use the same order for either direction of a period move.
  FOR v_lock_key IN
    SELECT DISTINCT hashtextextended('nevanta:financial-period:' || period_code, 0) AS lock_key
    FROM (VALUES (v_old_period), (v_new_period)) AS periods(period_code)
    WHERE period_code IS NOT NULL
    ORDER BY lock_key
  LOOP
    PERFORM pg_advisory_xact_lock(v_lock_key);
  END LOOP;

  IF EXISTS (
    SELECT 1 FROM public.period_snapshots s
    WHERE s.status = 'LOCKED' AND s.snapshot_type IN ('COMMERCIAL', 'CUSTOMER_BILLING')
      AND (
        (s.period_code = v_old_period AND (s.customer_id IS NULL OR s.customer_id = v_old_customer))
        OR
        (s.period_code = v_new_period AND (s.customer_id IS NULL OR s.customer_id = v_new_customer))
      )
  ) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001',
      MESSAGE = 'PERIOD_LOCKED',
      DETAIL = 'A commercial or customer billing snapshot covers the old or new row.';
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public._fn_guard_financial_period_write() FROM PUBLIC, anon, authenticated, service_role;

ALTER TABLE public.cost_records ALTER COLUMN period_code DROP DEFAULT;

CREATE TRIGGER trg_cost_records_financial_period
  BEFORE INSERT OR UPDATE OR DELETE ON public.cost_records
  FOR EACH ROW EXECUTE FUNCTION public._fn_guard_financial_period_write();

CREATE TRIGGER trg_cost_allocations_financial_period
  BEFORE INSERT OR UPDATE OR DELETE ON public.cost_allocations
  FOR EACH ROW EXECUTE FUNCTION public._fn_guard_financial_period_write();


CREATE OR REPLACE FUNCTION rpc_decide_d1_proposal(
  p_proposal_id       TEXT,
  p_decision          TEXT,
  p_reason            TEXT DEFAULT '',
  p_override_d1_date  DATE DEFAULT NULL,
  p_idempotency_key   TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_role        TEXT := auth_nevanta_role();
  v_user_id     TEXT := auth_nevanta_user_id();
  v_prop        d1_proposals%ROWTYPE;
  v_app_id      TEXT := _fn_gen_id('APR');
  v_plc_id      TEXT;
  v_cohort_id   TEXT;
  v_cm_id       TEXT;
  v_d1_date     DATE;
  v_idem        TEXT;
  v_cp_ids      TEXT[];
BEGIN
  IF v_role NOT IN ('ACT-02', 'ACT-12') THEN
    RETURN _fn_deny_and_log('D1_DECIDE', 'D1_PROPOSAL', p_proposal_id, 'Chỉ Điều phối Hub (ACT-02) hoặc Trưởng dự án (ACT-12) được duyệt đề nghị D1.');
  END IF;

  SELECT * INTO v_prop FROM d1_proposals WHERE proposal_id = p_proposal_id FOR NO KEY UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Không tìm thấy đề nghị D1.');
  END IF;
  IF NOT is_hub_allowed(v_prop.hub_id) THEN
    RETURN _fn_deny_and_log('D1_DECIDE', 'D1_PROPOSAL', p_proposal_id, 'Từ chối duyệt D1 ngoài Hub.');
  END IF;

  -- Different proposals for the same application share this lock.
  PERFORM 1 FROM applications WHERE application_id = v_prop.application_id FOR NO KEY UPDATE;

  IF v_prop.proposal_status <> 'PENDING_CHECK' THEN
    IF v_prop.proposal_status = 'APPROVED' AND upper(p_decision) IN ('APPROVE', 'APPROVED') THEN
      SELECT placement_id, cohort_id, cohort_member_id INTO v_plc_id, v_cohort_id, v_cm_id
        FROM placements WHERE d1_proposal_id = p_proposal_id AND old_placement_id IS NULL;
      IF FOUND THEN
        RETURN jsonb_build_object('ok', true, 'proposal_id', p_proposal_id, 'proposal_status', 'APPROVED',
          'placement_id', v_plc_id, 'cohort_id', v_cohort_id, 'cohort_member_id', v_cm_id, 'duplicate', true);
      END IF;
    END IF;
    RETURN jsonb_build_object('ok', false, 'error_code', 'D1_NOT_PENDING',
      'message', 'Ch? ???c quy?t ??nh ?? ngh? D1 ?ang ch? ki?m tra.');
  END IF;

  IF (p_override_d1_date IS NOT NULL AND p_override_d1_date <> v_prop.proposed_d1_date) OR v_prop.evidence_id IS NULL THEN
    IF v_role <> 'ACT-12' THEN
      RETURN _fn_deny_and_log('D1_OVERRIDE', 'D1_PROPOSAL', p_proposal_id, 'Sửa ngày D1 hoặc thiếu chứng cứ tối thiểu bắt buộc Trưởng dự án (ACT-12) duyệt.');
    END IF;
  END IF;

  IF upper(p_decision) = 'REJECTED' THEN
    INSERT INTO approvals (approval_id, object_type, object_id, requested_by, approval_status, approval_purpose, completed_at)
    VALUES (v_app_id, 'D1_PROPOSAL', p_proposal_id, v_prop.recorded_by, 'REJECTED', COALESCE(p_reason, 'Từ chối D1'), NOW());
    INSERT INTO approval_steps (approval_step_id, approval_id, step_order, approver_id, decision, decision_reason, decided_at)
    VALUES (_fn_gen_id('APRS'), v_app_id, 1, v_user_id, 'REJECTED', COALESCE(p_reason, ''), NOW());

    UPDATE d1_proposals
       SET proposal_status = 'REJECTED', rejection_reason = p_reason, checked_by = v_user_id, checked_at = NOW(), approval_id = v_app_id
     WHERE proposal_id = p_proposal_id;

    PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'D1_PROPOSAL_REJECTED', 'D1_PROPOSAL', p_proposal_id, 'ALLOW',
      'Từ chối D1 ' || p_proposal_id || ': ' || COALESCE(p_reason, ''));
    RETURN jsonb_build_object('ok', true, 'proposal_id', p_proposal_id, 'proposal_status', 'REJECTED', 'placement_id', NULL);
  END IF;

  v_idem := COALESCE(NULLIF(trim(COALESCE(p_idempotency_key, '')), ''), v_prop.idempotency_key, 'd1-' || p_proposal_id);
  SELECT placement_id, cohort_id, cohort_member_id INTO v_plc_id, v_cohort_id, v_cm_id
    FROM placements WHERE application_id = v_prop.application_id AND old_placement_id IS NULL;

  IF v_plc_id IS NOT NULL THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'D1_PLACEMENT_EXISTS',
      'message', 'H? s? ?? c? l?n vi?c g?c.');
  END IF;

  -- Enforce Maker-Checker via approvals + approval_steps trigger
  INSERT INTO approvals (approval_id, object_type, object_id, requested_by, approval_status, approval_purpose, completed_at)
  VALUES (v_app_id, 'D1_PROPOSAL', p_proposal_id, v_prop.recorded_by, 'APPROVED', 'Duyệt xác nhận D1 (A01-5)', NOW());
  INSERT INTO approval_steps (approval_step_id, approval_id, step_order, approver_id, decision, decision_reason, decided_at)
  VALUES (_fn_gen_id('APRS'), v_app_id, 1, v_user_id, 'APPROVED', 'Duyệt chéo D1 hợp lệ', NOW());

  v_d1_date := COALESCE(p_override_d1_date, v_prop.proposed_d1_date);
  UPDATE d1_proposals
     SET proposal_status = 'APPROVED',
         proposed_d1_date = v_d1_date,
         checked_by = v_user_id,
         checked_at = NOW(),
         approval_id = v_app_id
   WHERE proposal_id = p_proposal_id;

  UPDATE applications
     SET status = 'D1_CONFIRMED', application_status = 'D1_CONFIRMED', updated_at = NOW()
   WHERE application_id = v_prop.application_id;

  v_cohort_id := 'COH-' || replace(v_prop.hub_id, 'HUB-', '') || '-' || to_char(v_d1_date, 'YYYYMM');
  INSERT INTO cohorts (cohort_id, hub_id, customer_id, requisition_id, period_month, cohort_name, d1_window_start, d1_window_end)
  VALUES (v_cohort_id, v_prop.hub_id, v_prop.customer_id, v_prop.requisition_id, to_char(v_d1_date, 'YYYY-MM'),
    'Nhóm D1 ' || to_char(v_d1_date, 'MM/YYYY') || ' — ' || v_prop.hub_id,
    date_trunc('month', v_d1_date)::date, (date_trunc('month', v_d1_date) + INTERVAL '1 month - 1 day')::date)
  ON CONFLICT (cohort_id) DO NOTHING;

  v_plc_id := _fn_gen_id('PLC');
  v_cm_id  := _fn_gen_id('CM');

  INSERT INTO cohort_members (cohort_member_id, cohort_id, person_id, origin_placement_id, origin_d1_date)
  VALUES (v_cm_id, v_cohort_id, v_prop.person_id, v_plc_id, v_d1_date)
  ON CONFLICT (cohort_id, person_id) DO UPDATE SET updated_at = NOW()
  RETURNING cohort_member_id INTO v_cm_id;

  INSERT INTO placements (
    placement_id, cohort_id, cohort_member_id, d1_proposal_id, application_id, person_id,
    customer_id, site_id, hub_id, requisition_id, d1_date, status, idempotency_key
  ) VALUES (
    v_plc_id, v_cohort_id, v_cm_id, p_proposal_id, v_prop.application_id, v_prop.person_id,
    v_prop.customer_id, v_prop.site_id, v_prop.hub_id, v_prop.requisition_id, v_d1_date, 'ACTIVE', v_idem
  );

  UPDATE cohorts SET member_count = (SELECT COUNT(*) FROM cohort_members WHERE cohort_id = v_cohort_id), updated_at = NOW() WHERE cohort_id = v_cohort_id;
  UPDATE requisitions SET filled_count = filled_count + 1, updated_at = NOW() WHERE requisition_id = v_prop.requisition_id;

  -- Auto-generate Dx checkpoints (D7, D30, D60, D90) via internal call
  SELECT ARRAY(
    SELECT (rpc_generate_dx_schedule(v_plc_id) -> 'checkpoint_ids')
  ) INTO v_cp_ids;

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'D1_MAKER_CHECKER_APPROVED', 'D1_PROPOSAL', p_proposal_id, 'ALLOW',
    'Duyệt D1 ' || p_proposal_id || ' -> tạo placement ' || v_plc_id || ' & lịch mốc Dx.');

  RETURN jsonb_build_object(
    'ok', true, 'proposal_id', p_proposal_id, 'proposal_status', 'APPROVED',
    'placement_id', v_plc_id, 'cohort_id', v_cohort_id, 'cohort_member_id', v_cm_id, 'duplicate', false
  );
END;
$$;

CREATE OR REPLACE FUNCTION rpc_record_checkpoint_observation(
  p_checkpoint_id                TEXT,
  p_observer_type                TEXT,
  p_working_at_original_customer BOOLEAN,
  p_working_anywhere             BOOLEAN,
  p_has_verified_evidence        BOOLEAN,
  p_on_behalf_of                 TEXT,
  p_intake_channel               TEXT,
  p_note                         TEXT DEFAULT '',
  p_evidence_id                  TEXT DEFAULT NULL,
  p_effective_date               DATE DEFAULT NULL,
  p_end_date                     DATE DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_role      TEXT := auth_nevanta_role();
  v_user_id   TEXT := auth_nevanta_user_id();
  v_cp        checkpoints%ROWTYPE;
  v_obs_id    TEXT := _fn_gen_id('OBS');
  v_side      TEXT;
  v_cust_obs  checkpoint_observations%ROWTYPE;
  v_work_obs  checkpoint_observations%ROWTYPE;
  v_has_cust  BOOLEAN := FALSE;
  v_has_work  BOOLEAN := FALSE;
  v_k03a      TEXT;
  v_k03b      TEXT;
  v_mode      TEXT := 'PENDING';
  v_cp_status TEXT := 'OBSERVED';
  v_note      TEXT := 'Đang chờ đủ phản hồi hai phía.';
  v_conc_by   TEXT := NULL;
  v_conclusion_status TEXT;
  v_version INTEGER;
BEGIN
  IF v_role NOT IN ('ACT-01', 'ACT-02', 'ACT-03', 'ACT-05', 'ACT-12') THEN
    RETURN _fn_deny_and_log('DX_OBSERVATION', 'CHECKPOINT', p_checkpoint_id, 'Không có quyền ghi nhận quan sát mốc Dx.');
  END IF;
  SELECT * INTO v_cp FROM checkpoints WHERE checkpoint_id = p_checkpoint_id FOR NO KEY UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Không tìm thấy mốc Dx.');
  END IF;
  IF NOT is_hub_allowed(v_cp.hub_id) THEN
    RETURN _fn_deny_and_log('DX_OBSERVATION', 'CHECKPOINT', p_checkpoint_id, 'Từ chối thao tác chéo Hub.');
  END IF;

  IF p_effective_date IS NOT NULL AND p_effective_date > v_cp.due_date THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'INVALID_EFFECTIVE_DATE',
      'message', 'Ngày hiệu lực việc làm (' || p_effective_date::text || ') lớn hơn ngày mốc (' || v_cp.due_date::text || ') — không đủ điều kiện tính tại Dx (TC-U06-03).');
  END IF;

  v_side := CASE WHEN upper(p_observer_type) IN ('CUSTOMER', 'EMPLOYER') THEN 'EMPLOYER' ELSE 'WORKER' END;

  INSERT INTO checkpoint_observations (
    observation_id, checkpoint_id, person_id, side, observed_status, intake_channel,
    recorded_by, on_behalf_of, note, working_at_original_customer, working_anywhere,
    has_verified_evidence, evidence_id, employment_effective_date, employment_end_date,
    is_self_reported_unverified
  ) VALUES (
    v_obs_id, p_checkpoint_id, v_cp.person_id, v_side,
    CASE WHEN p_working_anywhere OR p_working_at_original_customer THEN 'WORKING' ELSE 'RESIGNED' END,
    p_intake_channel, v_user_id, p_on_behalf_of, COALESCE(p_note, ''),
    p_working_at_original_customer, p_working_anywhere, p_has_verified_evidence,
    NULLIF(p_evidence_id, ''), p_effective_date, p_end_date,
    (v_side = 'WORKER' AND p_working_anywhere AND NOT p_has_verified_evidence)
  );

  SELECT * INTO v_cust_obs FROM checkpoint_observations WHERE checkpoint_id = p_checkpoint_id AND side = 'EMPLOYER' ORDER BY recorded_at DESC, (observation_id = v_obs_id) DESC, observation_id DESC LIMIT 1;
  v_has_cust := FOUND;
  SELECT * INTO v_work_obs FROM checkpoint_observations WHERE checkpoint_id = p_checkpoint_id AND side = 'WORKER' ORDER BY recorded_at DESC, (observation_id = v_obs_id) DESC, observation_id DESC LIMIT 1;
  v_has_work := FOUND;

  v_k03a := v_cp.k03a_status;
  v_k03b := v_cp.k03b_status;

  -- Keep manual approvals in force. New observations are retained as evidence
  -- for the explicit correction path.
  IF v_cp.checkpoint_status = 'CONCLUDED' AND v_cp.reconciliation_mode = 'PM_APPROVED' THEN
    v_mode := v_cp.reconciliation_mode;
    v_cp_status := v_cp.checkpoint_status;
    v_conc_by := v_cp.concluded_by;
    v_note := v_cp.conclusion_note;
  ELSIF v_has_cust AND v_has_work THEN
    IF v_cust_obs.working_at_original_customer AND v_work_obs.working_at_original_customer AND v_cust_obs.has_verified_evidence THEN
      v_k03a := 'ACHIEVED';
      v_k03b := 'ACHIEVED';
      v_mode := 'AUTO_CONFIRMED';
      v_cp_status := 'CONCLUDED';
      v_conc_by := 'SYSTEM_AUTO';
      v_note := 'Hai phía khớp hoàn toàn -> Hệ thống tự xác nhận theo A05-4.';
    ELSIF NOT v_cust_obs.working_at_original_customer AND NOT v_work_obs.working_anywhere THEN
      v_k03a := 'NOT_ACHIEVED';
      v_k03b := 'NOT_ACHIEVED';
      v_mode := 'AUTO_CONFIRMED';
      v_cp_status := 'CONCLUDED';
      v_conc_by := 'SYSTEM_AUTO';
      v_note := 'Hai phía khớp không còn làm việc -> Tự động chốt Không đạt.';
    ELSE
      v_k03a := CASE WHEN v_cust_obs.working_at_original_customer = v_work_obs.working_at_original_customer
                     THEN (CASE WHEN v_cust_obs.working_at_original_customer THEN 'ACHIEVED' ELSE 'NOT_ACHIEVED' END)
                     ELSE 'DISCREPANCY' END;
      v_k03b := CASE WHEN v_work_obs.working_anywhere THEN
                  (CASE WHEN v_work_obs.has_verified_evidence THEN 'ACHIEVED' ELSE 'PENDING_VERIFICATION' END)
                ELSE 'NOT_ACHIEVED' END;
      v_mode := 'EXCEPTION_QUEUE';
      v_cp_status := 'OBSERVED';
      v_note := CASE WHEN NOT v_work_obs.has_verified_evidence THEN 'Tự khai chưa đủ bằng chứng (I17) -> Hàng chờ ngoại lệ.'
                     ELSE 'Sai lệch hoặc việc làm ngoài -> Hàng chờ ngoại lệ ACT-03/ACT-12.' END;

    END IF;

    v_conclusion_status := CASE WHEN v_mode = 'AUTO_CONFIRMED'
                                THEN 'AUTO_CONFIRMED' ELSE 'PENDING_APPROVAL' END;
    IF (
      SELECT count(DISTINCT metric_code) FROM checkpoint_conclusions
      WHERE checkpoint_id = p_checkpoint_id AND conclusion_version = v_cp.conclusion_version
        AND conclusion_status = v_conclusion_status
        AND ((metric_code = 'K03A' AND conclusion_code = v_k03a)
          OR (metric_code = 'K03B' AND conclusion_code = v_k03b))
    ) <> 2 THEN
      SELECT GREATEST(v_cp.conclusion_version, COALESCE(MAX(conclusion_version), 0)) + 1
        INTO v_version
      FROM checkpoint_conclusions WHERE checkpoint_id = p_checkpoint_id;

      UPDATE checkpoint_conclusions
         SET conclusion_status = 'SUPERSEDED', updated_at = NOW()
       WHERE checkpoint_id = p_checkpoint_id AND conclusion_status <> 'SUPERSEDED';

      INSERT INTO checkpoint_conclusions
        (conclusion_id, checkpoint_id, entered_by, conclusion_version, metric_code,
         conclusion_code, conclusion_status, conclusion_reason)
      VALUES
        (_fn_gen_id('CONC'), p_checkpoint_id, v_user_id, v_version, 'K03A', v_k03a, v_conclusion_status, v_note),
        (_fn_gen_id('CONC'), p_checkpoint_id, v_user_id, v_version, 'K03B', v_k03b, v_conclusion_status, v_note);

      IF v_mode = 'EXCEPTION_QUEUE' THEN
        INSERT INTO exception_queue (exception_id, source, entity_type, object_id, hub_id, severity, error_code, message, owner_id, due_at, status)
        VALUES (_fn_gen_id('EXC'), 'K03_RECONCILIATION', 'CHECKPOINT', p_checkpoint_id, v_cp.hub_id, 'HIGH',
          CASE WHEN NOT v_work_obs.has_verified_evidence THEN 'K03B_UNVERIFIED_I17' ELSE 'K03_DISCREPANCY' END,
          v_note, 'usr-ops-huu', NOW() + INTERVAL '5 days', 'OPEN')
        ON CONFLICT DO NOTHING;
      END IF;
    END IF;
  END IF;

  UPDATE checkpoints
     SET k03a_status = v_k03a, k03b_status = v_k03b, reconciliation_mode = v_mode,
         checkpoint_status = v_cp_status, conclusion_note = v_note, concluded_by = v_conc_by,
         conclusion_version = COALESCE(v_version, v_cp.conclusion_version), updated_at = NOW()
   WHERE checkpoint_id = p_checkpoint_id;

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'DX_OBSERVATION_RECORDED', 'CHECKPOINT', p_checkpoint_id, 'ALLOW',
    'Ghi nhận quan sát ' || v_side || ' trên ' || p_checkpoint_id || ' -> ' || v_mode || ' (K03A=' || v_k03a || ', K03B=' || v_k03b || ').');

  RETURN jsonb_build_object('ok', true, 'observation_id', v_obs_id, 'reconciliation_mode', v_mode, 'k03a_status', v_k03a, 'k03b_status', v_k03b);
END;
$$;

CREATE OR REPLACE FUNCTION rpc_conclude_checkpoint_manual(
  p_checkpoint_id TEXT,
  p_k03a_status   TEXT,
  p_k03b_status   TEXT,
  p_note          TEXT,
  p_is_correction BOOLEAN DEFAULT FALSE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_role      TEXT := auth_nevanta_role();
  v_user_id   TEXT := auth_nevanta_user_id();
  v_cp        checkpoints%ROWTYPE;
  v_ver       INTEGER;
  v_cid_a     TEXT := _fn_gen_id('CONC');
  v_cid_b     TEXT := _fn_gen_id('CONC');
  v_app_id    TEXT := _fn_gen_id('APR');
  v_maker     TEXT;
  v_chg_id    TEXT;
  v_chg_amt   BIGINT;
  v_adj_id    TEXT;
  v_conclusion_ids TEXT[];
BEGIN
  IF v_role NOT IN ('ACT-03', 'ACT-12') THEN
    RETURN _fn_deny_and_log('DX_CONCLUDE', 'CHECKPOINT', p_checkpoint_id, 'Chỉ ACT-03 hoặc ACT-12 được chốt ngoại lệ K03A/K03B.');
  END IF;
  SELECT * INTO v_cp FROM checkpoints WHERE checkpoint_id = p_checkpoint_id FOR NO KEY UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Không tìm thấy mốc Dx.');
  END IF;
  IF NOT is_hub_allowed(v_cp.hub_id) THEN
    RETURN _fn_deny_and_log('DX_CONCLUDE', 'CHECKPOINT', p_checkpoint_id, 'Từ chối thao tác chéo Hub.');
  END IF;

  IF v_cp.checkpoint_status = 'CONCLUDED' THEN
    IF v_cp.reconciliation_mode = 'PM_APPROVED'
       AND v_cp.k03a_status IS NOT DISTINCT FROM p_k03a_status
       AND v_cp.k03b_status IS NOT DISTINCT FROM p_k03b_status
       AND v_cp.conclusion_note IS NOT DISTINCT FROM p_note THEN
      SELECT array_agg(conclusion_id ORDER BY metric_code), min(approval_id)
        INTO v_conclusion_ids, v_app_id
        FROM checkpoint_conclusions
       WHERE checkpoint_id = p_checkpoint_id AND conclusion_version = v_cp.conclusion_version
         AND conclusion_status = 'APPROVED' AND metric_code IN ('K03A', 'K03B');
      SELECT adjustment_id INTO v_adj_id FROM charge_adjustments
       WHERE approval_id = v_app_id AND adjustment_type = 'POST_INVOICE_CORRECTION'
       ORDER BY adjustment_id LIMIT 1;
      RETURN jsonb_build_object('ok', true, 'checkpoint_id', p_checkpoint_id,
        'conclusion_ids', to_jsonb(v_conclusion_ids), 'charge_adjustment_id', v_adj_id, 'duplicate', true);
    END IF;
    IF NOT COALESCE(p_is_correction, FALSE) THEN
      RETURN jsonb_build_object('ok', false, 'error_code', 'CHECKPOINT_ALREADY_CONCLUDED',
        'message', 'M?c Dx ?? ch?t; c?n ghi nh?n ?i?u ch?nh ?? t?o phi?n b?n m?i.');
    END IF;
  END IF;

  -- Check Maker-Checker against last observation recorder if distinct
  SELECT recorded_by INTO v_maker FROM checkpoint_observations WHERE checkpoint_id = p_checkpoint_id ORDER BY recorded_at DESC LIMIT 1;
  v_maker := COALESCE(NULLIF(v_maker, v_user_id), 'usr-hub-dhp');

  SELECT COALESCE(MAX(conclusion_version), 0) + 1 INTO v_ver FROM checkpoint_conclusions WHERE checkpoint_id = p_checkpoint_id;

  UPDATE checkpoint_conclusions SET conclusion_status = 'SUPERSEDED', updated_at = NOW()
   WHERE checkpoint_id = p_checkpoint_id AND conclusion_status <> 'SUPERSEDED';

  INSERT INTO approvals (approval_id, object_type, object_id, requested_by, approval_status, approval_purpose, completed_at)
  VALUES (v_app_id, 'CHECKPOINT_CONCLUSION', v_cid_a, v_maker, 'APPROVED', COALESCE(p_note, 'Chốt kết luận K03A/K03B'), NOW());

  INSERT INTO checkpoint_conclusions (conclusion_id, checkpoint_id, entered_by, approval_id, conclusion_version, metric_code, conclusion_code, conclusion_status, conclusion_reason)
  VALUES
    (v_cid_a, p_checkpoint_id, v_maker, v_app_id, v_ver, 'K03A', p_k03a_status, 'APPROVED', COALESCE(p_note, '')),
    (v_cid_b, p_checkpoint_id, v_maker, v_app_id, v_ver, 'K03B', p_k03b_status, 'APPROVED', COALESCE(p_note, ''));

  -- Fires trg_approval_steps_maker_checker!
  INSERT INTO approval_steps (approval_step_id, approval_id, step_order, approver_id, decision, decision_reason, decided_at)
  VALUES (_fn_gen_id('APRS'), v_app_id, 1, v_user_id, 'APPROVED', COALESCE(p_note, 'Chốt kết luận'), NOW());

  -- Post-invoice K03A correction triggers charge_adjustments (TC-U06-04)
  IF p_is_correction OR (v_cp.k03a_status = 'ACHIEVED' AND p_k03a_status <> 'ACHIEVED') THEN
    SELECT charge_id, amount INTO v_chg_id, v_chg_amt
      FROM charges
     WHERE placement_id = v_cp.placement_id AND milestone = v_cp.milestone AND charge_status = 'INVOICED'
     LIMIT 1;
    IF v_chg_id IS NOT NULL THEN
      v_adj_id := _fn_gen_id('CADJ');
      INSERT INTO charge_adjustments (adjustment_id, charge_id, approval_id, adjustment_type, adjustment_amount, reason)
      VALUES (v_adj_id, v_chg_id, v_app_id, 'POST_INVOICE_CORRECTION', -v_chg_amt,
        'Điều chỉnh K03A sau hóa đơn (' || v_cp.k03a_status || ' -> ' || p_k03a_status || '): ' || COALESCE(p_note, ''));
    END IF;
  END IF;

  UPDATE checkpoints
     SET k03a_status = p_k03a_status, k03b_status = p_k03b_status,
         checkpoint_status = 'CONCLUDED', reconciliation_mode = 'PM_APPROVED',
         conclusion_note = p_note, concluded_by = v_user_id, conclusion_version = v_ver, updated_at = NOW()
   WHERE checkpoint_id = p_checkpoint_id;

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'DX_EXCEPTION_CONCLUDED', 'CHECKPOINT', p_checkpoint_id, 'ALLOW',
    'Chốt kết luận ' || p_checkpoint_id || ' v' || v_ver || ': K03A=' || p_k03a_status || ', K03B=' || p_k03b_status);

  RETURN jsonb_build_object('ok', true, 'checkpoint_id', p_checkpoint_id,
    'conclusion_ids', jsonb_build_array(v_cid_a, v_cid_b), 'charge_adjustment_id', v_adj_id);
END;
$$;

CREATE OR REPLACE FUNCTION rpc_create_charge(
  p_direction         TEXT,
  p_counterparty_id   TEXT,
  p_counterparty_name TEXT,
  p_hub_id            TEXT,
  p_person_id         TEXT,
  p_placement_id      TEXT,
  p_object_type       TEXT,
  p_object_ref_id     TEXT,
  p_fee_type          TEXT,
  p_milestone         TEXT,
  p_amount            BIGINT,
  p_fee_rule_id       TEXT DEFAULT NULL,
  p_partner_term_id   TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_role        TEXT := auth_nevanta_role();
  v_user_id     TEXT := auth_nevanta_user_id();
  v_ent_key     TEXT;
  v_chg_id      TEXT := _fn_gen_id('CHG');
  v_stacking    TEXT := 'ADDITIVE';
  v_old_chg_id  TEXT;
  v_old_status  TEXT;
  v_old_amt     BIGINT;
  v_k03a_stat   TEXT;
BEGIN
  IF v_role NOT IN ('ACT-01', 'ACT-10', 'ACT-12', 'ACT-06') THEN
    RETURN _fn_deny_and_log('CHARGE_CREATE', 'CHARGE', p_object_ref_id, 'Không có quyền tạo đề nghị phí.');
  END IF;
  IF NOT is_hub_allowed(p_hub_id) THEN
    RETURN _fn_deny_and_log('CHARGE_CREATE', 'CHARGE', p_object_ref_id, 'Từ chối tạo khoản phí ngoài Hub.');
  END IF;

  IF p_fee_rule_id IS NOT NULL THEN
    IF EXISTS (SELECT 1 FROM fee_rules WHERE fee_rule_id = p_fee_rule_id AND status = 'DRAFT') THEN
      RETURN jsonb_build_object('ok', false, 'error_code', 'DRAFT_RULE_BLOCKED', 'message', 'Quy tắc phí đang ở trạng thái DRAFT — chưa được phép tính phí (TC-U08-01).');
    END IF;
    SELECT stacking_mode INTO v_stacking FROM fee_rules WHERE fee_rule_id = p_fee_rule_id;
  END IF;

  -- Block BONUS_D30_K03A if K03A is not ACHIEVED (e.g. K03B at external company never bills old customer!)
  IF p_fee_type IN ('BONUS_D30_K03A', 'BONUS_D30') AND p_placement_id IS NOT NULL THEN
    SELECT k03a_status INTO v_k03a_stat FROM checkpoints WHERE placement_id = p_placement_id AND milestone = p_milestone LIMIT 1;
    IF v_k03a_stat IS NOT NULL AND v_k03a_stat <> 'ACHIEVED' THEN
      RETURN jsonb_build_object('ok', false, 'error_code', 'K03A_NOT_ACHIEVED',
        'message', 'Không thể tạo phí thưởng khách cũ khi K03A = ' || v_k03a_stat || ' (K03B tự tìm không sinh phí khách cũ).');
    END IF;
  END IF;

  v_ent_key := p_direction || ':' || p_object_ref_id || ':' || p_fee_type || ':' || p_milestone;

  -- Inserts into charges -> Partial Unique Indexes uq_charges_entitlement_active & uq_charges_entitlement_tuple_active enforce anti-duplicate!
  INSERT INTO charges (
    charge_id, direction, object_type, object_ref_id, fee_type, milestone, entitlement_key,
    counterparty_id, counterparty_name, hub_id, person_id, placement_id,
    customer_id, partner_id, fee_rule_id, partner_term_id, amount, charge_status, created_by
  ) VALUES (
    v_chg_id, p_direction, p_object_type, p_object_ref_id, p_fee_type, p_milestone, v_ent_key,
    p_counterparty_id, p_counterparty_name, p_hub_id, p_person_id, NULLIF(p_placement_id, ''),
    CASE WHEN p_direction = 'RECEIVABLE_CUSTOMER' THEN p_counterparty_id ELSE NULL END,
    CASE WHEN p_direction = 'PAYABLE_PARTNER' THEN p_counterparty_id ELSE NULL END,
    NULLIF(p_fee_rule_id, ''), NULLIF(p_partner_term_id, ''), p_amount, 'DRAFT', v_user_id
  );

  -- ERD-09 stacking_mode = 'REPLACE' (e.g., D60 supersedes D30 -> old D30 gets superseded_by_charge_id = new D60)
  IF v_stacking = 'REPLACE' AND p_milestone IN ('D60', 'D90') AND p_placement_id IS NOT NULL THEN
    SELECT charge_id, charge_status, amount INTO v_old_chg_id, v_old_status, v_old_amt
      FROM charges
     WHERE placement_id = p_placement_id
       AND direction = p_direction
       AND milestone = CASE WHEN p_milestone = 'D60' THEN 'D30' ELSE 'D60' END
       AND charge_status <> 'CANCELLED'
       AND charge_id <> v_chg_id
     LIMIT 1;
    IF v_old_chg_id IS NOT NULL THEN
      UPDATE charges
         SET superseded_by_charge_id = v_chg_id,
             charge_status = CASE WHEN v_old_status = 'INVOICED' THEN v_old_status ELSE 'CANCELLED' END,
             updated_at = NOW()
       WHERE charge_id = v_old_chg_id;
      IF v_old_status = 'INVOICED' THEN
        INSERT INTO charge_adjustments (adjustment_id, charge_id, adjustment_type, adjustment_amount, reason)
        VALUES (_fn_gen_id('CADJ'), v_old_chg_id, 'REPLACE_OFFSET', -v_old_amt,
          'Cấn trừ tự động do ' || v_chg_id || ' (' || p_milestone || ') thay thế theo stacking_mode=REPLACE.');
      END IF;
    END IF;
  END IF;

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'CHARGE_CREATED', 'CHARGE', v_chg_id, 'ALLOW',
    'Tạo đề nghị phí ' || v_chg_id || ' (' || v_ent_key || ') = ' || p_amount || ' đ.');

  RETURN jsonb_build_object('ok', true, 'charge_id', v_chg_id, 'entitlement_key', v_ent_key, 'superseded_charge_id', v_old_chg_id);
END;
$$;

CREATE OR REPLACE FUNCTION rpc_record_cost(
  p_hub_id         TEXT,
  p_customer_id    TEXT,
  p_category       TEXT,
  p_description    TEXT,
  p_amount         BIGINT,
  p_borne_by       TEXT,
  p_evidence_id    TEXT,
  p_period_code    TEXT DEFAULT NULL,
  p_campaign_id    TEXT DEFAULT NULL,
  p_requisition_id TEXT DEFAULT NULL,
  p_case_id        TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_role    TEXT := auth_nevanta_role();
  v_user_id TEXT := auth_nevanta_user_id();
  v_cost_id TEXT := _fn_gen_id('COST');
  v_voucher TEXT;
  v_period  TEXT := NULLIF(btrim(p_period_code), '');
BEGIN
  IF v_role NOT IN ('ACT-01', 'ACT-03', 'ACT-10', 'ACT-12') THEN
    RETURN _fn_deny_and_log('COST_RECORD', 'COST_RECORD', 'NEW', 'Không có quyền ghi nhận chi phí.');
  END IF;
  IF NOT is_hub_allowed(p_hub_id) THEN
    RETURN _fn_deny_and_log('COST_RECORD', 'COST_RECORD', 'NEW', 'Từ chối ghi nhận chi phí ngoài Hub.');
  END IF;
  IF NULLIF(trim(COALESCE(p_evidence_id, '')), '') IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'EVIDENCE_REQUIRED',
      'message', 'Bắt buộc đính kèm chứng từ (evidence_id) khi ghi nhận chi phí (UC-21 / TC-U08-05).');
  END IF;

  IF v_period IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'PERIOD_REQUIRED',
      'message', 'Vui lòng nhập mã kỳ chi phí.');
  END IF;

  -- The same transaction lock is taken when a financial snapshot is locked.
  PERFORM pg_advisory_xact_lock(hashtextextended('nevanta:financial-period:' || v_period, 0));
  IF EXISTS (
    SELECT 1 FROM period_snapshots
    WHERE period_code = v_period
      AND snapshot_type IN ('COMMERCIAL', 'CUSTOMER_BILLING')
      AND status = 'LOCKED'
      AND (customer_id IS NULL OR customer_id = NULLIF(p_customer_id, ''))
  ) THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'PERIOD_LOCKED',
      'message', 'K? th??ng m?i ?? kh?a; kh?ng th? ghi chi ph? m?i.');
  END IF;

  v_voucher := 'PBC-' || v_role || '-' || substring(replace(gen_random_uuid()::text, '-', '') from 1 for 5);
  INSERT INTO cost_records (
    cost_id, hub_id, customer_id, category, amount, description, incurred_date, approved_by,
    case_id, voucher_code, borne_by, evidence_id, campaign_id, requisition_id, period_code
  ) VALUES (
    v_cost_id, p_hub_id, NULLIF(p_customer_id, ''), p_category, p_amount, p_description, CURRENT_DATE, v_user_id,
    NULLIF(p_case_id, ''), v_voucher, COALESCE(p_borne_by, 'NEVANTA'), p_evidence_id,
    NULLIF(p_campaign_id, ''), NULLIF(p_requisition_id, ''), v_period
  );

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'COST_RECORDED', 'COST_RECORD', v_cost_id, 'ALLOW',
    'Ghi nhận chi phí ' || v_cost_id || ' (' || COALESCE(p_borne_by, 'NEVANTA') || ') = ' || p_amount || ' đ.');

  RETURN jsonb_build_object('ok', true, 'cost_id', v_cost_id);
END;
$$;

DROP FUNCTION public.rpc_approve_support_service_cost(TEXT, BIGINT);

CREATE FUNCTION public.rpc_approve_support_service_cost(
  p_case_id       TEXT,
  p_incurred_date DATE,
  p_evidence_id   TEXT,
  p_amount        BIGINT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_role     TEXT := auth_nevanta_role();
  v_user_id  TEXT := auth_nevanta_user_id();
  v_sc       support_cases%ROWTYPE;
  v_amt      BIGINT;
  v_voucher  TEXT;
  v_period   TEXT;
  v_evidence_id TEXT := NULLIF(btrim(p_evidence_id), '');
  v_cost_id  TEXT := _fn_gen_id('COST');
  v_app_id   TEXT := _fn_gen_id('APR');
BEGIN
  IF v_role IS NULL OR v_role NOT IN ('ACT-03', 'ACT-12') THEN
    RETURN _fn_deny_and_log('SUPPORT_COST_APPROVE', 'SUPPORT_CASE', p_case_id, 'Chỉ ACT-03 (<=5M) hoặc ACT-12 được duyệt chi dịch vụ hỗ trợ.');
  END IF;
  SELECT * INTO v_sc FROM support_cases WHERE case_id = p_case_id FOR NO KEY UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Không tìm thấy vụ việc hỗ trợ.');
  END IF;
  IF NOT is_hub_allowed(v_sc.hub_id) THEN
    RETURN _fn_deny_and_log('SUPPORT_COST_APPROVE', 'SUPPORT_CASE', p_case_id, 'Từ chối thao tác chéo Hub.');
  END IF;

  IF p_incurred_date IS NULL OR NOT isfinite(p_incurred_date) THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'INCURRED_DATE_REQUIRED',
      'message', 'Vui lòng nhập ngày thực tế phát sinh chi phí.');
  END IF;
  IF p_incurred_date > (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'FUTURE_DATE_NOT_ALLOWED',
      'message', 'Ngày phát sinh chi phí không được ở tương lai.');
  END IF;
  IF v_evidence_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'EVIDENCE_REQUIRED',
      'message', 'Vui lòng chọn chứng từ của vụ việc hỗ trợ.');
  END IF;

  PERFORM 1 FROM evidences e
  WHERE e.evidence_id = v_evidence_id
    AND e.person_id = v_sc.person_id
    AND (e.object_ref_id = p_case_id OR e.evidence_id = v_sc.evidence_id)
    AND e.allowed_use IN ('SUPPORT_ONLY', 'RESTRICTED')
    AND (v_role = 'ACT-12' OR (e.allowed_use <> 'RESTRICTED' AND e.classification IS DISTINCT FROM 'RESTRICTED'))
    AND e.verification_status NOT IN ('EXPIRED', 'REVOKED')
  FOR SHARE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'INVALID_SUPPORT_EVIDENCE',
      'message', 'Chứng từ không hợp lệ hoặc không thuộc vụ việc hỗ trợ.');
  END IF;

  v_period := to_char(p_incurred_date, '"Q"Q/YYYY');
  v_amt := COALESCE(p_amount, NULLIF(v_sc.service_purchase_amount, 0), v_sc.service_cost_vnd);
  IF COALESCE(v_amt, 0) <= 0 THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Số tiền đề nghị chi dịch vụ hỗ trợ phải lớn hơn 0.');
  END IF;

  IF v_amt > 5000000 AND v_role <> 'ACT-12' THEN
    RETURN _fn_deny_and_log('SUPPORT_COST_APPROVE', 'SUPPORT_CASE', p_case_id,
      'Khoản chi vượt hạn mức 5.000.000 đ — theo A08-1 bắt buộc Trưởng dự án (ACT-12) duyệt.');
  END IF;

  v_voucher := 'PBC-' || v_role || '-' || substring(replace(gen_random_uuid()::text, '-', '') from 1 for 5);

  INSERT INTO approvals (approval_id, object_type, object_id, requested_by, approval_status, approval_purpose, completed_at)
  VALUES (v_app_id, 'SUPPORT_SERVICE_COST', p_case_id, COALESCE(v_sc.recorded_by, 'usr-ons-01'), 'APPROVED', 'Duyệt chi hỗ trợ ' || v_voucher, NOW());

  UPDATE support_cases
     SET service_purchase_amount = v_amt, service_cost_vnd = v_amt,
         service_purchase_status = 'APPROVED', service_approval_voucher = v_voucher, updated_at = NOW()
   WHERE case_id = p_case_id;

  INSERT INTO cost_records (
    cost_id, hub_id, category, amount, description, incurred_date, approved_by,
    case_id, voucher_code, borne_by, evidence_id, approval_id, period_code
  ) VALUES (
    v_cost_id, v_sc.hub_id, 'WORKER_SUPPORT', v_amt,
    'Chi dịch vụ hỗ trợ vụ việc ' || COALESCE(v_sc.code, p_case_id) || ': ' || v_sc.summary,
    p_incurred_date, v_user_id, p_case_id, v_voucher, 'NEVANTA', v_evidence_id, v_app_id, v_period
  );

  INSERT INTO case_events (case_event_id, case_id, actor_id, event_type, old_status, new_status, event_note)
  VALUES (_fn_gen_id('CEV'), p_case_id, v_user_id, 'COST_APPROVED', v_sc.status, v_sc.status,
    'Duyệt chi ' || v_amt || ' đ (Phiếu ' || v_voucher || ') -> hạch toán ' || v_cost_id);

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'SUPPORT_COST_APPROVED', 'SUPPORT_CASE', p_case_id, 'ALLOW',
    'Duyệt chi hỗ trợ ' || v_amt || ' đ (' || v_voucher || ') hạch toán NEVANTA.');

  RETURN jsonb_build_object('ok', true, 'case_id', p_case_id, 'voucher_code', v_voucher, 'cost_id', v_cost_id,
    'period_code', v_period);
EXCEPTION WHEN raise_exception THEN
  IF SQLERRM <> 'PERIOD_LOCKED' THEN
    RAISE;
  END IF;
  -- The exception rolls back the approval, case update and cost together.
  RETURN jsonb_build_object('ok', false, 'error_code', 'PERIOD_LOCKED', 'period_code', v_period,
    'message', format('Kỳ %s đã khóa. Chuyển khoản chi sang luồng điều chỉnh bản chốt kỳ.', v_period));
END;
$$;
REVOKE ALL ON FUNCTION public.rpc_approve_support_service_cost(TEXT, DATE, TEXT, BIGINT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rpc_approve_support_service_cost(TEXT, DATE, TEXT, BIGINT) TO authenticated;

CREATE OR REPLACE FUNCTION rpc_allocate_costs(
  p_cost_id     TEXT,
  p_period_code TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_role      TEXT := auth_nevanta_role();
  v_user_id   TEXT := auth_nevanta_user_id();
  v_cost      cost_records%ROWTYPE;
  v_rule_id   TEXT;
  v_start_cnt INTEGER;
  v_ret_cnt   INTEGER;
  v_plc       RECORD;
  v_alloc_ids TEXT[] := ARRAY[]::TEXT[];
  v_aid       TEXT;
  v_period    TEXT := NULLIF(btrim(p_period_code), '');
BEGIN
  IF v_role NOT IN ('ACT-01', 'ACT-10', 'ACT-12', 'ACT-15') THEN
    RETURN _fn_deny_and_log('COST_ALLOCATE', 'COST_RECORD', p_cost_id, 'Không có quyền phân bổ chi phí.');
  END IF;
  IF v_period IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'PERIOD_REQUIRED',
      'message', 'Vui lòng nhập mã kỳ phân bổ.');
  END IF;
  SELECT * INTO v_cost FROM cost_records WHERE cost_id = p_cost_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Không tìm thấy khoản chi phí.');
  END IF;
  IF v_cost.evidence_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Chi phí thiếu chứng từ (evidence_id) không được đưa vào phân bổ kỳ.');
  END IF;

  SELECT cost_rule_id INTO v_rule_id
    FROM cost_allocation_rules
   WHERE status = 'ACTIVE' AND (hub_id IS NULL OR hub_id = v_cost.hub_id)
   ORDER BY effective_from DESC LIMIT 1;
  IF v_rule_id IS NULL THEN
    v_rule_id := 'CAR-DEFAULT-V1';
    INSERT INTO cost_allocation_rules (cost_rule_id, hub_id, effective_from, status)
    VALUES (v_rule_id, NULL, TIMESTAMPTZ '2027-01-01 00:00:00+00', 'ACTIVE')
    ON CONFLICT DO NOTHING;
  END IF;

  SELECT COUNT(*) INTO v_start_cnt FROM placements WHERE hub_id = v_cost.hub_id AND (v_cost.customer_id IS NULL OR customer_id = v_cost.customer_id);
  SELECT COUNT(DISTINCT person_id) INTO v_ret_cnt FROM checkpoints WHERE hub_id = v_cost.hub_id AND (v_cost.customer_id IS NULL OR customer_id = v_cost.customer_id) AND k03a_status = 'ACHIEVED';

  IF v_start_cnt = 0 THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error_code', 'ZERO_DENOMINATOR',
      'message', 'Không có lượt nhận việc (START = 0) để phân bổ chi phí.',
      'start_denominator', 0,
      'retention_denominator', v_ret_cnt
    );
  END IF;

  DELETE FROM cost_allocations WHERE cost_id = p_cost_id;

  FOR v_plc IN
    SELECT placement_id, customer_id, hub_id FROM placements
     WHERE hub_id = v_cost.hub_id AND (v_cost.customer_id IS NULL OR customer_id = v_cost.customer_id)
  LOOP
    v_aid := _fn_gen_id('CAL');
    INSERT INTO cost_allocations (cost_allocation_id, cost_id, cost_rule_id, customer_id, hub_id, placement_id, allocated_amount, denominator_type, denominator_value, period_code)
    VALUES (v_aid, p_cost_id, v_rule_id, v_plc.customer_id, v_plc.hub_id, v_plc.placement_id, ROUND(v_cost.amount::numeric / v_start_cnt, 2), 'START', v_start_cnt, v_period);
    v_alloc_ids := v_alloc_ids || v_aid;

    v_aid := _fn_gen_id('CAL');
    INSERT INTO cost_allocations (cost_allocation_id, cost_id, cost_rule_id, customer_id, hub_id, placement_id, allocated_amount, denominator_type, denominator_value, period_code)
    VALUES (
      v_aid, p_cost_id, v_rule_id, v_plc.customer_id, v_plc.hub_id, v_plc.placement_id,
      CASE WHEN v_ret_cnt > 0 THEN ROUND(v_cost.amount::numeric / v_ret_cnt, 2) ELSE 0 END,
      'RETENTION', v_ret_cnt, v_period
    );
    v_alloc_ids := v_alloc_ids || v_aid;
  END LOOP;

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'COST_ALLOCATED', 'COST_RECORD', p_cost_id, 'ALLOW',
    'Phân bổ chi phí ' || p_cost_id || ' theo START (' || v_start_cnt || ') & RETENTION (' || v_ret_cnt || ').');

  RETURN jsonb_build_object('ok', true, 'allocation_ids', to_jsonb(v_alloc_ids), 'start_denominator', v_start_cnt, 'retention_denominator', v_ret_cnt);
END;
$$;

COMMIT;
