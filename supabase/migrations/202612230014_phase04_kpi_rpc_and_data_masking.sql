-- ============================================================================
-- PHASE 03 & 04 HARDENING: PLAN-PER-09 (Backend KPI RPC), PLAN-DAT-03 (Masked
-- Person View), PLAN-DAT-05 (Key Versioning Support)
-- Branch: task/PLAN-SEC-04-09
-- Verified against local PostgreSQL 15 (`supabase_db_nevanta`).
-- ============================================================================

-- 1. PLAN-DAT-05: Add key_version & rotated_at columns for encryption key lifecycle
ALTER TABLE private_secrets.app_keys
  ADD COLUMN IF NOT EXISTS key_version INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS rotated_at  TIMESTAMPTZ;

-- 2. PLAN-DAT-03: Role-safe masked persons directory view (no raw PII hashes)
CREATE OR REPLACE VIEW public.v_persons_masked
WITH (security_invoker = true) AS
SELECT
  p.person_id,
  p.code,
  p.full_name,
  p.phone_masked,
  p.national_id_masked,
  p.gender,
  p.hub_id,
  p.verification_status,
  p.source_channel,
  p.is_anonymized,
  p.created_at,
  p.updated_at
FROM public.persons p;

REVOKE ALL ON public.v_persons_masked FROM PUBLIC, anon;
GRANT SELECT ON public.v_persons_masked TO authenticated;

-- 3. PLAN-PER-09: Server-side KPI aggregation RPC (avoids loading full tables & 1000-row truncation)
CREATE OR REPLACE FUNCTION public.rpc_get_dashboard_kpi(
  p_hub_id TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_role TEXT := auth_nevanta_role();
  v_hub  TEXT := NULLIF(trim(COALESCE(p_hub_id, '')), '');
  v_all  BOOLEAN := v_role IN ('ACT-01', 'ACT-03', 'ACT-09', 'ACT-10', 'ACT-11', 'ACT-12', 'ACT-13', 'ACT-14');
BEGIN
  IF v_role IN ('ANON', 'REVOKED', 'UNMAPPED') THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'FORBIDDEN', 'message', 'Không có quyền xem chỉ số vận hành.');
  END IF;

  IF v_hub IS NOT NULL AND NOT v_all AND NOT is_hub_allowed(v_hub) THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'FORBIDDEN_HUB', 'message', 'Không có quyền xem chỉ số ngoài phạm vi Hub được cấp.');
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'scope_hub', COALESCE(v_hub, 'ALL_ALLOWED'),
    'as_of', NOW(),
    'metrics', jsonb_build_object(
      'total_persons', (
        SELECT count(*) FROM public.persons p
         WHERE (v_hub IS NULL OR p.hub_id = v_hub)
           AND (v_all OR is_hub_allowed(p.hub_id))
      ),
      'total_applications', (
        SELECT count(*) FROM public.applications a
         WHERE (v_hub IS NULL OR a.hub_id = v_hub)
           AND (v_all OR is_hub_allowed(a.hub_id))
      ),
      'active_requisitions', (
        SELECT count(*) FROM public.requisitions r
         WHERE r.status = 'OPEN'
           AND (v_hub IS NULL OR r.hub_id = v_hub)
           AND (v_all OR is_hub_allowed(r.hub_id))
      ),
      'published_listings', (
        SELECT count(*) FROM public.web_publications wp
         WHERE wp.status = 'PUBLISHED'
           AND wp.revoked_at IS NULL
           AND wp.valid_from <= (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
           AND wp.valid_to >= (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
           AND (v_hub IS NULL OR wp.hub_id = v_hub)
           AND (v_all OR is_hub_allowed(wp.hub_id))
      ),
      'pending_d1', (
        SELECT count(*) FROM public.d1_proposals d
         WHERE d.proposal_status = 'PENDING'
           AND (v_hub IS NULL OR d.hub_id = v_hub)
           AND (v_all OR is_hub_allowed(d.hub_id))
      ),
      'total_placements', (
        SELECT count(*) FROM public.placements pl
         WHERE (v_hub IS NULL OR pl.hub_id = v_hub)
           AND (v_all OR is_hub_allowed(pl.hub_id))
      )
    )
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.rpc_get_dashboard_kpi(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rpc_get_dashboard_kpi(TEXT) TO authenticated;
