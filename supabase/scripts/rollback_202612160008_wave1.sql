-- ============================================================================
-- ROLLBACK SCRIPT FOR: 202612160008_wave1_sensitive_rls.sql (Wave 1 - 32 Tables)
-- ============================================================================
-- Restores the exact 32 pre-Wave-1 SELECT policies from migration 0006 and
-- drops the private helper schema `app_rls` cleanly without data loss.
-- ============================================================================

BEGIN;

SET search_path TO public, extensions;

-- 1. Restore pre-Wave-1 policies across all 32 tables BEFORE dropping app_rls

-- [1/32] contract_policies
DROP POLICY IF EXISTS rls_contract_policies_select ON public.contract_policies;
CREATE POLICY rls_contract_policies_select ON public.contract_policies
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.customers c WHERE c.customer_id = contract_policies.customer_id AND public.is_hub_allowed(c.hub_id))
  );

-- [2/32] contract_appendices
DROP POLICY IF EXISTS rls_contract_appendices_select ON public.contract_appendices;
CREATE POLICY rls_contract_appendices_select ON public.contract_appendices
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.customers c WHERE c.customer_id = contract_appendices.customer_id AND public.is_hub_allowed(c.hub_id))
  );

-- [3/32] fee_rules
DROP POLICY IF EXISTS rls_fee_rules_select ON public.fee_rules;
CREATE POLICY rls_fee_rules_select ON public.fee_rules
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.contract_appendices ca
      JOIN public.customers c ON c.customer_id = ca.customer_id
      WHERE ca.appendix_id = fee_rules.appendix_id AND public.is_hub_allowed(c.hub_id)
    )
  );

-- [4/32] charges
DROP POLICY IF EXISTS rls_charges_select ON public.charges;
CREATE POLICY rls_charges_select ON public.charges
  FOR SELECT USING (public.is_hub_allowed(hub_id));

-- [5/32] charge_documents
DROP POLICY IF EXISTS rls_charge_documents_select ON public.charge_documents;
CREATE POLICY rls_charge_documents_select ON public.charge_documents
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.charges ch WHERE ch.charge_id = charge_documents.charge_id AND public.is_hub_allowed(ch.hub_id))
  );

-- [6/32] charge_adjustments
DROP POLICY IF EXISTS rls_charge_adjustments_select ON public.charge_adjustments;
CREATE POLICY rls_charge_adjustments_select ON public.charge_adjustments
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.charges ch WHERE ch.charge_id = charge_adjustments.charge_id AND public.is_hub_allowed(ch.hub_id))
  );

-- [7/32] cost_records
DROP POLICY IF EXISTS rls_cost_records_select ON public.cost_records;
CREATE POLICY rls_cost_records_select ON public.cost_records
  FOR SELECT USING (public.is_hub_allowed(hub_id));

-- [8/32] cost_allocation_rules
DROP POLICY IF EXISTS rls_cost_allocation_rules_select ON public.cost_allocation_rules;
CREATE POLICY rls_cost_allocation_rules_select ON public.cost_allocation_rules
  FOR SELECT USING (
    public.auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED')
    AND (hub_id IS NULL OR public.is_hub_allowed(hub_id))
  );

-- [9/32] cost_allocations
DROP POLICY IF EXISTS rls_cost_allocations_select ON public.cost_allocations;
CREATE POLICY rls_cost_allocations_select ON public.cost_allocations
  FOR SELECT USING (
    public.auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED')
    AND (hub_id IS NULL OR public.is_hub_allowed(hub_id))
  );

-- [10/32] period_snapshots
DROP POLICY IF EXISTS rls_period_snapshots_select ON public.period_snapshots;
CREATE POLICY rls_period_snapshots_select ON public.period_snapshots
  FOR SELECT USING (
    public.auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED')
    AND (
      customer_id IS NULL
      OR EXISTS (SELECT 1 FROM public.customers c WHERE c.customer_id = period_snapshots.customer_id AND public.is_hub_allowed(c.hub_id))
    )
  );

