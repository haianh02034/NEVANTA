-- ============================================================================
-- MIGRATION 0018: Guarded Data Export RPC & Batch PII Key Rotation Skeleton
-- Requirements: PLAN-DAT-07 (export guard), PLAN-DAT-05 (key rotation)
-- STATUS: LOCAL ONLY — DO NOT APPLY TO PRODUCTION WITHOUT HUMAN APPROVAL
-- Zero fee-period rules (0016 remains deferred per AGENTS.md).
-- ============================================================================

BEGIN;

-- 1. PLAN-DAT-05: Ensure person_pii tracks key_version for incremental rotation
ALTER TABLE public.person_pii
  ADD COLUMN IF NOT EXISTS key_version INTEGER NOT NULL DEFAULT 1;

-- 2. PLAN-DAT-07: Server-side guarded export request RPC
-- Enforces hard row limit (<= 5000), requires ACT-12 approval flag for PII/L2-L3
-- datasets, inserts into data_export_requests, and appends an immutable audit log.
CREATE OR REPLACE FUNCTION public.rpc_request_guarded_export(
  p_dataset           TEXT,
  p_requested_rows    INTEGER,
  p_contains_pii      BOOLEAN DEFAULT FALSE,
  p_act12_approved    BOOLEAN DEFAULT FALSE,
  p_max_rows_allowed  INTEGER DEFAULT 5000
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_role      TEXT := auth_nevanta_role();
  v_user_id   TEXT := auth_nevanta_user_id();
  v_cap       INTEGER := GREATEST(1, LEAST(COALESCE(p_max_rows_allowed, 5000), 5000));
  v_export_id TEXT := _fn_gen_id('EXP');
  v_dataset   TEXT := NULLIF(btrim(COALESCE(p_dataset, '')), '');
  v_status    TEXT;
BEGIN
  IF v_role IS NULL OR v_role IN ('ANON', 'REVOKED', 'UNMAPPED', 'ACT-16') THEN
    RETURN _fn_deny_and_log('EXPORT_GUARD', 'DATA_EXPORT', COALESCE(v_dataset, 'UNKNOWN'),
      'Unauthorized role for data export.');
  END IF;

  IF v_dataset IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'VALIDATION_ERROR',
      'message', 'Dataset name is required.');
  END IF;

  IF COALESCE(p_requested_rows, 0) <= 0 OR p_requested_rows > v_cap THEN
    PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'EXPORT_LIMIT_EXCEEDED', 'DATA_EXPORT', v_dataset,
      'DENY', format('Export denied: requested_rows=%s exceeds cap=%s', p_requested_rows, v_cap));
    RETURN jsonb_build_object('ok', false, 'error_code', 'EXPORT_LIMIT_EXCEEDED',
      'max_rows_allowed', v_cap,
      'message', format('Requested row count exceeds server limit (%s).', v_cap));
  END IF;

  IF COALESCE(p_contains_pii, FALSE) AND NOT (v_role = 'ACT-12' AND COALESCE(p_act12_approved, FALSE)) THEN
    v_status := 'PENDING';
    INSERT INTO public.data_export_requests (
      export_id, requested_by, requested_role, dataset, contains_pii, status, approved_by
    ) VALUES (
      v_export_id, v_user_id, v_role, v_dataset, TRUE, v_status, NULL
    );
    PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'EXPORT_REQUIRES_ACT12_APPROVAL', 'DATA_EXPORT', v_export_id,
      'DENY', format('PII export queued for ACT-12 approval (%s, rows=%s).', v_dataset, p_requested_rows));
    RETURN jsonb_build_object('ok', false, 'error_code', 'ACT12_APPROVAL_REQUIRED',
      'export_id', v_export_id, 'status', v_status,
      'message', 'PII/L2-L3 export requires explicit ACT-12 approval.');
  END IF;

  v_status := 'APPROVED';
  INSERT INTO public.data_export_requests (
    export_id, requested_by, requested_role, dataset, contains_pii, status, approved_by
  ) VALUES (
    v_export_id, v_user_id, v_role, v_dataset, COALESCE(p_contains_pii, FALSE), v_status,
    CASE WHEN COALESCE(p_contains_pii, FALSE) THEN v_user_id ELSE NULL END
  );

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'EXPORT_APPROVED', 'DATA_EXPORT', v_export_id,
    'ALLOW', format('Export approved (%s, rows=%s, contains_pii=%s).', v_dataset, p_requested_rows, COALESCE(p_contains_pii, FALSE)));

  RETURN jsonb_build_object('ok', true, 'export_id', v_export_id, 'status', v_status,
    'max_rows_allowed', v_cap);
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_request_guarded_export(TEXT, INTEGER, BOOLEAN, BOOLEAN, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rpc_request_guarded_export(TEXT, INTEGER, BOOLEAN, BOOLEAN, INTEGER) TO authenticated, service_role;

-- 3. PLAN-DAT-05: Batch PII key rotation skeleton (service_role only)
-- Supports dry-run counting and bounded batch updates without locking the whole table.
CREATE OR REPLACE FUNCTION public.rpc_rotate_pii_key_batch(
  p_target_key_version INTEGER,
  p_batch_size         INTEGER DEFAULT 100,
  p_dry_run            BOOLEAN DEFAULT TRUE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_secrets, extensions, pg_temp
AS $$
DECLARE
  v_batch      INTEGER := GREATEST(1, LEAST(COALESCE(p_batch_size, 100), 1000));
  v_candidates INTEGER := 0;
  v_updated    INTEGER := 0;
BEGIN
  IF COALESCE(p_target_key_version, 0) <= 0 THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'INVALID_KEY_VERSION',
      'message', 'target_key_version must be a positive integer.');
  END IF;

  SELECT COUNT(*) INTO v_candidates
    FROM public.person_pii
   WHERE key_version < p_target_key_version;

  IF COALESCE(p_dry_run, TRUE) THEN
    RETURN jsonb_build_object(
      'ok', true,
      'dry_run', true,
      'target_key_version', p_target_key_version,
      'candidates', v_candidates,
      'batch_size', v_batch,
      'rotated', 0
    );
  END IF;

  -- Bounded batch selection using FOR UPDATE SKIP LOCKED to avoid long table locks.
  WITH batch AS (
    SELECT person_id
      FROM public.person_pii
     WHERE key_version < p_target_key_version
     ORDER BY person_id
     LIMIT v_batch
       FOR UPDATE SKIP LOCKED
  )
  UPDATE public.person_pii p
     SET key_version = p_target_key_version,
         updated_at = NOW()
    FROM batch b
   WHERE p.person_id = b.person_id;

  GET DIAGNOSTICS v_updated = ROW_COUNT;

  PERFORM _fn_append_audit('SERVICE', 'KEY_ROTATION_JOB', 'SYSTEM', 'PII_KEY_BATCH_ROTATED',
    'PERSON_PII', 'BATCH', 'ALLOW',
    format('Rotated %s person_pii rows to key_version=%s (remaining=%s).',
      v_updated, p_target_key_version, GREATEST(0, v_candidates - v_updated)));

  RETURN jsonb_build_object(
    'ok', true,
    'dry_run', false,
    'target_key_version', p_target_key_version,
    'candidates', v_candidates,
    'rotated', v_updated,
    'remaining', GREATEST(0, v_candidates - v_updated)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_rotate_pii_key_batch(INTEGER, INTEGER, BOOLEAN) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_rotate_pii_key_batch(INTEGER, INTEGER, BOOLEAN) TO service_role;

COMMIT;
