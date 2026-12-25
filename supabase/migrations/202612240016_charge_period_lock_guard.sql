-- ============================================================================
-- MIGRATION 0016: Charge Period Lock Guard (TM-02 / E2E U16)
-- Owner-approved rules (2026-12-25):
--   1. Period resolution (Option A): optional `p_period_code TEXT DEFAULT NULL`.
--      When omitted, derive `"Q"Q/YYYY` from `checkpoints.due_date` (matching
--      placement + milestone) -> `placements.d1_date` -> current date in
--      `Asia/Ho_Chi_Minh`.
--   2. Lock scope: `(period_code, customer_id)` matching migration 0015
--      (`period_snapshots.customer_id IS NULL` locks the entire period).
--   3. Enforcement scope: block NEW (`DRAFT`) charges into LOCKED
--      `COMMERCIAL` / `CUSTOMER_BILLING` periods. Adjustments to locked periods
--      must go through `rpc_create_snapshot_adjustment`.
--
-- STATUS: LOCAL / CI ONLY — DO NOT APPLY TO PRODUCTION WITHOUT HUMAN APPROVAL.
-- ============================================================================

BEGIN;

-- 1. Drop previous 13-arg overload to avoid PostgREST signature ambiguity
DROP FUNCTION IF EXISTS public.rpc_create_charge(
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, BIGINT, TEXT, TEXT
);

-- 2. Recreate rpc_create_charge with optional p_period_code & period lock guard
CREATE OR REPLACE FUNCTION public.rpc_create_charge(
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
  p_partner_term_id   TEXT DEFAULT NULL,
  p_period_code       TEXT DEFAULT NULL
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
  v_period      TEXT := NULLIF(btrim(p_period_code), '');
  v_customer_id TEXT;
  v_ref_date    DATE;
BEGIN
  IF v_role NOT IN ('ACT-01', 'ACT-10', 'ACT-12', 'ACT-06') THEN
    RETURN _fn_deny_and_log('CHARGE_CREATE', 'CHARGE', p_object_ref_id, 'Không có quyền tạo đề nghị phí.');
  END IF;
  IF NOT is_hub_allowed(p_hub_id) THEN
    RETURN _fn_deny_and_log('CHARGE_CREATE', 'CHARGE', p_object_ref_id, 'Từ chối tạo khoản phí ngoài Hub.');
  END IF;

  -- Resolve customer_id for (period_code, customer_id) lock check
  IF p_direction = 'RECEIVABLE_CUSTOMER' THEN
    v_customer_id := NULLIF(btrim(p_counterparty_id), '');
  ELSIF NULLIF(btrim(p_placement_id), '') IS NOT NULL THEN
    SELECT customer_id INTO v_customer_id
      FROM public.placements
     WHERE placement_id = NULLIF(btrim(p_placement_id), '');
  END IF;

  -- Resolve period_code (Option A): explicit -> checkpoint.due_date -> placement.d1_date -> today (VN)
  IF v_period IS NULL THEN
    IF NULLIF(btrim(p_placement_id), '') IS NOT NULL THEN
      SELECT due_date INTO v_ref_date
        FROM public.checkpoints
       WHERE placement_id = NULLIF(btrim(p_placement_id), '')
         AND milestone = p_milestone
       LIMIT 1;

      IF v_ref_date IS NULL THEN
        SELECT d1_date INTO v_ref_date
          FROM public.placements
         WHERE placement_id = NULLIF(btrim(p_placement_id), '');
      END IF;
    END IF;

    IF v_ref_date IS NULL THEN
      v_ref_date := (NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date;
    END IF;

    v_period := to_char(v_ref_date, '"Q"Q/YYYY');
  END IF;

  -- Serialize with rpc_lock_period_snapshot using the exact same lock namespace as migration 0015
  PERFORM pg_advisory_xact_lock(hashtextextended('nevanta:financial-period:' || v_period, 0));

  IF EXISTS (
    SELECT 1
      FROM public.period_snapshots s
     WHERE s.period_code = v_period
       AND s.status = 'LOCKED'
       AND s.snapshot_type IN ('COMMERCIAL', 'CUSTOMER_BILLING')
       AND (
         s.customer_id IS NULL
         OR (v_customer_id IS NOT NULL AND s.customer_id = v_customer_id)
       )
  ) THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error_code', 'PERIOD_LOCKED',
      'period_code', v_period,
      'message', 'Kỳ tài chính ' || v_period || ' đã khóa (LOCKED). Không thể tạo phí mới (DRAFT); vui lòng dùng điều chỉnh sau khóa kỳ (rpc_create_snapshot_adjustment).'
    );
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
    'Tạo đề nghị phí ' || v_chg_id || ' (' || v_ent_key || ', kỳ ' || v_period || ') = ' || p_amount || ' đ.');

  RETURN jsonb_build_object(
    'ok', true,
    'charge_id', v_chg_id,
    'entitlement_key', v_ent_key,
    'period_code', v_period,
    'superseded_charge_id', v_old_chg_id
  );
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_create_charge(
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, BIGINT, TEXT, TEXT, TEXT
) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.rpc_create_charge(
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, BIGINT, TEXT, TEXT, TEXT
) TO authenticated;

COMMIT;