-- [11/32] snapshot_lines
DROP POLICY IF EXISTS rls_snapshot_lines_select ON public.snapshot_lines;
CREATE POLICY rls_snapshot_lines_select ON public.snapshot_lines
  FOR SELECT USING (
    public.auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED')
    AND (hub_id IS NULL OR public.is_hub_allowed(hub_id))
  );

-- [12/32] snapshot_adjustments
DROP POLICY IF EXISTS rls_snapshot_adjustments_select ON public.snapshot_adjustments;
CREATE POLICY rls_snapshot_adjustments_select ON public.snapshot_adjustments
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.period_snapshots ps WHERE ps.snapshot_id = snapshot_adjustments.snapshot_id)
  );

-- [13/32] partner_terms
DROP POLICY IF EXISTS rls_partner_terms_select ON public.partner_terms;
CREATE POLICY rls_partner_terms_select ON public.partner_terms
  FOR SELECT USING (public.auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED'));

-- [14/32] source_attributions
DROP POLICY IF EXISTS rls_source_attributions_select ON public.source_attributions;
CREATE POLICY rls_source_attributions_select ON public.source_attributions
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.persons p WHERE p.person_id = source_attributions.person_id AND public.is_hub_allowed(p.hub_id))
  );

-- [15/32] source_disputes
DROP POLICY IF EXISTS rls_source_disputes_select ON public.source_disputes;
CREATE POLICY rls_source_disputes_select ON public.source_disputes
  FOR SELECT USING (public.is_hub_allowed(hub_id));

-- [16/32] dispute_claims
DROP POLICY IF EXISTS rls_dispute_claims_select ON public.dispute_claims;
CREATE POLICY rls_dispute_claims_select ON public.dispute_claims
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.source_disputes sd WHERE sd.dispute_id = dispute_claims.dispute_id AND public.is_hub_allowed(sd.hub_id))
  );

-- [17/32] attribution_decisions
DROP POLICY IF EXISTS rls_attribution_decisions_select ON public.attribution_decisions;
CREATE POLICY rls_attribution_decisions_select ON public.attribution_decisions
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.source_disputes sd WHERE sd.dispute_id = attribution_decisions.dispute_id AND public.is_hub_allowed(sd.hub_id))
  );

-- [18/32] support_cases
DROP POLICY IF EXISTS rls_support_cases_select ON public.support_cases;
CREATE POLICY rls_support_cases_select ON public.support_cases
  FOR SELECT USING (
    public.is_hub_allowed(hub_id)
    AND (
      public.auth_nevanta_role() <> 'ACT-04'
      OR public.has_active_support_exception(case_id)
    )
  );

-- [19/32] case_events
DROP POLICY IF EXISTS rls_case_events_select ON public.case_events;
CREATE POLICY rls_case_events_select ON public.case_events
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.support_cases sc
       WHERE sc.case_id = case_events.case_id
         AND public.is_hub_allowed(sc.hub_id)
         AND (public.auth_nevanta_role() <> 'ACT-04' OR public.has_active_support_exception(sc.case_id))
    )
  );

-- [20/32] evidences
DROP POLICY IF EXISTS rls_evidences_select ON public.evidences;
CREATE POLICY rls_evidences_select ON public.evidences
  FOR SELECT USING (
    public.auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED')
    AND (
      person_id IS NULL
      OR EXISTS (SELECT 1 FROM public.persons p WHERE p.person_id = evidences.person_id AND public.is_hub_allowed(p.hub_id))
    )
    AND (
      allowed_use NOT IN ('SUPPORT_ONLY', 'RESTRICTED')
      OR public.auth_nevanta_role() <> 'ACT-04'
      OR public.has_active_support_exception(evidence_id)
    )
  );

-- [21/32] evidence_links
DROP POLICY IF EXISTS rls_evidence_links_select ON public.evidence_links;
CREATE POLICY rls_evidence_links_select ON public.evidence_links
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.evidences e WHERE e.evidence_id = evidence_links.evidence_id)
  );

