-- ============================================================================
-- NEVANTA Database Migration 0008 (Wave 1): Strict Role x Hub RLS on 32 Sensitive Tables
-- ============================================================================
-- Scope (Wave 1 - 32 sensitive tables + privilege cleanup + fail-closed app_rls helpers):
--   1. Revoke excess EXECUTE privileges on trigger functions & rls_auto_enable().
--   2. Create non-exposed schema `app_rls` with fail-closed polymorphic Hub resolvers:
--      - resolve_object_hub / is_object_hub_allowed (unknown type/record -> FALSE)
--      - resolve_evidence_hub / is_evidence_hub_allowed (unknown category/record -> FALSE)
--      - is_consent_hub_allowed
--      - can_read_approval (one-way SECURITY DEFINER: creator + approver + role x hub, 0% recursion)
--      - can_read_batch (fail-closed batch hub & role resolver)
--   3. Replace PERMISSIVE SELECT policies (DROP + CREATE) across all 32 Wave-1 tables:
--      - Commercial/Finance (12): contract_policies, contract_appendices, fee_rules,
--        charges, charge_documents, charge_adjustments, cost_records,
--        cost_allocation_rules, cost_allocations, period_snapshots,
--        snapshot_lines, snapshot_adjustments
--      - VMS Fee & Disputes (5): partner_terms, source_attributions,
--        source_disputes, dispute_claims, attribution_decisions
--      - Worker Support & Evidences (4): support_cases, case_events,
--        evidences (ordered CASE ... ELSE FALSE), evidence_links
--      - Contact PII & Application Payload (2): customer_contacts, application_submissions
--      - Governance, I18, Approvals, Workspace Docs & Events (9): consents,
--        data_requests, retention_policies, data_export_requests, approvals,
--        approval_steps, workspace_documents, event_inbox, event_outbox
--   4. Remove non-login system/service actors (ACT-15, ACT-16) from direct table SELECT,
--      and strip ACT-14 (IT Admin) of access to CVs, PII payloads, support evidence,
--      and financial outbox/approval records.
-- ============================================================================

BEGIN;

SET search_path TO public, extensions;

