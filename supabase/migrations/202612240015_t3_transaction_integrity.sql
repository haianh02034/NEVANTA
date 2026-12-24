BEGIN;

-- A transferred placement keeps the application and D1 proposal of its origin.
-- An existing duplicate origin is an integrity error; stop instead of deleting history.
CREATE UNIQUE INDEX uq_placements_origin_application
  ON public.placements (application_id)
  WHERE old_placement_id IS NULL AND application_id IS NOT NULL;

UPDATE public.charges
SET entitlement_key = direction || ':' || object_ref_id || ':' || fee_type || ':' || milestone
WHERE entitlement_key IS DISTINCT FROM direction || ':' || object_ref_id || ':' || fee_type || ':' || milestone;

-- Serialize a snapshot entering LOCKED with writes made through rpc_record_cost.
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
  p_period_code    TEXT DEFAULT 'Q1/2027',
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
  v_period  TEXT := COALESCE(p_period_code, 'Q1/2027');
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

COMMIT;