-- [22/32] customer_contacts
DROP POLICY IF EXISTS rls_customer_contacts_select ON public.customer_contacts;
CREATE POLICY rls_customer_contacts_select ON public.customer_contacts
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.customers c WHERE c.customer_id = customer_contacts.customer_id AND public.is_hub_allowed(c.hub_id))
  );

-- [23/32] application_submissions
DROP POLICY IF EXISTS rls_application_submissions_select ON public.application_submissions;
CREATE POLICY rls_application_submissions_select ON public.application_submissions
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.requisitions r WHERE r.requisition_id = application_submissions.requisition_id AND public.is_hub_allowed(r.hub_id))
  );

-- [24/32] consents
DROP POLICY IF EXISTS rls_consents_select ON public.consents;
CREATE POLICY rls_consents_select ON public.consents
  FOR SELECT USING (
    public.auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED')
    AND (
      person_id IS NULL
      OR EXISTS (SELECT 1 FROM public.persons p WHERE p.person_id = consents.person_id AND public.is_hub_allowed(p.hub_id))
    )
  );

-- [25/32] data_requests
DROP POLICY IF EXISTS rls_data_requests_select ON public.data_requests;
CREATE POLICY rls_data_requests_select ON public.data_requests
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.persons p WHERE p.person_id = data_requests.person_id AND public.is_hub_allowed(p.hub_id))
  );

-- [26/32] retention_policies
DROP POLICY IF EXISTS rls_retention_policies_select ON public.retention_policies;
CREATE POLICY rls_retention_policies_select ON public.retention_policies
  FOR SELECT USING (public.auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED'));

-- [27/32] data_export_requests
DROP POLICY IF EXISTS rls_data_export_requests_select ON public.data_export_requests;
CREATE POLICY rls_data_export_requests_select ON public.data_export_requests
  FOR SELECT USING (
    public.auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED')
    AND (
      requested_by = public.auth_nevanta_user_id()
      OR public.auth_nevanta_role() IN ('ACT-12', 'ACT-13', 'ACT-14', 'ACT-10', 'ACT-01')
    )
  );

-- [28/32] approvals
DROP POLICY IF EXISTS rls_approvals_select ON public.approvals;
CREATE POLICY rls_approvals_select ON public.approvals
  FOR SELECT USING (public.auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED'));

-- [29/32] approval_steps
DROP POLICY IF EXISTS rls_approval_steps_select ON public.approval_steps;
CREATE POLICY rls_approval_steps_select ON public.approval_steps
  FOR SELECT USING (public.auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED'));

-- [30/32] workspace_documents
DROP POLICY IF EXISTS rls_workspace_documents_select ON public.workspace_documents;
CREATE POLICY rls_workspace_documents_select ON public.workspace_documents
  FOR SELECT USING (public.auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED'));

-- [31/32] event_inbox
DROP POLICY IF EXISTS rls_event_inbox_select ON public.event_inbox;
CREATE POLICY rls_event_inbox_select ON public.event_inbox
  FOR SELECT USING (public.auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED'));

-- [32/32] event_outbox
DROP POLICY IF EXISTS rls_event_outbox_select ON public.event_outbox;
CREATE POLICY rls_event_outbox_select ON public.event_outbox
  FOR SELECT USING (public.auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED'));

-- 2. Drop Wave-1 private helper schema
DROP SCHEMA IF EXISTS app_rls CASCADE;

-- 3. Restore pre-Wave-1 EXECUTE privileges on trigger functions & rls_auto_enable()
--    (matching live production state captured prior to migration 0008)
GRANT EXECUTE ON FUNCTION public.prevent_audit_log_mutation() TO PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fn_enforce_maker_checker() TO PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fn_prevent_locked_snapshot_mutation() TO PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fn_prevent_locked_snapshot_lines_mutation() TO PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fn_applications_guard_and_sync() TO authenticated;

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
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.rls_auto_enable() TO PUBLIC, anon, authenticated';
  END IF;
END $$;

COMMIT;
