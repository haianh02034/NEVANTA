-- Run under a maintenance window as the migration operator. See the T3 runbook.
BEGIN;

LOCK TABLE public.charges, public.checkpoint_conclusions, public.cost_allocations,
  public.cost_records, public.period_snapshots, public.placements IN ACCESS EXCLUSIVE MODE;

CREATE TEMP TABLE t3_0015_restore_keys ON COMMIT DROP AS
SELECT c.charge_id, c.charge_status,
       coalesce(saved.entitlement_key,
                c.object_type || ':' || c.object_ref_id || ':' || c.fee_type || ':' || c.milestone) AS old_key
FROM public.charges c
LEFT JOIN nevanta_t3_0015_recovery.charge_keys saved USING (charge_id);

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM t3_0015_restore_keys
    WHERE charge_status <> 'CANCELLED'
    GROUP BY old_key HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '23505',
      MESSAGE = 'T3_0015_ROLLBACK_CONFLICT: active charges collide under the restored keys',
      HINT = 'Reconcile the affected charges with the finance data owner before retrying.';
  END IF;
END;
$$;

DROP TRIGGER trg_cost_records_financial_period ON public.cost_records;
DROP TRIGGER trg_cost_allocations_financial_period ON public.cost_allocations;
DROP FUNCTION public._fn_guard_financial_period_write();
DROP TRIGGER trg_lock_financial_period_for_snapshot ON public.period_snapshots;
DROP FUNCTION public._fn_lock_financial_period_for_snapshot();
DROP INDEX public.uq_placements_origin_application;
DROP INDEX public.uq_checkpoint_conclusions_approved_version;
DROP FUNCTION public.rpc_approve_support_service_cost(TEXT, DATE, TEXT, BIGINT);
ALTER TABLE public.cost_records ALTER COLUMN period_code SET DEFAULT 'Q1/2027';

DO $$
DECLARE
  v_definition text;
BEGIN
  FOR v_definition IN SELECT definition FROM nevanta_t3_0015_recovery.rpc_definitions ORDER BY function_name
  LOOP
    EXECUTE v_definition;
  END LOOP;
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_approve_support_service_cost(TEXT, BIGINT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rpc_approve_support_service_cost(TEXT, BIGINT) TO authenticated;

-- Rebuild the key index in the same transaction so an intermediate key need
-- not be compatible with a key that another row is about to relinquish.
DROP INDEX public.uq_charges_entitlement_active;
UPDATE public.charges c
SET entitlement_key = restored.old_key
FROM t3_0015_restore_keys restored
WHERE c.charge_id = restored.charge_id AND c.entitlement_key IS DISTINCT FROM restored.old_key;
CREATE UNIQUE INDEX uq_charges_entitlement_active ON public.charges (entitlement_key)
  WHERE charge_status <> 'CANCELLED';

DROP TABLE nevanta_t3_0015_recovery.rpc_definitions;
DROP TABLE nevanta_t3_0015_recovery.charge_keys;
DROP SCHEMA nevanta_t3_0015_recovery;

COMMIT;