-- ----------------------------------------------------------------------------
-- 1. Revoke Excess Function Execute Privileges Found on Live DB Audit
-- ----------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.prevent_audit_log_mutation() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fn_enforce_maker_checker() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fn_prevent_locked_snapshot_mutation() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fn_prevent_locked_snapshot_lines_mutation() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fn_applications_guard_and_sync() FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public'
       AND p.proname = 'rls_auto_enable'
       AND pg_get_function_identity_arguments(p.oid) = ''
  ) THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated';
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 2. Private Helper Schema `app_rls` (Not Exposed via PostgREST /rpc/*)
-- ----------------------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS app_rls;
REVOKE ALL ON SCHEMA app_rls FROM PUBLIC;
GRANT USAGE ON SCHEMA app_rls TO anon, authenticated;

-- 2.1 Polymorphic Hub Resolver (Fail-Closed: returns NULL on unknown type or missing target)
CREATE OR REPLACE FUNCTION app_rls.resolve_object_hub(
  p_object_type TEXT,
  p_object_id   TEXT
)
RETURNS TEXT
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_hub       TEXT;
  v_cust_id   TEXT;
  v_found     BOOLEAN := FALSE;
BEGIN
  IF p_object_type IS NULL OR p_object_id IS NULL THEN
    RETURN NULL;
  END IF;

  CASE upper(p_object_type)
    WHEN 'CUSTOMER' THEN
      SELECT c.hub_id INTO v_hub FROM public.customers c WHERE c.customer_id = p_object_id;

    WHEN 'REQUISITION' THEN
      SELECT r.hub_id INTO v_hub FROM public.requisitions r WHERE r.requisition_id = p_object_id;

    WHEN 'JD_VERSION' THEN
      SELECT r.hub_id INTO v_hub
        FROM public.jd_versions jv
        JOIN public.requisitions r ON r.requisition_id = jv.requisition_id
       WHERE jv.jd_version_id = p_object_id;

    WHEN 'KPI_TARGET' THEN
      SELECT kt.hub_id INTO v_hub FROM public.kpi_targets kt WHERE kt.target_id = p_object_id;

    WHEN 'WEB_PUBLICATION' THEN
      SELECT wp.hub_id INTO v_hub FROM public.web_publications wp WHERE wp.publication_id = p_object_id;

    WHEN 'APPLICATION_SUBMISSION' THEN
      SELECT r.hub_id INTO v_hub
        FROM public.application_submissions s
        JOIN public.requisitions r ON r.requisition_id = s.requisition_id
       WHERE s.submission_id = p_object_id;

    WHEN 'APPLICATION', 'APPLICATION_JD_MIGRATION' THEN
      SELECT a.hub_id INTO v_hub FROM public.applications a WHERE a.application_id = p_object_id;

    WHEN 'PERSON' THEN
      SELECT p.hub_id INTO v_hub FROM public.persons p WHERE p.person_id = p_object_id;

    WHEN 'PERSON_MERGE' THEN
      SELECT p.hub_id INTO v_hub
        FROM public.duplicate_candidates dc
        JOIN public.persons p ON p.person_id = dc.primary_person_id
       WHERE dc.duplicate_id = p_object_id;

    WHEN 'PERSON_MERGE_REVERT' THEN
      SELECT p.hub_id INTO v_hub
        FROM public.person_merge_history pmh
        JOIN public.persons p ON p.person_id = pmh.target_person_id
       WHERE pmh.merge_id = p_object_id;

    WHEN 'D1_PROPOSAL' THEN
      SELECT d.hub_id INTO v_hub FROM public.d1_proposals d WHERE d.proposal_id = p_object_id;

    WHEN 'SOURCE_DISPUTE', 'SOURCE_DISPUTE_REOPEN', 'ATTRIBUTION_DECISION' THEN
      SELECT sd.hub_id INTO v_hub FROM public.source_disputes sd WHERE sd.dispute_id = p_object_id;

    WHEN 'REFERRAL' THEN
      SELECT rf.hub_id INTO v_hub FROM public.referrals rf WHERE rf.referral_id = p_object_id;

    WHEN 'PLACEMENT', 'PLACEMENT_TRANSITION' THEN
      SELECT pl.hub_id INTO v_hub FROM public.placements pl WHERE pl.placement_id = p_object_id;

    WHEN 'CHECKPOINT' THEN
      SELECT cp.hub_id INTO v_hub FROM public.checkpoints cp WHERE cp.checkpoint_id = p_object_id;

    WHEN 'CHECKPOINT_CONCLUSION' THEN
      SELECT COALESCE(
        (SELECT cp.hub_id
           FROM public.checkpoint_conclusions cc
           JOIN public.checkpoints cp ON cp.checkpoint_id = cc.checkpoint_id
          WHERE cc.conclusion_id = p_object_id),
        (SELECT cp2.hub_id FROM public.checkpoints cp2 WHERE cp2.checkpoint_id = p_object_id)
      ) INTO v_hub;

    WHEN 'SUPPORT_CASE', 'SUPPORT_SERVICE_COST' THEN
      SELECT sc.hub_id INTO v_hub FROM public.support_cases sc WHERE sc.case_id = p_object_id;

    WHEN 'CONTRACT_APPENDIX' THEN
      SELECT c.hub_id INTO v_hub
        FROM public.contract_appendices ca
        JOIN public.customers c ON c.customer_id = ca.customer_id
       WHERE ca.appendix_id = p_object_id;

    WHEN 'CONTRACT_POLICY' THEN
      SELECT c.hub_id INTO v_hub
        FROM public.contract_policies cp
        JOIN public.customers c ON c.customer_id = cp.customer_id
       WHERE cp.policy_id = p_object_id;

    WHEN 'FEE_RULE' THEN
      SELECT COALESCE(
        (SELECT c.hub_id
           FROM public.fee_rules fr
           JOIN public.contract_appendices ca ON ca.appendix_id = fr.appendix_id
           JOIN public.customers c ON c.customer_id = ca.customer_id
          WHERE fr.fee_rule_id = p_object_id),
        (SELECT c2.hub_id
           FROM public.contract_appendices ca2
           JOIN public.customers c2 ON c2.customer_id = ca2.customer_id
          WHERE ca2.appendix_id = p_object_id)
      ) INTO v_hub;

    WHEN 'CHARGE' THEN
      SELECT ch.hub_id INTO v_hub FROM public.charges ch WHERE ch.charge_id = p_object_id;

    WHEN 'COST_RECORD' THEN
      SELECT cr.hub_id INTO v_hub FROM public.cost_records cr WHERE cr.cost_id = p_object_id;

    WHEN 'PERIOD_SNAPSHOT', 'SNAPSHOT_ADJUSTMENT' THEN
      SELECT ps.customer_id, TRUE
        INTO v_cust_id, v_found
        FROM public.period_snapshots ps
       WHERE ps.snapshot_id = p_object_id;

      IF NOT COALESCE(v_found, FALSE) THEN
        SELECT ps.customer_id, TRUE
          INTO v_cust_id, v_found
          FROM public.snapshot_adjustments sa
          JOIN public.period_snapshots ps ON ps.snapshot_id = sa.snapshot_id
         WHERE sa.snapshot_adjustment_id = p_object_id;
      END IF;

      IF NOT COALESCE(v_found, FALSE) THEN
        RETURN NULL;
      END IF;

      IF v_cust_id IS NULL THEN
        RETURN '_SYSTEM_ALL_';
      END IF;
      SELECT c.hub_id INTO v_hub FROM public.customers c WHERE c.customer_id = v_cust_id;

    WHEN 'PARTNER_TERM' THEN
      IF EXISTS (SELECT 1 FROM public.partner_terms pt WHERE pt.partner_term_id = p_object_id) THEN
        RETURN '_SYSTEM_ALL_';
      END IF;
      RETURN NULL;

    WHEN 'JOB_RUBRIC' THEN
      IF EXISTS (SELECT 1 FROM public.job_rubrics jr WHERE jr.rubric_id = p_object_id) THEN
        RETURN '_SYSTEM_ALL_';
      END IF;
      RETURN NULL;

    WHEN 'ROLE_ASSIGNMENT', 'ACCESS_POLICY' THEN
      RETURN '_SYSTEM_ALL_';

    ELSE
      -- Unknown object_type -> fail-closed
      RETURN NULL;
  END CASE;

  RETURN v_hub;
END;
$$;

-- 2.2 Boolean Check for Polymorphic Object Hub (Fail-Closed on NULL / Unknown)
CREATE OR REPLACE FUNCTION app_rls.is_object_hub_allowed(
  p_object_type TEXT,
  p_object_id   TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role      TEXT := public.auth_nevanta_role();
  v_hubs      TEXT[] := public.auth_nevanta_hubs();
  v_exp_scope TEXT[];
  v_resolved  TEXT;
BEGIN
  IF v_role IN ('ANON', 'REVOKED', 'UNMAPPED', 'ACT-15', 'ACT-16')
     OR v_hubs IS NULL
     OR cardinality(v_hubs) = 0 THEN
    RETURN FALSE;
  END IF;

  IF upper(COALESCE(p_object_type, '')) = 'DATA_EXPORT' THEN
    SELECT der.hub_scope
      INTO v_exp_scope
      FROM public.data_export_requests der
     WHERE der.export_id = p_object_id;

    IF v_exp_scope IS NULL OR cardinality(v_exp_scope) = 0 THEN
      RETURN FALSE;
    END IF;
    IF 'ALL' = ANY(v_hubs) THEN
      RETURN TRUE;
    END IF;
    RETURN (NOT ('ALL' = ANY(v_exp_scope))) AND (v_exp_scope <@ v_hubs);
  END IF;

  v_resolved := app_rls.resolve_object_hub(p_object_type, p_object_id);
  IF v_resolved IS NULL THEN
    RETURN FALSE;
  END IF;

  IF v_resolved = '_SYSTEM_ALL_' THEN
    RETURN ('ALL' = ANY(v_hubs));
  END IF;

  RETURN ('ALL' = ANY(v_hubs) OR v_resolved = ANY(v_hubs));
END;
$$;

-- 2.3 Evidence Hub Resolver (Fail-Closed: unknown category or missing record -> NULL -> FALSE)
CREATE OR REPLACE FUNCTION app_rls.resolve_evidence_hub(
  p_person_id     TEXT,
  p_category      TEXT,
  p_object_ref_id TEXT
)
RETURNS TEXT
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_hub TEXT;
BEGIN
  IF p_person_id IS NOT NULL THEN
    SELECT p.hub_id INTO v_hub FROM public.persons p WHERE p.person_id = p_person_id;
    RETURN v_hub;
  END IF;

  IF p_object_ref_id IS NULL OR p_category IS NULL THEN
    RETURN NULL;
  END IF;

  CASE upper(p_category)
    WHEN 'D1_TIMESHEET', 'D1_PROOF' THEN
      SELECT COALESCE(
        (SELECT d.hub_id FROM public.d1_proposals d WHERE d.proposal_id = p_object_ref_id),
        (SELECT pl.hub_id FROM public.placements pl WHERE pl.placement_id = p_object_ref_id)
      ) INTO v_hub;
    WHEN 'DX_CONFIRMATION' THEN
      SELECT cp.hub_id INTO v_hub FROM public.checkpoints cp WHERE cp.checkpoint_id = p_object_ref_id;
    WHEN 'SUPPORT_COMPLAINT' THEN
      SELECT sc.hub_id INTO v_hub FROM public.support_cases sc WHERE sc.case_id = p_object_ref_id;
    WHEN 'DISPUTE_PROOF' THEN
      SELECT COALESCE(
        (SELECT sd.hub_id FROM public.source_disputes sd WHERE sd.dispute_id = p_object_ref_id),
        (SELECT rf.hub_id FROM public.referrals rf WHERE rf.referral_id = p_object_ref_id)
      ) INTO v_hub;
    WHEN 'COST_INVOICE', 'COMMERCIAL_DOC', 'INVOICE_DOC' THEN
      SELECT COALESCE(
        (SELECT cr.hub_id FROM public.cost_records cr WHERE cr.cost_id = p_object_ref_id),
        (SELECT ch.hub_id FROM public.charges ch WHERE ch.charge_id = p_object_ref_id)
      ) INTO v_hub;
    WHEN 'SKILL_CERT', 'CV', 'ID_CARD' THEN
      SELECT COALESCE(
        (SELECT p.hub_id FROM public.persons p WHERE p.person_id = p_object_ref_id),
        (SELECT r.hub_id
           FROM public.application_submissions s
           JOIN public.requisitions r ON r.requisition_id = s.requisition_id
          WHERE s.submission_id = p_object_ref_id)
      ) INTO v_hub;
    WHEN 'EMPLOYMENT_CONTRACT' THEN
      SELECT COALESCE(
        (SELECT pl.hub_id FROM public.placements pl WHERE pl.placement_id = p_object_ref_id),
        (SELECT p.hub_id FROM public.persons p WHERE p.person_id = p_object_ref_id)
      ) INTO v_hub;
    ELSE
      RETURN NULL;
  END CASE;

  RETURN v_hub;
END;
$$;

CREATE OR REPLACE FUNCTION app_rls.is_evidence_hub_allowed(
  p_person_id     TEXT,
  p_category      TEXT,
  p_object_ref_id TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role TEXT := public.auth_nevanta_role();
  v_hub  TEXT;
BEGIN
  IF v_role IN ('ANON', 'REVOKED', 'UNMAPPED', 'ACT-15', 'ACT-16') THEN
    RETURN FALSE;
  END IF;

  v_hub := app_rls.resolve_evidence_hub(p_person_id, p_category, p_object_ref_id);
  IF v_hub IS NULL THEN
    RETURN FALSE;
  END IF;

  RETURN public.is_hub_allowed(v_hub);
END;
$$;

-- 2.4 Consent Hub Resolver (covers both person_id-linked and submission-linked consents)
CREATE OR REPLACE FUNCTION app_rls.is_consent_hub_allowed(
  p_consent_id TEXT,
  p_person_id  TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role TEXT := public.auth_nevanta_role();
  v_hub  TEXT;
BEGIN
  IF v_role IN ('ANON', 'REVOKED', 'UNMAPPED', 'ACT-15', 'ACT-16') THEN
    RETURN FALSE;
  END IF;

  IF p_person_id IS NOT NULL THEN
    SELECT p.hub_id INTO v_hub FROM public.persons p WHERE p.person_id = p_person_id;
  ELSE
    SELECT r.hub_id
      INTO v_hub
      FROM public.application_submissions s
      JOIN public.requisitions r ON r.requisition_id = s.requisition_id
     WHERE s.consent_id = p_consent_id
     LIMIT 1;
  END IF;

  IF v_hub IS NULL THEN
    RETURN FALSE;
  END IF;

  RETURN public.is_hub_allowed(v_hub);
END;
$$;

-- 2.5 Snapshot Read Resolver (enforces Hub + restricts ACT-17 to QUARTERLY_KPI only)
CREATE OR REPLACE FUNCTION app_rls.can_read_snapshot(
  p_snapshot_id TEXT,
  p_line_hub_id TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role TEXT := public.auth_nevanta_role();
  v_hubs TEXT[] := public.auth_nevanta_hubs();
  v_snap public.period_snapshots%ROWTYPE;
  v_hub  TEXT;
BEGIN
  IF v_role NOT IN ('ACT-01', 'ACT-03', 'ACT-10', 'ACT-12', 'ACT-13', 'ACT-17')
     OR v_hubs IS NULL
     OR cardinality(v_hubs) = 0 THEN
    RETURN FALSE;
  END IF;

  SELECT * INTO v_snap FROM public.period_snapshots WHERE snapshot_id = p_snapshot_id;
  IF NOT FOUND THEN
    RETURN FALSE;
  END IF;

  -- SPD (ACT-17) is isolated from commercial/customer billing snapshots
  IF v_role = 'ACT-17' AND v_snap.snapshot_type <> 'QUARTERLY_KPI' THEN
    RETURN FALSE;
  END IF;

  IF v_snap.customer_id IS NULL THEN
    IF NOT ('ALL' = ANY(v_hubs)) THEN
      RETURN FALSE;
    END IF;
  ELSE
    SELECT c.hub_id INTO v_hub FROM public.customers c WHERE c.customer_id = v_snap.customer_id;
    IF v_hub IS NULL OR NOT ('ALL' = ANY(v_hubs) OR v_hub = ANY(v_hubs)) THEN
      RETURN FALSE;
    END IF;
  END IF;

  IF p_line_hub_id IS NOT NULL AND NOT ('ALL' = ANY(v_hubs) OR p_line_hub_id = ANY(v_hubs)) THEN
    RETURN FALSE;
  END IF;

  RETURN TRUE;
END;
$$;

-- 2.6 Non-Recursive One-Way Approval Guard (shared by `approvals` and `approval_steps`)
CREATE OR REPLACE FUNCTION app_rls.can_read_approval(p_approval_id TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role         TEXT := public.auth_nevanta_role();
  v_user_id      TEXT := public.auth_nevanta_user_id();
  v_a            public.approvals%ROWTYPE;
  v_obj_type     TEXT;
  v_is_approver  BOOLEAN := FALSE;
  v_snap_type    TEXT;
BEGIN
  IF v_role IN ('ANON', 'REVOKED', 'UNMAPPED', 'ACT-15', 'ACT-16')
     OR v_user_id IN ('ANON', 'UNMAPPED') THEN
    RETURN FALSE;
  END IF;

  SELECT * INTO v_a FROM public.approvals WHERE approval_id = p_approval_id;
  IF NOT FOUND THEN
    RETURN FALSE;
  END IF;

  v_obj_type := upper(COALESCE(v_a.object_type, ''));

  SELECT EXISTS (
    SELECT 1
      FROM public.approval_steps s
     WHERE s.approval_id = p_approval_id
       AND s.approver_id = v_user_id
  ) INTO v_is_approver;

  -- Creator or Direct Approver: must still retain active Hub scope on hub-bound objects
  IF v_a.requested_by = v_user_id OR v_is_approver THEN
    IF v_obj_type IN ('ROLE_ASSIGNMENT', 'ACCESS_POLICY') THEN
      RETURN TRUE;
    END IF;
    RETURN app_rls.is_object_hub_allowed(v_obj_type, v_a.object_id);
  END IF;

  -- Role x ObjectType x Hub check (Fail-Closed on unknown object_type)
  IF NOT app_rls.is_object_hub_allowed(v_obj_type, v_a.object_id) THEN
    RETURN FALSE;
  END IF;

  CASE
    WHEN v_role IN ('ACT-12', 'ACT-13') THEN
      RETURN TRUE;

    WHEN v_role = 'ACT-14' THEN
      -- IT Admin only sees security/governance approvals, NEVER finance/HR/CV approvals
      RETURN v_obj_type IN ('ROLE_ASSIGNMENT', 'ACCESS_POLICY', 'DATA_EXPORT');

    WHEN v_role = 'ACT-10' THEN
      RETURN v_obj_type IN (
        'FEE_RULE', 'CONTRACT_APPENDIX', 'CONTRACT_POLICY',
        'CHARGE', 'COST_RECORD', 'PERIOD_SNAPSHOT',
        'SNAPSHOT_ADJUSTMENT', 'ATTRIBUTION_DECISION', 'DATA_EXPORT'
      );

    WHEN v_role = 'ACT-01' THEN
      RETURN v_obj_type IN (
        'JD_VERSION', 'FEE_RULE', 'CONTRACT_APPENDIX', 'CONTRACT_POLICY',
        'PARTNER_TERM', 'PERIOD_SNAPSHOT', 'SNAPSHOT_ADJUSTMENT',
        'ATTRIBUTION_DECISION', 'DATA_EXPORT'
      );

    WHEN v_role = 'ACT-03' THEN
      RETURN v_obj_type IN (
        'JD_VERSION', 'KPI_TARGET', 'WEB_PUBLICATION',
        'PERSON_MERGE', 'PERSON_MERGE_REVERT', 'APPLICATION_JD_MIGRATION',
        'D1_PROPOSAL', 'SOURCE_DISPUTE_REOPEN', 'ATTRIBUTION_DECISION',
        'JOB_RUBRIC', 'PLACEMENT_TRANSITION', 'CHECKPOINT_CONCLUSION',
        'SUPPORT_SERVICE_COST', 'PERIOD_SNAPSHOT', 'SNAPSHOT_ADJUSTMENT',
        'ROLE_ASSIGNMENT', 'DATA_EXPORT'
      );

    WHEN v_role = 'ACT-11' THEN
      RETURN v_obj_type IN ('WEB_PUBLICATION', 'CONTRACT_APPENDIX', 'CONTRACT_POLICY');

    WHEN v_role = 'ACT-17' THEN
      IF v_obj_type = 'KPI_TARGET' THEN
        RETURN TRUE;
      END IF;
      IF v_obj_type IN ('PERIOD_SNAPSHOT', 'SNAPSHOT_ADJUSTMENT') THEN
        SELECT COALESCE(
          (SELECT ps.snapshot_type FROM public.period_snapshots ps WHERE ps.snapshot_id = v_a.object_id),
          (SELECT ps2.snapshot_type
             FROM public.snapshot_adjustments sa
             JOIN public.period_snapshots ps2 ON ps2.snapshot_id = sa.snapshot_id
            WHERE sa.snapshot_adjustment_id = v_a.object_id)
        ) INTO v_snap_type;
        RETURN COALESCE(v_snap_type, '') = 'QUARTERLY_KPI';
      END IF;
      RETURN FALSE;

    ELSE
      RETURN FALSE;
  END CASE;
END;
$$;

-- 2.7 Batch Read Resolver (Fail-Closed on unknown integration_code / batch_type; ready for Wave 2)
CREATE OR REPLACE FUNCTION app_rls.can_read_batch(p_batch_id TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role      TEXT := public.auth_nevanta_role();
  v_hubs      TEXT[] := public.auth_nevanta_hubs();
  v_b         public.integration_batches%ROWTYPE;
  v_has_lines BOOLEAN := FALSE;
BEGIN
  IF v_role IN ('ANON', 'REVOKED', 'UNMAPPED', 'ACT-15', 'ACT-16')
     OR v_hubs IS NULL
     OR cardinality(v_hubs) = 0 THEN
    RETURN FALSE;
  END IF;

  SELECT * INTO v_b FROM public.integration_batches WHERE batch_id = p_batch_id;
  IF NOT FOUND THEN
    RETURN FALSE;
  END IF;

  CASE
    WHEN v_b.integration_code = 'MIGRATION' AND v_b.batch_type IN ('TRIAL', 'PRODUCTION') THEN
      RETURN v_role IN ('ACT-03', 'ACT-11', 'ACT-12', 'ACT-13', 'ACT-14')
         AND ('ALL' = ANY(v_hubs));

    WHEN v_b.batch_type = 'IMPORT' AND v_b.integration_code IN ('INT-03', 'ATS_BATCH', 'K03_BATCH') THEN
      IF v_role NOT IN ('ACT-02', 'ACT-03', 'ACT-04', 'ACT-12', 'ACT-13', 'ACT-14') THEN
        RETURN FALSE;
      END IF;
      IF 'ALL' = ANY(v_hubs) THEN
        RETURN TRUE;
      END IF;

      SELECT EXISTS (
        SELECT 1 FROM public.integration_batch_lines bl WHERE bl.batch_id = p_batch_id
      ) INTO v_has_lines;
      IF NOT v_has_lines THEN
        RETURN FALSE;
      END IF;

      RETURN EXISTS (
        SELECT 1
          FROM public.integration_batch_lines bl
         WHERE bl.batch_id = p_batch_id
           AND NULLIF(bl.payload ->> 'hub_id', '') IS NOT NULL
           AND public.is_hub_allowed(bl.payload ->> 'hub_id')
      );

    ELSE
      RETURN FALSE;
  END CASE;
END;
$$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA app_rls FROM PUBLIC;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA app_rls TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- 3. Wave 1 Policies — 32 Sensitive Tables (DROP Old Policy + CREATE Strict Policy)
-- ----------------------------------------------------------------------------

-- === Group A: Commercial, Contracts, Charges, Costs & Snapshots (12 tables) ===

-- [1/32] contract_policies
DROP POLICY IF EXISTS rls_contract_policies_select ON public.contract_policies;
CREATE POLICY rls_contract_policies_select ON public.contract_policies
  FOR SELECT USING (
    public.auth_nevanta_role() IN ('ACT-01', 'ACT-03', 'ACT-10', 'ACT-11', 'ACT-12', 'ACT-13')
    AND app_rls.is_object_hub_allowed('CUSTOMER', customer_id)
  );

-- [2/32] contract_appendices
DROP POLICY IF EXISTS rls_contract_appendices_select ON public.contract_appendices;
CREATE POLICY rls_contract_appendices_select ON public.contract_appendices
  FOR SELECT USING (
    public.auth_nevanta_role() IN ('ACT-01', 'ACT-03', 'ACT-10', 'ACT-11', 'ACT-12', 'ACT-13')
    AND app_rls.is_object_hub_allowed('CUSTOMER', customer_id)
  );

-- [3/32] fee_rules
DROP POLICY IF EXISTS rls_fee_rules_select ON public.fee_rules;
CREATE POLICY rls_fee_rules_select ON public.fee_rules
  FOR SELECT USING (
    public.auth_nevanta_role() IN ('ACT-01', 'ACT-03', 'ACT-10', 'ACT-11', 'ACT-12', 'ACT-13')
    AND app_rls.is_object_hub_allowed('CONTRACT_APPENDIX', appendix_id)
  );

-- [4/32] charges (ACT-06 isolated to PAYABLE_PARTNER only)
DROP POLICY IF EXISTS rls_charges_select ON public.charges;
CREATE POLICY rls_charges_select ON public.charges
  FOR SELECT USING (
    public.is_hub_allowed(hub_id)
    AND (
      public.auth_nevanta_role() IN ('ACT-01', 'ACT-03', 'ACT-10', 'ACT-12', 'ACT-13')
      OR (public.auth_nevanta_role() = 'ACT-06' AND direction = 'PAYABLE_PARTNER')
    )
  );

-- [5/32] charge_documents (inherits charges role + direction + hub filter)
DROP POLICY IF EXISTS rls_charge_documents_select ON public.charge_documents;
CREATE POLICY rls_charge_documents_select ON public.charge_documents
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.charges ch WHERE ch.charge_id = charge_documents.charge_id
    )
  );

-- [6/32] charge_adjustments (inherits charges role + direction + hub filter)
DROP POLICY IF EXISTS rls_charge_adjustments_select ON public.charge_adjustments;
CREATE POLICY rls_charge_adjustments_select ON public.charge_adjustments
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.charges ch WHERE ch.charge_id = charge_adjustments.charge_id
    )
  );

-- [7/32] cost_records
DROP POLICY IF EXISTS rls_cost_records_select ON public.cost_records;
CREATE POLICY rls_cost_records_select ON public.cost_records
  FOR SELECT USING (
    public.auth_nevanta_role() IN ('ACT-01', 'ACT-03', 'ACT-10', 'ACT-12', 'ACT-13')
    AND public.is_hub_allowed(hub_id)
  );

-- [8/32] cost_allocation_rules
DROP POLICY IF EXISTS rls_cost_allocation_rules_select ON public.cost_allocation_rules;
CREATE POLICY rls_cost_allocation_rules_select ON public.cost_allocation_rules
  FOR SELECT USING (
    public.auth_nevanta_role() IN ('ACT-01', 'ACT-03', 'ACT-10', 'ACT-12', 'ACT-13')
    AND (
      CASE
        WHEN hub_id IS NOT NULL THEN public.is_hub_allowed(hub_id)
        WHEN customer_id IS NOT NULL THEN app_rls.is_object_hub_allowed('CUSTOMER', customer_id)
        ELSE 'ALL' = ANY(public.auth_nevanta_hubs())
      END
    )
  );

-- [9/32] cost_allocations
DROP POLICY IF EXISTS rls_cost_allocations_select ON public.cost_allocations;
CREATE POLICY rls_cost_allocations_select ON public.cost_allocations
  FOR SELECT USING (
    public.auth_nevanta_role() IN ('ACT-01', 'ACT-03', 'ACT-10', 'ACT-12', 'ACT-13')
    AND (
      CASE
        WHEN hub_id IS NOT NULL THEN public.is_hub_allowed(hub_id)
        WHEN customer_id IS NOT NULL THEN app_rls.is_object_hub_allowed('CUSTOMER', customer_id)
        ELSE 'ALL' = ANY(public.auth_nevanta_hubs())
      END
    )
  );

-- [10/32] period_snapshots (ACT-17 isolated to QUARTERLY_KPI; global snapshots require ALL scope)
DROP POLICY IF EXISTS rls_period_snapshots_select ON public.period_snapshots;
CREATE POLICY rls_period_snapshots_select ON public.period_snapshots
  FOR SELECT USING (
    app_rls.can_read_snapshot(snapshot_id, NULL)
  );

-- [11/32] snapshot_lines
DROP POLICY IF EXISTS rls_snapshot_lines_select ON public.snapshot_lines;
CREATE POLICY rls_snapshot_lines_select ON public.snapshot_lines
  FOR SELECT USING (
    app_rls.can_read_snapshot(snapshot_id, hub_id)
  );

-- [12/32] snapshot_adjustments
DROP POLICY IF EXISTS rls_snapshot_adjustments_select ON public.snapshot_adjustments;
CREATE POLICY rls_snapshot_adjustments_select ON public.snapshot_adjustments
  FOR SELECT USING (
    app_rls.can_read_snapshot(snapshot_id, NULL)
  );

-- === Group B: VMS Partner Pricing & Fee Attribution Disputes (5 tables) ===

-- [13/32] partner_terms (company-wide partner framework rates)
DROP POLICY IF EXISTS rls_partner_terms_select ON public.partner_terms;
CREATE POLICY rls_partner_terms_select ON public.partner_terms
  FOR SELECT USING (
    public.auth_nevanta_role() IN ('ACT-01', 'ACT-02', 'ACT-03', 'ACT-06', 'ACT-10', 'ACT-12', 'ACT-13')
  );

-- [14/32] source_attributions
DROP POLICY IF EXISTS rls_source_attributions_select ON public.source_attributions;
CREATE POLICY rls_source_attributions_select ON public.source_attributions
  FOR SELECT USING (
    public.auth_nevanta_role() IN ('ACT-01', 'ACT-03', 'ACT-06', 'ACT-10', 'ACT-12', 'ACT-13')
    AND app_rls.is_object_hub_allowed('PERSON', person_id)
  );

-- [15/32] source_disputes
DROP POLICY IF EXISTS rls_source_disputes_select ON public.source_disputes;
CREATE POLICY rls_source_disputes_select ON public.source_disputes
  FOR SELECT USING (
    public.auth_nevanta_role() IN ('ACT-01', 'ACT-03', 'ACT-06', 'ACT-10', 'ACT-12', 'ACT-13')
    AND public.is_hub_allowed(hub_id)
  );

-- [16/32] dispute_claims
DROP POLICY IF EXISTS rls_dispute_claims_select ON public.dispute_claims;
CREATE POLICY rls_dispute_claims_select ON public.dispute_claims
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.source_disputes sd WHERE sd.dispute_id = dispute_claims.dispute_id
    )
  );

-- [17/32] attribution_decisions
DROP POLICY IF EXISTS rls_attribution_decisions_select ON public.attribution_decisions;
CREATE POLICY rls_attribution_decisions_select ON public.attribution_decisions
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.source_disputes sd WHERE sd.dispute_id = attribution_decisions.dispute_id
    )
  );

-- === Group C: Worker Support Isolation & Priority-Ordered Evidences (4 tables) ===

-- [18/32] support_cases
DROP POLICY IF EXISTS rls_support_cases_select ON public.support_cases;
CREATE POLICY rls_support_cases_select ON public.support_cases
  FOR SELECT USING (
    public.is_hub_allowed(hub_id)
    AND (
      public.auth_nevanta_role() IN ('ACT-02', 'ACT-03', 'ACT-05', 'ACT-11', 'ACT-12', 'ACT-13')
      OR (
        public.auth_nevanta_role() = 'ACT-04'
        AND public.has_active_support_exception(case_id)
      )
    )
  );

-- [19/32] case_events
DROP POLICY IF EXISTS rls_case_events_select ON public.case_events;
CREATE POLICY rls_case_events_select ON public.case_events
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.support_cases sc WHERE sc.case_id = case_events.case_id
    )
  );

-- [20/32] evidences (Strict priority-ordered CASE ... ELSE FALSE; SUPPORT_ONLY matches support_cases)
DROP POLICY IF EXISTS rls_evidences_select ON public.evidences;
CREATE POLICY rls_evidences_select ON public.evidences
  FOR SELECT USING (
    app_rls.is_evidence_hub_allowed(person_id, category, object_ref_id)
    AND CASE
      -- Priority 1: RESTRICTED classification or allowed_use
      WHEN allowed_use = 'RESTRICTED' OR classification = 'RESTRICTED' THEN
        public.auth_nevanta_role() IN ('ACT-04', 'ACT-11', 'ACT-12', 'ACT-13')

      -- Priority 2: SUPPORT_ONLY / SUPPORT_COMPLAINT -> identical actor set to support_cases
      WHEN allowed_use = 'SUPPORT_ONLY' OR category = 'SUPPORT_COMPLAINT' THEN
        public.auth_nevanta_role() IN ('ACT-02', 'ACT-03', 'ACT-05', 'ACT-11', 'ACT-12', 'ACT-13')
        OR (
          public.auth_nevanta_role() = 'ACT-04'
          AND (
            public.has_active_support_exception(evidence_id)
            OR (object_ref_id IS NOT NULL AND public.has_active_support_exception(object_ref_id))
          )
        )

      -- Priority 3: VMS source dispute evidence
      WHEN category = 'DISPUTE_PROOF' THEN
        public.auth_nevanta_role() IN ('ACT-01', 'ACT-03', 'ACT-06', 'ACT-10', 'ACT-12', 'ACT-13')

      -- Priority 4: Commercial & cost invoices
      WHEN category IN ('COST_INVOICE', 'COMMERCIAL_DOC', 'INVOICE_DOC') THEN
        public.auth_nevanta_role() IN ('ACT-01', 'ACT-03', 'ACT-10', 'ACT-12', 'ACT-13')

      -- Priority 5: Candidate CV & ID Card (ACT-14 strictly excluded)
      WHEN category IN ('CV', 'ID_CARD') THEN
        public.auth_nevanta_role() IN ('ACT-03', 'ACT-04', 'ACT-11', 'ACT-12', 'ACT-13')

      -- Priority 6: Employment contract (ACT-14 strictly excluded)
      WHEN category = 'EMPLOYMENT_CONTRACT' THEN
        public.auth_nevanta_role() IN ('ACT-02', 'ACT-03', 'ACT-05', 'ACT-11', 'ACT-12', 'ACT-13')

      -- Priority 7: Worker Passport & Job Fit skill certificates
      WHEN allowed_use = 'JOB_FIT_ELIGIBLE' OR category = 'SKILL_CERT' THEN
        public.auth_nevanta_role() IN ('ACT-03', 'ACT-04', 'ACT-06', 'ACT-12', 'ACT-13')

      -- Priority 8: D1 attendance timesheets & Dx milestone confirmations
      WHEN category IN ('D1_TIMESHEET', 'D1_PROOF', 'DX_CONFIRMATION') THEN
        public.auth_nevanta_role() IN ('ACT-01', 'ACT-02', 'ACT-03', 'ACT-04', 'ACT-05', 'ACT-10', 'ACT-12', 'ACT-13')

      -- Fail-closed default for any unknown/unclassified category (e.g. OTHER + UNCLASSIFIED)
      ELSE FALSE
    END
  );

-- [21/32] evidence_links (inherits evidences)
DROP POLICY IF EXISTS rls_evidence_links_select ON public.evidence_links;
CREATE POLICY rls_evidence_links_select ON public.evidence_links
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.evidences e WHERE e.evidence_id = evidence_links.evidence_id
    )
  );

-- === Group D: Customer Contact PII & Candidate Submission Payloads (2 tables) ===

-- [22/32] customer_contacts
DROP POLICY IF EXISTS rls_customer_contacts_select ON public.customer_contacts;
CREATE POLICY rls_customer_contacts_select ON public.customer_contacts
  FOR SELECT USING (
    public.auth_nevanta_role() IN ('ACT-01', 'ACT-02', 'ACT-03', 'ACT-05', 'ACT-10', 'ACT-12', 'ACT-13')
    AND app_rls.is_object_hub_allowed('CUSTOMER', customer_id)
  );

-- [23/32] application_submissions (ACT-14 removed)
DROP POLICY IF EXISTS rls_application_submissions_select ON public.application_submissions;
CREATE POLICY rls_application_submissions_select ON public.application_submissions
  FOR SELECT USING (
    public.auth_nevanta_role() IN ('ACT-02', 'ACT-03', 'ACT-04', 'ACT-05', 'ACT-11', 'ACT-12', 'ACT-13')
    AND app_rls.is_object_hub_allowed('REQUISITION', requisition_id)
  );

-- === Group E: I18 Privacy, Exports, Non-Recursive Approvals, Workspace Docs & Events (9 tables) ===

-- [24/32] consents (ACT-14 removed; hub enforced even when person_id IS NULL)
DROP POLICY IF EXISTS rls_consents_select ON public.consents;
CREATE POLICY rls_consents_select ON public.consents
  FOR SELECT USING (
    public.auth_nevanta_role() IN ('ACT-03', 'ACT-04', 'ACT-11', 'ACT-12', 'ACT-13')
    AND app_rls.is_consent_hub_allowed(consent_id, person_id)
  );

-- [25/32] data_requests
DROP POLICY IF EXISTS rls_data_requests_select ON public.data_requests;
CREATE POLICY rls_data_requests_select ON public.data_requests
  FOR SELECT USING (
    app_rls.is_object_hub_allowed('PERSON', person_id)
    AND (
      recorded_by = public.auth_nevanta_user_id()
      OR public.auth_nevanta_role() IN ('ACT-03', 'ACT-11', 'ACT-12', 'ACT-13', 'ACT-14')
    )
  );

-- [26/32] retention_policies (global legal retention schedule; ACT-15/16 removed)
DROP POLICY IF EXISTS rls_retention_policies_select ON public.retention_policies;
CREATE POLICY rls_retention_policies_select ON public.retention_policies
  FOR SELECT USING (
    public.auth_nevanta_role() IN ('ACT-03', 'ACT-11', 'ACT-12', 'ACT-13', 'ACT-14')
  );

-- [27/32] data_export_requests (enforces hub_scope containment)
DROP POLICY IF EXISTS rls_data_export_requests_select ON public.data_export_requests;
CREATE POLICY rls_data_export_requests_select ON public.data_export_requests
  FOR SELECT USING (
    public.auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED', 'ACT-15', 'ACT-16')
    AND (
      requested_by = public.auth_nevanta_user_id()
      OR (
        public.auth_nevanta_role() IN ('ACT-01', 'ACT-03', 'ACT-10', 'ACT-12', 'ACT-13', 'ACT-14')
        AND app_rls.is_object_hub_allowed('DATA_EXPORT', export_id)
      )
    )
  );

-- [28/32] approvals (one-way app_rls.can_read_approval: creator, approver, role x type x hub)
DROP POLICY IF EXISTS rls_approvals_select ON public.approvals;
CREATE POLICY rls_approvals_select ON public.approvals
  FOR SELECT USING (
    app_rls.can_read_approval(approval_id)
  );

-- [29/32] approval_steps (shares app_rls.can_read_approval -> zero cross-table recursion)
DROP POLICY IF EXISTS rls_approval_steps_select ON public.approval_steps;
CREATE POLICY rls_approval_steps_select ON public.approval_steps
  FOR SELECT USING (
    app_rls.can_read_approval(approval_id)
  );

-- [30/32] workspace_documents (polymorphic Hub + priority-ordered CASE; ACT-14 blocked from CVs/RESTRICTED/finance)
DROP POLICY IF EXISTS rls_workspace_documents_select ON public.workspace_documents;
CREATE POLICY rls_workspace_documents_select ON public.workspace_documents
  FOR SELECT USING (
    app_rls.is_object_hub_allowed(object_type, object_ref_id)
    AND CASE
      WHEN upper(COALESCE(object_type, '')) = 'APPLICATION_SUBMISSION' THEN
        public.auth_nevanta_role() IN ('ACT-04', 'ACT-11', 'ACT-12', 'ACT-13')

      WHEN upper(COALESCE(object_type, '')) IN ('SUPPORT_CASE', 'SUPPORT_SERVICE_COST') THEN
        public.auth_nevanta_role() IN ('ACT-02', 'ACT-03', 'ACT-05', 'ACT-11', 'ACT-12', 'ACT-13')
        OR (
          public.auth_nevanta_role() = 'ACT-04'
          AND public.has_active_support_exception(object_ref_id)
        )

      WHEN classification = 'RESTRICTED' THEN
        public.auth_nevanta_role() IN ('ACT-11', 'ACT-12', 'ACT-13')

      WHEN upper(COALESCE(object_type, '')) IN (
        'CONTRACT_APPENDIX', 'CONTRACT_POLICY', 'FEE_RULE',
        'CHARGE', 'COST_RECORD', 'PERIOD_SNAPSHOT', 'SNAPSHOT_ADJUSTMENT'
      ) THEN
        public.auth_nevanta_role() IN ('ACT-01', 'ACT-03', 'ACT-10', 'ACT-11', 'ACT-12', 'ACT-13')

      WHEN upper(COALESCE(object_type, '')) IN ('SOURCE_DISPUTE', 'ATTRIBUTION_DECISION', 'REFERRAL') THEN
        public.auth_nevanta_role() IN ('ACT-01', 'ACT-03', 'ACT-06', 'ACT-10', 'ACT-12', 'ACT-13')

      WHEN upper(COALESCE(object_type, '')) IN (
        'CUSTOMER', 'REQUISITION', 'JD_VERSION', 'D1_PROPOSAL', 'PLACEMENT', 'CHECKPOINT'
      ) THEN
        public.auth_nevanta_role() IN ('ACT-01', 'ACT-02', 'ACT-03', 'ACT-11', 'ACT-12', 'ACT-13', 'ACT-14')

      ELSE FALSE
    END
  );

-- [31/32] event_inbox (Hub-filtered via payload.hub_id or ALL scope; ACT-15/16 removed)
DROP POLICY IF EXISTS rls_event_inbox_select ON public.event_inbox;
CREATE POLICY rls_event_inbox_select ON public.event_inbox
  FOR SELECT USING (
    public.auth_nevanta_role() IN ('ACT-03', 'ACT-12', 'ACT-13', 'ACT-14')
    AND (
      CASE
        WHEN NULLIF(payload ->> 'hub_id', '') IS NOT NULL THEN
          public.is_hub_allowed(payload ->> 'hub_id')
        ELSE
          'ALL' = ANY(public.auth_nevanta_hubs())
      END
    )
  );

-- [32/32] event_outbox (Segmented by target_system + Hub; ACT-14 blocked from FINANCE_ERP_INT04 & BI_KPI_INT04)
DROP POLICY IF EXISTS rls_event_outbox_select ON public.event_outbox;
CREATE POLICY rls_event_outbox_select ON public.event_outbox
  FOR SELECT USING (
    CASE target_system
      WHEN 'FINANCE_ERP_INT04' THEN
        public.auth_nevanta_role() IN ('ACT-01', 'ACT-10', 'ACT-12', 'ACT-13')
        AND app_rls.is_object_hub_allowed('PERIOD_SNAPSHOT', payload ->> 'snapshot_id')

      WHEN 'BI_KPI_INT04' THEN
        public.auth_nevanta_role() IN ('ACT-03', 'ACT-12', 'ACT-13', 'ACT-17')
        AND app_rls.is_object_hub_allowed('PERIOD_SNAPSHOT', payload ->> 'snapshot_id')

      WHEN 'BACKUP_PURGE_QUEUE' THEN
        public.auth_nevanta_role() IN ('ACT-11', 'ACT-12', 'ACT-13', 'ACT-14')
        AND (
          'ALL' = ANY(public.auth_nevanta_hubs())
          OR app_rls.is_object_hub_allowed('PERSON', payload ->> 'person_id')
        )

      WHEN 'ATS_INT01' THEN
        public.auth_nevanta_role() IN ('ACT-03', 'ACT-04', 'ACT-12', 'ACT-13', 'ACT-14')
        AND app_rls.is_object_hub_allowed('REQUISITION', payload ->> 'requisition_id')

      ELSE FALSE
    END
  );

COMMIT;
