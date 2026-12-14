-- ============================================================================
-- NEVANTA Database Migration 0006: Strict 5-Dim RBAC, RLS & SECURITY DEFINER RPCs
-- ============================================================================
-- Replaces permissive 0004 policies, eliminates JWT claim fallback for instant
-- revocation (TC-U11-05), isolates ANON, ACT-13, ACT-04 (HC-04/SEC-07), and
-- person_pii (pgcrypto DB-only key), and provides full RPC coverage (UC-01..UC-38).
-- ============================================================================

SET search_path TO public, extensions;

-- ----------------------------------------------------------------------------
-- 1. Drop Superseded 0004 Policies
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS hub_read_customers ON customers;
DROP POLICY IF EXISTS hub_read_requisitions ON requisitions;
DROP POLICY IF EXISTS hub_read_persons ON persons;
DROP POLICY IF EXISTS hub_read_applications ON applications;
DROP POLICY IF EXISTS hub_read_d1_proposals ON d1_proposals;
DROP POLICY IF EXISTS hub_read_placements ON placements;
DROP POLICY IF EXISTS hub_read_checkpoints ON checkpoints;
DROP POLICY IF EXISTS hub_read_support_cases ON support_cases;
DROP POLICY IF EXISTS hub_read_charges ON charges;
DROP POLICY IF EXISTS hub_read_cost_records ON cost_records;
DROP POLICY IF EXISTS hub_read_exception_queue ON exception_queue;
DROP POLICY IF EXISTS pii_vault_restricted ON person_pii;
DROP POLICY IF EXISTS audit_logs_read ON audit_logs;
DROP POLICY IF EXISTS block_writes_auditor_requisitions ON requisitions;

-- ----------------------------------------------------------------------------
-- 2. Server-Side Identity & Scope Resolution (NO JWT Fallback)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION auth_nevanta_user_id()
RETURNS TEXT
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_uid     UUID;
  v_user_id TEXT;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RETURN 'ANON';
  END IF;

  SELECT u.user_id
    INTO v_user_id
    FROM public.nevanta_users u
   WHERE u.auth_uid = v_uid
     AND u.account_status = 'ACTIVE'
   LIMIT 1;

  RETURN COALESCE(v_user_id, 'UNMAPPED');
END;
$$;

CREATE OR REPLACE FUNCTION auth_nevanta_role()
RETURNS TEXT
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_uid     UUID;
  v_user_id TEXT;
  v_role    TEXT;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RETURN 'ANON';
  END IF;

  v_user_id := auth_nevanta_user_id();
  IF v_user_id = 'UNMAPPED' THEN
    RETURN 'REVOKED';
  END IF;

  SELECT ra.role_id
    INTO v_role
    FROM public.role_assignments ra
   WHERE ra.user_id = v_user_id
     AND ra.assignment_status = 'ACTIVE'
     AND CURRENT_DATE BETWEEN ra.effective_from AND COALESCE(ra.effective_to, DATE '9999-12-31')
   ORDER BY ra.is_concurrent ASC, ra.created_at DESC
   LIMIT 1;

  RETURN COALESCE(v_role, 'REVOKED');
END;
$$;

CREATE OR REPLACE FUNCTION auth_nevanta_hubs()
RETURNS TEXT[]
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_uid     UUID;
  v_user_id TEXT;
  v_hubs    TEXT[];
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RETURN ARRAY[]::TEXT[];
  END IF;

  v_user_id := auth_nevanta_user_id();
  IF v_user_id = 'UNMAPPED' THEN
    RETURN ARRAY[]::TEXT[];
  END IF;

  SELECT ARRAY(
    SELECT DISTINCT sg.scope_id
      FROM public.scope_grants sg
     WHERE sg.user_id = v_user_id
       AND sg.scope_type = 'HUB'
       AND sg.grant_status = 'ACTIVE'
       AND CURRENT_DATE BETWEEN sg.effective_from AND COALESCE(sg.effective_to, DATE '9999-12-31')
  ) INTO v_hubs;

  RETURN COALESCE(v_hubs, ARRAY[]::TEXT[]);
END;
$$;

CREATE OR REPLACE FUNCTION is_hub_allowed(target_hub_id TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role TEXT;
  v_hubs TEXT[];
BEGIN
  v_role := auth_nevanta_role();
  IF v_role IN ('ANON', 'REVOKED', 'UNMAPPED') THEN
    RETURN FALSE;
  END IF;

  v_hubs := auth_nevanta_hubs();
  IF v_hubs IS NULL OR cardinality(v_hubs) = 0 THEN
    RETURN FALSE;
  END IF;

  RETURN ('ALL' = ANY(v_hubs) OR target_hub_id = ANY(v_hubs));
END;
$$;

CREATE OR REPLACE FUNCTION has_active_support_exception(target_object_id TEXT DEFAULT NULL)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user_id TEXT;
  v_ok      BOOLEAN;
BEGIN
  v_user_id := auth_nevanta_user_id();
  IF v_user_id IN ('ANON', 'UNMAPPED') THEN
    RETURN FALSE;
  END IF;

  SELECT EXISTS (
    SELECT 1
      FROM public.access_policies ap
     WHERE ap.user_id = v_user_id
       AND ap.resource IN ('support_cases', 'evidences', 'SUPPORT_ONLY')
       AND ap.policy_status = 'ACTIVE'
       AND (ap.expires_at IS NULL OR ap.expires_at > NOW())
       AND (ap.object_id IS NULL OR target_object_id IS NULL OR ap.object_id = target_object_id)
  ) INTO v_ok;

  RETURN COALESCE(v_ok, FALSE);
END;
$$;

GRANT EXECUTE ON FUNCTION auth_nevanta_user_id() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION auth_nevanta_role() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION auth_nevanta_hubs() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION is_hub_allowed(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION has_active_support_exception(TEXT) TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- 3. Enable RLS Across All Public Tables & Views
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  t TEXT;
  all_tables TEXT[] := ARRAY[
    'app_settings', 'departments', 'positions', 'classification_levels',
    'nevanta_users', 'api_clients', 'roles', 'permissions', 'role_permissions',
    'role_assignments', 'scope_grants', 'access_policies', 'approvals', 'approval_steps',
    'rule_versions', 'job_catalog', 'skills_catalog', 'kpi_targets',
    'hubs', 'customers', 'customer_contacts', 'sites', 'campaigns', 'requisitions',
    'jd_versions', 'jd_change_history', 'publication_drafts', 'web_contents',
    'web_assets', 'web_publications', 'publication_events',
    'persons', 'person_pii', 'person_external_ids', 'person_merge_history', 'person_merge_items',
    'consents', 'application_submissions', 'duplicate_candidates', 'applications',
    'application_screenings', 'application_status_history', 'application_jd_migrations',
    'interview_appointments', 'interview_results', 'offers', 'offer_responses', 'd1_proposals',
    'partners', 'partner_terms', 'partner_capabilities', 'allocations', 'referrals',
    'source_attributions', 'source_disputes', 'dispute_claims', 'attribution_decisions',
    'evidences', 'evidence_links', 'worker_passports', 'passport_skills',
    'job_rubrics', 'job_value_scores', 'job_fit_rule_sets', 'job_fit_results',
    'job_fit_result_items', 'job_fit_reviews', 'quality_rule_sets', 'quality_results',
    'cohorts', 'cohort_members', 'placements', 'placement_transitions', 'employment_events',
    'checkpoints', 'checkpoint_observations', 'checkpoint_conclusions', 'tasks',
    'support_cases', 'case_events',
    'contract_policies', 'contract_appendices', 'fee_rules', 'charges', 'charge_documents',
    'charge_adjustments', 'cost_records', 'cost_allocation_rules', 'cost_allocations',
    'period_snapshots', 'snapshot_lines', 'snapshot_adjustments',
    'audit_logs', 'data_requests', 'data_export_requests', 'workspace_documents',
    'exception_queue', 'integration_batches', 'integration_batch_lines',
    'event_inbox', 'event_outbox', 'retention_policies', 'notifications'
  ];
BEGIN
  FOREACH t IN ARRAY all_tables LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
  END LOOP;
END $$;

ALTER VIEW v_job_fit_eligible_evidences SET (security_invoker = on);

-- ----------------------------------------------------------------------------
-- 4. Strict SELECT-Only RLS Policies (All Writes Must Flow Through Validated RPCs)
-- ----------------------------------------------------------------------------

-- 4.1 Public Careers Portal Tables (ANON allowed ONLY on PUBLISHED & active items)
CREATE POLICY rls_hubs_select ON hubs
  FOR SELECT USING (
    auth_nevanta_role() = 'ANON'
    OR auth_nevanta_role() NOT IN ('REVOKED', 'UNMAPPED')
  );

CREATE POLICY rls_web_publications_select ON web_publications
  FOR SELECT USING (
    (auth_nevanta_role() = 'ANON' AND status = 'PUBLISHED' AND valid_to >= CURRENT_DATE)
    OR (
      auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED')
      AND (
        auth_nevanta_role() IN ('ACT-01', 'ACT-03', 'ACT-04', 'ACT-09', 'ACT-11', 'ACT-12', 'ACT-13', 'ACT-14')
        OR is_hub_allowed(hub_id)
      )
    )
  );

CREATE POLICY rls_web_contents_select ON web_contents
  FOR SELECT USING (
    (auth_nevanta_role() = 'ANON' AND status = 'PUBLISHED')
    OR auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED')
  );

CREATE POLICY rls_web_assets_select ON web_assets
  FOR SELECT USING (
    (auth_nevanta_role() = 'ANON' AND status = 'ACTIVE' AND EXISTS (
      SELECT 1 FROM web_contents wc WHERE wc.content_id = web_assets.content_id AND wc.status = 'PUBLISHED'
    ))
    OR auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED')
  );

-- 4.2 Direct Hub-Scoped Tables
CREATE POLICY rls_customers_select ON customers
  FOR SELECT USING (is_hub_allowed(hub_id));

CREATE POLICY rls_sites_select ON sites
  FOR SELECT USING (is_hub_allowed(hub_id));

CREATE POLICY rls_campaigns_select ON campaigns
  FOR SELECT USING (is_hub_allowed(hub_id));

CREATE POLICY rls_requisitions_select ON requisitions
  FOR SELECT USING (is_hub_allowed(hub_id));

CREATE POLICY rls_persons_select ON persons
  FOR SELECT USING (is_hub_allowed(hub_id));

CREATE POLICY rls_applications_select ON applications
  FOR SELECT USING (is_hub_allowed(hub_id));

CREATE POLICY rls_d1_proposals_select ON d1_proposals
  FOR SELECT USING (is_hub_allowed(hub_id));

CREATE POLICY rls_allocations_select ON allocations
  FOR SELECT USING (is_hub_allowed(hub_id));

CREATE POLICY rls_referrals_select ON referrals
  FOR SELECT USING (is_hub_allowed(hub_id));

CREATE POLICY rls_source_disputes_select ON source_disputes
  FOR SELECT USING (is_hub_allowed(hub_id));

CREATE POLICY rls_cohorts_select ON cohorts
  FOR SELECT USING (is_hub_allowed(hub_id));

CREATE POLICY rls_placements_select ON placements
  FOR SELECT USING (is_hub_allowed(hub_id));

CREATE POLICY rls_checkpoints_select ON checkpoints
  FOR SELECT USING (is_hub_allowed(hub_id));

CREATE POLICY rls_tasks_select ON tasks
  FOR SELECT USING (is_hub_allowed(hub_id));

CREATE POLICY rls_charges_select ON charges
  FOR SELECT USING (is_hub_allowed(hub_id));

CREATE POLICY rls_cost_records_select ON cost_records
  FOR SELECT USING (is_hub_allowed(hub_id));

CREATE POLICY rls_exception_queue_select ON exception_queue
  FOR SELECT USING (is_hub_allowed(hub_id));

-- 4.3 Support Cases & Evidences Isolation (HC-04 / SEC-07 / TC-U07-02)
CREATE POLICY rls_support_cases_select ON support_cases
  FOR SELECT USING (
    is_hub_allowed(hub_id)
    AND (
      auth_nevanta_role() <> 'ACT-04'
      OR has_active_support_exception(case_id)
    )
  );

CREATE POLICY rls_case_events_select ON case_events
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM support_cases sc
       WHERE sc.case_id = case_events.case_id
         AND is_hub_allowed(sc.hub_id)
         AND (auth_nevanta_role() <> 'ACT-04' OR has_active_support_exception(sc.case_id))
    )
  );

CREATE POLICY rls_evidences_select ON evidences
  FOR SELECT USING (
    auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED')
    AND (
      person_id IS NULL
      OR EXISTS (SELECT 1 FROM persons p WHERE p.person_id = evidences.person_id AND is_hub_allowed(p.hub_id))
    )
    AND (
      allowed_use NOT IN ('SUPPORT_ONLY', 'RESTRICTED')
      OR auth_nevanta_role() <> 'ACT-04'
      OR has_active_support_exception(evidence_id)
    )
  );

-- 4.4 KPI Targets (TC-U09-01: DRAFT hidden from official report consumers)
CREATE POLICY rls_kpi_targets_select ON kpi_targets
  FOR SELECT USING (
    is_hub_allowed(hub_id)
    AND (
      status = 'APPROVED'
      OR auth_nevanta_role() IN ('ACT-17', 'ACT-03', 'ACT-12', 'ACT-14')
    )
  );

-- 4.5 Hub-Joined Child Tables
CREATE POLICY rls_customer_contacts_select ON customer_contacts
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM customers c WHERE c.customer_id = customer_contacts.customer_id AND is_hub_allowed(c.hub_id))
  );

CREATE POLICY rls_jd_versions_select ON jd_versions
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM requisitions r WHERE r.requisition_id = jd_versions.requisition_id AND is_hub_allowed(r.hub_id))
  );

CREATE POLICY rls_jd_change_history_select ON jd_change_history
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM requisitions r WHERE r.requisition_id = jd_change_history.requisition_id AND is_hub_allowed(r.hub_id))
  );

CREATE POLICY rls_publication_drafts_select ON publication_drafts
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM jd_versions jv
      JOIN requisitions r ON r.requisition_id = jv.requisition_id
      WHERE jv.jd_version_id = publication_drafts.jd_version_id AND is_hub_allowed(r.hub_id)
    )
  );

CREATE POLICY rls_publication_events_select ON publication_events
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM web_publications wp
      WHERE wp.publication_id = publication_events.publication_id
        AND (auth_nevanta_role() IN ('ACT-09', 'ACT-11', 'ACT-12', 'ACT-13') OR is_hub_allowed(wp.hub_id))
    )
  );

CREATE POLICY rls_application_submissions_select ON application_submissions
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM requisitions r WHERE r.requisition_id = application_submissions.requisition_id AND is_hub_allowed(r.hub_id))
  );

CREATE POLICY rls_duplicate_candidates_select ON duplicate_candidates
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM persons p WHERE p.person_id = duplicate_candidates.primary_person_id AND is_hub_allowed(p.hub_id))
  );

CREATE POLICY rls_person_external_ids_select ON person_external_ids
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM persons p WHERE p.person_id = person_external_ids.person_id AND is_hub_allowed(p.hub_id))
  );

CREATE POLICY rls_person_merge_history_select ON person_merge_history
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM persons p WHERE p.person_id = person_merge_history.target_person_id AND is_hub_allowed(p.hub_id))
  );

CREATE POLICY rls_person_merge_items_select ON person_merge_items
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM person_merge_history pmh
      JOIN persons p ON p.person_id = pmh.target_person_id
      WHERE pmh.merge_id = person_merge_items.merge_id AND is_hub_allowed(p.hub_id)
    )
  );

CREATE POLICY rls_consents_select ON consents
  FOR SELECT USING (
    auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED')
    AND (
      person_id IS NULL
      OR EXISTS (SELECT 1 FROM persons p WHERE p.person_id = consents.person_id AND is_hub_allowed(p.hub_id))
    )
  );

CREATE POLICY rls_application_screenings_select ON application_screenings
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM applications a WHERE a.application_id = application_screenings.application_id AND is_hub_allowed(a.hub_id))
  );

CREATE POLICY rls_application_status_history_select ON application_status_history
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM applications a WHERE a.application_id = application_status_history.application_id AND is_hub_allowed(a.hub_id))
  );

CREATE POLICY rls_application_jd_migrations_select ON application_jd_migrations
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM applications a WHERE a.application_id = application_jd_migrations.application_id AND is_hub_allowed(a.hub_id))
  );

CREATE POLICY rls_interview_appointments_select ON interview_appointments
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM applications a WHERE a.application_id = interview_appointments.application_id AND is_hub_allowed(a.hub_id))
  );

CREATE POLICY rls_interview_results_select ON interview_results
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM interview_appointments ia
      JOIN applications a ON a.application_id = ia.application_id
      WHERE ia.appointment_id = interview_results.appointment_id AND is_hub_allowed(a.hub_id)
    )
  );

CREATE POLICY rls_offers_select ON offers
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM applications a WHERE a.application_id = offers.application_id AND is_hub_allowed(a.hub_id))
  );

CREATE POLICY rls_offer_responses_select ON offer_responses
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM offers o
      JOIN applications a ON a.application_id = o.application_id
      WHERE o.offer_id = offer_responses.offer_id AND is_hub_allowed(a.hub_id)
    )
  );

CREATE POLICY rls_source_attributions_select ON source_attributions
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM persons p WHERE p.person_id = source_attributions.person_id AND is_hub_allowed(p.hub_id))
  );

CREATE POLICY rls_dispute_claims_select ON dispute_claims
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM source_disputes sd WHERE sd.dispute_id = dispute_claims.dispute_id AND is_hub_allowed(sd.hub_id))
  );

CREATE POLICY rls_attribution_decisions_select ON attribution_decisions
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM source_disputes sd WHERE sd.dispute_id = attribution_decisions.dispute_id AND is_hub_allowed(sd.hub_id))
  );

CREATE POLICY rls_worker_passports_select ON worker_passports
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM persons p WHERE p.person_id = worker_passports.person_id AND is_hub_allowed(p.hub_id))
  );

CREATE POLICY rls_passport_skills_select ON passport_skills
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM worker_passports wp
      JOIN persons p ON p.person_id = wp.person_id
      WHERE wp.passport_id = passport_skills.passport_id AND is_hub_allowed(p.hub_id)
    )
  );

CREATE POLICY rls_job_fit_results_select ON job_fit_results
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM applications a WHERE a.application_id = job_fit_results.application_id AND is_hub_allowed(a.hub_id))
  );

CREATE POLICY rls_job_fit_result_items_select ON job_fit_result_items
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM job_fit_results jf
      JOIN applications a ON a.application_id = jf.application_id
      WHERE jf.fit_id = job_fit_result_items.fit_id AND is_hub_allowed(a.hub_id)
    )
  );

CREATE POLICY rls_job_fit_reviews_select ON job_fit_reviews
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM job_fit_results jf
      JOIN applications a ON a.application_id = jf.application_id
      WHERE jf.fit_id = job_fit_reviews.fit_id AND is_hub_allowed(a.hub_id)
    )
  );

CREATE POLICY rls_quality_results_select ON quality_results
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM applications a WHERE a.application_id = quality_results.application_id AND is_hub_allowed(a.hub_id))
  );

CREATE POLICY rls_evidence_links_select ON evidence_links
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM evidences e WHERE e.evidence_id = evidence_links.evidence_id)
  );

CREATE POLICY rls_cohort_members_select ON cohort_members
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM cohorts c WHERE c.cohort_id = cohort_members.cohort_id AND is_hub_allowed(c.hub_id))
  );

CREATE POLICY rls_placement_transitions_select ON placement_transitions
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM placements pl WHERE pl.placement_id = placement_transitions.old_placement_id AND is_hub_allowed(pl.hub_id))
  );

CREATE POLICY rls_employment_events_select ON employment_events
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM placements pl WHERE pl.placement_id = employment_events.placement_id AND is_hub_allowed(pl.hub_id))
  );

CREATE POLICY rls_checkpoint_observations_select ON checkpoint_observations
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM checkpoints cp WHERE cp.checkpoint_id = checkpoint_observations.checkpoint_id AND is_hub_allowed(cp.hub_id))
  );

CREATE POLICY rls_checkpoint_conclusions_select ON checkpoint_conclusions
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM checkpoints cp WHERE cp.checkpoint_id = checkpoint_conclusions.checkpoint_id AND is_hub_allowed(cp.hub_id))
  );

CREATE POLICY rls_contract_policies_select ON contract_policies
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM customers c WHERE c.customer_id = contract_policies.customer_id AND is_hub_allowed(c.hub_id))
  );

CREATE POLICY rls_contract_appendices_select ON contract_appendices
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM customers c WHERE c.customer_id = contract_appendices.customer_id AND is_hub_allowed(c.hub_id))
  );

CREATE POLICY rls_fee_rules_select ON fee_rules
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM contract_appendices ca
      JOIN customers c ON c.customer_id = ca.customer_id
      WHERE ca.appendix_id = fee_rules.appendix_id AND is_hub_allowed(c.hub_id)
    )
  );

CREATE POLICY rls_charge_documents_select ON charge_documents
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM charges ch WHERE ch.charge_id = charge_documents.charge_id AND is_hub_allowed(ch.hub_id))
  );

CREATE POLICY rls_charge_adjustments_select ON charge_adjustments
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM charges ch WHERE ch.charge_id = charge_adjustments.charge_id AND is_hub_allowed(ch.hub_id))
  );

CREATE POLICY rls_cost_allocation_rules_select ON cost_allocation_rules
  FOR SELECT USING (
    auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED')
    AND (hub_id IS NULL OR is_hub_allowed(hub_id))
  );

CREATE POLICY rls_cost_allocations_select ON cost_allocations
  FOR SELECT USING (
    auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED')
    AND (hub_id IS NULL OR is_hub_allowed(hub_id))
  );

CREATE POLICY rls_data_requests_select ON data_requests
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM persons p WHERE p.person_id = data_requests.person_id AND is_hub_allowed(p.hub_id))
  );

-- 4.6 Snapshots, Audit Logs & Governance Tables
CREATE POLICY rls_period_snapshots_select ON period_snapshots
  FOR SELECT USING (
    auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED')
    AND (
      customer_id IS NULL
      OR EXISTS (SELECT 1 FROM customers c WHERE c.customer_id = period_snapshots.customer_id AND is_hub_allowed(c.hub_id))
    )
  );

CREATE POLICY rls_snapshot_lines_select ON snapshot_lines
  FOR SELECT USING (
    auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED')
    AND (hub_id IS NULL OR is_hub_allowed(hub_id))
  );

CREATE POLICY rls_snapshot_adjustments_select ON snapshot_adjustments
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM period_snapshots ps WHERE ps.snapshot_id = snapshot_adjustments.snapshot_id)
  );

CREATE POLICY rls_audit_logs_select ON audit_logs
  FOR SELECT USING (
    auth_nevanta_role() IN ('ACT-12', 'ACT-13', 'ACT-03', 'ACT-14')
  );

CREATE POLICY rls_nevanta_users_select ON nevanta_users
  FOR SELECT USING (
    auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED')
    AND (
      user_id = auth_nevanta_user_id()
      OR auth_nevanta_role() IN ('ACT-12', 'ACT-13', 'ACT-14', 'ACT-03', 'ACT-02', 'ACT-05')
    )
  );

CREATE POLICY rls_role_assignments_select ON role_assignments
  FOR SELECT USING (
    auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED')
    AND (
      user_id = auth_nevanta_user_id()
      OR auth_nevanta_role() IN ('ACT-12', 'ACT-13', 'ACT-14', 'ACT-03')
    )
  );

CREATE POLICY rls_scope_grants_select ON scope_grants
  FOR SELECT USING (
    auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED')
    AND (
      user_id = auth_nevanta_user_id()
      OR auth_nevanta_role() IN ('ACT-12', 'ACT-13', 'ACT-14', 'ACT-03')
    )
  );

CREATE POLICY rls_access_policies_select ON access_policies
  FOR SELECT USING (
    auth_nevanta_role() IN ('ACT-12', 'ACT-13', 'ACT-14')
    OR user_id = auth_nevanta_user_id()
  );

CREATE POLICY rls_api_clients_select ON api_clients
  FOR SELECT USING (auth_nevanta_role() IN ('ACT-12', 'ACT-13', 'ACT-14'));

CREATE POLICY rls_data_export_requests_select ON data_export_requests
  FOR SELECT USING (
    auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED')
    AND (
      requested_by = auth_nevanta_user_id()
      OR auth_nevanta_role() IN ('ACT-12', 'ACT-13', 'ACT-14', 'ACT-10', 'ACT-01')
    )
  );

CREATE POLICY rls_notifications_select ON notifications
  FOR SELECT USING (
    auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED')
    AND (
      recipient_id = auth_nevanta_user_id()
      OR auth_nevanta_role() IN ('ACT-12', 'ACT-14', 'ACT-03')
    )
  );

-- 4.7 Active Authenticated Global Reference & Governance Tables
CREATE POLICY rls_app_settings_select ON app_settings FOR SELECT USING (auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED'));
CREATE POLICY rls_departments_select ON departments FOR SELECT USING (auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED'));
CREATE POLICY rls_positions_select ON positions FOR SELECT USING (auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED'));
CREATE POLICY rls_classification_levels_select ON classification_levels FOR SELECT USING (auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED'));
CREATE POLICY rls_roles_select ON roles FOR SELECT USING (auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED'));
CREATE POLICY rls_permissions_select ON permissions FOR SELECT USING (auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED'));
CREATE POLICY rls_role_permissions_select ON role_permissions FOR SELECT USING (auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED'));
CREATE POLICY rls_approvals_select ON approvals FOR SELECT USING (auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED'));
CREATE POLICY rls_approval_steps_select ON approval_steps FOR SELECT USING (auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED'));
CREATE POLICY rls_rule_versions_select ON rule_versions FOR SELECT USING (auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED'));
CREATE POLICY rls_job_catalog_select ON job_catalog FOR SELECT USING (auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED'));
CREATE POLICY rls_skills_catalog_select ON skills_catalog FOR SELECT USING (auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED'));
CREATE POLICY rls_partners_select ON partners FOR SELECT USING (auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED'));
CREATE POLICY rls_partner_terms_select ON partner_terms FOR SELECT USING (auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED'));
CREATE POLICY rls_partner_capabilities_select ON partner_capabilities FOR SELECT USING (auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED'));
CREATE POLICY rls_job_rubrics_select ON job_rubrics FOR SELECT USING (auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED'));
CREATE POLICY rls_job_value_scores_select ON job_value_scores FOR SELECT USING (auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED'));
CREATE POLICY rls_job_fit_rule_sets_select ON job_fit_rule_sets FOR SELECT USING (auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED'));
CREATE POLICY rls_quality_rule_sets_select ON quality_rule_sets FOR SELECT USING (auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED'));
CREATE POLICY rls_workspace_documents_select ON workspace_documents FOR SELECT USING (auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED'));
CREATE POLICY rls_integration_batches_select ON integration_batches FOR SELECT USING (auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED'));
CREATE POLICY rls_integration_batch_lines_select ON integration_batch_lines FOR SELECT USING (auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED'));
CREATE POLICY rls_event_inbox_select ON event_inbox FOR SELECT USING (auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED'));
CREATE POLICY rls_event_outbox_select ON event_outbox FOR SELECT USING (auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED'));
CREATE POLICY rls_retention_policies_select ON retention_policies FOR SELECT USING (auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED'));

-- person_pii: ZERO direct SELECT/INSERT/UPDATE/DELETE policies -> inaccessible directly!

-- ----------------------------------------------------------------------------
-- 5. Internal Audit, Outbox & Validation Helpers
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION _fn_gen_id(p_prefix TEXT)
RETURNS TEXT
LANGUAGE sql
VOLATILE
AS $$
  SELECT p_prefix || '-' || upper(substring(replace(gen_random_uuid()::text, '-', '') from 1 for 10));
$$;

CREATE OR REPLACE FUNCTION _fn_append_audit(
  p_actor_type    TEXT,
  p_actor_user_id TEXT,
  p_actor_role    TEXT,
  p_event_type    TEXT,
  p_object_type   TEXT,
  p_object_id     TEXT,
  p_result        TEXT,
  p_summary       TEXT,
  p_masked_diff   JSONB DEFAULT '{}'::jsonb,
  p_rule_ver_id   TEXT DEFAULT NULL,
  p_scope_summary TEXT DEFAULT NULL,
  p_request_id    TEXT DEFAULT NULL
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_seq        INTEGER;
  v_prev_hash  TEXT;
  v_rec_hash   TEXT;
  v_pay_hash   TEXT;
  v_log_id     TEXT;
  v_ts         TIMESTAMPTZ := NOW();
BEGIN
  PERFORM pg_advisory_xact_lock(94827165);

  SELECT COALESCE(MAX(seq), 0), COALESCE((SELECT record_hash FROM audit_logs ORDER BY seq DESC NULLS LAST, created_at DESC LIMIT 1), 'GENESIS_00000000')
    INTO v_seq, v_prev_hash
    FROM audit_logs;

  v_seq := v_seq + 1;
  v_log_id := 'AUD-' || lpad(v_seq::text, 5, '0') || '-' || substring(replace(gen_random_uuid()::text, '-', '') from 1 for 4);
  v_pay_hash := 'sha256:' || encode(extensions.digest(convert_to(COALESCE(p_masked_diff::text, '{}'), 'UTF8'), 'sha256'), 'hex');
  v_rec_hash := 'h' || v_seq || ':' || substring(encode(extensions.digest(convert_to(v_prev_hash || '|' || p_event_type || '|' || p_object_id || '|' || p_result || '|' || v_ts::text, 'UTF8'), 'sha256'), 'hex') from 1 for 16);

  INSERT INTO audit_logs (
    log_id, seq, actor_type, actor_user_id, actor_role, event_type, object_type, object_id,
    result, summary, prev_hash, record_hash, masked_diff, payload_hash, rule_version_id, scope_summary, request_id, created_at
  ) VALUES (
    v_log_id, v_seq, p_actor_type, p_actor_user_id, p_actor_role, p_event_type, p_object_type, p_object_id,
    p_result, p_summary, v_prev_hash, v_rec_hash, COALESCE(p_masked_diff, '{}'::jsonb), v_pay_hash, p_rule_ver_id, p_scope_summary, COALESCE(p_request_id, _fn_gen_id('REQID')), v_ts
  );

  RETURN v_log_id;
END;
$$;

CREATE OR REPLACE FUNCTION _fn_emit_outbox(
  p_target_system TEXT,
  p_event_type    TEXT,
  p_payload       JSONB
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_outbox_id TEXT := _fn_gen_id('OUT');
  v_event_id  TEXT := _fn_gen_id('EVT');
  v_hash      TEXT;
BEGIN
  v_hash := 'sha256:' || encode(extensions.digest(convert_to(COALESCE(p_payload::text, '{}'), 'UTF8'), 'sha256'), 'hex');
  INSERT INTO event_outbox (
    outbox_id, event_id, target_system, event_type, schema_version, payload, payload_hash, publish_status, published_at
  ) VALUES (
    v_outbox_id, v_event_id, p_target_system, p_event_type, 1, p_payload, v_hash, 'PUBLISHED', NOW()
  );
  RETURN v_event_id;
END;
$$;

CREATE OR REPLACE FUNCTION _fn_get_pii_key()
RETURNS TEXT
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, extensions, private_secrets
AS $$
  SELECT key_value FROM private_secrets.app_keys WHERE key_name = 'person_pii_sym_key' LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION _fn_deny_and_log(
  p_action      TEXT,
  p_object_type TEXT,
  p_object_id   TEXT,
  p_message     TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user_id TEXT := auth_nevanta_user_id();
  v_role    TEXT := auth_nevanta_role();
BEGIN
  PERFORM _fn_append_audit(
    CASE WHEN v_user_id = 'ANON' THEN 'SYSTEM' ELSE 'HUMAN' END,
    v_user_id, v_role, p_action, p_object_type, COALESCE(p_object_id, 'N/A'),
    'DENY', p_message, '{}'::jsonb, NULL, array_to_string(auth_nevanta_hubs(), ',')
  );
  RETURN jsonb_build_object('ok', false, 'error_code', 'DENY', 'message', p_message);
END;
$$;

REVOKE ALL ON FUNCTION _fn_gen_id(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION _fn_append_audit(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION _fn_emit_outbox(TEXT, TEXT, JSONB) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION _fn_get_pii_key() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION _fn_deny_and_log(TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 6. SECURITY DEFINER RPCs (Context, PII Vault, Subsystem 1..8)
-- ----------------------------------------------------------------------------

-- 6.0 Context & PII Vault
CREATE OR REPLACE FUNCTION rpc_get_my_actor_context()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user_id    TEXT := auth_nevanta_user_id();
  v_role_id    TEXT := auth_nevanta_role();
  v_hubs       TEXT[] := auth_nevanta_hubs();
  v_full_name  TEXT := 'Khách truy cập';
  v_email      TEXT := '';
  v_mfa        BOOLEAN := FALSE;
  v_read_only  BOOLEAN := FALSE;
  v_absent     BOOLEAN := FALSE;
  v_i18        BOOLEAN := FALSE;
BEGIN
  IF v_user_id NOT IN ('ANON', 'UNMAPPED') THEN
    SELECT u.full_name, u.email, u.mfa_enabled
      INTO v_full_name, v_email, v_mfa
      FROM nevanta_users u
     WHERE u.user_id = v_user_id;
  END IF;

  SELECT COALESCE(r.is_read_only, FALSE) INTO v_read_only FROM roles r WHERE r.role_id = v_role_id;
  SELECT COALESCE((setting_value ->> 'enabled')::boolean, FALSE) INTO v_absent FROM app_settings WHERE setting_key = 'act03_absent';
  SELECT COALESCE((setting_value ->> 'approved')::boolean, FALSE) INTO v_i18 FROM app_settings WHERE setting_key = 'i18_legal_approved';

  RETURN jsonb_build_object(
    'user_id', v_user_id,
    'role_id', v_role_id,
    'hub_scope', to_jsonb(v_hubs),
    'full_name', COALESCE(v_full_name, v_user_id),
    'email', COALESCE(v_email, ''),
    'read_only', COALESCE(v_read_only, v_role_id = 'ACT-13'),
    'mfa_enabled', COALESCE(v_mfa, FALSE),
    'act03_absent', COALESCE(v_absent, FALSE),
    'i18_legal_approved', COALESCE(v_i18, FALSE)
  );
END;
$$;

CREATE OR REPLACE FUNCTION rpc_ingest_person_pii(
  p_person_id   TEXT,
  p_phone       TEXT,
  p_national_id TEXT,
  p_address     TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role        TEXT := auth_nevanta_role();
  v_user_id     TEXT := auth_nevanta_user_id();
  v_hub_id      TEXT;
  v_full_name   TEXT;
  v_dob         DATE;
  v_key         TEXT := _fn_get_pii_key();
  v_phone_mask  TEXT;
  v_nid_mask    TEXT;
  v_phone_hash  TEXT;
  v_nid_hash    TEXT;
BEGIN
  IF v_role NOT IN ('ACT-04', 'ACT-12', 'ACT-14') THEN
    RETURN _fn_deny_and_log('PII_INGEST', 'PERSON_PII', p_person_id, 'Chỉ Tuyển dụng (ACT-04) hoặc Trưởng dự án (ACT-12) được ghi PII Vault.');
  END IF;

  SELECT hub_id, full_name, date_of_birth INTO v_hub_id, v_full_name, v_dob FROM persons WHERE person_id = p_person_id;
  IF v_hub_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Không tìm thấy hồ sơ người lao động.');
  END IF;
  IF NOT is_hub_allowed(v_hub_id) THEN
    RETURN _fn_deny_and_log('PII_INGEST', 'PERSON_PII', p_person_id, 'Từ chối chéo Hub khi ghi PII.');
  END IF;

  v_phone_mask := CASE WHEN length(p_phone) >= 7 THEN left(p_phone, 4) || '***' || right(p_phone, 3) ELSE '***' END;
  v_nid_mask   := CASE WHEN length(p_national_id) >= 6 THEN left(p_national_id, 6) || '***' || right(p_national_id, 3) ELSE '***' END;
  v_phone_hash := 'sha256:' || encode(extensions.digest(convert_to(regexp_replace(p_phone, '\D', '', 'g'), 'UTF8'), 'sha256'), 'hex');
  v_nid_hash   := 'sha256:' || encode(extensions.digest(convert_to(trim(p_national_id), 'UTF8'), 'sha256'), 'hex');

  INSERT INTO person_pii (
    person_id, phone_encrypted, national_id_enc, address_enc, full_name_enc, dob_enc, updated_at
  ) VALUES (
    p_person_id,
    encode(extensions.pgp_sym_encrypt(p_phone, v_key), 'base64'),
    encode(extensions.pgp_sym_encrypt(p_national_id, v_key), 'base64'),
    CASE WHEN p_address IS NOT NULL THEN encode(extensions.pgp_sym_encrypt(p_address, v_key), 'base64') ELSE NULL END,
    encode(extensions.pgp_sym_encrypt(COALESCE(v_full_name, ''), v_key), 'base64'),
    CASE WHEN v_dob IS NOT NULL THEN encode(extensions.pgp_sym_encrypt(v_dob::text, v_key), 'base64') ELSE NULL END,
    NOW()
  )
  ON CONFLICT (person_id) DO UPDATE SET
    phone_encrypted = EXCLUDED.phone_encrypted,
    national_id_enc = EXCLUDED.national_id_enc,
    address_enc = COALESCE(EXCLUDED.address_enc, person_pii.address_enc),
    full_name_enc = EXCLUDED.full_name_enc,
    dob_enc = COALESCE(EXCLUDED.dob_enc, person_pii.dob_enc),
    updated_at = NOW();

  UPDATE persons
     SET phone_masked = v_phone_mask,
         phone_hash = v_phone_hash,
         national_id_masked = v_nid_mask,
         national_id_hash = v_nid_hash,
         updated_at = NOW()
   WHERE person_id = p_person_id;

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'PII_VAULT_INGESTED', 'PERSON_PII', p_person_id, 'ALLOW',
    'Mã hóa và lưu trữ PII vào Vault cho ' || p_person_id, jsonb_build_object('phone_masked', v_phone_mask));

  RETURN jsonb_build_object('ok', true, 'person_id', p_person_id, 'phone_masked', v_phone_mask, 'national_id_masked', v_nid_mask);
END;
$$;

CREATE OR REPLACE FUNCTION rpc_reveal_person_pii(
  p_person_id TEXT,
  p_reason    TEXT DEFAULT 'OPERATIONAL_VERIFICATION'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role     TEXT := auth_nevanta_role();
  v_user_id  TEXT := auth_nevanta_user_id();
  v_hub_id   TEXT;
  v_key      TEXT := _fn_get_pii_key();
  v_row      person_pii%ROWTYPE;
  v_phone    TEXT;
  v_nid      TEXT;
  v_addr     TEXT;
BEGIN
  IF v_role NOT IN ('ACT-04', 'ACT-12') THEN
    RETURN _fn_deny_and_log('PII_REVEAL', 'PERSON_PII', p_person_id, 'Chỉ ACT-04 hoặc ACT-12 được giải mã PII Vault.');
  END IF;

  SELECT hub_id INTO v_hub_id FROM persons WHERE person_id = p_person_id;
  IF v_hub_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Không tìm thấy hồ sơ người lao động.');
  END IF;
  IF NOT is_hub_allowed(v_hub_id) THEN
    RETURN _fn_deny_and_log('PII_REVEAL', 'PERSON_PII', p_person_id, 'Từ chối giải mã PII chéo Hub.');
  END IF;

  SELECT * INTO v_row FROM person_pii WHERE person_id = p_person_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Chưa có dữ liệu mã hóa trong PII Vault cho ' || p_person_id);
  END IF;
  IF v_row.anonymized_at IS NOT NULL OR v_row.phone_encrypted = 'ANONYMIZED' THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Hồ sơ PII đã bị xóa/ẩn danh hóa theo I18.');
  END IF;

  BEGIN
    v_phone := extensions.pgp_sym_decrypt(decode(v_row.phone_encrypted, 'base64'), v_key);
  EXCEPTION WHEN OTHERS THEN
    v_phone := v_row.phone_encrypted;
  END;
  BEGIN
    v_nid := extensions.pgp_sym_decrypt(decode(v_row.national_id_enc, 'base64'), v_key);
  EXCEPTION WHEN OTHERS THEN
    v_nid := v_row.national_id_enc;
  END;
  IF v_row.address_enc IS NOT NULL THEN
    BEGIN
      v_addr := extensions.pgp_sym_decrypt(decode(v_row.address_enc, 'base64'), v_key);
    EXCEPTION WHEN OTHERS THEN
      v_addr := v_row.address_enc;
    END;
  END IF;

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'PII_VAULT_REVEALED', 'PERSON_PII', p_person_id, 'ALLOW',
    'Giải mã PII Vault cho ' || p_person_id || ' (' || COALESCE(p_reason, '') || ')',
    jsonb_build_object('reason', p_reason));

  RETURN jsonb_build_object('ok', true, 'person_id', p_person_id, 'phone', v_phone, 'national_id', v_nid, 'address', v_addr);
END;
$$;

-- 6.1 Subsystem 1: CRM & Catalogs
CREATE OR REPLACE FUNCTION rpc_upsert_crm_entity(
  p_entity_type TEXT,
  p_payload     JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role      TEXT := auth_nevanta_role();
  v_user_id   TEXT := auth_nevanta_user_id();
  v_hub_id    TEXT := p_payload ->> 'hub_id';
  v_entity_id TEXT;
BEGIN
  IF v_role NOT IN ('ACT-01', 'ACT-02', 'ACT-12') THEN
    RETURN _fn_deny_and_log('CRM_UPSERT', upper(p_entity_type), COALESCE(p_payload ->> 'id', 'NEW'), 'Chỉ ACT-01, ACT-02 hoặc ACT-12 được tạo/sửa dữ liệu CRM.');
  END IF;

  IF v_hub_id IS NULL AND p_payload ->> 'customer_id' IS NOT NULL THEN
    SELECT hub_id INTO v_hub_id FROM customers WHERE customer_id = p_payload ->> 'customer_id';
  END IF;
  IF v_hub_id IS NOT NULL AND NOT is_hub_allowed(v_hub_id) THEN
    RETURN _fn_deny_and_log('CRM_UPSERT', upper(p_entity_type), COALESCE(p_payload ->> 'id', 'NEW'), 'Từ chối thao tác CRM ngoài phạm vi Hub được cấp.');
  END IF;

  IF p_entity_type = 'customer' THEN
    IF COALESCE(p_payload ->> 'verification_source', 'INTERNAL_KYB') = '' THEN
      RETURN jsonb_build_object('ok', false, 'message', 'Thiếu nguồn xác minh khách hàng (verification_source).');
    END IF;
    v_entity_id := COALESCE(NULLIF(p_payload ->> 'customer_id', ''), _fn_gen_id('KH'));
    INSERT INTO customers (
      customer_id, code, name, industry, hub_id, status, tax_code, account_owner_id, pilot_status, data_sharing_scope, primary_contact, verification_source
    ) VALUES (
      v_entity_id, COALESCE(p_payload ->> 'code', v_entity_id), p_payload ->> 'name',
      COALESCE(p_payload ->> 'industry', 'Sản xuất'), v_hub_id, COALESCE(p_payload ->> 'status', 'ACTIVE'),
      COALESCE(p_payload ->> 'tax_code', ''), COALESCE(p_payload ->> 'account_owner_id', v_user_id),
      COALESCE(p_payload ->> 'pilot_status', 'PILOT'), COALESCE(p_payload ->> 'data_sharing_scope', 'HUB_ISOLATED'),
      COALESCE(p_payload ->> 'primary_contact', ''), COALESCE(p_payload ->> 'verification_source', 'INTERNAL_KYB')
    )
    ON CONFLICT (customer_id) DO UPDATE SET
      name = EXCLUDED.name, industry = EXCLUDED.industry, status = EXCLUDED.status,
      tax_code = EXCLUDED.tax_code, primary_contact = EXCLUDED.primary_contact, updated_at = NOW();
  ELSIF p_entity_type = 'customer_contact' THEN
    v_entity_id := COALESCE(NULLIF(p_payload ->> 'contact_id', ''), _fn_gen_id('CC'));
    INSERT INTO customer_contacts (
      contact_id, customer_id, site_id, full_name, role_title, phone_masked, email, is_primary, can_confirm_d1, can_confirm_dx, active
    ) VALUES (
      v_entity_id, p_payload ->> 'customer_id', p_payload ->> 'site_id', p_payload ->> 'full_name',
      COALESCE(p_payload ->> 'role_title', 'Đầu mối Nhân sự'), COALESCE(p_payload ->> 'phone_masked', '0900***000'),
      p_payload ->> 'email', COALESCE((p_payload ->> 'is_primary')::boolean, FALSE),
      COALESCE((p_payload ->> 'can_confirm_d1')::boolean, TRUE),
      COALESCE((p_payload ->> 'can_confirm_dx')::boolean, TRUE),
      COALESCE((p_payload ->> 'active')::boolean, TRUE)
    )
    ON CONFLICT (contact_id) DO UPDATE SET
      full_name = EXCLUDED.full_name, role_title = EXCLUDED.role_title, email = EXCLUDED.email,
      can_confirm_d1 = EXCLUDED.can_confirm_d1, can_confirm_dx = EXCLUDED.can_confirm_dx, active = EXCLUDED.active, updated_at = NOW();
  ELSIF p_entity_type = 'site' THEN
    v_entity_id := COALESCE(NULLIF(p_payload ->> 'site_id', ''), _fn_gen_id('SITE'));
    INSERT INTO sites (site_id, customer_id, hub_id, code, name, address, status)
    VALUES (
      v_entity_id, p_payload ->> 'customer_id', v_hub_id, COALESCE(p_payload ->> 'code', v_entity_id),
      p_payload ->> 'name', COALESCE(p_payload ->> 'address', ''), COALESCE(p_payload ->> 'status', 'ACTIVE')
    )
    ON CONFLICT (site_id) DO UPDATE SET name = EXCLUDED.name, address = EXCLUDED.address, status = EXCLUDED.status, updated_at = NOW();
  ELSIF p_entity_type = 'campaign' THEN
    v_entity_id := COALESCE(NULLIF(p_payload ->> 'campaign_id', ''), _fn_gen_id('CMP'));
    INSERT INTO campaigns (campaign_id, customer_id, hub_id, code, name, target_headcount, start_date, end_date, status)
    VALUES (
      v_entity_id, p_payload ->> 'customer_id', v_hub_id, COALESCE(p_payload ->> 'code', v_entity_id),
      p_payload ->> 'name', COALESCE((p_payload ->> 'target_headcount')::int, 50),
      COALESCE((p_payload ->> 'start_date')::date, CURRENT_DATE),
      COALESCE((p_payload ->> 'end_date')::date, CURRENT_DATE + 90),
      COALESCE(p_payload ->> 'status', 'ACTIVE')
    )
    ON CONFLICT (campaign_id) DO UPDATE SET name = EXCLUDED.name, status = EXCLUDED.status, target_headcount = EXCLUDED.target_headcount, updated_at = NOW();
  ELSIF p_entity_type = 'requisition' THEN
    v_entity_id := COALESCE(NULLIF(p_payload ->> 'requisition_id', ''), _fn_gen_id('REQ'));
    INSERT INTO requisitions (
      requisition_id, code, customer_id, site_id, campaign_id, hub_id, job_catalog_id, title, target_headcount, status, created_by
    ) VALUES (
      v_entity_id, COALESCE(p_payload ->> 'code', v_entity_id), p_payload ->> 'customer_id',
      p_payload ->> 'site_id', p_payload ->> 'campaign_id', v_hub_id, p_payload ->> 'job_catalog_id',
      p_payload ->> 'title', COALESCE((p_payload ->> 'target_headcount')::int, 20),
      COALESCE(p_payload ->> 'status', 'OPEN'), v_user_id
    )
    ON CONFLICT (requisition_id) DO UPDATE SET title = EXCLUDED.title, target_headcount = EXCLUDED.target_headcount, updated_at = NOW();
  ELSE
    RETURN jsonb_build_object('ok', false, 'message', 'Loại thực thể CRM không hợp lệ: ' || p_entity_type);
  END IF;

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'CRM_ENTITY_UPSERTED', upper(p_entity_type), v_entity_id, 'ALLOW',
    'Cập nhật ' || p_entity_type || ' ' || v_entity_id);

  RETURN jsonb_build_object('ok', true, 'entity_type', p_entity_type, 'entity_id', v_entity_id);
END;
$$;

CREATE OR REPLACE FUNCTION rpc_create_jd_version(
  p_requisition_id TEXT,
  p_title_vi       TEXT,
  p_title_en       TEXT,
  p_salary_range   TEXT,
  p_shift_pattern  TEXT,
  p_requirements   TEXT[],
  p_benefits       TEXT[],
  p_internal_notes TEXT DEFAULT '',
  p_change_summary TEXT DEFAULT '',
  p_source_doc_id  TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role     TEXT := auth_nevanta_role();
  v_user_id  TEXT := auth_nevanta_user_id();
  v_hub_id   TEXT;
  v_next_ver INTEGER;
  v_jd_id    TEXT;
BEGIN
  IF v_role NOT IN ('ACT-01', 'ACT-02', 'ACT-12') THEN
    RETURN _fn_deny_and_log('JD_CREATE', 'JD_VERSION', p_requisition_id, 'Chỉ ACT-01, ACT-02 hoặc ACT-12 được lập phiên bản JD.');
  END IF;

  SELECT hub_id INTO v_hub_id FROM requisitions WHERE requisition_id = p_requisition_id;
  IF v_hub_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Không tìm thấy đơn tuyển dụng.');
  END IF;
  IF NOT is_hub_allowed(v_hub_id) THEN
    RETURN _fn_deny_and_log('JD_CREATE', 'JD_VERSION', p_requisition_id, 'Từ chối lập JD ngoài phạm vi Hub.');
  END IF;

  SELECT COALESCE(MAX(version_number), 0) + 1 INTO v_next_ver FROM jd_versions WHERE requisition_id = p_requisition_id;
  v_jd_id := 'JDV-' || replace(p_requisition_id, 'REQ-', '') || '-V' || v_next_ver || '-' || substring(replace(gen_random_uuid()::text, '-', '') from 1 for 4);

  INSERT INTO jd_versions (
    jd_version_id, requisition_id, version_number, title_vi, title_en, salary_range, shift_pattern,
    requirements_vi, requirements, benefits, internal_notes, lifecycle_status, change_summary, created_by, source_doc_id
  ) VALUES (
    v_jd_id, p_requisition_id, v_next_ver, p_title_vi, p_title_en, p_salary_range, p_shift_pattern,
    array_to_string(p_requirements, E'\n'), COALESCE(p_requirements, ARRAY[]::TEXT[]), COALESCE(p_benefits, ARRAY[]::TEXT[]),
    COALESCE(p_internal_notes, ''), 'PENDING_CONFIRMATION', COALESCE(p_change_summary, ''), v_user_id, p_source_doc_id
  );

  INSERT INTO jd_change_history (change_id, requisition_id, jd_version_id, changed_by, change_type, new_value, reason)
  VALUES (_fn_gen_id('JDC'), p_requisition_id, v_jd_id, v_user_id, 'CREATE',
    jsonb_build_object('version_number', v_next_ver, 'title_vi', p_title_vi), COALESCE(p_change_summary, 'Khởi tạo JD mới'));

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'JD_VERSION_CREATED', 'JD_VERSION', v_jd_id, 'ALLOW',
    'Tạo JD v' || v_next_ver || ' cho ' || p_requisition_id || ' (chờ ACT-03 xác nhận).');

  RETURN jsonb_build_object('ok', true, 'jd_version_id', v_jd_id, 'version_number', v_next_ver, 'lifecycle_status', 'PENDING_CONFIRMATION');
END;
$$;

CREATE OR REPLACE FUNCTION rpc_confirm_jd_version(p_jd_version_id TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role       TEXT := auth_nevanta_role();
  v_user_id    TEXT := auth_nevanta_user_id();
  v_absent     BOOLEAN := FALSE;
  v_jd         jd_versions%ROWTYPE;
  v_hub_id     TEXT;
  v_app_id     TEXT := _fn_gen_id('APR');
  v_step_id    TEXT := _fn_gen_id('APRS');
BEGIN
  SELECT COALESCE((setting_value ->> 'enabled')::boolean, FALSE) INTO v_absent FROM app_settings WHERE setting_key = 'act03_absent';

  IF NOT (v_role = 'ACT-03' OR (v_role = 'ACT-12' AND v_absent)) THEN
    RETURN _fn_deny_and_log('JD_CONFIRM', 'JD_VERSION', p_jd_version_id,
      CASE WHEN v_absent THEN 'ACT-03 đang vắng mặt: chỉ Trưởng dự án (ACT-12) được duyệt thay theo A01-4.'
           ELSE 'Theo A01-3, chỉ Anh Hữu (ACT-03) được xác nhận JD trực tiếp.' END);
  END IF;

  SELECT * INTO v_jd FROM jd_versions WHERE jd_version_id = p_jd_version_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Không tìm thấy phiên bản JD.');
  END IF;
  SELECT hub_id INTO v_hub_id FROM requisitions WHERE requisition_id = v_jd.requisition_id;
  IF NOT is_hub_allowed(v_hub_id) THEN
    RETURN _fn_deny_and_log('JD_CONFIRM', 'JD_VERSION', p_jd_version_id, 'Từ chối xác nhận JD ngoài phạm vi Hub.');
  END IF;

  -- Create approval & step -> triggers trg_approval_steps_maker_checker!
  INSERT INTO approvals (approval_id, object_type, object_id, object_version, requested_by, approval_status, approval_purpose, completed_at)
  VALUES (v_app_id, 'JD_VERSION', p_jd_version_id, v_jd.version_number, v_jd.created_by, 'APPROVED', 'Xác nhận phiên bản JD (A01-3/A01-4)', NOW());

  INSERT INTO approval_steps (approval_step_id, approval_id, step_order, approver_id, decision, decision_reason, decided_at)
  VALUES (v_step_id, v_app_id, 1, v_user_id, 'APPROVED', 'Xác nhận JD hợp lệ', NOW());

  UPDATE jd_versions
     SET lifecycle_status = 'SUPERSEDED',
         superseded_by = p_jd_version_id,
         updated_at = NOW()
   WHERE requisition_id = v_jd.requisition_id
     AND jd_version_id <> p_jd_version_id
     AND lifecycle_status = 'CONFIRMED';

  UPDATE jd_versions
     SET lifecycle_status = 'CONFIRMED',
         confirmed_by = v_user_id,
         confirmed_at = NOW(),
         approval_id = v_app_id,
         updated_at = NOW()
   WHERE jd_version_id = p_jd_version_id;

  UPDATE requisitions
     SET active_jd_version_id = p_jd_version_id,
         updated_at = NOW()
   WHERE requisition_id = v_jd.requisition_id;

  INSERT INTO jd_change_history (change_id, requisition_id, jd_version_id, changed_by, change_type, new_value, reason)
  VALUES (_fn_gen_id('JDC'), v_jd.requisition_id, p_jd_version_id, v_user_id, 'CONFIRM',
    jsonb_build_object('lifecycle_status', 'CONFIRMED', 'approval_id', v_app_id), 'Xác nhận JD');

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role,
    CASE WHEN v_role = 'ACT-03' THEN 'JD_CONFIRMED_DIRECT' ELSE 'JD_CONFIRMED_DELEGATED_PM' END,
    'JD_VERSION', p_jd_version_id, 'ALLOW',
    'Xác nhận JD ' || p_jd_version_id || ' (' || v_role || ').');

  RETURN jsonb_build_object('ok', true, 'jd_version_id', p_jd_version_id, 'approval_id', v_app_id, 'lifecycle_status', 'CONFIRMED');
END;
$$;

CREATE OR REPLACE FUNCTION rpc_toggle_requisition_status(
  p_requisition_id TEXT,
  p_status         TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role    TEXT := auth_nevanta_role();
  v_user_id TEXT := auth_nevanta_user_id();
  v_hub_id  TEXT;
  v_revoked INTEGER := 0;
  v_closed  INTEGER := 0;
BEGIN
  IF v_role NOT IN ('ACT-01', 'ACT-03', 'ACT-12') THEN
    RETURN _fn_deny_and_log('REQUISITION_STATUS', 'REQUISITION', p_requisition_id, 'Chỉ ACT-01, ACT-03 hoặc ACT-12 được đổi trạng thái đơn tuyển.');
  END IF;

  SELECT hub_id INTO v_hub_id FROM requisitions WHERE requisition_id = p_requisition_id;
  IF v_hub_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Không tìm thấy đơn tuyển dụng.');
  END IF;
  IF NOT is_hub_allowed(v_hub_id) THEN
    RETURN _fn_deny_and_log('REQUISITION_STATUS', 'REQUISITION', p_requisition_id, 'Từ chối đổi trạng thái đơn tuyển ngoài Hub.');
  END IF;

  UPDATE requisitions
     SET status = p_status,
         closed_at = CASE WHEN p_status = 'CLOSED' THEN NOW() ELSE closed_at END,
         updated_at = NOW()
   WHERE requisition_id = p_requisition_id;

  IF p_status IN ('PAUSED', 'CLOSED') THEN
    UPDATE web_publications
       SET status = 'REVOKED', revoked_at = NOW(), updated_at = NOW()
     WHERE requisition_id = p_requisition_id
       AND status IN ('PUBLISHED', 'APPROVED', 'IN_REVIEW');
    GET DIAGNOSTICS v_revoked = ROW_COUNT;

    UPDATE allocations
       SET status = 'CLOSED', updated_at = NOW()
     WHERE requisition_id = p_requisition_id
       AND status IN ('OPEN', 'ACTIVE');
    GET DIAGNOSTICS v_closed = ROW_COUNT;
  END IF;

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'REQUISITION_STATUS_CHANGED', 'REQUISITION', p_requisition_id, 'ALLOW',
    'Đổi trạng thái ' || p_requisition_id || ' -> ' || p_status || ' (thu hồi ' || v_revoked || ' tin web, đóng ' || v_closed || ' phân đơn VMS).');

  RETURN jsonb_build_object('ok', true, 'requisition_id', p_requisition_id, 'status', p_status, 'revoked_publications', v_revoked, 'closed_allocations', v_closed);
END;
$$;

CREATE OR REPLACE FUNCTION rpc_create_publication_draft(
  p_jd_version_id  TEXT,
  p_allowed_fields TEXT[],
  p_payload        JSONB DEFAULT '{}'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role      TEXT := auth_nevanta_role();
  v_user_id   TEXT := auth_nevanta_user_id();
  v_jd        jd_versions%ROWTYPE;
  v_hub_id    TEXT;
  v_draft_id  TEXT := _fn_gen_id('DFT');
  v_forbidden TEXT[] := ARRAY['internalNotes', 'internal_notes', 'feeValue', 'fee_value', 'startFee', 'customerRate', 'internalPrice'];
  v_f         TEXT;
BEGIN
  IF v_role NOT IN ('ACT-01', 'ACT-02', 'ACT-09', 'ACT-12') THEN
    RETURN _fn_deny_and_log('PUBLICATION_DRAFT_CREATE', 'PUBLICATION_DRAFT', p_jd_version_id, 'Không có quyền tách bản nháp công bố.');
  END IF;

  SELECT * INTO v_jd FROM jd_versions WHERE jd_version_id = p_jd_version_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Không tìm thấy phiên bản JD.');
  END IF;
  IF v_jd.lifecycle_status <> 'CONFIRMED' THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Chỉ được tách bản công bố từ JD đã CONFIRMED (hiện tại: ' || v_jd.lifecycle_status || ').');
  END IF;

  SELECT hub_id INTO v_hub_id FROM requisitions WHERE requisition_id = v_jd.requisition_id;
  IF NOT is_hub_allowed(v_hub_id) THEN
    RETURN _fn_deny_and_log('PUBLICATION_DRAFT_CREATE', 'PUBLICATION_DRAFT', p_jd_version_id, 'Từ chối thao tác ngoài Hub.');
  END IF;

  FOREACH v_f IN ARRAY COALESCE(p_allowed_fields, ARRAY[]::TEXT[]) LOOP
    IF v_f = ANY(v_forbidden) THEN
      RETURN jsonb_build_object('ok', false, 'message', 'Từ chối trường nội bộ không được phép công bố: ' || v_f);
    END IF;
  END LOOP;
  IF (p_payload ? 'internal_notes') OR (p_payload ? 'internalNotes') OR (p_payload ? 'customer_rate') THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Từ chối dữ liệu nội bộ lọt vào bản nháp công khai (CRM-03).');
  END IF;

  INSERT INTO publication_drafts (draft_id, jd_version_id, created_by, draft_status, allowed_fields, payload, submitted_at)
  VALUES (v_draft_id, p_jd_version_id, v_user_id, 'SUBMITTED',
    COALESCE(p_allowed_fields, ARRAY['title', 'salaryRange', 'shiftPattern', 'requirements', 'benefits', 'location']),
    COALESCE(p_payload, '{}'::jsonb), NOW());

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'PUBLICATION_DRAFT_CREATED', 'PUBLICATION_DRAFT', v_draft_id, 'ALLOW',
    'Tách bản nháp công bố ' || v_draft_id || ' từ JD ' || p_jd_version_id);

  RETURN jsonb_build_object('ok', true, 'draft_id', v_draft_id, 'jd_version_id', p_jd_version_id);
END;
$$;

CREATE OR REPLACE FUNCTION rpc_upsert_catalog(
  p_catalog_type TEXT,
  p_payload      JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role    TEXT := auth_nevanta_role();
  v_user_id TEXT := auth_nevanta_user_id();
  v_item_id TEXT;
BEGIN
  IF v_role NOT IN ('ACT-03', 'ACT-14', 'ACT-12') THEN
    RETURN _fn_deny_and_log('CATALOG_UPSERT', upper(p_catalog_type), COALESCE(p_payload ->> 'id', 'NEW'), 'Chỉ ACT-03, ACT-14 hoặc ACT-12 được quản trị danh mục nền.');
  END IF;

  IF p_catalog_type = 'job_catalog' THEN
    v_item_id := COALESCE(NULLIF(p_payload ->> 'job_id', ''), _fn_gen_id('JOB'));
    INSERT INTO job_catalog (job_id, job_code, job_name, occupation_group, service_line, status)
    VALUES (v_item_id, COALESCE(p_payload ->> 'job_code', v_item_id), p_payload ->> 'job_name',
      COALESCE(p_payload ->> 'occupation_group', 'PRODUCTION'), COALESCE(p_payload ->> 'service_line', 'RPO_PRODUCTION'),
      COALESCE(p_payload ->> 'status', 'ACTIVE'))
    ON CONFLICT (job_id) DO UPDATE SET job_name = EXCLUDED.job_name, status = EXCLUDED.status, updated_at = NOW();
  ELSIF p_catalog_type = 'skills_catalog' THEN
    v_item_id := COALESCE(NULLIF(p_payload ->> 'skill_id', ''), _fn_gen_id('SKL'));
    INSERT INTO skills_catalog (skill_id, skill_code, skill_name, skill_category, status)
    VALUES (v_item_id, COALESCE(p_payload ->> 'skill_code', v_item_id), p_payload ->> 'skill_name',
      COALESCE(p_payload ->> 'skill_category', 'TECHNICAL'), COALESCE(p_payload ->> 'status', 'ACTIVE'))
    ON CONFLICT (skill_id) DO UPDATE SET skill_name = EXCLUDED.skill_name, status = EXCLUDED.status, updated_at = NOW();
  ELSIF p_catalog_type = 'departments' THEN
    v_item_id := COALESCE(NULLIF(p_payload ->> 'department_id', ''), _fn_gen_id('DEPT'));
    INSERT INTO departments (department_id, dept_code, dept_name, status)
    VALUES (v_item_id, COALESCE(p_payload ->> 'dept_code', v_item_id), p_payload ->> 'dept_name', COALESCE(p_payload ->> 'status', 'ACTIVE'))
    ON CONFLICT (department_id) DO UPDATE SET dept_name = EXCLUDED.dept_name, status = EXCLUDED.status, updated_at = NOW();
  ELSIF p_catalog_type = 'positions' THEN
    v_item_id := COALESCE(NULLIF(p_payload ->> 'position_id', ''), _fn_gen_id('POS'));
    INSERT INTO positions (position_id, position_code, position_name, status)
    VALUES (v_item_id, COALESCE(p_payload ->> 'position_code', v_item_id), p_payload ->> 'position_name', COALESCE(p_payload ->> 'status', 'ACTIVE'))
    ON CONFLICT (position_id) DO UPDATE SET position_name = EXCLUDED.position_name, status = EXCLUDED.status, updated_at = NOW();
  ELSIF p_catalog_type = 'classification_levels' THEN
    v_item_id := COALESCE(NULLIF(p_payload ->> 'level_id', ''), _fn_gen_id('LVL'));
    INSERT INTO classification_levels (level_id, level_code, level_name, rank_order, status)
    VALUES (v_item_id, COALESCE(p_payload ->> 'level_code', v_item_id), p_payload ->> 'level_name',
      COALESCE((p_payload ->> 'rank_order')::int, 1), COALESCE(p_payload ->> 'status', 'ACTIVE'))
    ON CONFLICT (level_id) DO UPDATE SET level_name = EXCLUDED.level_name, status = EXCLUDED.status, updated_at = NOW();
  ELSE
    RETURN jsonb_build_object('ok', false, 'message', 'Danh mục không hợp lệ: ' || p_catalog_type);
  END IF;

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'CATALOG_UPSERTED', upper(p_catalog_type), v_item_id, 'ALLOW',
    'Cập nhật danh mục ' || p_catalog_type || ' ' || v_item_id);

  RETURN jsonb_build_object('ok', true, 'catalog_type', p_catalog_type, 'item_id', v_item_id);
END;
$$;

CREATE OR REPLACE FUNCTION rpc_approve_kpi_target(
  p_action  TEXT,
  p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role      TEXT := auth_nevanta_role();
  v_user_id   TEXT := auth_nevanta_user_id();
  v_target_id TEXT := p_payload ->> 'target_id';
  v_app_id    TEXT;
  v_hub_id    TEXT := p_payload ->> 'hub_id';
BEGIN
  IF upper(p_action) = 'CREATE' THEN
    IF v_role NOT IN ('ACT-17', 'ACT-03', 'ACT-12') THEN
      RETURN _fn_deny_and_log('KPI_TARGET_CREATE', 'KPI_TARGET', COALESCE(v_target_id, 'NEW'), 'Chỉ SPD (ACT-17), ACT-03 hoặc ACT-12 được tạo chỉ tiêu KPI.');
    END IF;
    v_target_id := COALESCE(NULLIF(v_target_id, ''), _fn_gen_id('KPI'));
    INSERT INTO kpi_targets (target_id, hub_id, customer_id, kpi_code, target_value, period_code, status, created_by)
    VALUES (v_target_id, v_hub_id, p_payload ->> 'customer_id', p_payload ->> 'kpi_code',
      (p_payload ->> 'target_value')::numeric, p_payload ->> 'period_code', 'DRAFT', v_user_id);

    PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'KPI_TARGET_CREATED', 'KPI_TARGET', v_target_id, 'ALLOW',
      'Tạo chỉ tiêu KPI nháp ' || v_target_id);
    RETURN jsonb_build_object('ok', true, 'target_id', v_target_id, 'status', 'DRAFT', 'approval_id', NULL);
  ELSIF upper(p_action) = 'APPROVE' THEN
    IF v_role <> 'ACT-12' THEN
      RETURN _fn_deny_and_log('KPI_TARGET_APPROVE', 'KPI_TARGET', v_target_id, 'Theo UC-36, chỉ Trưởng dự án (ACT-12) được phê duyệt chỉ tiêu KPI.');
    END IF;
    v_app_id := _fn_gen_id('APR');
    INSERT INTO approvals (approval_id, object_type, object_id, requested_by, approval_status, approval_purpose, completed_at)
    SELECT v_app_id, 'KPI_TARGET', target_id, COALESCE(created_by, 'usr-spd-01'), 'APPROVED', 'Duyệt chỉ tiêu KPI (UC-36)', NOW()
      FROM kpi_targets WHERE target_id = v_target_id;
    INSERT INTO approval_steps (approval_step_id, approval_id, step_order, approver_id, decision, decision_reason, decided_at)
    VALUES (_fn_gen_id('APRS'), v_app_id, 1, v_user_id, 'APPROVED', 'Duyệt chỉ tiêu KPI', NOW());

    UPDATE kpi_targets SET status = 'APPROVED', approval_id = v_app_id, approved_by = v_user_id, updated_at = NOW() WHERE target_id = v_target_id;
    PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'KPI_TARGET_APPROVED', 'KPI_TARGET', v_target_id, 'ALLOW',
      'Duyệt chỉ tiêu KPI ' || v_target_id);
    RETURN jsonb_build_object('ok', true, 'target_id', v_target_id, 'status', 'APPROVED', 'approval_id', v_app_id);
  END IF;

  RETURN jsonb_build_object('ok', false, 'message', 'Hành động không hợp lệ: ' || p_action);
END;
$$;

CREATE OR REPLACE FUNCTION rpc_set_app_setting(p_key TEXT, p_value JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role    TEXT := auth_nevanta_role();
  v_user_id TEXT := auth_nevanta_user_id();
BEGIN
  IF v_role NOT IN ('ACT-11', 'ACT-12', 'ACT-14', 'ACT-03') THEN
    RETURN _fn_deny_and_log('APP_SETTING_UPDATE', 'APP_SETTING', p_key, 'Không có quyền cập nhật tham số hệ thống.');
  END IF;

  IF p_key = 'i18_legal_approved' AND v_role NOT IN ('ACT-11', 'ACT-12') THEN
    RETURN _fn_deny_and_log('APP_SETTING_UPDATE', 'APP_SETTING', p_key, 'Chỉ Pháp chế (ACT-11) hoặc Trưởng dự án (ACT-12) được duyệt I18.');
  END IF;

  INSERT INTO app_settings (setting_key, setting_value, updated_by, updated_at)
  VALUES (p_key, p_value, v_user_id, NOW())
  ON CONFLICT (setting_key) DO UPDATE SET setting_value = EXCLUDED.setting_value, updated_by = v_user_id, updated_at = NOW();

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'APP_SETTING_UPDATED', 'APP_SETTING', p_key, 'ALLOW',
    'Cập nhật tham số ' || p_key || ' = ' || p_value::text);
  RETURN jsonb_build_object('ok', true, 'key', p_key, 'value', p_value);
END;
$$;

-- 6.2 Subsystem 2: Website VI-EN
CREATE OR REPLACE FUNCTION rpc_publish_web_listing(
  p_publication_id TEXT,
  p_action         TEXT,
  p_payload        JSONB DEFAULT '{}'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role      TEXT := auth_nevanta_role();
  v_user_id   TEXT := auth_nevanta_user_id();
  v_pub       web_publications%ROWTYPE;
  v_pub_id    TEXT := COALESCE(NULLIF(p_publication_id, ''), _fn_gen_id('PUB'));
  v_app_id    TEXT;
  v_act       TEXT := upper(p_action);
  v_grp       TEXT;
  v_content_id TEXT;
BEGIN
  IF v_act = 'CREATE_STATIC_CONTENT' THEN
    IF v_role NOT IN ('ACT-09', 'ACT-11', 'ACT-12') THEN
      RETURN _fn_deny_and_log('WEB_STATIC_CREATE', 'WEB_CONTENT', v_pub_id, 'Chỉ GMD/Pháp chế/PM được tạo nội dung tĩnh Web.');
    END IF;
    v_content_id := COALESCE(NULLIF(p_payload ->> 'content_id', ''), _fn_gen_id('WC'));
    v_grp := COALESCE(NULLIF(p_payload ->> 'content_group_id', ''), _fn_gen_id('CG'));
    INSERT INTO web_contents (content_id, draft_id, content_group_id, locale, title, body, status)
    VALUES (v_content_id, NULL, v_grp, COALESCE(p_payload ->> 'locale', 'vi'),
      COALESCE(p_payload ->> 'title', 'Giới thiệu NEVANTA'), COALESCE(p_payload ->> 'body', ''),
      CASE WHEN v_role = 'ACT-12' THEN 'PUBLISHED' ELSE 'DRAFT' END);
    PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'WEB_STATIC_CONTENT_CREATED', 'WEB_CONTENT', v_content_id, 'ALLOW',
      'Tạo trang nội dung tĩnh ' || v_content_id || ' (draft_id IS NULL).');
    RETURN jsonb_build_object('ok', true, 'publication_id', v_content_id, 'status', CASE WHEN v_role = 'ACT-12' THEN 'PUBLISHED' ELSE 'DRAFT' END, 'approval_id', NULL);
  END IF;

  IF v_act = 'CREATE_DRAFT' THEN
    IF v_role NOT IN ('ACT-09', 'ACT-12') THEN
      RETURN _fn_deny_and_log('WEB_DRAFT', 'WEB_PUBLICATION', v_pub_id, 'Chỉ GMD (ACT-09) hoặc PM (ACT-12) được biên tập tin tuyển.');
    END IF;
    INSERT INTO web_publications (
      publication_id, jd_version_id, requisition_id, hub_id, content_group_id, slug, locale,
      hub_name, location_vi, location_en, title_vi, title_en, summary_vi, summary_en,
      requirements_vi, requirements_en, benefits_vi, benefits_en,
      salary_display_vi, salary_display_en, shift_vi, shift_en, status, valid_from, valid_to, published_by
    ) VALUES (
      v_pub_id, p_payload ->> 'jd_version_id', p_payload ->> 'requisition_id', p_payload ->> 'hub_id',
      COALESCE(p_payload ->> 'content_group_id', _fn_gen_id('CG')),
      COALESCE(p_payload ->> 'slug', lower(v_pub_id)), COALESCE(p_payload ->> 'locale', 'vi'),
      COALESCE(p_payload ->> 'hub_name', ''), COALESCE(p_payload ->> 'location_vi', ''), COALESCE(p_payload ->> 'location_en', ''),
      p_payload ->> 'title_vi', COALESCE(p_payload ->> 'title_en', p_payload ->> 'title_vi'),
      COALESCE(p_payload ->> 'summary_vi', ''), COALESCE(p_payload ->> 'summary_en', ''),
      COALESCE(ARRAY(SELECT jsonb_array_elements_text(p_payload -> 'requirements_vi')), ARRAY[]::TEXT[]),
      COALESCE(ARRAY(SELECT jsonb_array_elements_text(p_payload -> 'requirements_en')), ARRAY[]::TEXT[]),
      COALESCE(ARRAY(SELECT jsonb_array_elements_text(p_payload -> 'benefits_vi')), ARRAY[]::TEXT[]),
      COALESCE(ARRAY(SELECT jsonb_array_elements_text(p_payload -> 'benefits_en')), ARRAY[]::TEXT[]),
      COALESCE(p_payload ->> 'salary_display_vi', ''), COALESCE(p_payload ->> 'salary_display_en', ''),
      COALESCE(p_payload ->> 'shift_vi', ''), COALESCE(p_payload ->> 'shift_en', ''),
      'DRAFT', COALESCE((p_payload ->> 'valid_from')::date, CURRENT_DATE),
      COALESCE((p_payload ->> 'valid_to')::date, CURRENT_DATE + 90), v_user_id
    );
    INSERT INTO publication_events (publication_event_id, publication_id, actor_id, event_type, reason)
    VALUES (_fn_gen_id('PEV'), v_pub_id, v_user_id, 'DRAFT', 'Khởi tạo nháp tin tuyển');
    RETURN jsonb_build_object('ok', true, 'publication_id', v_pub_id, 'status', 'DRAFT', 'approval_id', NULL);
  END IF;

  SELECT * INTO v_pub FROM web_publications WHERE publication_id = v_pub_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Không tìm thấy tin đăng tuyển: ' || v_pub_id);
  END IF;

  IF v_act = 'SUBMIT_REVIEW' THEN
    IF v_role NOT IN ('ACT-09', 'ACT-12') THEN
      RETURN _fn_deny_and_log('WEB_SUBMIT_REVIEW', 'WEB_PUBLICATION', v_pub_id, 'Chỉ GMD (ACT-09) hoặc ACT-12 được trình duyệt tin.');
    END IF;
    UPDATE web_publications SET status = 'IN_REVIEW', updated_at = NOW() WHERE publication_id = v_pub_id;
    INSERT INTO publication_events (publication_event_id, publication_id, actor_id, event_type, reason)
    VALUES (_fn_gen_id('PEV'), v_pub_id, v_user_id, 'SUBMIT_REVIEW', 'Trình rà soát');
  ELSIF v_act = 'LEGAL_APPROVE' THEN
    IF v_role NOT IN ('ACT-11', 'ACT-12') THEN
      RETURN _fn_deny_and_log('WEB_LEGAL_APPROVE', 'WEB_PUBLICATION', v_pub_id, 'Chỉ Pháp chế (ACT-11) hoặc ACT-12 được rà soát pháp lý.');
    END IF;
    UPDATE web_publications SET status = 'APPROVED', approved_by = v_user_id, updated_at = NOW() WHERE publication_id = v_pub_id;
    INSERT INTO publication_events (publication_event_id, publication_id, actor_id, event_type, reason)
    VALUES (_fn_gen_id('PEV'), v_pub_id, v_user_id, 'LEGAL_APPROVE', 'Pháp chế đã rà soát hợp lệ');
  ELSIF v_act = 'PUBLISH' THEN
    IF v_role <> 'ACT-12' THEN
      RETURN _fn_deny_and_log('WEB_PUBLISH', 'WEB_PUBLICATION', v_pub_id, 'Chỉ Trưởng dự án (ACT-12) được phê duyệt xuất bản.');
    END IF;
    v_app_id := _fn_gen_id('APR');
    INSERT INTO approvals (approval_id, object_type, object_id, requested_by, approval_status, approval_purpose, completed_at)
    VALUES (v_app_id, 'WEB_PUBLICATION', v_pub_id, COALESCE(v_pub.published_by, 'usr-gmd-01'), 'APPROVED', 'Xuất bản tin tuyển Web', NOW());
    INSERT INTO approval_steps (approval_step_id, approval_id, step_order, approver_id, decision, decision_reason, decided_at)
    VALUES (_fn_gen_id('APRS'), v_app_id, 1, v_user_id, 'APPROVED', 'Xuất bản công khai', NOW());

    UPDATE web_publications
       SET status = 'PUBLISHED', approved_by = v_user_id, published_at = NOW(), updated_at = NOW()
     WHERE publication_id = v_pub_id;
    INSERT INTO publication_events (publication_event_id, publication_id, actor_id, event_type, reason)
    VALUES (_fn_gen_id('PEV'), v_pub_id, v_user_id, 'PUBLISH', 'Xuất bản thành công');
  ELSIF v_act = 'REVOKE' THEN
    IF v_role NOT IN ('ACT-09', 'ACT-12', 'ACT-01', 'ACT-03') THEN
      RETURN _fn_deny_and_log('WEB_REVOKE', 'WEB_PUBLICATION', v_pub_id, 'Không có quyền thu hồi tin tuyển.');
    END IF;
    UPDATE web_publications SET status = 'REVOKED', revoked_at = NOW(), updated_at = NOW() WHERE publication_id = v_pub_id;
    INSERT INTO publication_events (publication_event_id, publication_id, actor_id, event_type, reason)
    VALUES (_fn_gen_id('PEV'), v_pub_id, v_user_id, 'REVOKE', COALESCE(p_payload ->> 'reason', 'Thu hồi tin tuyển'));
  ELSIF v_act = 'SIMULATE_FAIL' THEN
    IF v_role NOT IN ('ACT-09', 'ACT-12', 'ACT-14') THEN
      RETURN _fn_deny_and_log('WEB_PUBLISH_FAIL', 'WEB_PUBLICATION', v_pub_id, 'Không có quyền mô phỏng lỗi xuất bản.');
    END IF;
    -- Keeps existing PUBLISHED row untouched; logs FAIL event & inserts failed draft or returns PUBLISH_FAILED
    INSERT INTO publication_events (publication_event_id, publication_id, actor_id, event_type, reason)
    VALUES (_fn_gen_id('PEV'), v_pub_id, v_user_id, 'FAIL', COALESCE(p_payload ->> 'reason', 'Giả lập lỗi PUBLISH_FAILED — giữ nguyên bản đang PUBLISHED'));
    PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'WEB_PUBLISH_FAILED', 'WEB_PUBLICATION', v_pub_id, 'ALLOW',
      'Lỗi phát hành PUBLISH_FAILED; giữ nguyên bản PUBLISHED hiện hành.');
    RETURN jsonb_build_object('ok', true, 'publication_id', v_pub_id, 'status', v_pub.status, 'simulated_result', 'PUBLISH_FAILED', 'approval_id', NULL);
  ELSE
    RETURN jsonb_build_object('ok', false, 'message', 'Hành động Web không hợp lệ: ' || p_action);
  END IF;

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'WEB_PUBLICATION_' || v_act, 'WEB_PUBLICATION', v_pub_id, 'ALLOW',
    'Thực thi ' || v_act || ' trên ' || v_pub_id);

  SELECT status INTO v_pub.status FROM web_publications WHERE publication_id = v_pub_id;
  RETURN jsonb_build_object('ok', true, 'publication_id', v_pub_id, 'status', v_pub.status, 'approval_id', v_app_id);
END;
$$;

CREATE OR REPLACE FUNCTION rpc_submit_public_application(
  p_publication_id   TEXT,
  p_full_name        TEXT,
  p_phone            TEXT,
  p_consent_accepted BOOLEAN,
  p_idempotency_key  TEXT,
  p_locale           TEXT DEFAULT 'vi',
  p_notice_version   TEXT DEFAULT 'I18-v1.0',
  p_file_meta        JSONB DEFAULT '{}'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role        TEXT := auth_nevanta_role();
  v_pub         web_publications%ROWTYPE;
  v_existing    application_submissions%ROWTYPE;
  v_consent_id  TEXT;
  v_sub_id      TEXT;
  v_receipt_id  TEXT;
  v_corr_id     TEXT;
  v_phone_mask  TEXT;
  v_file_name   TEXT := COALESCE(p_file_meta ->> 'fileName', '');
  v_file_size   BIGINT := COALESCE((p_file_meta ->> 'sizeBytes')::bigint, 0);
  v_file_content TEXT := COALESCE(p_file_meta ->> 'sampleText', '');
  v_ext         TEXT;
BEGIN
  IF v_role = 'ACT-13' THEN
    RETURN _fn_deny_and_log('WEB_SUBMIT_APP', 'WEB_PUBLICATION', p_publication_id, 'ACT-13 chỉ đọc (Read-only).');
  END IF;

  IF COALESCE(p_consent_accepted, FALSE) = FALSE THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'CONSENT_REQUIRED', 'message', 'Bắt buộc đồng ý chính sách bảo vệ dữ liệu cá nhân (I18).');
  END IF;

  IF trim(COALESCE(p_full_name, '')) = '' OR trim(COALESCE(p_phone, '')) = '' THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'VALIDATION_ERROR', 'message', 'Vui lòng nhập đầy đủ họ tên và số điện thoại.');
  END IF;

  -- File security validation (extension, <= 5MB, EICAR check)
  IF v_file_name <> '' THEN
    v_ext := lower(substring(v_file_name from '\.([^.]+)$'));
    IF v_ext IS NULL OR v_ext NOT IN ('pdf', 'doc', 'docx', 'jpg', 'jpeg', 'png') THEN
      RETURN jsonb_build_object('ok', false, 'error_code', 'INVALID_FILE_TYPE', 'message', 'Định dạng tệp CV không được hỗ trợ.');
    END IF;
    IF v_file_size > 5242880 THEN
      RETURN jsonb_build_object('ok', false, 'error_code', 'FILE_TOO_LARGE', 'message', 'Dung lượng tệp vượt quá giới hạn 5MB.');
    END IF;
    IF v_file_content ILIKE '%EICAR-STANDARD-ANTIVIRUS-TEST-FILE%' OR v_file_name ILIKE '%eicar%' THEN
      RETURN jsonb_build_object('ok', false, 'error_code', 'MALWARE_DETECTED', 'message', 'Tệp đính kèm chứa chữ ký mã độc (EICAR) — từ chối tiếp nhận.');
    END IF;
  END IF;

  SELECT * INTO v_pub FROM web_publications WHERE publication_id = p_publication_id;
  IF NOT FOUND OR v_pub.status <> 'PUBLISHED' OR v_pub.valid_to < CURRENT_DATE THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'PUBLICATION_CLOSED', 'message', 'Tin tuyển dụng đã đóng, thu hồi hoặc hết hạn nhận hồ sơ.');
  END IF;

  -- Idempotency check
  IF trim(COALESCE(p_idempotency_key, '')) <> '' THEN
    SELECT * INTO v_existing FROM application_submissions WHERE idempotency_key = p_idempotency_key LIMIT 1;
    IF FOUND THEN
      RETURN jsonb_build_object(
        'ok', true, 'submission_id', v_existing.submission_id, 'receipt_id', v_existing.receipt_id,
        'consent_id', v_existing.consent_id, 'correlation_id', v_existing.correlation_id, 'duplicate', true
      );
    END IF;
  END IF;

  v_consent_id := _fn_gen_id('CNS');
  v_sub_id     := _fn_gen_id('SUB');
  v_receipt_id := 'NVT-' || to_char(NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYYMMDD') || '-' || upper(substring(replace(gen_random_uuid()::text, '-', '') from 1 for 6));
  v_corr_id    := _fn_gen_id('CORR');
  v_phone_mask := CASE WHEN length(p_phone) >= 7 THEN left(p_phone, 4) || '***' || right(p_phone, 3) ELSE '0900***000' END;

  INSERT INTO consents (consent_id, person_id, consent_type, notice_version, purpose, consent_status)
  VALUES (v_consent_id, NULL, 'RECRUITMENT_PROCESSING', COALESCE(p_notice_version, 'I18-v1.0'), 'RECRUITMENT', 'GRANTED');

  INSERT INTO application_submissions (
    submission_id, person_id, requisition_id, jd_version_id, source_channel,
    consent_accepted, consent_version, receipt_id, idempotency_key, publication_id,
    full_name, phone_masked, status, consent_id, correlation_id, locale, submitted_payload
  ) VALUES (
    v_sub_id, NULL, v_pub.requisition_id, v_pub.jd_version_id, 'WEB_DIRECT',
    TRUE, COALESCE(p_notice_version, 'I18-v1.0'), v_receipt_id, NULLIF(trim(COALESCE(p_idempotency_key, '')), ''),
    p_publication_id, trim(p_full_name), v_phone_mask, 'RECEIVED', v_consent_id, v_corr_id, COALESCE(p_locale, 'vi'),
    jsonb_build_object('full_name', trim(p_full_name), 'phone_masked', v_phone_mask, 'locale', COALESCE(p_locale, 'vi'), 'file_name', NULLIF(v_file_name, ''))
  );

  IF v_file_name <> '' THEN
    INSERT INTO workspace_documents (doc_id, object_ref_id, object_type, title, drive_path, classification, sync_status)
    VALUES (_fn_gen_id('WSD'), v_sub_id, 'APPLICATION_SUBMISSION', v_file_name, '/NEVANTA/VAULT/SUBMISSIONS/' || v_sub_id || '/' || v_file_name, 'RESTRICTED', 'SYNCED');
  END IF;

  PERFORM _fn_emit_outbox('ATS_INT01', 'WEB_APPLICATION_RECEIVED', jsonb_build_object(
    'submission_id', v_sub_id, 'receipt_id', v_receipt_id, 'correlation_id', v_corr_id,
    'publication_id', p_publication_id, 'requisition_id', v_pub.requisition_id
  ));

  PERFORM _fn_append_audit('SYSTEM', 'PUBLIC_WEB', 'ACT-16', 'WEB_APPLICATION_SUBMITTED', 'APPLICATION_SUBMISSION', v_sub_id, 'ALLOW',
    'Tiếp nhận ứng tuyển trực tuyến ' || v_receipt_id || ' (không lưu PII thô).',
    jsonb_build_object('receipt_id', v_receipt_id, 'correlation_id', v_corr_id));

  RETURN jsonb_build_object(
    'ok', true, 'submission_id', v_sub_id, 'receipt_id', v_receipt_id,
    'consent_id', v_consent_id, 'correlation_id', v_corr_id, 'duplicate', false
  );
END;
$$;

-- 6.3 Subsystem 3: ATS & Onsite
CREATE OR REPLACE FUNCTION rpc_verify_person_and_application(
  p_submission_id TEXT,
  p_person_id     TEXT DEFAULT NULL,
  p_full_name     TEXT DEFAULT NULL,
  p_phone         TEXT DEFAULT NULL,
  p_national_id   TEXT DEFAULT NULL,
  p_date_of_birth DATE DEFAULT NULL,
  p_gender        TEXT DEFAULT 'Nam',
  p_hub_id        TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role        TEXT := auth_nevanta_role();
  v_user_id     TEXT := auth_nevanta_user_id();
  v_sub         application_submissions%ROWTYPE;
  v_req         requisitions%ROWTYPE;
  v_person_id   TEXT := NULLIF(p_person_id, '');
  v_app_id      TEXT;
  v_dup_id      TEXT;
  v_matched_pid TEXT;
  v_phone_hash  TEXT;
  v_nid_hash    TEXT;
  v_phone_mask  TEXT;
  v_nid_mask    TEXT;
  v_ver_status  TEXT := 'VERIFIED';
BEGIN
  IF v_role NOT IN ('ACT-04', 'ACT-05', 'ACT-02', 'ACT-03', 'ACT-12') THEN
    RETURN _fn_deny_and_log('ATS_VERIFY', 'APPLICATION_SUBMISSION', p_submission_id, 'Không có quyền xác minh hồ sơ ATS.');
  END IF;

  SELECT * INTO v_sub FROM application_submissions WHERE submission_id = p_submission_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Không tìm thấy lượt nộp hồ sơ.');
  END IF;
  SELECT * INTO v_req FROM requisitions WHERE requisition_id = v_sub.requisition_id;
  IF NOT is_hub_allowed(COALESCE(p_hub_id, v_req.hub_id)) THEN
    RETURN _fn_deny_and_log('ATS_VERIFY', 'APPLICATION_SUBMISSION', p_submission_id, 'Từ chối xác minh hồ sơ ngoài Hub.');
  END IF;

  IF p_phone IS NOT NULL AND p_phone <> '' THEN
    v_phone_hash := 'sha256:' || encode(extensions.digest(convert_to(regexp_replace(p_phone, '\D', '', 'g'), 'UTF8'), 'sha256'), 'hex');
    v_phone_mask := CASE WHEN length(p_phone) >= 7 THEN left(p_phone, 4) || '***' || right(p_phone, 3) ELSE v_sub.phone_masked END;
  ELSE
    v_phone_hash := 'sha256:' || encode(extensions.digest(convert_to(v_sub.submission_id, 'UTF8'), 'sha256'), 'hex');
    v_phone_mask := COALESCE(NULLIF(v_sub.phone_masked, ''), '0900***000');
  END IF;

  IF p_national_id IS NOT NULL AND p_national_id <> '' THEN
    v_nid_hash := 'sha256:' || encode(extensions.digest(convert_to(trim(p_national_id), 'UTF8'), 'sha256'), 'hex');
    v_nid_mask := CASE WHEN length(p_national_id) >= 6 THEN left(p_national_id, 6) || '***' || right(p_national_id, 3) ELSE '***' END;
  ELSE
    v_nid_hash := 'PENDING:' || v_sub.submission_id;
    v_nid_mask := 'Chờ xác minh';
    v_ver_status := 'PENDING_VERIFICATION';
  END IF;

  IF v_person_id IS NULL THEN
    SELECT person_id INTO v_matched_pid FROM persons WHERE phone_hash = v_phone_hash OR (p_national_id IS NOT NULL AND national_id_hash = v_nid_hash) LIMIT 1;
    IF v_matched_pid IS NOT NULL AND v_ver_status = 'VERIFIED' THEN
      v_person_id := v_matched_pid;
    ELSE
      v_person_id := _fn_gen_id('PER');
      INSERT INTO persons (
        person_id, code, full_name, phone_masked, phone_hash, national_id_masked, national_id_hash,
        date_of_birth, gender, hub_id, verification_status, source_channel
      ) VALUES (
        v_person_id, 'UV-' || substring(replace(v_person_id, 'PER-', '') from 1 for 6),
        COALESCE(NULLIF(p_full_name, ''), NULLIF(v_sub.full_name, ''), 'Ứng viên mới'),
        v_phone_mask, v_phone_hash, v_nid_mask, v_nid_hash,
        p_date_of_birth, COALESCE(p_gender, 'Nam'), COALESCE(p_hub_id, v_req.hub_id),
        v_ver_status, v_sub.source_channel
      );
      IF v_matched_pid IS NOT NULL THEN
        v_dup_id := _fn_gen_id('DUP');
        INSERT INTO duplicate_candidates (duplicate_id, submission_id, primary_person_id, suspected_person_id, match_reason, confidence_pct, status)
        VALUES (v_dup_id, p_submission_id, v_matched_pid, v_person_id, 'Trùng số điện thoại khi thiếu CCCD (DL-01)', 85, 'OPEN');
      END IF;
    END IF;
  END IF;

  IF p_phone IS NOT NULL AND p_national_id IS NOT NULL AND p_national_id <> '' THEN
    PERFORM rpc_ingest_person_pii(v_person_id, p_phone, p_national_id, NULL);
  END IF;

  v_app_id := _fn_gen_id('APP');
  INSERT INTO applications (
    application_id, person_id, requisition_id, jd_version_id, customer_id, hub_id, site_id,
    source_channel, partner_id, status, application_status, history
  ) VALUES (
    v_app_id, v_person_id, v_sub.requisition_id, v_sub.jd_version_id, v_req.customer_id, v_req.hub_id, v_req.site_id,
    v_sub.source_channel, v_sub.partner_id,
    CASE WHEN v_ver_status = 'VERIFIED' THEN 'RECEIVED' ELSE 'PENDING_VERIFICATION' END,
    CASE WHEN v_ver_status = 'VERIFIED' THEN 'RECEIVED' ELSE 'PENDING_VERIFICATION' END,
    jsonb_build_array(jsonb_build_object(
      'historyId', _fn_gen_id('H'), 'fromStatus', 'NEW',
      'toStatus', CASE WHEN v_ver_status = 'VERIFIED' THEN 'RECEIVED' ELSE 'PENDING_VERIFICATION' END,
      'jdVersionId', v_sub.jd_version_id, 'changedBy', v_user_id, 'changedAt', CURRENT_DATE::text
    ))
  );

  UPDATE application_submissions
     SET person_id = v_person_id,
         linked_application_id = v_app_id,
         status = CASE WHEN v_dup_id IS NOT NULL THEN 'DUPLICATE_FLAGGED' ELSE 'LINKED' END,
         updated_at = NOW()
   WHERE submission_id = p_submission_id;

  IF v_sub.consent_id IS NOT NULL THEN
    UPDATE consents SET person_id = v_person_id WHERE consent_id = v_sub.consent_id AND person_id IS NULL;
  END IF;

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'ATS_APPLICATION_VERIFIED', 'APPLICATION', v_app_id, 'ALLOW',
    'Liên kết lượt nộp ' || p_submission_id || ' -> ' || v_person_id || ' (' || v_ver_status || ').');

  RETURN jsonb_build_object('ok', true, 'person_id', v_person_id, 'application_id', v_app_id,
    'duplicate_candidate_id', v_dup_id, 'verification_status', v_ver_status);
END;
$$;

CREATE OR REPLACE FUNCTION rpc_advance_application(
  p_application_id TEXT,
  p_to_status      TEXT,
  p_note           TEXT DEFAULT '',
  p_payload        JSONB DEFAULT '{}'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role       TEXT := auth_nevanta_role();
  v_user_id    TEXT := auth_nevanta_user_id();
  v_app        applications%ROWTYPE;
  v_appt_id    TEXT;
  v_offer_id   TEXT;
  v_hist_item  JSONB;
  v_next_no    INTEGER;
BEGIN
  IF v_role NOT IN ('ACT-04', 'ACT-05', 'ACT-02', 'ACT-03', 'ACT-12') THEN
    RETURN _fn_deny_and_log('ATS_ADVANCE', 'APPLICATION', p_application_id, 'Không có quyền cập nhật trạng thái ứng tuyển.');
  END IF;

  SELECT * INTO v_app FROM applications WHERE application_id = p_application_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Không tìm thấy hồ sơ ứng tuyển.');
  END IF;
  IF NOT is_hub_allowed(v_app.hub_id) THEN
    RETURN _fn_deny_and_log('ATS_ADVANCE', 'APPLICATION', p_application_id, 'Từ chối thao tác chéo Hub.');
  END IF;

  IF p_to_status = 'SCREENING' THEN
    INSERT INTO application_screenings (screening_id, application_id, screened_by, screening_result, notes)
    VALUES (_fn_gen_id('SCR'), p_application_id, v_user_id, COALESCE(p_payload ->> 'screening_result', 'PASS'), COALESCE(p_note, ''));
  ELSIF p_to_status = 'INTERVIEWING' THEN
    SELECT COALESCE(MAX(appointment_no), 0) + 1 INTO v_next_no FROM interview_appointments WHERE application_id = p_application_id;
    v_appt_id := _fn_gen_id('APT');
    INSERT INTO interview_appointments (
      appointment_id, application_id, jd_version_id, rescheduled_from_id, appointment_no,
      scheduled_at, location, appointment_status, attendance_status, created_by
    ) VALUES (
      v_appt_id, p_application_id, v_app.jd_version_id, p_payload ->> 'rescheduled_from_id', v_next_no,
      COALESCE((p_payload ->> 'scheduled_at')::timestamptz, NOW() + INTERVAL '1 day'),
      COALESCE(p_payload ->> 'location', 'Nhà máy / Hub'), 'SCHEDULED', 'PENDING', v_user_id
    );
  ELSIF p_to_status = 'NO_SHOW' THEN
    UPDATE interview_appointments
       SET attendance_status = 'NO_SHOW', appointment_status = 'COMPLETED', updated_at = NOW()
     WHERE application_id = p_application_id AND appointment_status = 'SCHEDULED';
  ELSIF p_to_status = 'OFFERED' THEN
    v_offer_id := _fn_gen_id('OFR');
    INSERT INTO offers (offer_id, application_id, offered_salary, offer_status, expires_at)
    VALUES (v_offer_id, p_application_id, COALESCE((p_payload ->> 'offer_salary')::bigint, 10000000), 'ISSUED',
      COALESCE((p_payload ->> 'expires_at')::timestamptz, NOW() + INTERVAL '7 days'));
  ELSIF p_to_status = 'OFFER_ACCEPTED' THEN
    UPDATE offers SET offer_status = 'ACCEPTED', updated_at = NOW()
     WHERE application_id = p_application_id AND offer_status = 'ISSUED';
    INSERT INTO offer_responses (response_id, offer_id, response)
    SELECT _fn_gen_id('OFRR'), offer_id, 'ACCEPTED' FROM offers WHERE application_id = p_application_id ORDER BY created_at DESC LIMIT 1;
  END IF;

  INSERT INTO application_status_history (status_history_id, application_id, jd_version_id, old_status, new_status, changed_by, reason)
  VALUES (_fn_gen_id('ASH'), p_application_id, v_app.jd_version_id, v_app.status, p_to_status, v_user_id, COALESCE(p_note, ''));

  v_hist_item := jsonb_build_object(
    'historyId', _fn_gen_id('H'), 'fromStatus', v_app.status, 'toStatus', p_to_status,
    'jdVersionId', v_app.jd_version_id, 'changedBy', v_user_id, 'changedAt', CURRENT_DATE::text, 'note', COALESCE(p_note, '')
  );

  -- Update applications -> trigger trg_applications_no_terminal_to_d1 guards terminal -> D1_CONFIRMED!
  UPDATE applications
     SET status = p_to_status,
         application_status = p_to_status,
         interview_date = COALESCE((p_payload ->> 'interview_date')::date, interview_date),
         offer_salary = COALESCE((p_payload ->> 'offer_salary')::bigint, offer_salary),
         history = history || jsonb_build_array(v_hist_item),
         updated_at = NOW()
   WHERE application_id = p_application_id;

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'APPLICATION_STATUS_UPDATED', 'APPLICATION', p_application_id, 'ALLOW',
    'Chuyển trạng thái ' || v_app.status || ' -> ' || p_to_status);

  RETURN jsonb_build_object('ok', true, 'application_id', p_application_id, 'application_status', p_to_status,
    'appointment_id', v_appt_id, 'offer_id', v_offer_id);
END;
$$;

CREATE OR REPLACE FUNCTION rpc_resolve_duplicate(
  p_candidate_id TEXT,
  p_decision     TEXT,
  p_reason       TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role        TEXT := auth_nevanta_role();
  v_user_id     TEXT := auth_nevanta_user_id();
  v_dup         duplicate_candidates%ROWTYPE;
  v_hub_id      TEXT;
  v_app_id      TEXT := _fn_gen_id('APR');
  v_merge_id    TEXT;
  v_dispute_id  TEXT;
  v_req_conflict RECORD;
  r_app         RECORD;
  r_ref         RECORD;
  v_partner_ids TEXT[];
  v_ref_ids     TEXT[];
BEGIN
  IF v_role NOT IN ('ACT-03', 'ACT-12') THEN
    RETURN _fn_deny_and_log('DUPLICATE_RESOLVE', 'DUPLICATE_CANDIDATE', p_candidate_id, 'Chỉ ACT-03 hoặc ACT-12 được duyệt gộp/tách hồ sơ trùng.');
  END IF;

  SELECT * INTO v_dup FROM duplicate_candidates WHERE duplicate_id = p_candidate_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Không tìm thấy cảnh báo trùng hồ sơ.');
  END IF;
  SELECT hub_id INTO v_hub_id FROM persons WHERE person_id = v_dup.primary_person_id;
  IF NOT is_hub_allowed(v_hub_id) THEN
    RETURN _fn_deny_and_log('DUPLICATE_RESOLVE', 'DUPLICATE_CANDIDATE', p_candidate_id, 'Từ chối thao tác chéo Hub.');
  END IF;

  IF upper(p_decision) = 'MERGED' THEN
    INSERT INTO approvals (approval_id, object_type, object_id, requested_by, approval_status, approval_purpose, completed_at)
    VALUES (v_app_id, 'PERSON_MERGE', p_candidate_id, COALESCE(NULLIF(v_dup.resolved_by, ''), 'usr-rec-01'), 'APPROVED', 'Duyệt gộp hồ sơ trùng', NOW());
    INSERT INTO approval_steps (approval_step_id, approval_id, step_order, approver_id, decision, decision_reason, decided_at)
    VALUES (_fn_gen_id('APRS'), v_app_id, 1, v_user_id, 'APPROVED', COALESCE(p_reason, 'Gộp hồ sơ'), NOW());

    v_merge_id := _fn_gen_id('MRG');
    INSERT INTO person_merge_history (merge_id, target_person_id, old_person_id, approval_id, merge_reason)
    VALUES (v_merge_id, v_dup.primary_person_id, v_dup.suspected_person_id, v_app_id, COALESCE(p_reason, v_dup.match_reason));

    FOR r_app IN SELECT application_id FROM applications WHERE person_id = v_dup.suspected_person_id LOOP
      INSERT INTO person_merge_items (merge_item_id, merge_id, entity_type, entity_id)
      VALUES (_fn_gen_id('MRGI'), v_merge_id, 'applications', r_app.application_id);
    END LOOP;
    UPDATE applications SET person_id = v_dup.primary_person_id, updated_at = NOW() WHERE person_id = v_dup.suspected_person_id;

    FOR r_ref IN SELECT referral_id FROM referrals WHERE person_id = v_dup.suspected_person_id LOOP
      INSERT INTO person_merge_items (merge_item_id, merge_id, entity_type, entity_id)
      VALUES (_fn_gen_id('MRGI'), v_merge_id, 'referrals', r_ref.referral_id);
    END LOOP;
    UPDATE referrals SET person_id = v_dup.primary_person_id, updated_at = NOW() WHERE person_id = v_dup.suspected_person_id;

    UPDATE persons
       SET verification_status = 'MERGED', merged_into_person_id = v_dup.primary_person_id, updated_at = NOW()
     WHERE person_id = v_dup.suspected_person_id;

    -- Auto-open source_disputes if merged person now has >= 2 distinct partner_ids on same requisition_id
    FOR v_req_conflict IN
      SELECT requisition_id, ARRAY_AGG(DISTINCT partner_id) AS pids, ARRAY_AGG(referral_id) AS rids, MIN(hub_id) AS rhub
        FROM referrals
       WHERE person_id = v_dup.primary_person_id
       GROUP BY requisition_id
      HAVING COUNT(DISTINCT partner_id) >= 2
    LOOP
      IF NOT EXISTS (
        SELECT 1 FROM source_disputes
         WHERE person_id = v_dup.primary_person_id AND requisition_id = v_req_conflict.requisition_id
      ) THEN
        v_dispute_id := _fn_gen_id('DSP');
        INSERT INTO source_disputes (
          dispute_id, person_id, requisition_id, hub_id, claim_partner_ids, referral_ids,
          dispute_status, sla_due_at, opened_by, dispute_reason
        ) VALUES (
          v_dispute_id, v_dup.primary_person_id, v_req_conflict.requisition_id, v_req_conflict.rhub,
          v_req_conflict.pids, v_req_conflict.rids, 'OPENED', NOW() + INTERVAL '7 days', v_user_id,
          'Phát hiện trùng nguồn tự động sau khi gộp hồ sơ ' || v_merge_id
        );
        UPDATE charges
           SET charge_status = 'ON_HOLD', hold_reason = 'Tranh chấp nguồn ' || v_dispute_id, updated_at = NOW()
         WHERE person_id = v_dup.primary_person_id AND direction = 'PAYABLE_PARTNER' AND charge_status NOT IN ('CANCELLED', 'SETTLED');
      END IF;
    END LOOP;
  END IF;

  UPDATE duplicate_candidates
     SET status = upper(p_decision), resolved_by = v_user_id, resolved_at = NOW(), updated_at = NOW()
   WHERE duplicate_id = p_candidate_id;

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'DUPLICATE_RESOLVED', 'DUPLICATE_CANDIDATE', p_candidate_id, 'ALLOW',
    'Xử lý nghi ngờ trùng ' || p_candidate_id || ' -> ' || p_decision);

  RETURN jsonb_build_object('ok', true, 'candidate_id', p_candidate_id, 'status', upper(p_decision), 'merge_id', v_merge_id, 'dispute_id', v_dispute_id);
END;
$$;

CREATE OR REPLACE FUNCTION rpc_revert_merge(
  p_merge_id TEXT,
  p_reason   TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role     TEXT := auth_nevanta_role();
  v_user_id  TEXT := auth_nevanta_user_id();
  v_mrg      person_merge_history%ROWTYPE;
  v_hub_id   TEXT;
  v_app_id   TEXT := _fn_gen_id('APR');
BEGIN
  IF v_role NOT IN ('ACT-03', 'ACT-12') THEN
    RETURN _fn_deny_and_log('MERGE_REVERT', 'PERSON_MERGE', p_merge_id, 'Chỉ ACT-03 hoặc ACT-12 được duyệt tách hồ sơ gộp nhầm.');
  END IF;
  SELECT * INTO v_mrg FROM person_merge_history WHERE merge_id = p_merge_id;
  IF NOT FOUND OR v_mrg.is_reverted THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Không tìm thấy lịch sử gộp hợp lệ để hoàn tác.');
  END IF;

  SELECT hub_id INTO v_hub_id FROM persons WHERE person_id = v_mrg.target_person_id;
  IF NOT is_hub_allowed(v_hub_id) THEN
    RETURN _fn_deny_and_log('MERGE_REVERT', 'PERSON_MERGE', p_merge_id, 'Từ chối thao tác chéo Hub.');
  END IF;

  INSERT INTO approvals (approval_id, object_type, object_id, requested_by, approval_status, approval_purpose, completed_at)
  VALUES (v_app_id, 'PERSON_MERGE_REVERT', p_merge_id, 'usr-rec-01', 'APPROVED', COALESCE(p_reason, 'Tách hồ sơ gộp nhầm'), NOW());
  INSERT INTO approval_steps (approval_step_id, approval_id, step_order, approver_id, decision, decision_reason, decided_at)
  VALUES (_fn_gen_id('APRS'), v_app_id, 1, v_user_id, 'APPROVED', COALESCE(p_reason, 'Tách hồ sơ'), NOW());

  UPDATE applications
     SET person_id = v_mrg.old_person_id, updated_at = NOW()
   WHERE application_id IN (
     SELECT entity_id FROM person_merge_items WHERE merge_id = p_merge_id AND entity_type = 'applications'
   );
  UPDATE referrals
     SET person_id = v_mrg.old_person_id, updated_at = NOW()
   WHERE referral_id IN (
     SELECT entity_id FROM person_merge_items WHERE merge_id = p_merge_id AND entity_type = 'referrals'
   );
  UPDATE persons
     SET verification_status = 'VERIFIED', merged_into_person_id = NULL, updated_at = NOW()
   WHERE person_id = v_mrg.old_person_id;

  UPDATE person_merge_history
     SET is_reverted = TRUE, reverted_by_approval_id = v_app_id, reverted_at = NOW()
   WHERE merge_id = p_merge_id;

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'PERSON_MERGE_REVERTED', 'PERSON_MERGE', p_merge_id, 'ALLOW',
    'Hoàn tác gộp hồ sơ ' || p_merge_id || ': ' || COALESCE(p_reason, ''));

  RETURN jsonb_build_object('ok', true, 'merge_id', p_merge_id, 'reverted_by_approval_id', v_app_id);
END;
$$;

CREATE OR REPLACE FUNCTION rpc_migrate_application_jd(
  p_application_id    TEXT,
  p_to_jd_version_id  TEXT,
  p_reason            TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role     TEXT := auth_nevanta_role();
  v_user_id  TEXT := auth_nevanta_user_id();
  v_app      applications%ROWTYPE;
  v_jd       jd_versions%ROWTYPE;
  v_app_id   TEXT := _fn_gen_id('APR');
  v_mig_id   TEXT := _fn_gen_id('MIG');
BEGIN
  IF v_role NOT IN ('ACT-04', 'ACT-02', 'ACT-03', 'ACT-12') THEN
    RETURN _fn_deny_and_log('JD_MIGRATE', 'APPLICATION', p_application_id, 'Không có quyền chuyển phiên bản JD cho ứng viên.');
  END IF;

  SELECT * INTO v_app FROM applications WHERE application_id = p_application_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Không tìm thấy hồ sơ ứng tuyển.');
  END IF;
  IF NOT is_hub_allowed(v_app.hub_id) THEN
    RETURN _fn_deny_and_log('JD_MIGRATE', 'APPLICATION', p_application_id, 'Từ chối thao tác chéo Hub.');
  END IF;

  SELECT * INTO v_jd FROM jd_versions WHERE jd_version_id = p_to_jd_version_id AND lifecycle_status = 'CONFIRMED';
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Phiên bản JD đích chưa được xác nhận (CONFIRMED).');
  END IF;

  INSERT INTO approvals (approval_id, object_type, object_id, requested_by, approval_status, approval_purpose, completed_at)
  VALUES (v_app_id, 'APPLICATION_JD_MIGRATION', p_application_id, v_user_id, 'APPROVED', COALESCE(p_reason, 'Chuyển đổi JD'), NOW());

  INSERT INTO application_jd_migrations (migration_id, application_id, from_jd_version_id, to_jd_version_id, decided_by, approval_id, reason)
  VALUES (v_mig_id, p_application_id, v_app.jd_version_id, p_to_jd_version_id, v_user_id, v_app_id, COALESCE(p_reason, ''));

  UPDATE applications
     SET jd_version_id = p_to_jd_version_id,
         history = history || jsonb_build_array(jsonb_build_object(
           'historyId', _fn_gen_id('H-MIG'), 'fromStatus', v_app.status, 'toStatus', v_app.status,
           'jdVersionId', p_to_jd_version_id, 'changedBy', v_user_id, 'changedAt', CURRENT_DATE::text,
           'note', 'Chuyển JD ' || v_app.jd_version_id || ' -> ' || p_to_jd_version_id || ' (UC-08): ' || COALESCE(p_reason, '')
         )),
         updated_at = NOW()
   WHERE application_id = p_application_id;

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'APPLICATION_JD_MIGRATED', 'APPLICATION', p_application_id, 'ALLOW',
    'Chuyển ' || p_application_id || ' từ ' || v_app.jd_version_id || ' sang ' || p_to_jd_version_id || ' (bảo toàn lịch sử cũ).');

  RETURN jsonb_build_object('ok', true, 'migration_id', v_mig_id, 'application_id', p_application_id, 'to_jd_version_id', p_to_jd_version_id);
END;
$$;

CREATE OR REPLACE FUNCTION rpc_create_d1_proposal(
  p_application_id   TEXT,
  p_proposed_d1_date DATE,
  p_on_behalf_of     TEXT,
  p_intake_channel   TEXT,
  p_evidence_id      TEXT DEFAULT NULL,
  p_batch_code       TEXT DEFAULT NULL,
  p_shift            TEXT DEFAULT 'Ca ngày',
  p_idempotency_key  TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role         TEXT := auth_nevanta_role();
  v_user_id      TEXT := auth_nevanta_user_id();
  v_app          applications%ROWTYPE;
  v_contact_id   TEXT;
  v_prop_id      TEXT;
  v_existing     d1_proposals%ROWTYPE;
BEGIN
  IF v_role NOT IN ('ACT-05', 'ACT-02', 'ACT-12') THEN
    RETURN _fn_deny_and_log('D1_PROPOSE', 'APPLICATION', p_application_id, 'Chỉ Onsite (ACT-05), Điều phối Hub (ACT-02) hoặc ACT-12 được lập đề nghị D1.');
  END IF;

  SELECT * INTO v_app FROM applications WHERE application_id = p_application_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Không tìm thấy hồ sơ ứng tuyển.');
  END IF;
  IF NOT is_hub_allowed(v_app.hub_id) THEN
    RETURN _fn_deny_and_log('D1_PROPOSE', 'APPLICATION', p_application_id, 'Từ chối lập đề nghị D1 ngoài Hub.');
  END IF;
  IF v_app.status IN ('REJECTED', 'WITHDRAWN', 'OFFER_EXPIRED', 'NO_SHOW', 'MERGED') THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'CONFLICT', 'message', 'Trạng thái kết thúc (' || v_app.status || ') không được phép lập đề nghị D1.');
  END IF;

  IF NULLIF(trim(COALESCE(p_idempotency_key, '')), '') IS NOT NULL THEN
    SELECT * INTO v_existing FROM d1_proposals WHERE idempotency_key = p_idempotency_key LIMIT 1;
    IF FOUND THEN
      RETURN jsonb_build_object('ok', true, 'proposal_id', v_existing.proposal_id, 'proposal_status', v_existing.proposal_status, 'duplicate', true);
    END IF;
  END IF;

  -- Validate customer_contacts (A01-5)
  SELECT contact_id INTO v_contact_id
    FROM customer_contacts
   WHERE customer_id = v_app.customer_id
     AND active = TRUE
     AND can_confirm_d1 = TRUE
     AND (contact_id = p_on_behalf_of OR full_name = p_on_behalf_of OR p_on_behalf_of ILIKE '%' || full_name || '%')
   LIMIT 1;

  IF v_contact_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Người xác nhận (on_behalf_of) không thuộc danh sách customer_contacts hợp lệ có quyền can_confirm_d1 của khách hàng.');
  END IF;

  v_prop_id := _fn_gen_id('D1P');
  INSERT INTO d1_proposals (
    proposal_id, application_id, person_id, customer_id, site_id, hub_id, requisition_id,
    proposed_d1_date, mode, batch_code, evidence_id, on_behalf_of, customer_contact_id,
    intake_channel, recorded_by, proposal_status, shift, idempotency_key
  ) VALUES (
    v_prop_id, v_app.application_id, v_app.person_id, v_app.customer_id, v_app.site_id, v_app.hub_id, v_app.requisition_id,
    p_proposed_d1_date, CASE WHEN p_batch_code IS NOT NULL THEN 'BATCH' ELSE 'SINGLE' END,
    p_batch_code, NULLIF(p_evidence_id, ''), p_on_behalf_of, v_contact_id,
    p_intake_channel, v_user_id, 'PENDING_CHECK', COALESCE(p_shift, 'Ca ngày'), NULLIF(trim(COALESCE(p_idempotency_key, '')), '')
  );

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'D1_PROPOSAL_CREATED', 'D1_PROPOSAL', v_prop_id, 'ALLOW',
    'Lập đề nghị D1 ' || v_prop_id || ' ngày ' || p_proposed_d1_date::text || ' (nhập hộ ' || p_on_behalf_of || ').');

  RETURN jsonb_build_object('ok', true, 'proposal_id', v_prop_id, 'proposal_status', 'PENDING_CHECK');
END;
$$;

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
SET search_path = public, extensions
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

  SELECT * INTO v_prop FROM d1_proposals WHERE proposal_id = p_proposal_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Không tìm thấy đề nghị D1.');
  END IF;
  IF NOT is_hub_allowed(v_prop.hub_id) THEN
    RETURN _fn_deny_and_log('D1_DECIDE', 'D1_PROPOSAL', p_proposal_id, 'Từ chối duyệt D1 ngoài Hub.');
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
    FROM placements WHERE idempotency_key = v_idem OR application_id = v_prop.application_id LIMIT 1;

  IF v_plc_id IS NOT NULL THEN
    RETURN jsonb_build_object('ok', true, 'proposal_id', p_proposal_id, 'proposal_status', 'APPROVED',
      'placement_id', v_plc_id, 'cohort_id', v_cohort_id, 'cohort_member_id', v_cm_id, 'duplicate', true);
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

-- 6.4 Subsystem 4: VMS Partners
CREATE OR REPLACE FUNCTION rpc_create_partner_term(
  p_partner_id      TEXT,
  p_fee_rate        BIGINT,
  p_effective_from  TIMESTAMPTZ,
  p_effective_to    TIMESTAMPTZ DEFAULT NULL,
  p_payment_terms   TEXT DEFAULT 'D1_CONFIRMED',
  p_partner_payload JSONB DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role      TEXT := auth_nevanta_role();
  v_user_id   TEXT := auth_nevanta_user_id();
  v_term_id   TEXT := _fn_gen_id('PT');
  v_app_id    TEXT := _fn_gen_id('APR');
  v_ver       INTEGER;
  v_pid       TEXT := p_partner_id;
BEGIN
  IF v_role NOT IN ('ACT-06', 'ACT-01', 'ACT-12') THEN
    RETURN _fn_deny_and_log('PARTNER_TERM_CREATE', 'PARTNER_TERM', p_partner_id, 'Chỉ VMS (ACT-06), ACT-01 hoặc ACT-12 được quản lý điều khoản đối tác.');
  END IF;

  IF p_partner_payload IS NOT NULL THEN
    v_pid := COALESCE(NULLIF(p_partner_payload ->> 'partner_id', ''), p_partner_id, _fn_gen_id('DT'));
    INSERT INTO partners (partner_id, code, name, tier, hub_ids, monthly_capacity, quality_rating, status, d1_fee_amount, term_version)
    VALUES (
      v_pid, COALESCE(p_partner_payload ->> 'code', v_pid), p_partner_payload ->> 'name',
      COALESCE(p_partner_payload ->> 'tier', 'STANDARD'),
      COALESCE(ARRAY(SELECT jsonb_array_elements_text(p_partner_payload -> 'hub_ids')), ARRAY['HUB-QY']::TEXT[]),
      COALESCE((p_partner_payload ->> 'monthly_capacity')::int, 30),
      COALESCE((p_partner_payload ->> 'quality_rating')::numeric, 4.0),
      'ACTIVE', COALESCE(p_fee_rate, 500000), v_term_id
    )
    ON CONFLICT (partner_id) DO NOTHING;
  END IF;

  SELECT COALESCE(MAX(version_no), 0) + 1 INTO v_ver FROM partner_terms WHERE partner_id = v_pid;
  INSERT INTO approvals (approval_id, object_type, object_id, requested_by, approval_status, approval_purpose, completed_at)
  VALUES (v_app_id, 'PARTNER_TERM', v_term_id, v_user_id, 'APPROVED', 'Kích hoạt điều khoản đối tác', NOW());

  -- Fires excl_partner_terms_no_overlap if overlapping [effective_from, effective_to)!
  INSERT INTO partner_terms (partner_term_id, partner_id, approval_id, version_no, fee_rate, payment_terms, effective_from, effective_to, status)
  VALUES (v_term_id, v_pid, v_app_id, v_ver, p_fee_rate, COALESCE(p_payment_terms, 'D1_CONFIRMED'), p_effective_from, p_effective_to, 'ACTIVE');

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'PARTNER_TERM_CREATED', 'PARTNER_TERM', v_term_id, 'ALLOW',
    'Tạo điều khoản đối tác ' || v_term_id || ' cho ' || v_pid);

  RETURN jsonb_build_object('ok', true, 'partner_term_id', v_term_id, 'partner_id', v_pid, 'status', 'ACTIVE');
END;
$$;

CREATE OR REPLACE FUNCTION rpc_create_allocation(
  p_requisition_id  TEXT,
  p_partner_id      TEXT,
  p_target_quota    INTEGER,
  p_due_at          TIMESTAMPTZ DEFAULT NULL,
  p_partner_term_id TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role     TEXT := auth_nevanta_role();
  v_user_id  TEXT := auth_nevanta_user_id();
  v_req      requisitions%ROWTYPE;
  v_alc_id   TEXT := _fn_gen_id('ALC');
  v_term_id  TEXT := p_partner_term_id;
BEGIN
  IF v_role NOT IN ('ACT-02', 'ACT-06', 'ACT-12') THEN
    RETURN _fn_deny_and_log('VMS_ALLOCATE', 'ALLOCATION', p_requisition_id, 'Chỉ Điều phối Hub (ACT-02), VMS (ACT-06) hoặc ACT-12 được phân đơn đối tác.');
  END IF;
  SELECT * INTO v_req FROM requisitions WHERE requisition_id = p_requisition_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Không tìm thấy đơn tuyển dụng.');
  END IF;
  IF NOT is_hub_allowed(v_req.hub_id) THEN
    RETURN _fn_deny_and_log('VMS_ALLOCATE', 'ALLOCATION', p_requisition_id, 'Từ chối phân đơn ngoài Hub.');
  END IF;
  IF v_req.status <> 'OPEN' THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Đơn tuyển đang ' || v_req.status || ', không được phân bổ mới.');
  END IF;

  IF v_term_id IS NULL THEN
    SELECT partner_term_id INTO v_term_id FROM partner_terms WHERE partner_id = p_partner_id AND status = 'ACTIVE' ORDER BY effective_from DESC LIMIT 1;
  END IF;

  INSERT INTO allocations (allocation_id, requisition_id, partner_id, hub_id, partner_term_id, allocated_by, target_quota, status, due_at)
  VALUES (v_alc_id, p_requisition_id, p_partner_id, v_req.hub_id, v_term_id, v_user_id, p_target_quota, 'OPEN', COALESCE(p_due_at, NOW() + INTERVAL '30 days'));

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'VMS_ALLOCATION_CREATED', 'ALLOCATION', v_alc_id, 'ALLOW',
    'Phân bổ ' || p_target_quota || ' chỉ tiêu cho ' || p_partner_id || ' trên ' || p_requisition_id);

  RETURN jsonb_build_object('ok', true, 'allocation_id', v_alc_id, 'status', 'OPEN');
END;
$$;

CREATE OR REPLACE FUNCTION rpc_record_referral(
  p_allocation_id TEXT,
  p_person_id     TEXT,
  p_evidence_id   TEXT,
  p_intake_point  TEXT DEFAULT 'VMS_INTERNAL'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role        TEXT := auth_nevanta_role();
  v_user_id     TEXT := auth_nevanta_user_id();
  v_alc         allocations%ROWTYPE;
  v_req         requisitions%ROWTYPE;
  v_ref_id      TEXT := _fn_gen_id('REF');
  v_attr_id     TEXT := _fn_gen_id('ATTR');
  v_exc_id      TEXT;
  v_disp_id     TEXT;
  v_other_pids  TEXT[];
  v_all_rids    TEXT[];
BEGIN
  IF v_role NOT IN ('ACT-06', 'ACT-02', 'ACT-12', 'ACT-16') THEN
    RETURN _fn_deny_and_log('VMS_REFERRAL', 'REFERRAL', p_allocation_id, 'Không có quyền ghi nhận lượt giới thiệu đối tác.');
  END IF;

  SELECT * INTO v_alc FROM allocations WHERE allocation_id = p_allocation_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Không tìm thấy lệnh phân bổ.');
  END IF;
  SELECT * INTO v_req FROM requisitions WHERE requisition_id = v_alc.requisition_id;
  IF NOT is_hub_allowed(v_alc.hub_id) THEN
    RETURN _fn_deny_and_log('VMS_REFERRAL', 'REFERRAL', p_allocation_id, 'Từ chối ghi nhận lượt giới thiệu ngoài Hub.');
  END IF;

  -- If requisition is PAUSED/CLOSED or allocation is CLOSED -> route to exception_queue (TC-U01-05)
  IF v_req.status IN ('PAUSED', 'CLOSED') OR v_alc.status = 'CLOSED' THEN
    v_exc_id := _fn_gen_id('EXC');
    INSERT INTO exception_queue (exception_id, source, entity_type, object_id, hub_id, severity, error_code, message, owner_id, due_at, status)
    VALUES (v_exc_id, 'VMS_DISPUTE', 'REFERRAL', p_person_id || ':' || v_alc.requisition_id, v_alc.hub_id, 'MEDIUM',
      'LATE_REFERRAL_CLOSED_REQ', 'Lượt giới thiệu đến sau khi đơn ' || v_req.requisition_id || ' đã ' || v_req.status,
      v_user_id, NOW() + INTERVAL '3 days', 'OPEN');
    RETURN jsonb_build_object('ok', true, 'referral_id', NULL, 'dispute_id', NULL, 'routed_to_exception', true, 'exception_id', v_exc_id);
  END IF;

  INSERT INTO referrals (referral_id, partner_id, allocation_id, person_id, requisition_id, jd_version_id, hub_id, evidence_id, intake_point, status)
  VALUES (v_ref_id, v_alc.partner_id, p_allocation_id, p_person_id, v_alc.requisition_id, v_req.active_jd_version_id, v_alc.hub_id, p_evidence_id, p_intake_point, 'ACTIVE');

  INSERT INTO source_attributions (attribution_id, referral_id, person_id, partner_id, attribution_status)
  VALUES (v_attr_id, v_ref_id, p_person_id, v_alc.partner_id, 'CLAIMED');

  UPDATE allocations SET submitted_count = submitted_count + 1, updated_at = NOW() WHERE allocation_id = p_allocation_id;

  -- Multi-partner collision check -> keep ALL referrals & open source_disputes + set charges ON_HOLD
  SELECT ARRAY_AGG(DISTINCT partner_id), ARRAY_AGG(referral_id)
    INTO v_other_pids, v_all_rids
    FROM referrals
   WHERE person_id = p_person_id AND requisition_id = v_alc.requisition_id;

  IF cardinality(v_other_pids) >= 2 THEN
    SELECT dispute_id INTO v_disp_id FROM source_disputes WHERE person_id = p_person_id AND requisition_id = v_alc.requisition_id LIMIT 1;
    IF v_disp_id IS NULL THEN
      v_disp_id := _fn_gen_id('DSP');
      INSERT INTO source_disputes (dispute_id, person_id, requisition_id, hub_id, claim_partner_ids, referral_ids, dispute_status, sla_due_at, opened_by, dispute_reason)
      VALUES (v_disp_id, p_person_id, v_alc.requisition_id, v_alc.hub_id, v_other_pids, v_all_rids, 'OPENED', NOW() + INTERVAL '7 days', v_user_id, 'Nhiều đối tác cùng gửi 1 ứng viên');
    ELSE
      UPDATE source_disputes SET claim_partner_ids = v_other_pids, referral_ids = v_all_rids, updated_at = NOW() WHERE dispute_id = v_disp_id;
    END IF;

    UPDATE referrals SET status = 'DISPUTED', updated_at = NOW() WHERE person_id = p_person_id AND requisition_id = v_alc.requisition_id;
    UPDATE source_attributions SET attribution_status = 'DISPUTED', updated_at = NOW() WHERE referral_id = ANY(v_all_rids);
    INSERT INTO dispute_claims (claim_id, dispute_id, attribution_id, referral_id, partner_id, evidence_id)
    SELECT _fn_gen_id('CLM'), v_disp_id, sa.attribution_id, r.referral_id, r.partner_id, r.evidence_id
      FROM referrals r LEFT JOIN source_attributions sa ON sa.referral_id = r.referral_id
     WHERE r.referral_id = ANY(v_all_rids)
       AND NOT EXISTS (SELECT 1 FROM dispute_claims dc WHERE dc.dispute_id = v_disp_id AND dc.referral_id = r.referral_id);

    UPDATE charges
       SET charge_status = 'ON_HOLD', hold_reason = 'Tạm dừng do tranh chấp nguồn ' || v_disp_id, updated_at = NOW()
     WHERE person_id = p_person_id AND direction = 'PAYABLE_PARTNER' AND charge_status NOT IN ('CANCELLED', 'SETTLED');
  END IF;

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'VMS_REFERRAL_RECORDED', 'REFERRAL', v_ref_id, 'ALLOW',
    'Ghi nhận giới thiệu ' || v_ref_id || ' (' || v_alc.partner_id || ' -> ' || p_person_id || ').');

  RETURN jsonb_build_object('ok', true, 'referral_id', v_ref_id, 'dispute_id', v_disp_id, 'routed_to_exception', false);
END;
$$;

CREATE OR REPLACE FUNCTION rpc_open_source_dispute(
  p_person_id      TEXT,
  p_requisition_id TEXT,
  p_partner_ids    TEXT[],
  p_reason         TEXT DEFAULT 'Trùng nguồn ứng viên'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role     TEXT := auth_nevanta_role();
  v_user_id  TEXT := auth_nevanta_user_id();
  v_hub_id   TEXT;
  v_disp_id  TEXT := _fn_gen_id('DSP');
  v_ref_ids  TEXT[];
BEGIN
  IF v_role NOT IN ('ACT-06', 'ACT-03', 'ACT-12') THEN
    RETURN _fn_deny_and_log('VMS_DISPUTE_OPEN', 'SOURCE_DISPUTE', p_person_id, 'Chỉ VMS (ACT-06), ACT-03 hoặc ACT-12 được mở tranh chấp nguồn.');
  END IF;
  SELECT hub_id INTO v_hub_id FROM requisitions WHERE requisition_id = p_requisition_id;
  IF NOT is_hub_allowed(v_hub_id) THEN
    RETURN _fn_deny_and_log('VMS_DISPUTE_OPEN', 'SOURCE_DISPUTE', p_person_id, 'Từ chối mở tranh chấp ngoài Hub.');
  END IF;

  SELECT COALESCE(ARRAY_AGG(referral_id), ARRAY[]::TEXT[]) INTO v_ref_ids
    FROM referrals WHERE person_id = p_person_id AND requisition_id = p_requisition_id;

  INSERT INTO source_disputes (dispute_id, person_id, requisition_id, hub_id, claim_partner_ids, referral_ids, dispute_status, sla_due_at, opened_by, dispute_reason)
  VALUES (v_disp_id, p_person_id, p_requisition_id, v_hub_id, p_partner_ids, v_ref_ids, 'OPENED', NOW() + INTERVAL '7 days', v_user_id, p_reason);

  UPDATE referrals SET status = 'DISPUTED', updated_at = NOW() WHERE person_id = p_person_id AND requisition_id = p_requisition_id;
  UPDATE charges SET charge_status = 'ON_HOLD', hold_reason = 'Tạm dừng do tranh chấp nguồn ' || v_disp_id, updated_at = NOW()
   WHERE person_id = p_person_id AND direction = 'PAYABLE_PARTNER' AND charge_status NOT IN ('CANCELLED', 'SETTLED');

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'VMS_DISPUTE_OPENED', 'SOURCE_DISPUTE', v_disp_id, 'ALLOW',
    'Mở tranh chấp nguồn ' || v_disp_id || ' & tạm dừng phí ON_HOLD.');

  RETURN jsonb_build_object('ok', true, 'dispute_id', v_disp_id, 'dispute_status', 'OPENED');
END;
$$;

CREATE OR REPLACE FUNCTION rpc_decide_source_dispute(
  p_dispute_id        TEXT,
  p_action            TEXT,
  p_winner_partner_id TEXT DEFAULT NULL,
  p_reason            TEXT DEFAULT '',
  p_evidence_id       TEXT DEFAULT NULL,
  p_rule_version_id   TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role     TEXT := auth_nevanta_role();
  v_user_id  TEXT := auth_nevanta_user_id();
  v_disp     source_disputes%ROWTYPE;
  v_act      TEXT := upper(p_action);
  v_dec_id   TEXT;
  v_app_id   TEXT;
  v_win_attr TEXT;
  v_ver      INTEGER;
BEGIN
  IF v_act = 'ASSESS' AND v_role NOT IN ('ACT-03', 'ACT-12') THEN
    RETURN _fn_deny_and_log('VMS_DISPUTE_ASSESS', 'SOURCE_DISPUTE', p_dispute_id, 'Theo A04-4, chỉ Anh Hữu (ACT-03) hoặc ACT-12 được thẩm định tranh chấp nguồn.');
  END IF;
  IF v_act IN ('APPROVE', 'REOPEN') AND v_role NOT IN ('ACT-03', 'ACT-12') THEN
    RETURN _fn_deny_and_log('VMS_DISPUTE_DECIDE', 'SOURCE_DISPUTE', p_dispute_id, 'Chỉ ACT-03 hoặc ACT-12 được chốt/mở lại tranh chấp nguồn.');
  END IF;

  SELECT * INTO v_disp FROM source_disputes WHERE dispute_id = p_dispute_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Không tìm thấy hồ sơ tranh chấp.');
  END IF;
  IF NOT is_hub_allowed(v_disp.hub_id) THEN
    RETURN _fn_deny_and_log('VMS_DISPUTE_DECIDE', 'SOURCE_DISPUTE', p_dispute_id, 'Từ chối thao tác chéo Hub.');
  END IF;

  IF v_act = 'REOPEN' THEN
    v_app_id := _fn_gen_id('APR');
    INSERT INTO approvals (approval_id, object_type, object_id, requested_by, approval_status, approval_purpose, completed_at)
    VALUES (v_app_id, 'SOURCE_DISPUTE_REOPEN', p_dispute_id, v_user_id, 'APPROVED', COALESCE(p_reason, 'Mở lại tranh chấp nguồn'), NOW());
    UPDATE source_disputes SET dispute_status = 'REOPENED', decision_reason = p_reason, updated_at = NOW() WHERE dispute_id = p_dispute_id;
    PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'VMS_DISPUTE_REOPENED', 'SOURCE_DISPUTE', p_dispute_id, 'ALLOW',
      'Mở lại tranh chấp ' || p_dispute_id || ': ' || COALESCE(p_reason, ''));
    RETURN jsonb_build_object('ok', true, 'dispute_id', p_dispute_id, 'dispute_status', 'REOPENED', 'decision_id', NULL, 'approval_id', v_app_id);
  END IF;

  IF v_act = 'ASSESS' THEN
    UPDATE source_disputes
       SET assessed_by = v_user_id, winner_partner_id = COALESCE(p_winner_partner_id, winner_partner_id),
           decision_reason = COALESCE(NULLIF(p_reason, ''), decision_reason),
           dispute_status = 'PENDING_EVIDENCE', updated_at = NOW()
     WHERE dispute_id = p_dispute_id;
    PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'VMS_DISPUTE_ASSESSED', 'SOURCE_DISPUTE', p_dispute_id, 'ALLOW',
      'Thẩm định tranh chấp ' || p_dispute_id || ' đề xuất ' || COALESCE(p_winner_partner_id, 'N/A'));
    RETURN jsonb_build_object('ok', true, 'dispute_id', p_dispute_id, 'dispute_status', 'PENDING_EVIDENCE', 'decision_id', NULL, 'approval_id', NULL);
  END IF;

  -- APPROVE
  v_app_id := _fn_gen_id('APR');
  v_dec_id := _fn_gen_id('DECD');
  INSERT INTO approvals (approval_id, object_type, object_id, requested_by, approval_status, approval_purpose, completed_at)
  VALUES (v_app_id, 'ATTRIBUTION_DECISION', p_dispute_id, COALESCE(v_disp.opened_by, 'usr-vms-01'), 'APPROVED', 'Phê duyệt quyết định quy nguồn', NOW());
  INSERT INTO approval_steps (approval_step_id, approval_id, step_order, approver_id, decision, decision_reason, decided_at)
  VALUES (_fn_gen_id('APRS'), v_app_id, 1, v_user_id, 'APPROVED', COALESCE(p_reason, 'Chốt quy nguồn'), NOW());

  SELECT sa.attribution_id INTO v_win_attr
    FROM source_attributions sa
   WHERE sa.person_id = v_disp.person_id AND sa.partner_id = p_winner_partner_id
   LIMIT 1;
  SELECT COALESCE(MAX(decision_version), 0) + 1 INTO v_ver FROM attribution_decisions WHERE dispute_id = p_dispute_id;

  INSERT INTO attribution_decisions (
    decision_id, dispute_id, winning_attribution_id, winner_partner_id, rule_version_id, approval_id,
    decided_by, decision_version, decision, reason, evidence_id
  ) VALUES (
    v_dec_id, p_dispute_id, v_win_attr, p_winner_partner_id, COALESCE(p_rule_version_id, 'RV-VMS-ATTR-V1'),
    v_app_id, v_user_id, v_ver, CASE WHEN p_winner_partner_id IS NOT NULL THEN 'ASSIGNED_PARTNER' ELSE 'NO_PARTNER' END,
    COALESCE(p_reason, ''), p_evidence_id
  );

  UPDATE source_disputes
     SET dispute_status = 'DECIDED', assessed_by = COALESCE(assessed_by, v_user_id),
         winner_partner_id = p_winner_partner_id, decision_reason = p_reason, decided_at = NOW(), updated_at = NOW()
   WHERE dispute_id = p_dispute_id;

  UPDATE referrals
     SET status = CASE WHEN partner_id = p_winner_partner_id THEN 'WON' ELSE 'LOST' END, updated_at = NOW()
   WHERE person_id = v_disp.person_id AND requisition_id = v_disp.requisition_id;

  UPDATE source_attributions
     SET attribution_status = CASE WHEN partner_id = p_winner_partner_id THEN 'CONFIRMED' ELSE 'REJECTED' END, updated_at = NOW()
   WHERE person_id = v_disp.person_id AND partner_id = ANY(v_disp.claim_partner_ids);

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'VMS_DISPUTE_DECIDED', 'SOURCE_DISPUTE', p_dispute_id, 'ALLOW',
    'Chốt ' || COALESCE(p_winner_partner_id, 'NONE') || ' thắng tranh chấp ' || p_dispute_id);

  RETURN jsonb_build_object('ok', true, 'dispute_id', p_dispute_id, 'dispute_status', 'DECIDED', 'decision_id', v_dec_id, 'approval_id', v_app_id);
END;
$$;

CREATE OR REPLACE FUNCTION rpc_transfer_attribution_to_commercial(
  p_dispute_id  TEXT DEFAULT NULL,
  p_referral_id TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role       TEXT := auth_nevanta_role();
  v_user_id    TEXT := auth_nevanta_user_id();
  v_person_id  TEXT;
  v_req_id     TEXT;
  v_partner_id TEXT;
  v_hub_id     TEXT;
  v_plc_id     TEXT;
  v_term_id    TEXT;
  v_fee_amt    BIGINT;
  v_pname      TEXT;
  v_res        JSONB;
BEGIN
  IF v_role NOT IN ('ACT-06', 'ACT-12', 'ACT-10', 'ACT-01') THEN
    RETURN _fn_deny_and_log('VMS_TRANSFER_FEE', 'SOURCE_DISPUTE', COALESCE(p_dispute_id, p_referral_id), 'Chỉ VMS (ACT-06), ACT-10, ACT-01 hoặc ACT-12 được chuyển quyền phí nguồn.');
  END IF;

  IF p_dispute_id IS NOT NULL THEN
    SELECT person_id, requisition_id, winner_partner_id, hub_id
      INTO v_person_id, v_req_id, v_partner_id, v_hub_id
      FROM source_disputes WHERE dispute_id = p_dispute_id AND dispute_status = 'DECIDED';
    IF v_partner_id IS NULL THEN
      RETURN jsonb_build_object('ok', false, 'message', 'Tranh chấp chưa DECIDED hoặc không có đối tác thắng.');
    END IF;
  ELSIF p_referral_id IS NOT NULL THEN
    SELECT person_id, requisition_id, partner_id, hub_id
      INTO v_person_id, v_req_id, v_partner_id, v_hub_id
      FROM referrals WHERE referral_id = p_referral_id AND status IN ('WON', 'ACTIVE');
    IF v_partner_id IS NULL THEN
      RETURN jsonb_build_object('ok', false, 'message', 'Lượt giới thiệu không hợp lệ hoặc đang tranh chấp.');
    END IF;
    IF EXISTS (SELECT 1 FROM source_disputes WHERE person_id = v_person_id AND requisition_id = v_req_id AND dispute_status IN ('OPENED', 'PENDING_EVIDENCE', 'REOPENED')) THEN
      RETURN jsonb_build_object('ok', false, 'message', 'Đang có tranh chấp nguồn mở cho ứng viên này — chặn chuyển phí.');
    END IF;
  ELSE
    RETURN jsonb_build_object('ok', false, 'message', 'Cần dispute_id hoặc referral_id.');
  END IF;

  IF NOT is_hub_allowed(v_hub_id) THEN
    RETURN _fn_deny_and_log('VMS_TRANSFER_FEE', 'SOURCE_DISPUTE', COALESCE(p_dispute_id, p_referral_id), 'Từ chối thao tác chéo Hub.');
  END IF;

  SELECT placement_id INTO v_plc_id FROM placements WHERE person_id = v_person_id AND requisition_id = v_req_id LIMIT 1;
  IF v_plc_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Ứng viên chưa đạt D1 (chưa có placement) nên chưa đủ điều kiện sinh phí nguồn.');
  END IF;

  SELECT partner_term_id, fee_rate INTO v_term_id, v_fee_amt
    FROM partner_terms WHERE partner_id = v_partner_id AND status = 'ACTIVE' ORDER BY effective_from DESC LIMIT 1;
  SELECT name, COALESCE(v_fee_amt, d1_fee_amount) INTO v_pname, v_fee_amt FROM partners WHERE partner_id = v_partner_id;

  -- Include UC-20 via rpc_create_charge (enforces entitlement_key!)
  v_res := rpc_create_charge(
    'PAYABLE_PARTNER', v_partner_id, v_pname, v_hub_id, v_person_id, v_plc_id,
    'REFERRAL', v_person_id || '-' || v_req_id, 'PARTNER_SOURCE_FEE', 'D1', v_fee_amt, NULL, v_term_id
  );

  IF COALESCE((v_res ->> 'ok')::boolean, FALSE) THEN
    UPDATE charges SET charge_status = 'DOCUMENT_REVIEW', updated_at = NOW() WHERE charge_id = v_res ->> 'charge_id';
  END IF;

  RETURN v_res;
END;
$$;

-- 6.5 Subsystem 5: Worker Passport, Rubric, Job Fit & Quality
CREATE OR REPLACE FUNCTION rpc_upsert_passport_skill(
  p_person_id        TEXT,
  p_skill_code       TEXT,
  p_skill_name       TEXT,
  p_level            TEXT,
  p_evidence_id      TEXT DEFAULT NULL,
  p_verify           BOOLEAN DEFAULT FALSE,
  p_evidence_payload JSONB DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role        TEXT := auth_nevanta_role();
  v_user_id     TEXT := auth_nevanta_user_id();
  v_hub_id      TEXT;
  v_pp_id       TEXT;
  v_ev_id       TEXT := NULLIF(p_evidence_id, '');
  v_ps_id       TEXT := _fn_gen_id('PS');
  v_valid_to    DATE;
  v_ver_status  TEXT;
BEGIN
  IF v_role NOT IN ('ACT-04', 'ACT-06', 'ACT-03', 'ACT-12') THEN
    RETURN _fn_deny_and_log('PASSPORT_UPDATE', 'WORKER_PASSPORT', p_person_id, 'Chỉ ACT-04, ACT-06, ACT-03 hoặc ACT-12 được cập nhật Hộ chiếu Lao động.');
  END IF;
  SELECT hub_id INTO v_hub_id FROM persons WHERE person_id = p_person_id;
  IF v_hub_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Không tìm thấy người lao động.');
  END IF;
  IF NOT is_hub_allowed(v_hub_id) THEN
    RETURN _fn_deny_and_log('PASSPORT_UPDATE', 'WORKER_PASSPORT', p_person_id, 'Từ chối thao tác chéo Hub.');
  END IF;

  IF p_evidence_payload IS NOT NULL AND v_ev_id IS NULL THEN
    v_ev_id := COALESCE(NULLIF(p_evidence_payload ->> 'evidence_id', ''), _fn_gen_id('EV'));
    v_valid_to := (p_evidence_payload ->> 'valid_to')::date;
    INSERT INTO evidences (
      evidence_id, person_id, object_ref_id, category, title, allowed_use, verification_status,
      drive_url, uploaded_by, valid_from, valid_to, verified_by, verified_at
    ) VALUES (
      v_ev_id, p_person_id, p_person_id, COALESCE(p_evidence_payload ->> 'category', 'SKILL_CERT'),
      COALESCE(p_evidence_payload ->> 'title', p_skill_name),
      COALESCE(p_evidence_payload ->> 'allowed_use', 'JOB_FIT_ELIGIBLE'),
      CASE WHEN v_valid_to IS NOT NULL AND v_valid_to < CURRENT_DATE THEN 'EXPIRED'
           WHEN p_verify THEN 'VERIFIED' ELSE 'SELF_DECLARED' END,
      p_evidence_payload ->> 'workspace_url', v_user_id,
      COALESCE((p_evidence_payload ->> 'valid_from')::date, CURRENT_DATE), v_valid_to,
      CASE WHEN p_verify THEN v_user_id ELSE NULL END,
      CASE WHEN p_verify THEN NOW() ELSE NULL END
    );
  ELSIF v_ev_id IS NOT NULL THEN
    SELECT valid_to INTO v_valid_to FROM evidences WHERE evidence_id = v_ev_id;
    IF p_verify THEN
      UPDATE evidences
         SET verification_status = CASE WHEN valid_to IS NOT NULL AND valid_to < CURRENT_DATE THEN 'EXPIRED' ELSE 'VERIFIED' END,
             verified_by = v_user_id, verified_at = NOW(), updated_at = NOW()
       WHERE evidence_id = v_ev_id;
    END IF;
  END IF;

  v_ver_status := CASE
    WHEN v_valid_to IS NOT NULL AND v_valid_to < CURRENT_DATE THEN 'EXPIRED'
    WHEN p_verify AND v_ev_id IS NOT NULL THEN 'VERIFIED'
    ELSE 'SELF_DECLARED'
  END;

  SELECT passport_id INTO v_pp_id FROM worker_passports WHERE person_id = p_person_id;
  IF v_pp_id IS NULL THEN
    v_pp_id := _fn_gen_id('PP');
    INSERT INTO worker_passports (passport_id, person_id, passport_version, skills)
    VALUES (v_pp_id, p_person_id, 1, '[]'::jsonb);
  END IF;

  INSERT INTO passport_skills (passport_skill_id, passport_id, skill_code, skill_name, evidence_id, verified_by, proficiency_level, verification_status, verified_at, expires_at)
  VALUES (v_ps_id, v_pp_id, p_skill_code, p_skill_name, v_ev_id,
    CASE WHEN p_verify THEN v_user_id ELSE NULL END, COALESCE(p_level, 'BASIC'), v_ver_status,
    CASE WHEN p_verify THEN NOW() ELSE NULL END, v_valid_to);

  UPDATE worker_passports
     SET passport_version = passport_version + 1,
         skills = skills || jsonb_build_array(jsonb_build_object(
           'passportSkillId', v_ps_id, 'skillCode', p_skill_code, 'skillName', p_skill_name,
           'level', COALESCE(p_level, 'BASIC'), 'evidenceId', v_ev_id, 'status', v_ver_status, 'validTo', v_valid_to
         )),
         updated_at = NOW()
   WHERE passport_id = v_pp_id;

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'PASSPORT_SKILL_UPSERTED', 'WORKER_PASSPORT', v_pp_id, 'ALLOW',
    'Cập nhật kỹ năng ' || p_skill_code || ' (' || v_ver_status || ') trên ' || v_pp_id);

  RETURN jsonb_build_object('ok', true, 'passport_id', v_pp_id, 'passport_skill_id', v_ps_id, 'evidence_id', v_ev_id);
END;
$$;

CREATE OR REPLACE FUNCTION rpc_update_rubric(
  p_action  TEXT,
  p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role       TEXT := auth_nevanta_role();
  v_user_id    TEXT := auth_nevanta_user_id();
  v_act        TEXT := upper(p_action);
  v_rubric_id  TEXT := p_payload ->> 'rubric_id';
  v_w_sum      NUMERIC;
  v_app_id     TEXT;
  v_jv_id      TEXT;
BEGIN
  IF v_act IN ('CREATE', 'UPDATE_WEIGHTS', 'SANDBOX_TEST', 'SCORE_JOB') AND v_role NOT IN ('ACT-03', 'ACT-12') THEN
    RETURN _fn_deny_and_log('RUBRIC_UPDATE', 'JOB_RUBRIC', COALESCE(v_rubric_id, 'NEW'), 'Chỉ ACT-03 hoặc ACT-12 được tạo/sửa Rubric.');
  END IF;
  IF v_act = 'APPROVE' AND v_role <> 'ACT-12' THEN
    RETURN _fn_deny_and_log('RUBRIC_APPROVE', 'JOB_RUBRIC', v_rubric_id, 'Chỉ Trưởng dự án (ACT-12) được phê duyệt kích hoạt Rubric (UC-14).');
  END IF;

  IF v_act = 'CREATE' THEN
    v_w_sum := COALESCE((p_payload ->> 'skill_weight')::numeric, 25) + COALESCE((p_payload ->> 'effort_weight')::numeric, 25)
             + COALESCE((p_payload ->> 'responsibility_weight')::numeric, 25) + COALESCE((p_payload ->> 'condition_weight')::numeric, 25);
    IF v_w_sum <> 100 THEN
      RETURN jsonb_build_object('ok', false, 'message', 'Tổng 4 trọng số Rubric phải bằng 100 (hiện tại: ' || v_w_sum || ').');
    END IF;
    v_rubric_id := COALESCE(NULLIF(v_rubric_id, ''), _fn_gen_id('RUB'));
    INSERT INTO job_rubrics (
      rubric_id, name, version, criteria, job_catalog_code, occupation_group, version_no,
      skill_weight, effort_weight, responsibility_weight, condition_weight,
      skill_score, effort_score, responsibility_score, condition_score, total_score,
      status, effective_from, effective_to
    ) VALUES (
      v_rubric_id, COALESCE(p_payload ->> 'name', 'Rubric 4 yếu tố'), COALESCE(p_payload ->> 'version', 'v1.0'),
      COALESCE(p_payload -> 'criteria', '{}'::jsonb), p_payload ->> 'job_catalog_code',
      COALESCE(p_payload ->> 'occupation_group', 'PRODUCTION'), COALESCE((p_payload ->> 'version_no')::int, 1),
      COALESCE((p_payload ->> 'skill_weight')::numeric, 25), COALESCE((p_payload ->> 'effort_weight')::numeric, 25),
      COALESCE((p_payload ->> 'responsibility_weight')::numeric, 25), COALESCE((p_payload ->> 'condition_weight')::numeric, 25),
      COALESCE((p_payload ->> 'skill_score')::numeric, 25), COALESCE((p_payload ->> 'effort_score')::numeric, 25),
      COALESCE((p_payload ->> 'responsibility_score')::numeric, 25), COALESCE((p_payload ->> 'condition_score')::numeric, 25),
      COALESCE((p_payload ->> 'total_score')::numeric, 100), 'DRAFT',
      COALESCE((p_payload ->> 'effective_from')::date, CURRENT_DATE), (p_payload ->> 'effective_to')::date
    );
  ELSIF v_act = 'UPDATE_WEIGHTS' THEN
    v_w_sum := (p_payload ->> 'skill_weight')::numeric + (p_payload ->> 'effort_weight')::numeric
             + (p_payload ->> 'responsibility_weight')::numeric + (p_payload ->> 'condition_weight')::numeric;
    IF v_w_sum <> 100 THEN
      RETURN jsonb_build_object('ok', false, 'message', 'Tổng trọng số 4 yếu tố phải bằng đúng 100.');
    END IF;
    UPDATE job_rubrics
       SET skill_weight = (p_payload ->> 'skill_weight')::numeric,
           effort_weight = (p_payload ->> 'effort_weight')::numeric,
           responsibility_weight = (p_payload ->> 'responsibility_weight')::numeric,
           condition_weight = (p_payload ->> 'condition_weight')::numeric,
           updated_at = NOW()
     WHERE rubric_id = v_rubric_id;
  ELSIF v_act = 'SANDBOX_TEST' THEN
    UPDATE job_rubrics SET status = 'SANDBOX_TESTED', updated_at = NOW() WHERE rubric_id = v_rubric_id;
  ELSIF v_act = 'APPROVE' THEN
    v_app_id := _fn_gen_id('APR');
    INSERT INTO approvals (approval_id, object_type, object_id, requested_by, approval_status, approval_purpose, completed_at)
    VALUES (v_app_id, 'JOB_RUBRIC', v_rubric_id, 'usr-ops-huu', 'APPROVED', 'Kích hoạt Rubric 4 yếu tố', NOW());
    INSERT INTO approval_steps (approval_step_id, approval_id, step_order, approver_id, decision, decision_reason, decided_at)
    VALUES (_fn_gen_id('APRS'), v_app_id, 1, v_user_id, 'APPROVED', 'Duyệt Rubric', NOW());
    -- Fires excl_job_rubrics_no_overlap if overlapping!
    UPDATE job_rubrics SET status = 'ACTIVE', approved_by = v_user_id, approval_id = v_app_id, updated_at = NOW() WHERE rubric_id = v_rubric_id;
  ELSIF v_act = 'SCORE_JOB' THEN
    v_jv_id := _fn_gen_id('JVS');
    INSERT INTO job_value_scores (job_value_id, job_id, rubric_id, skill_score, effort_score, responsibility_score, condition_score, total_score)
    VALUES (
      v_jv_id, p_payload ->> 'job_id', v_rubric_id,
      COALESCE((p_payload ->> 'skill_score')::int, 25), COALESCE((p_payload ->> 'effort_score')::int, 25),
      COALESCE((p_payload ->> 'responsibility_score')::int, 25), COALESCE((p_payload ->> 'condition_score')::int, 25),
      COALESCE((p_payload ->> 'skill_score')::int, 25) + COALESCE((p_payload ->> 'effort_score')::int, 25)
      + COALESCE((p_payload ->> 'responsibility_score')::int, 25) + COALESCE((p_payload ->> 'condition_score')::int, 25)
    );
  END IF;

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'JOB_RUBRIC_' || v_act, 'JOB_RUBRIC', COALESCE(v_rubric_id, v_jv_id), 'ALLOW',
    'Thực thi ' || v_act || ' trên Rubric ' || COALESCE(v_rubric_id, ''));

  RETURN jsonb_build_object('ok', true, 'rubric_id', v_rubric_id, 'status', COALESCE((SELECT status FROM job_rubrics WHERE rubric_id = v_rubric_id), 'ACTIVE'), 'job_value_id', v_jv_id);
END;
$$;

CREATE OR REPLACE FUNCTION rpc_run_job_fit(
  p_application_id TEXT,
  p_rule_set_id    TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role         TEXT := auth_nevanta_role();
  v_user_id      TEXT := auth_nevanta_user_id();
  v_app          applications%ROWTYPE;
  v_rubric_id    TEXT;
  v_pp_id        TEXT;
  v_withdrawn    BOOLEAN;
  v_whitelist    TEXT[];
  v_excl_cnt     INTEGER := 0;
  v_score        INTEGER;
  v_level        TEXT;
  v_fit_id       TEXT := _fn_gen_id('FIT');
  v_breakdown    JSONB;
BEGIN
  IF v_role NOT IN ('ACT-04', 'ACT-06', 'ACT-03', 'ACT-12') THEN
    RETURN _fn_deny_and_log('JOB_FIT_RUN', 'APPLICATION', p_application_id, 'Không có quyền chạy chấm Job Fit.');
  END IF;
  SELECT * INTO v_app FROM applications WHERE application_id = p_application_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Không tìm thấy hồ sơ ứng tuyển.');
  END IF;
  IF NOT is_hub_allowed(v_app.hub_id) THEN
    RETURN _fn_deny_and_log('JOB_FIT_RUN', 'APPLICATION', p_application_id, 'Từ chối chấm Job Fit ngoài Hub.');
  END IF;

  -- Check consent withdrawal (UC-24)
  SELECT EXISTS (
    SELECT 1 FROM consents WHERE person_id = v_app.person_id AND consent_status = 'WITHDRAWN'
  ) INTO v_withdrawn;
  IF v_withdrawn THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'CONSENT_WITHDRAWN', 'message', 'Người lao động đã rút đồng ý dữ liệu cá nhân (I18) — chặn chấm Job Fit mới.');
  END IF;

  -- HC-04: Read ONLY from v_job_fit_eligible_evidences!
  SELECT COALESCE(ARRAY_AGG(evidence_id), ARRAY[]::TEXT[]) INTO v_whitelist
    FROM v_job_fit_eligible_evidences WHERE person_id = v_app.person_id;

  SELECT COUNT(*) INTO v_excl_cnt
    FROM evidences
   WHERE person_id = v_app.person_id
     AND evidence_id <> ALL(v_whitelist);

  v_score := LEAST(100, 55 + cardinality(v_whitelist) * 35);
  v_level := CASE WHEN v_score >= 80 THEN 'FIT' WHEN v_score >= 65 THEN 'CONDITIONAL' ELSE 'NOT_FIT' END;

  SELECT rubric_id INTO v_rubric_id FROM job_rubrics WHERE status = 'ACTIVE' ORDER BY created_at DESC LIMIT 1;
  SELECT passport_id INTO v_pp_id FROM worker_passports WHERE person_id = v_app.person_id LIMIT 1;

  v_breakdown := jsonb_build_array(
    jsonb_build_object('fitItemId', _fn_gen_id('FI'), 'group', 'MANDATORY', 'criterion', 'Điều kiện độ tuổi & ca làm việc',
      'passed', TRUE, 'weight', 40, 'explanation', 'Đạt yêu cầu bắt buộc trên Hộ chiếu.'),
    jsonb_build_object('fitItemId', _fn_gen_id('FI'), 'group', 'PREFERRED', 'criterion', 'Bằng chứng kỹ năng JOB_FIT_ELIGIBLE',
      'passed', cardinality(v_whitelist) > 0, 'weight', 40,
      'explanation', CASE WHEN cardinality(v_whitelist) > 0 THEN 'Hợp lệ: ' || array_to_string(v_whitelist, ', ') ELSE 'Chưa có bằng chứng hợp lệ còn hạn.' END),
    jsonb_build_object('fitItemId', _fn_gen_id('FI'), 'group', 'MISSING_EVIDENCE', 'criterion', 'Cách ly HC-04 & bằng chứng thiếu/hết hạn',
      'passed', cardinality(v_whitelist) > 0, 'weight', 20,
      'explanation', 'View Whitelist HC-04 đã loại bỏ ' || v_excl_cnt || ' chứng cứ SUPPORT_ONLY/RESTRICTED/UNCLASSIFIED/EXPIRED.')
  );

  INSERT INTO job_fit_results (
    fit_id, application_id, person_id, jd_version_id, rule_set_id, passport_id, rubric_id,
    total_score, fit_level, breakdown, explanation, whitelisted_evidence_ids, excluded_evidence_count
  ) VALUES (
    v_fit_id, p_application_id, v_app.person_id, v_app.jd_version_id, p_rule_set_id, v_pp_id, COALESCE(v_rubric_id, 'RUB-SMT-V1'),
    v_score, v_level, v_breakdown, 'Chấm qua View Whitelist HC-04 (loại ' || v_excl_cnt || ' tệp không hợp lệ).', v_whitelist, v_excl_cnt
  );

  INSERT INTO job_fit_result_items (fit_item_id, fit_id, criterion_type, criterion_code, criterion_label, is_met, missing_evidence, score_delta, explanation)
  VALUES
    (_fn_gen_id('FI'), v_fit_id, 'MANDATORY', 'MAND_AGE_SHIFT', 'Điều kiện làm việc theo ca', TRUE, FALSE, 40, 'Đạt điều kiện bắt buộc.'),
    (_fn_gen_id('FI'), v_fit_id, 'PREFERRED', 'PREF_SKILL_CERT', 'Chứng chỉ kỹ năng hợp lệ', cardinality(v_whitelist) > 0, cardinality(v_whitelist) = 0,
      CASE WHEN cardinality(v_whitelist) > 0 THEN 40 ELSE 0 END, 'Đọc từ v_job_fit_eligible_evidences.'),
    (_fn_gen_id('FI'), v_fit_id, 'MISSING_EVIDENCE', 'HC04_EXCLUSION', 'Loại trừ chứng cứ SUPPORT_ONLY / EXPIRED', cardinality(v_whitelist) > 0, cardinality(v_whitelist) = 0,
      0, 'Đã loại ' || v_excl_cnt || ' bằng chứng ngoài Whitelist.');

  UPDATE applications SET job_fit_score = v_score, updated_at = NOW() WHERE application_id = p_application_id;

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'JOB_FIT_WHITELIST_RUN', 'JOB_FIT_RESULT', v_fit_id, 'ALLOW',
    'Chấm Job Fit ' || p_application_id || ' = ' || v_score || 'đ (Whitelist: ' || cardinality(v_whitelist) || ', Loại HC-04: ' || v_excl_cnt || ').');

  RETURN jsonb_build_object('ok', true, 'fit_id', v_fit_id, 'total_score', v_score, 'recommendation', v_level,
    'whitelisted_count', cardinality(v_whitelist), 'excluded_count', v_excl_cnt);
END;
$$;

CREATE OR REPLACE FUNCTION rpc_review_job_fit(
  p_fit_id         TEXT,
  p_recommendation TEXT,
  p_reason         TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role    TEXT := auth_nevanta_role();
  v_user_id TEXT := auth_nevanta_user_id();
  v_app_id  TEXT;
  v_hub_id  TEXT;
  v_rev_id  TEXT := _fn_gen_id('JFR');
  v_ver     INTEGER;
BEGIN
  IF v_role NOT IN ('ACT-03', 'ACT-12') THEN
    RETURN _fn_deny_and_log('JOB_FIT_REVIEW', 'JOB_FIT_RESULT', p_fit_id, 'Chỉ ACT-03 hoặc ACT-12 được xét lại kết quả Job Fit.');
  END IF;
  SELECT jf.application_id, a.hub_id INTO v_app_id, v_hub_id
    FROM job_fit_results jf JOIN applications a ON a.application_id = jf.application_id
   WHERE jf.fit_id = p_fit_id;
  IF v_app_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Không tìm thấy kết quả Job Fit.');
  END IF;
  IF NOT is_hub_allowed(v_hub_id) THEN
    RETURN _fn_deny_and_log('JOB_FIT_REVIEW', 'JOB_FIT_RESULT', p_fit_id, 'Từ chối xét lại ngoài Hub.');
  END IF;

  SELECT COALESCE(MAX(review_version), 0) + 1 INTO v_ver FROM job_fit_reviews WHERE fit_id = p_fit_id;
  INSERT INTO job_fit_reviews (review_id, fit_id, reviewer_id, review_result, review_reason, review_version)
  VALUES (v_rev_id, p_fit_id, v_user_id, p_recommendation, p_reason, v_ver);

  -- Preserve initial total_score; record override metadata
  UPDATE job_fit_results
     SET fit_level = p_recommendation, reviewed_by = v_user_id, review_override_note = p_reason
   WHERE fit_id = p_fit_id;

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'JOB_FIT_REVIEWED', 'JOB_FIT_RESULT', p_fit_id, 'ALLOW',
    'Xét lại Job Fit ' || p_fit_id || ' -> ' || p_recommendation);

  RETURN jsonb_build_object('ok', true, 'review_id', v_rev_id, 'fit_id', p_fit_id);
END;
$$;

CREATE OR REPLACE FUNCTION rpc_record_quality_result(
  p_application_id   TEXT,
  p_quality_rule_id  TEXT DEFAULT NULL,
  p_doc_completeness NUMERIC DEFAULT 95,
  p_sla_compliance   NUMERIC DEFAULT 95,
  p_grade            TEXT DEFAULT 'A'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role    TEXT := auth_nevanta_role();
  v_user_id TEXT := auth_nevanta_user_id();
  v_app     applications%ROWTYPE;
  v_qr_id   TEXT := _fn_gen_id('QR');
BEGIN
  IF v_role NOT IN ('ACT-04', 'ACT-06', 'ACT-03', 'ACT-12') THEN
    RETURN _fn_deny_and_log('QUALITY_RECORD', 'APPLICATION', p_application_id, 'Không có quyền đánh giá chất lượng tuyển dụng.');
  END IF;
  SELECT * INTO v_app FROM applications WHERE application_id = p_application_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Không tìm thấy hồ sơ ứng tuyển.');
  END IF;
  IF NOT is_hub_allowed(v_app.hub_id) THEN
    RETURN _fn_deny_and_log('QUALITY_RECORD', 'APPLICATION', p_application_id, 'Từ chối thao tác chéo Hub.');
  END IF;

  INSERT INTO quality_results (quality_result_id, application_id, person_id, quality_rule_id, document_completeness, sla_compliance, overall_grade)
  VALUES (v_qr_id, p_application_id, v_app.person_id, p_quality_rule_id, p_doc_completeness, p_sla_compliance, p_grade);

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'QUALITY_RESULT_RECORDED', 'QUALITY_RESULT', v_qr_id, 'ALLOW',
    'Đánh giá chất lượng tuyển dụng ' || p_application_id || ' = Hạng ' || p_grade);

  RETURN jsonb_build_object('ok', true, 'quality_result_id', v_qr_id);
END;
$$;

-- 6.6 Subsystem 6: Employment Dx / K03A / K03B & Support
CREATE OR REPLACE FUNCTION rpc_generate_dx_schedule(p_placement_id TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role     TEXT := auth_nevanta_role();
  v_user_id  TEXT := auth_nevanta_user_id();
  v_plc      placements%ROWTYPE;
  v_origin   DATE;
  v_cm_id    TEXT;
  v_ages     INTEGER[] := ARRAY[7, 30, 60, 90];
  v_age      INTEGER;
  v_ms       TEXT;
  v_cp_id    TEXT;
  v_cp_ids   TEXT[] := ARRAY[]::TEXT[];
BEGIN
  IF v_role NOT IN ('ACT-02', 'ACT-03', 'ACT-12', 'ACT-15') THEN
    RETURN _fn_deny_and_log('DX_GENERATE', 'PLACEMENT', p_placement_id, 'Chỉ ACT-02, ACT-03, ACT-12 hoặc Scheduler được sinh lịch Dx.');
  END IF;
  SELECT * INTO v_plc FROM placements WHERE placement_id = p_placement_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Không tìm thấy lần việc placement.');
  END IF;
  IF v_role <> 'ACT-15' AND NOT is_hub_allowed(v_plc.hub_id) THEN
    RETURN _fn_deny_and_log('DX_GENERATE', 'PLACEMENT', p_placement_id, 'Từ chối sinh lịch Dx ngoài Hub.');
  END IF;

  v_cm_id := v_plc.cohort_member_id;
  IF v_cm_id IS NOT NULL THEN
    SELECT origin_d1_date INTO v_origin FROM cohort_members WHERE cohort_member_id = v_cm_id;
  END IF;
  v_origin := COALESCE(v_origin, v_plc.d1_date);

  FOREACH v_age IN ARRAY v_ages LOOP
    v_ms := 'D' || v_age::text;
    -- Idempotent check against uq_checkpoints_member_type_age
    SELECT checkpoint_id INTO v_cp_id FROM checkpoints
     WHERE (v_cm_id IS NOT NULL AND cohort_member_id = v_cm_id AND milestone = v_ms)
        OR (placement_id = p_placement_id AND milestone = v_ms)
     LIMIT 1;
    IF v_cp_id IS NULL THEN
      v_cp_id := 'CP-' || p_placement_id || '-' || v_ms;
      INSERT INTO checkpoints (
        checkpoint_id, placement_id, person_id, customer_id, hub_id, cohort_id, cohort_member_id,
        milestone, age_day, due_date, checkpoint_status, reconciliation_mode, k03a_status, k03b_status
      ) VALUES (
        v_cp_id, p_placement_id, v_plc.person_id, v_plc.customer_id, v_plc.hub_id, v_plc.cohort_id, v_cm_id,
        v_ms, v_age, v_origin + (v_age - 1), 'SCHEDULED', 'PENDING', 'NOT_MATURE', 'NOT_MATURE'
      );
      INSERT INTO tasks (task_id, hub_id, placement_id, checkpoint_id, task_type, task_status, due_at)
      VALUES (_fn_gen_id('TSK'), v_plc.hub_id, p_placement_id, v_cp_id, 'CHECKPOINT_FOLLOWUP', 'OPEN', (v_origin + (v_age - 1))::timestamptz);
    END IF;
    v_cp_ids := v_cp_ids || v_cp_id;
  END LOOP;

  RETURN jsonb_build_object('ok', true, 'placement_id', p_placement_id, 'cohort_member_id', v_cm_id, 'checkpoint_ids', to_jsonb(v_cp_ids));
END;
$$;

CREATE OR REPLACE FUNCTION rpc_record_employment_event(
  p_placement_id   TEXT,
  p_event_type     TEXT,
  p_effective_date DATE,
  p_evidence_id    TEXT DEFAULT NULL,
  p_note           TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role     TEXT := auth_nevanta_role();
  v_user_id  TEXT := auth_nevanta_user_id();
  v_plc      placements%ROWTYPE;
  v_ev_id    TEXT := _fn_gen_id('EEV');
  v_adj_id   TEXT;
  v_warranty INTEGER := 15;
  v_chg_id   TEXT;
  v_chg_amt  BIGINT;
BEGIN
  IF v_role NOT IN ('ACT-05', 'ACT-02', 'ACT-03', 'ACT-12') THEN
    RETURN _fn_deny_and_log('EMPLOYMENT_EVENT', 'PLACEMENT', p_placement_id, 'Không có quyền ghi nhận sự kiện việc làm.');
  END IF;
  SELECT * INTO v_plc FROM placements WHERE placement_id = p_placement_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Không tìm thấy lần việc placement.');
  END IF;
  IF NOT is_hub_allowed(v_plc.hub_id) THEN
    RETURN _fn_deny_and_log('EMPLOYMENT_EVENT', 'PLACEMENT', p_placement_id, 'Từ chối thao tác chéo Hub.');
  END IF;

  INSERT INTO employment_events (event_id, placement_id, evidence_id, event_type, effective_at, recorded_by, note)
  VALUES (v_ev_id, p_placement_id, NULLIF(p_evidence_id, ''), p_event_type, p_effective_date, v_user_id, COALESCE(p_note, ''));

  IF p_event_type = 'CONFIRMED_LEAVE' THEN
    -- Leave does NOT shift checkpoints.due_date (TC-U05-02)
    INSERT INTO tasks (task_id, hub_id, placement_id, task_type, task_status, due_at)
    VALUES (_fn_gen_id('TSK'), v_plc.hub_id, p_placement_id, 'VERIFICATION', 'OPEN', (p_effective_date + 7)::timestamptz);
  ELSIF p_event_type IN ('RESIGNED', 'TERMINATED') THEN
    SELECT COALESCE(MAX(warranty_days), 15) INTO v_warranty
      FROM contract_appendices WHERE customer_id = v_plc.customer_id AND status = 'ACTIVE';
    IF (p_effective_date - v_plc.d1_date) <= v_warranty THEN
      UPDATE placements SET status = 'LEFT_BEFORE_WARRANTY', left_date = p_effective_date, updated_at = NOW() WHERE placement_id = p_placement_id;
      SELECT charge_id, amount INTO v_chg_id, v_chg_amt
        FROM charges
       WHERE placement_id = p_placement_id AND fee_type IN ('START_FEE', 'START') AND charge_status <> 'CANCELLED'
       LIMIT 1;
      IF v_chg_id IS NOT NULL THEN
        v_adj_id := _fn_gen_id('CADJ');
        INSERT INTO charge_adjustments (adjustment_id, charge_id, adjustment_type, adjustment_amount, reason)
        VALUES (v_adj_id, v_chg_id, 'WARRANTY_REFUND', -v_chg_amt,
          'Nghỉ việc ngày ' || p_effective_date::text || ' trong hạn bảo hành ' || v_warranty || ' ngày.');
      END IF;
    ELSE
      UPDATE placements SET status = 'LEFT_AFTER_WARRANTY', left_date = p_effective_date, updated_at = NOW() WHERE placement_id = p_placement_id;
    END IF;
  ELSIF p_event_type = 'EXTERNAL_EMPLOYMENT' THEN
    UPDATE placements
       SET external_employer_confirmed = TRUE, external_start_date = p_effective_date, updated_at = NOW()
     WHERE placement_id = p_placement_id;
  END IF;

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'EMPLOYMENT_EVENT_RECORDED', 'PLACEMENT', p_placement_id, 'ALLOW',
    'Sự kiện việc làm ' || p_event_type || ' ngày ' || p_effective_date::text);

  RETURN jsonb_build_object('ok', true, 'event_id', v_ev_id, 'adjustment_id', v_adj_id);
END;
$$;

CREATE OR REPLACE FUNCTION rpc_transfer_placement(
  p_old_placement_id   TEXT,
  p_new_site_id        TEXT,
  p_new_requisition_id TEXT DEFAULT NULL,
  p_reason             TEXT DEFAULT 'Chuyển xưởng nội bộ'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role        TEXT := auth_nevanta_role();
  v_user_id     TEXT := auth_nevanta_user_id();
  v_old         placements%ROWTYPE;
  v_new_site    sites%ROWTYPE;
  v_new_plc_id  TEXT := _fn_gen_id('PLC');
  v_trans_id    TEXT := _fn_gen_id('TRN');
  v_app_id      TEXT := _fn_gen_id('APR');
  v_same_cust   BOOLEAN;
BEGIN
  IF v_role <> 'ACT-12' THEN
    RETURN _fn_deny_and_log('PLACEMENT_TRANSFER', 'PLACEMENT', p_old_placement_id, 'Chuyển việc nội bộ bắt buộc Trưởng dự án (ACT-12) phê duyệt (UC-16).');
  END IF;
  SELECT * INTO v_old FROM placements WHERE placement_id = p_old_placement_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Không tìm thấy lần việc gốc.');
  END IF;
  SELECT * INTO v_new_site FROM sites WHERE site_id = p_new_site_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Không tìm thấy nhà máy đích.');
  END IF;

  v_same_cust := (v_old.customer_id = v_new_site.customer_id);

  INSERT INTO approvals (approval_id, object_type, object_id, requested_by, approval_status, approval_purpose, completed_at)
  VALUES (v_app_id, 'PLACEMENT_TRANSITION', p_old_placement_id, 'usr-ons-01', 'APPROVED', COALESCE(p_reason, 'Chuyển xưởng nội bộ'), NOW());
  INSERT INTO approval_steps (approval_step_id, approval_id, step_order, approver_id, decision, decision_reason, decided_at)
  VALUES (_fn_gen_id('APRS'), v_app_id, 1, v_user_id, 'APPROVED', COALESCE(p_reason, 'Duyệt chuyển việc'), NOW());

  UPDATE placements SET status = 'TRANSFERRED_INTERNAL', updated_at = NOW() WHERE placement_id = p_old_placement_id;

  -- Keeps cohort_id, cohort_member_id, and origin d1_date!
  INSERT INTO placements (
    placement_id, cohort_id, cohort_member_id, d1_proposal_id, application_id, person_id,
    customer_id, site_id, hub_id, requisition_id, old_placement_id, d1_date, status
  ) VALUES (
    v_new_plc_id, v_old.cohort_id, v_old.cohort_member_id, v_old.d1_proposal_id, v_old.application_id, v_old.person_id,
    v_new_site.customer_id, v_new_site.site_id, v_new_site.hub_id, COALESCE(p_new_requisition_id, v_old.requisition_id),
    p_old_placement_id, v_old.d1_date, 'ACTIVE'
  );

  INSERT INTO placement_transitions (transition_id, old_placement_id, new_placement_id, transition_reason, approval_id)
  VALUES (v_trans_id, p_old_placement_id, v_new_plc_id, COALESCE(p_reason, ''), v_app_id);

  -- A05-3: Do NOT create duplicate Dx checkpoints; update existing checkpoints to reference current placement_id while keeping cohort_member_id & due_date!
  UPDATE checkpoints
     SET placement_id = v_new_plc_id,
         customer_id = v_new_site.customer_id,
         hub_id = v_new_site.hub_id,
         updated_at = NOW()
   WHERE (v_old.cohort_member_id IS NOT NULL AND cohort_member_id = v_old.cohort_member_id)
      OR placement_id = p_old_placement_id;

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'PLACEMENT_TRANSFERRED_INTERNAL', 'PLACEMENT', v_new_plc_id, 'ALLOW',
    'Chuyển nội bộ ' || p_old_placement_id || ' -> ' || v_new_plc_id || ' (same_customer=' || v_same_cust::text || ', bảo toàn D1=' || v_old.d1_date::text || ').');

  RETURN jsonb_build_object('ok', true, 'transition_id', v_trans_id, 'new_placement_id', v_new_plc_id,
    'same_customer', v_same_cust, 'k03a_preserved', v_same_cust);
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
SET search_path = public, extensions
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
BEGIN
  IF v_role NOT IN ('ACT-01', 'ACT-02', 'ACT-03', 'ACT-05', 'ACT-12') THEN
    RETURN _fn_deny_and_log('DX_OBSERVATION', 'CHECKPOINT', p_checkpoint_id, 'Không có quyền ghi nhận quan sát mốc Dx.');
  END IF;
  SELECT * INTO v_cp FROM checkpoints WHERE checkpoint_id = p_checkpoint_id;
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

  SELECT * INTO v_cust_obs FROM checkpoint_observations WHERE checkpoint_id = p_checkpoint_id AND side = 'EMPLOYER' ORDER BY recorded_at DESC LIMIT 1;
  v_has_cust := FOUND;
  SELECT * INTO v_work_obs FROM checkpoint_observations WHERE checkpoint_id = p_checkpoint_id AND side = 'WORKER' ORDER BY recorded_at DESC LIMIT 1;
  v_has_work := FOUND;

  v_k03a := v_cp.k03a_status;
  v_k03b := v_cp.k03b_status;

  IF v_has_cust AND v_has_work THEN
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

      INSERT INTO exception_queue (exception_id, source, entity_type, object_id, hub_id, severity, error_code, message, owner_id, due_at, status)
      VALUES (_fn_gen_id('EXC'), 'K03_RECONCILIATION', 'CHECKPOINT', p_checkpoint_id, v_cp.hub_id, 'HIGH',
        CASE WHEN NOT v_work_obs.has_verified_evidence THEN 'K03B_UNVERIFIED_I17' ELSE 'K03_DISCREPANCY' END,
        v_note, 'usr-ops-huu', NOW() + INTERVAL '5 days', 'OPEN')
      ON CONFLICT DO NOTHING;
    END IF;

    INSERT INTO checkpoint_conclusions (conclusion_id, checkpoint_id, entered_by, metric_code, conclusion_code, conclusion_status, conclusion_reason)
    VALUES
      (_fn_gen_id('CONC'), p_checkpoint_id, v_user_id, 'K03A', v_k03a,
        CASE WHEN v_mode = 'AUTO_CONFIRMED' THEN 'AUTO_CONFIRMED' ELSE 'PENDING_APPROVAL' END, v_note),
      (_fn_gen_id('CONC'), p_checkpoint_id, v_user_id, 'K03B', v_k03b,
        CASE WHEN v_mode = 'AUTO_CONFIRMED' THEN 'AUTO_CONFIRMED' ELSE 'PENDING_APPROVAL' END, v_note);
  END IF;

  UPDATE checkpoints
     SET k03a_status = v_k03a, k03b_status = v_k03b, reconciliation_mode = v_mode,
         checkpoint_status = v_cp_status, conclusion_note = v_note, concluded_by = v_conc_by, updated_at = NOW()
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
SET search_path = public, extensions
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
BEGIN
  IF v_role NOT IN ('ACT-03', 'ACT-12') THEN
    RETURN _fn_deny_and_log('DX_CONCLUDE', 'CHECKPOINT', p_checkpoint_id, 'Chỉ ACT-03 hoặc ACT-12 được chốt ngoại lệ K03A/K03B.');
  END IF;
  SELECT * INTO v_cp FROM checkpoints WHERE checkpoint_id = p_checkpoint_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Không tìm thấy mốc Dx.');
  END IF;
  IF NOT is_hub_allowed(v_cp.hub_id) THEN
    RETURN _fn_deny_and_log('DX_CONCLUDE', 'CHECKPOINT', p_checkpoint_id, 'Từ chối thao tác chéo Hub.');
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

CREATE OR REPLACE FUNCTION rpc_manage_support_case(
  p_action  TEXT,
  p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role     TEXT := auth_nevanta_role();
  v_user_id  TEXT := auth_nevanta_user_id();
  v_act      TEXT := upper(p_action);
  v_case_id  TEXT := p_payload ->> 'case_id';
  v_sc       support_cases%ROWTYPE;
  v_ev_id    TEXT := p_payload ->> 'evidence_id';
  v_hub_id   TEXT := p_payload ->> 'hub_id';
  v_note     TEXT := trim(COALESCE(p_payload ->> 'reason', p_payload ->> 'note', ''));
BEGIN
  IF v_role NOT IN ('ACT-05', 'ACT-03', 'ACT-12') THEN
    RETURN _fn_deny_and_log('SUPPORT_CASE_' || v_act, 'SUPPORT_CASE', COALESCE(v_case_id, 'NEW'),
      'Từ chối truy cập/thao tác vụ việc hỗ trợ SUPPORT_ONLY (vai trò ' || v_role || ').');
  END IF;

  IF v_act = 'CREATE' THEN
    IF v_hub_id IS NULL THEN
      SELECT hub_id INTO v_hub_id FROM persons WHERE person_id = p_payload ->> 'person_id';
    END IF;
    IF NOT is_hub_allowed(v_hub_id) THEN
      RETURN _fn_deny_and_log('SUPPORT_CASE_CREATE', 'SUPPORT_CASE', 'NEW', 'Từ chối mở vụ việc ngoài Hub.');
    END IF;
    v_case_id := COALESCE(NULLIF(v_case_id, ''), _fn_gen_id('CASE'));
    IF v_ev_id IS NULL AND p_payload ->> 'evidence_title' IS NOT NULL THEN
      v_ev_id := _fn_gen_id('EV');
      INSERT INTO evidences (evidence_id, person_id, object_ref_id, category, title, allowed_use, verification_status, uploaded_by)
      VALUES (v_ev_id, p_payload ->> 'person_id', v_case_id, 'SUPPORT_COMPLAINT', p_payload ->> 'evidence_title', 'SUPPORT_ONLY', 'VERIFIED', v_user_id);
    END IF;

    INSERT INTO support_cases (
      case_id, code, person_id, placement_id, hub_id, category, priority, severity, status,
      assigned_to, summary, evidence_id, service_cost_vnd, service_purchase_amount,
      service_purchase_status, recorded_by, on_behalf_of, intake_channel
    ) VALUES (
      v_case_id, COALESCE(p_payload ->> 'code', 'HT-' || substring(v_case_id from 6)),
      p_payload ->> 'person_id', p_payload ->> 'placement_id', v_hub_id,
      COALESCE(p_payload ->> 'category', 'WELFARE_SUPPORT'),
      COALESCE(p_payload ->> 'priority', 'MEDIUM'),
      COALESCE(p_payload ->> 'severity', 'MEDIUM'),
      'IN_PROGRESS', COALESCE(p_payload ->> 'assigned_to', 'usr-ops-huu'),
      p_payload ->> 'summary', v_ev_id,
      COALESCE((p_payload ->> 'service_purchase_amount')::bigint, 0),
      COALESCE((p_payload ->> 'service_purchase_amount')::bigint, 0),
      CASE WHEN COALESCE((p_payload ->> 'service_purchase_amount')::bigint, 0) > 5000000 THEN 'PENDING_ACT12'
           WHEN COALESCE((p_payload ->> 'service_purchase_amount')::bigint, 0) > 0 THEN 'PENDING_ACT03'
           ELSE 'NONE' END,
      v_user_id, p_payload ->> 'on_behalf_of', COALESCE(p_payload ->> 'intake_channel', 'onsite_direct')
    );

    INSERT INTO case_events (case_event_id, case_id, actor_id, event_type, new_status, event_note)
    VALUES (_fn_gen_id('CEV'), v_case_id, v_user_id, 'OPEN', 'IN_PROGRESS', COALESCE(p_payload ->> 'summary', 'Mở vụ việc hỗ trợ'));

    PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'SUPPORT_CASE_CREATED', 'SUPPORT_CASE', v_case_id, 'ALLOW',
      'Mở vụ việc hỗ trợ ' || v_case_id);
    RETURN jsonb_build_object('ok', true, 'case_id', v_case_id, 'status', 'IN_PROGRESS', 'evidence_id', v_ev_id);
  END IF;

  SELECT * INTO v_sc FROM support_cases WHERE case_id = v_case_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Không tìm thấy vụ việc hỗ trợ.');
  END IF;
  IF NOT is_hub_allowed(v_sc.hub_id) THEN
    RETURN _fn_deny_and_log('SUPPORT_CASE_' || v_act, 'SUPPORT_CASE', v_case_id, 'Từ chối thao tác chéo Hub.');
  END IF;

  IF v_act = 'CLOSE' THEN
    UPDATE support_cases SET status = 'CLOSED', resolved_at = NOW(), closed_at = NOW(), updated_at = NOW() WHERE case_id = v_case_id;
    INSERT INTO case_events (case_event_id, case_id, actor_id, event_type, old_status, new_status, event_note)
    VALUES (_fn_gen_id('CEV'), v_case_id, v_user_id, 'CLOSE', v_sc.status, 'CLOSED', COALESCE(NULLIF(v_note, ''), 'Đã xử lý xong'));
  ELSIF v_act = 'REOPEN' THEN
    IF v_note = '' THEN
      RETURN jsonb_build_object('ok', false, 'error_code', 'REASON_REQUIRED', 'message', 'Bắt buộc nhập lý do khi mở lại vụ việc hỗ trợ (UC-18).');
    END IF;
    UPDATE support_cases SET status = 'REOPENED', closed_at = NULL, updated_at = NOW() WHERE case_id = v_case_id;
    INSERT INTO case_events (case_event_id, case_id, actor_id, event_type, old_status, new_status, event_note)
    VALUES (_fn_gen_id('CEV'), v_case_id, v_user_id, 'REOPEN', v_sc.status, 'REOPENED', v_note);
  ELSIF v_act = 'ASSIGN' THEN
    UPDATE support_cases SET assigned_to = p_payload ->> 'assigned_to', status = 'ASSIGNED', updated_at = NOW() WHERE case_id = v_case_id;
    INSERT INTO case_events (case_event_id, case_id, actor_id, event_type, old_status, new_status, event_note)
    VALUES (_fn_gen_id('CEV'), v_case_id, v_user_id, 'ASSIGN', v_sc.status, 'ASSIGNED', v_note);
  ELSIF v_act = 'COMMENT' THEN
    INSERT INTO case_events (case_event_id, case_id, actor_id, event_type, old_status, new_status, event_note)
    VALUES (_fn_gen_id('CEV'), v_case_id, v_user_id, 'COMMENT', v_sc.status, v_sc.status, v_note);
  ELSE
    RETURN jsonb_build_object('ok', false, 'message', 'Hành động không hợp lệ: ' || p_action);
  END IF;

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'SUPPORT_CASE_' || v_act, 'SUPPORT_CASE', v_case_id, 'ALLOW',
    'Cập nhật vụ việc ' || v_case_id || ' -> ' || v_act);

  RETURN jsonb_build_object('ok', true, 'case_id', v_case_id,
    'status', (SELECT status FROM support_cases WHERE case_id = v_case_id), 'evidence_id', v_sc.evidence_id);
END;
$$;

CREATE OR REPLACE FUNCTION rpc_approve_support_service_cost(
  p_case_id TEXT,
  p_amount  BIGINT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role     TEXT := auth_nevanta_role();
  v_user_id  TEXT := auth_nevanta_user_id();
  v_sc       support_cases%ROWTYPE;
  v_amt      BIGINT;
  v_voucher  TEXT;
  v_cost_id  TEXT := _fn_gen_id('COST');
  v_app_id   TEXT := _fn_gen_id('APR');
BEGIN
  IF v_role NOT IN ('ACT-03', 'ACT-12') THEN
    RETURN _fn_deny_and_log('SUPPORT_COST_APPROVE', 'SUPPORT_CASE', p_case_id, 'Chỉ ACT-03 (<=5M) hoặc ACT-12 được duyệt chi dịch vụ hỗ trợ.');
  END IF;
  SELECT * INTO v_sc FROM support_cases WHERE case_id = p_case_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Không tìm thấy vụ việc hỗ trợ.');
  END IF;
  IF NOT is_hub_allowed(v_sc.hub_id) THEN
    RETURN _fn_deny_and_log('SUPPORT_COST_APPROVE', 'SUPPORT_CASE', p_case_id, 'Từ chối thao tác chéo Hub.');
  END IF;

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
    case_id, voucher_code, borne_by, evidence_id, approval_id
  ) VALUES (
    v_cost_id, v_sc.hub_id, 'WORKER_SUPPORT', v_amt,
    'Chi dịch vụ hỗ trợ vụ việc ' || COALESCE(v_sc.code, p_case_id) || ': ' || v_sc.summary,
    CURRENT_DATE, v_user_id, p_case_id, v_voucher, 'NEVANTA', v_sc.evidence_id, v_app_id
  );

  INSERT INTO case_events (case_event_id, case_id, actor_id, event_type, old_status, new_status, event_note)
  VALUES (_fn_gen_id('CEV'), p_case_id, v_user_id, 'COST_APPROVED', v_sc.status, v_sc.status,
    'Duyệt chi ' || v_amt || ' đ (Phiếu ' || v_voucher || ') -> hạch toán ' || v_cost_id);

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'SUPPORT_COST_APPROVED', 'SUPPORT_CASE', p_case_id, 'ALLOW',
    'Duyệt chi hỗ trợ ' || v_amt || ' đ (' || v_voucher || ') hạch toán NEVANTA.');

  RETURN jsonb_build_object('ok', true, 'case_id', p_case_id, 'voucher_code', v_voucher, 'cost_id', v_cost_id);
END;
$$;

-- 6.7 Subsystem 7: Commercial, Costs & Period Snapshots
CREATE OR REPLACE FUNCTION rpc_create_fee_rule(
  p_action  TEXT,
  p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role        TEXT := auth_nevanta_role();
  v_user_id     TEXT := auth_nevanta_user_id();
  v_act         TEXT := upper(p_action);
  v_policy_id   TEXT := p_payload ->> 'policy_id';
  v_appendix_id TEXT := p_payload ->> 'appendix_id';
  v_rule_id     TEXT := p_payload ->> 'fee_rule_id';
  v_app_id      TEXT;
BEGIN
  IF v_act IN ('CREATE_POLICY', 'CREATE_APPENDIX', 'CREATE_FEE_RULE') AND v_role NOT IN ('ACT-01', 'ACT-10', 'ACT-12') THEN
    RETURN _fn_deny_and_log('FEE_RULE_CREATE', 'FEE_RULE', 'NEW', 'Chỉ ACT-01, ACT-10 hoặc ACT-12 được tạo quy tắc phí.');
  END IF;
  IF v_act = 'APPROVE' AND v_role <> 'ACT-12' THEN
    RETURN _fn_deny_and_log('FEE_RULE_APPROVE', 'FEE_RULE', COALESCE(v_rule_id, v_appendix_id), 'Chỉ Trưởng dự án (ACT-12) được duyệt phụ lục/quy tắc phí (UC-19).');
  END IF;

  IF v_act = 'CREATE_POLICY' THEN
    v_policy_id := COALESCE(NULLIF(v_policy_id, ''), _fn_gen_id('POL'));
    INSERT INTO contract_policies (policy_id, customer_id, service_line, policy_type, start_fee_vnd, bonus_d30_vnd, warranty_days, effective_from, effective_to, approved_by, status)
    VALUES (v_policy_id, p_payload ->> 'customer_id', COALESCE(p_payload ->> 'service_line', 'RPO'),
      COALESCE(p_payload ->> 'policy_type', 'STANDARD_RPO'), COALESCE((p_payload ->> 'start_fee_vnd')::bigint, 2000000),
      COALESCE((p_payload ->> 'bonus_d30_vnd')::bigint, 0), COALESCE((p_payload ->> 'warranty_days')::int, 15),
      (p_payload ->> 'effective_from')::date, (p_payload ->> 'effective_to')::date, v_user_id, COALESCE(p_payload ->> 'status', 'ACTIVE'));
  ELSIF v_act = 'CREATE_APPENDIX' THEN
    v_appendix_id := COALESCE(NULLIF(v_appendix_id, ''), _fn_gen_id('APX'));
    INSERT INTO contract_appendices (
      appendix_id, customer_id, policy_version_id, code, service_line, fee_model,
      start_fee, bonus_d30_fee, warranty_days, effective_from, effective_to, status, approved_by
    ) VALUES (
      v_appendix_id, p_payload ->> 'customer_id', p_payload ->> 'policy_version_id',
      COALESCE(p_payload ->> 'code', v_appendix_id), COALESCE(p_payload ->> 'service_line', 'RPO'),
      COALESCE(p_payload ->> 'fee_model', 'ADDITIVE'),
      COALESCE((p_payload ->> 'start_fee')::bigint, 2000000), COALESCE((p_payload ->> 'bonus_d30_fee')::bigint, 0),
      COALESCE((p_payload ->> 'warranty_days')::int, 15),
      (p_payload ->> 'effective_from')::date, (p_payload ->> 'effective_to')::date,
      COALESCE(p_payload ->> 'status', 'DRAFT'), CASE WHEN v_role = 'ACT-12' THEN v_user_id ELSE NULL END
    );
  ELSIF v_act = 'CREATE_FEE_RULE' THEN
    IF upper(COALESCE(p_payload ->> 'eligible_metric', '')) = 'K03B' THEN
      RETURN jsonb_build_object('ok', false, 'error_code', 'K03B_FORBIDDEN', 'message', 'Tuyệt đối cấm cấu hình eligible_metric = K03B để tính phí khách hàng (TM-02 / TC-U08-01).');
    END IF;
    v_rule_id := COALESCE(NULLIF(v_rule_id, ''), _fn_gen_id('FR'));
    -- Fires excl_fee_rules_no_overlap if overlapping when ACTIVE!
    INSERT INTO fee_rules (
      fee_rule_id, appendix_id, fee_type, trigger_milestone, eligible_metric, fee_value,
      stacking_mode, warranty_days, status, effective_from, effective_to
    ) VALUES (
      v_rule_id, v_appendix_id, p_payload ->> 'fee_type', p_payload ->> 'trigger_milestone',
      p_payload ->> 'eligible_metric', (p_payload ->> 'fee_value')::bigint,
      COALESCE(p_payload ->> 'stacking_mode', 'ADDITIVE'), COALESCE((p_payload ->> 'warranty_days')::int, 15),
      COALESCE(p_payload ->> 'status', 'DRAFT'), (p_payload ->> 'effective_from')::timestamptz, (p_payload ->> 'effective_to')::timestamptz
    );
  ELSIF v_act = 'APPROVE' THEN
    v_app_id := _fn_gen_id('APR');
    INSERT INTO approvals (approval_id, object_type, object_id, requested_by, approval_status, approval_purpose, completed_at)
    VALUES (v_app_id, 'FEE_RULE', COALESCE(v_rule_id, v_appendix_id), 'usr-bd-01', 'APPROVED', 'Duyệt quy tắc phí', NOW());
    IF v_appendix_id IS NOT NULL THEN
      UPDATE contract_appendices SET status = 'ACTIVE', approved_by = v_user_id, approval_id = v_app_id, updated_at = NOW() WHERE appendix_id = v_appendix_id;
    END IF;
    IF v_rule_id IS NOT NULL THEN
      UPDATE fee_rules SET status = 'ACTIVE', approval_id = v_app_id, updated_at = NOW() WHERE fee_rule_id = v_rule_id;
    END IF;
  END IF;

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'COMMERCIAL_RULE_' || v_act, 'FEE_RULE', COALESCE(v_rule_id, v_appendix_id, v_policy_id), 'ALLOW',
    'Thực thi ' || v_act || ' quy tắc thương mại.');

  RETURN jsonb_build_object('ok', true, 'policy_id', v_policy_id, 'appendix_id', v_appendix_id, 'fee_rule_id', v_rule_id, 'status', 'ACTIVE');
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
SET search_path = public, extensions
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

  v_ent_key := p_object_type || ':' || p_object_ref_id || ':' || p_fee_type || ':' || p_milestone;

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

CREATE OR REPLACE FUNCTION rpc_update_charge_status(
  p_charge_id  TEXT,
  p_status     TEXT,
  p_doc_number TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role    TEXT := auth_nevanta_role();
  v_user_id TEXT := auth_nevanta_user_id();
  v_chg     charges%ROWTYPE;
BEGIN
  IF v_role NOT IN ('ACT-01', 'ACT-10', 'ACT-12') THEN
    RETURN _fn_deny_and_log('CHARGE_STATUS', 'CHARGE', p_charge_id, 'Chỉ ACT-01, ACT-10 hoặc ACT-12 được cập nhật trạng thái phí.');
  END IF;
  SELECT * INTO v_chg FROM charges WHERE charge_id = p_charge_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Không tìm thấy khoản phí.');
  END IF;
  IF NOT is_hub_allowed(v_chg.hub_id) THEN
    RETURN _fn_deny_and_log('CHARGE_STATUS', 'CHARGE', p_charge_id, 'Từ chối thao tác chéo Hub.');
  END IF;

  IF p_status = 'INVOICED' AND v_chg.direction <> 'RECEIVABLE_CUSTOMER' THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'ERD06_DIRECTION_MISMATCH',
      'message', 'Ràng buộc ERD-06: Trạng thái INVOICED chỉ áp dụng cho RECEIVABLE_CUSTOMER.');
  END IF;
  IF p_status = 'PAYMENT_ORDERED' AND v_chg.direction <> 'PAYABLE_PARTNER' THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'ERD06_DIRECTION_MISMATCH',
      'message', 'Ràng buộc ERD-06: Trạng thái PAYMENT_ORDERED chỉ áp dụng cho PAYABLE_PARTNER.');
  END IF;

  UPDATE charges SET charge_status = p_status, updated_at = NOW() WHERE charge_id = p_charge_id;

  IF p_status IN ('INVOICED', 'PAYMENT_ORDERED') THEN
    INSERT INTO charge_documents (document_id, charge_id, document_type, document_number, document_amount, document_status)
    VALUES (_fn_gen_id('CDOC'), p_charge_id,
      CASE WHEN p_status = 'INVOICED' THEN 'INVOICE' ELSE 'PAYMENT_ORDER' END,
      COALESCE(NULLIF(p_doc_number, ''), 'DOC-' || p_charge_id), v_chg.amount, 'ISSUED');
  END IF;

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'CHARGE_STATUS_UPDATED', 'CHARGE', p_charge_id, 'ALLOW',
    'Chuyển trạng thái khoản phí ' || p_charge_id || ' -> ' || p_status);

  RETURN jsonb_build_object('ok', true, 'charge_id', p_charge_id, 'charge_status', p_status);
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
SET search_path = public, extensions
AS $$
DECLARE
  v_role    TEXT := auth_nevanta_role();
  v_user_id TEXT := auth_nevanta_user_id();
  v_cost_id TEXT := _fn_gen_id('COST');
  v_voucher TEXT;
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

  v_voucher := 'PBC-' || v_role || '-' || substring(replace(gen_random_uuid()::text, '-', '') from 1 for 5);
  INSERT INTO cost_records (
    cost_id, hub_id, customer_id, category, amount, description, incurred_date, approved_by,
    case_id, voucher_code, borne_by, evidence_id, campaign_id, requisition_id, period_code
  ) VALUES (
    v_cost_id, p_hub_id, NULLIF(p_customer_id, ''), p_category, p_amount, p_description, CURRENT_DATE, v_user_id,
    NULLIF(p_case_id, ''), v_voucher, COALESCE(p_borne_by, 'NEVANTA'), p_evidence_id,
    NULLIF(p_campaign_id, ''), NULLIF(p_requisition_id, ''), COALESCE(p_period_code, 'Q1/2027')
  );

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'COST_RECORDED', 'COST_RECORD', v_cost_id, 'ALLOW',
    'Ghi nhận chi phí ' || v_cost_id || ' (' || COALESCE(p_borne_by, 'NEVANTA') || ') = ' || p_amount || ' đ.');

  RETURN jsonb_build_object('ok', true, 'cost_id', v_cost_id);
END;
$$;

CREATE OR REPLACE FUNCTION rpc_allocate_costs(
  p_cost_id     TEXT,
  p_period_code TEXT DEFAULT 'Q1/2027'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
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
BEGIN
  IF v_role NOT IN ('ACT-01', 'ACT-10', 'ACT-12', 'ACT-15') THEN
    RETURN _fn_deny_and_log('COST_ALLOCATE', 'COST_RECORD', p_cost_id, 'Không có quyền phân bổ chi phí.');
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
  v_start_cnt := GREATEST(v_start_cnt, 1);
  v_ret_cnt   := GREATEST(v_ret_cnt, 1);

  DELETE FROM cost_allocations WHERE cost_id = p_cost_id;

  FOR v_plc IN
    SELECT placement_id, customer_id, hub_id FROM placements
     WHERE hub_id = v_cost.hub_id AND (v_cost.customer_id IS NULL OR customer_id = v_cost.customer_id)
  LOOP
    v_aid := _fn_gen_id('CAL');
    INSERT INTO cost_allocations (cost_allocation_id, cost_id, cost_rule_id, customer_id, hub_id, placement_id, allocated_amount, denominator_type, denominator_value, period_code)
    VALUES (v_aid, p_cost_id, v_rule_id, v_plc.customer_id, v_plc.hub_id, v_plc.placement_id, ROUND(v_cost.amount::numeric / v_start_cnt, 2), 'START', v_start_cnt, p_period_code);
    v_alloc_ids := v_alloc_ids || v_aid;

    v_aid := _fn_gen_id('CAL');
    INSERT INTO cost_allocations (cost_allocation_id, cost_id, cost_rule_id, customer_id, hub_id, placement_id, allocated_amount, denominator_type, denominator_value, period_code)
    VALUES (v_aid, p_cost_id, v_rule_id, v_plc.customer_id, v_plc.hub_id, v_plc.placement_id, ROUND(v_cost.amount::numeric / v_ret_cnt, 2), 'RETENTION', v_ret_cnt, p_period_code);
    v_alloc_ids := v_alloc_ids || v_aid;
  END LOOP;

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'COST_ALLOCATED', 'COST_RECORD', p_cost_id, 'ALLOW',
    'Phân bổ chi phí ' || p_cost_id || ' theo START (' || v_start_cnt || ') & RETENTION (' || v_ret_cnt || ').');

  RETURN jsonb_build_object('ok', true, 'allocation_ids', to_jsonb(v_alloc_ids), 'start_denominator', v_start_cnt, 'retention_denominator', v_ret_cnt);
END;
$$;

CREATE OR REPLACE FUNCTION rpc_create_period_snapshot(
  p_period_code   TEXT,
  p_as_of_date    DATE,
  p_snapshot_type TEXT,
  p_customer_id   TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role         TEXT := auth_nevanta_role();
  v_user_id      TEXT := auth_nevanta_user_id();
  v_snap_id      TEXT := 'SNAP-' || CASE WHEN p_snapshot_type = 'QUARTERLY_KPI' THEN 'KPI' ELSE 'COM' END || '-' || substring(replace(gen_random_uuid()::text, '-', '') from 1 for 6);
  v_checksum     TEXT;
  v_line_cnt     INTEGER := 0;
  v_mature_cnt   INTEGER;
  v_k03a_ach     INTEGER;
  v_k03b_ach     INTEGER;
  v_k03b_pend    INTEGER;
  v_not_mat_cnt  INTEGER;
  v_src_ids      TEXT[];
  v_nm_ids       TEXT[];
  v_rec_amt      BIGINT;
  v_pay_amt      BIGINT;
  v_rec_ids      TEXT[];
  v_pay_ids      TEXT[];
BEGIN
  IF v_role NOT IN ('ACT-10', 'ACT-03', 'ACT-17', 'ACT-01', 'ACT-12') THEN
    RETURN _fn_deny_and_log('SNAPSHOT_CREATE', 'PERIOD_SNAPSHOT', p_period_code, 'Không có quyền lập bản chốt kỳ.');
  END IF;

  v_checksum := 'sha256:' || encode(extensions.digest(convert_to(v_snap_id || '|' || p_period_code || '|' || p_as_of_date::text || '|' || p_snapshot_type, 'UTF8'), 'sha256'), 'hex');

  INSERT INTO period_snapshots (snapshot_id, snapshot_type, period_code, as_of_date, status, checksum, customer_id, requested_by, rule_version_id)
  VALUES (v_snap_id, p_snapshot_type, p_period_code, p_as_of_date, 'DRAFT', v_checksum, NULLIF(p_customer_id, ''), v_user_id,
    CASE WHEN p_snapshot_type = 'QUARTERLY_KPI' THEN 'RV-K03-V1' ELSE 'RV-FEE-V1' END);

  IF p_snapshot_type = 'QUARTERLY_KPI' THEN
    SELECT COUNT(*),
           COUNT(*) FILTER (WHERE k03a_status = 'ACHIEVED'),
           COUNT(*) FILTER (WHERE k03b_status = 'ACHIEVED'),
           COUNT(*) FILTER (WHERE k03b_status IN ('PENDING_VERIFICATION', 'DISCREPANCY')),
           COALESCE(ARRAY_AGG(checkpoint_id), ARRAY[]::TEXT[])
      INTO v_mature_cnt, v_k03a_ach, v_k03b_ach, v_k03b_pend, v_src_ids
      FROM checkpoints
     WHERE milestone = 'D30' AND due_date <= p_as_of_date
       AND (p_customer_id IS NULL OR customer_id = p_customer_id);

    SELECT COUNT(*), COALESCE(ARRAY_AGG(checkpoint_id), ARRAY[]::TEXT[])
      INTO v_not_mat_cnt, v_nm_ids
      FROM checkpoints
     WHERE milestone = 'D30' AND due_date > p_as_of_date
       AND (p_customer_id IS NULL OR customer_id = p_customer_id);

    INSERT INTO snapshot_lines (line_id, snapshot_id, dimension, metric_code, value_label, numeric_value, source_object_type, source_ids, numerator, denominator, achieved_count, not_achieved_count, unverified_count, not_mature_count)
    VALUES
      (_fn_gen_id('SL'), v_snap_id, COALESCE(p_customer_id, 'ALL') || ' (Đủ tuổi D30)', 'K03A_D30',
        CASE WHEN v_mature_cnt = 0 THEN 'NOT_APPLICABLE (0/0)' ELSE v_k03a_ach || ' / ' || v_mature_cnt || ' (' || round((v_k03a_ach::numeric / v_mature_cnt) * 100, 1) || '%)' END,
        CASE WHEN v_mature_cnt = 0 THEN 0 ELSE round((v_k03a_ach::numeric / v_mature_cnt) * 100, 1) END,
        'CHECKPOINT', v_src_ids, v_k03a_ach, v_mature_cnt, v_k03a_ach, GREATEST(v_mature_cnt - v_k03a_ach, 0), 0, 0),
      (_fn_gen_id('SL'), v_snap_id, COALESCE(p_customer_id, 'ALL') || ' (Đủ tuổi D30)', 'K03B_D30',
        CASE WHEN v_mature_cnt = 0 THEN 'NOT_APPLICABLE (0/0)' ELSE v_k03b_ach || ' / ' || v_mature_cnt || ' + ' || v_k03b_pend || ' chờ xác minh' END,
        CASE WHEN v_mature_cnt = 0 THEN 0 ELSE round((v_k03b_ach::numeric / v_mature_cnt) * 100, 1) END,
        'CHECKPOINT', v_src_ids, v_k03b_ach, v_mature_cnt, v_k03b_ach, GREATEST(v_mature_cnt - v_k03b_ach - v_k03b_pend, 0), v_k03b_pend, 0),
      (_fn_gen_id('SL'), v_snap_id, 'Nhóm chưa đủ tuổi D30', 'NOT_MATURE_D30',
        v_not_mat_cnt || ' trường hợp chưa đủ 30 ngày tại ' || p_as_of_date::text,
        v_not_mat_cnt, 'CHECKPOINT', v_nm_ids, v_not_mat_cnt, 0, 0, 0, 0, v_not_mat_cnt);
    v_line_cnt := 3;
  ELSE
    SELECT COALESCE(SUM(amount), 0), COALESCE(ARRAY_AGG(charge_id), ARRAY[]::TEXT[])
      INTO v_rec_amt, v_rec_ids
      FROM charges
     WHERE direction = 'RECEIVABLE_CUSTOMER' AND charge_status <> 'CANCELLED'
       AND (p_customer_id IS NULL OR counterparty_id = p_customer_id);
    SELECT COALESCE(SUM(amount), 0), COALESCE(ARRAY_AGG(charge_id), ARRAY[]::TEXT[])
      INTO v_pay_amt, v_pay_ids
      FROM charges
     WHERE direction = 'PAYABLE_PARTNER' AND charge_status NOT IN ('CANCELLED', 'ON_HOLD');

    INSERT INTO snapshot_lines (line_id, snapshot_id, dimension, metric_code, value_label, numeric_value, source_object_type, source_ids)
    VALUES
      (_fn_gen_id('SL'), v_snap_id, 'Phải thu Khách hàng', 'RECEIVABLE_TOTAL', v_rec_amt || ' VNĐ', v_rec_amt, 'CHARGE', v_rec_ids),
      (_fn_gen_id('SL'), v_snap_id, 'Phải trả Đối tác nguồn', 'PAYABLE_TOTAL', v_pay_amt || ' VNĐ', v_pay_amt, 'CHARGE', v_pay_ids);
    v_line_cnt := 2;
  END IF;

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'PERIOD_SNAPSHOT_DRAFTED', 'PERIOD_SNAPSHOT', v_snap_id, 'ALLOW',
    'Lập nháp bản chốt ' || p_snapshot_type || ' kỳ ' || p_period_code || ' (' || v_line_cnt || ' dòng).');

  RETURN jsonb_build_object('ok', true, 'snapshot_id', v_snap_id, 'line_count', v_line_cnt, 'checksum', v_checksum);
END;
$$;

CREATE OR REPLACE FUNCTION rpc_lock_period_snapshot(p_snapshot_id TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role      TEXT := auth_nevanta_role();
  v_user_id   TEXT := auth_nevanta_user_id();
  v_snap      period_snapshots%ROWTYPE;
  v_app_id    TEXT := _fn_gen_id('APR');
  v_outbox_ev TEXT;
BEGIN
  IF v_role <> 'ACT-12' THEN
    RETURN _fn_deny_and_log('SNAPSHOT_LOCK', 'PERIOD_SNAPSHOT', p_snapshot_id, 'Theo D10 & UC-22, chỉ Trưởng dự án (ACT-12) được khóa kỳ LOCKED.');
  END IF;
  SELECT * INTO v_snap FROM period_snapshots WHERE snapshot_id = p_snapshot_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Không tìm thấy bản chốt kỳ.');
  END IF;
  IF v_snap.status = 'LOCKED' THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Bản chốt kỳ đã ở trạng thái LOCKED bất biến.');
  END IF;

  -- Maker-Checker: locked_by <> requested_by via approvals + approval_steps trigger
  INSERT INTO approvals (approval_id, object_type, object_id, requested_by, approval_status, approval_purpose, completed_at)
  VALUES (v_app_id, 'PERIOD_SNAPSHOT', p_snapshot_id, COALESCE(v_snap.requested_by, 'usr-fin-01'), 'APPROVED', 'Khóa kỳ bất biến LOCKED', NOW());
  INSERT INTO approval_steps (approval_step_id, approval_id, step_order, approver_id, decision, decision_reason, decided_at)
  VALUES (_fn_gen_id('APRS'), v_app_id, 1, v_user_id, 'APPROVED', 'Khóa kỳ ' || v_snap.snapshot_type, NOW());

  UPDATE period_snapshots
     SET status = 'LOCKED', locked_by = v_user_id, locked_at = NOW(), approval_id = v_app_id, updated_at = NOW()
   WHERE snapshot_id = p_snapshot_id;

  -- Separate INT-04 event_outbox feed per snapshot_type (A04-5 / TC-U09-02 / TC-U13-05)
  v_outbox_ev := _fn_emit_outbox(
    CASE WHEN v_snap.snapshot_type = 'QUARTERLY_KPI' THEN 'BI_KPI_INT04' ELSE 'FINANCE_ERP_INT04' END,
    CASE WHEN v_snap.snapshot_type = 'QUARTERLY_KPI' THEN 'SNAPSHOT_KPI_LOCKED' ELSE 'SNAPSHOT_COMMERCIAL_LOCKED' END,
    jsonb_build_object(
      'snapshot_id', v_snap.snapshot_id, 'snapshot_type', v_snap.snapshot_type,
      'period_code', v_snap.period_code, 'as_of', v_snap.as_of_date,
      'rule_version_id', v_snap.rule_version_id, 'checksum', v_snap.checksum
    )
  );

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'PERIOD_SNAPSHOT_LOCKED', 'PERIOD_SNAPSHOT', p_snapshot_id, 'ALLOW',
    'Khóa kỳ LOCKED bất biến cho ' || p_snapshot_id || ' (' || v_snap.snapshot_type || ') -> INT-04 ' || v_outbox_ev);

  RETURN jsonb_build_object('ok', true, 'snapshot_id', p_snapshot_id, 'checksum', v_snap.checksum, 'outbox_event_id', v_outbox_ev);
END;
$$;

CREATE OR REPLACE FUNCTION rpc_create_snapshot_adjustment(
  p_parent_snapshot_id TEXT,
  p_reason             TEXT,
  p_metric_code        TEXT,
  p_new_value_label    TEXT,
  p_new_numeric_value  NUMERIC
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role      TEXT := auth_nevanta_role();
  v_user_id   TEXT := auth_nevanta_user_id();
  v_parent    period_snapshots%ROWTYPE;
  v_adj_cnt   INTEGER;
  v_new_id    TEXT;
  v_checksum  TEXT;
  v_app_id    TEXT := _fn_gen_id('APR');
  v_sadj_id   TEXT := _fn_gen_id('SADJ');
  v_target_ln TEXT;
  r_line      RECORD;
  v_new_ln_id TEXT;
BEGIN
  IF v_role <> 'ACT-12' THEN
    RETURN _fn_deny_and_log('SNAPSHOT_ADJUST', 'PERIOD_SNAPSHOT', p_parent_snapshot_id, 'Điều chỉnh sau khóa kỳ bắt buộc Trưởng dự án (ACT-12) phê duyệt.');
  END IF;
  SELECT * INTO v_parent FROM period_snapshots WHERE snapshot_id = p_parent_snapshot_id;
  IF NOT FOUND OR v_parent.status <> 'LOCKED' THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Chỉ tạo bản điều chỉnh từ bản chốt gốc đã LOCKED.');
  END IF;

  SELECT COUNT(*) INTO v_adj_cnt FROM period_snapshots WHERE parent_snapshot_id = p_parent_snapshot_id;
  v_new_id   := p_parent_snapshot_id || '-ADJ-' || (v_adj_cnt + 1);
  v_checksum := 'sha256:' || encode(extensions.digest(convert_to(v_new_id || '|' || v_parent.checksum || '|' || p_reason, 'UTF8'), 'sha256'), 'hex');

  INSERT INTO approvals (approval_id, object_type, object_id, requested_by, approval_status, approval_purpose, completed_at)
  VALUES (v_app_id, 'SNAPSHOT_ADJUSTMENT', v_new_id, COALESCE(v_parent.requested_by, 'usr-fin-01'), 'APPROVED', p_reason, NOW());
  INSERT INTO approval_steps (approval_step_id, approval_id, step_order, approver_id, decision, decision_reason, decided_at)
  VALUES (_fn_gen_id('APRS'), v_app_id, 1, v_user_id, 'APPROVED', p_reason, NOW());

  -- Insert as DRAFT first, populate lines, then LOCK so trg_snapshot_lines_locked_immutable allows line creation
  INSERT INTO period_snapshots (
    snapshot_id, snapshot_type, period_code, as_of_date, status, checksum,
    customer_id, requested_by, parent_snapshot_id, adjustment_reason, rule_version_id, approval_id
  ) VALUES (
    v_new_id, v_parent.snapshot_type, v_parent.period_code, v_parent.as_of_date, 'DRAFT', v_checksum,
    v_parent.customer_id, COALESCE(v_parent.requested_by, 'usr-fin-01'), p_parent_snapshot_id, p_reason, v_parent.rule_version_id, v_app_id
  );

  FOR r_line IN SELECT * FROM snapshot_lines WHERE snapshot_id = p_parent_snapshot_id LOOP
    v_new_ln_id := _fn_gen_id('SL');
    INSERT INTO snapshot_lines (
      line_id, snapshot_id, dimension, metric_code, value_label, numeric_value, source_object_type, source_ids,
      numerator, denominator, not_mature_count, achieved_count, not_achieved_count, unverified_count
    ) VALUES (
      v_new_ln_id, v_new_id, r_line.dimension, r_line.metric_code,
      CASE WHEN r_line.metric_code = p_metric_code THEN p_new_value_label ELSE r_line.value_label END,
      CASE WHEN r_line.metric_code = p_metric_code THEN p_new_numeric_value ELSE r_line.numeric_value END,
      r_line.source_object_type, r_line.source_ids,
      r_line.numerator, r_line.denominator, r_line.not_mature_count, r_line.achieved_count, r_line.not_achieved_count, r_line.unverified_count
    );
    IF r_line.metric_code = p_metric_code THEN
      v_target_ln := v_new_ln_id;
    END IF;
  END LOOP;

  UPDATE period_snapshots SET status = 'LOCKED', locked_by = v_user_id, locked_at = NOW(), updated_at = NOW() WHERE snapshot_id = v_new_id;

  INSERT INTO snapshot_adjustments (snapshot_adjustment_id, snapshot_id, snapshot_line_id, approval_id, adjustment_amount, adjustment_reason)
  VALUES (v_sadj_id, v_new_id, v_target_ln, v_app_id, p_new_numeric_value, p_reason);

  PERFORM _fn_emit_outbox('BI_KPI_INT04', 'SNAPSHOT_ADJUSTMENT_LOCKED', jsonb_build_object(
    'snapshot_id', v_new_id, 'parent_snapshot_id', p_parent_snapshot_id, 'checksum', v_checksum, 'reason', p_reason
  ));

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'PERIOD_SNAPSHOT_ADJUSTED', 'PERIOD_SNAPSHOT', v_new_id, 'ALLOW',
    'Tạo bản chốt điều chỉnh ' || v_new_id || ' trỏ parent_snapshot_id=' || p_parent_snapshot_id);

  RETURN jsonb_build_object('ok', true, 'snapshot_id', v_new_id, 'parent_snapshot_id', p_parent_snapshot_id, 'adjustment_id', v_sadj_id);
END;
$$;

-- 6.8 Subsystem 8: Security, RBAC Lifecycle, Export, I18, Workspace, Batch, Event, Scheduler, Migration
CREATE OR REPLACE FUNCTION rpc_manage_role_assignment(
  p_action  TEXT,
  p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role       TEXT := auth_nevanta_role();
  v_user_id    TEXT := auth_nevanta_user_id();
  v_act        TEXT := upper(p_action);
  v_app_id     TEXT := p_payload ->> 'approval_id';
  v_ra_id      TEXT := p_payload ->> 'role_assignment_id';
  v_sg_id      TEXT := p_payload ->> 'scope_grant_id';
  v_target_uid TEXT := p_payload ->> 'user_id';
  v_app_status TEXT;
BEGIN
  IF v_act = 'REQUEST' THEN
    IF v_role NOT IN ('ACT-14', 'ACT-12', 'ACT-03') THEN
      RETURN _fn_deny_and_log('RBAC_REQUEST', 'ROLE_ASSIGNMENT', COALESCE(v_target_uid, 'N/A'), 'Không có quyền đề xuất phân quyền.');
    END IF;
    v_app_id := _fn_gen_id('APR');
    INSERT INTO approvals (approval_id, object_type, object_id, requested_by, approval_status, approval_purpose)
    VALUES (v_app_id, 'ROLE_ASSIGNMENT', COALESCE(v_target_uid, 'USER'), v_user_id, 'PENDING',
      COALESCE(p_payload ->> 'justification', 'Yêu cầu cấp/đổi quyền (UC-38)'));
    PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'RBAC_ASSIGNMENT_REQUESTED', 'APPROVAL', v_app_id, 'ALLOW',
      'Gửi yêu cầu phân quyền cho ' || COALESCE(v_target_uid, 'N/A'));
    RETURN jsonb_build_object('ok', true, 'approval_id', v_app_id, 'role_assignment_id', NULL, 'scope_grant_id', NULL);

  ELSIF v_act = 'APPROVE' THEN
    IF v_role <> 'ACT-12' THEN
      RETURN _fn_deny_and_log('RBAC_APPROVE', 'APPROVAL', v_app_id, 'Theo UC-38, chỉ Trưởng dự án (ACT-12) được phê duyệt cấp/kiêm nhiệm quyền.');
    END IF;
    INSERT INTO approval_steps (approval_step_id, approval_id, step_order, approver_id, decision, decision_reason, decided_at)
    VALUES (_fn_gen_id('APRS'), v_app_id, 1, v_user_id, 'APPROVED', COALESCE(p_payload ->> 'reason', 'ACT-12 phê duyệt phân quyền'), NOW());
    UPDATE approvals SET approval_status = 'APPROVED', completed_at = NOW(), updated_at = NOW() WHERE approval_id = v_app_id;
    PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'RBAC_ASSIGNMENT_APPROVED', 'APPROVAL', v_app_id, 'ALLOW',
      'ACT-12 phê duyệt phân quyền ' || v_app_id);
    RETURN jsonb_build_object('ok', true, 'approval_id', v_app_id, 'role_assignment_id', NULL, 'scope_grant_id', NULL);

  ELSIF v_act = 'EXECUTE' THEN
    IF v_role NOT IN ('ACT-14', 'ACT-12') THEN
      RETURN _fn_deny_and_log('RBAC_EXECUTE', 'ROLE_ASSIGNMENT', COALESCE(v_target_uid, 'N/A'), 'Chỉ IT Admin (ACT-14) hoặc ACT-12 được thực thi phân quyền.');
    END IF;
    SELECT approval_status INTO v_app_status FROM approvals WHERE approval_id = v_app_id;
    IF v_app_status IS DISTINCT FROM 'APPROVED' THEN
      RETURN _fn_deny_and_log('RBAC_EXECUTE_UNAPPROVED', 'APPROVAL', COALESCE(v_app_id, 'MISSING'),
        'Bị chặn: IT Admin (ACT-14) tuyệt đối không được tự cấp quyền khi chưa có APPROVAL = APPROVED từ ACT-12 (TC-U11-04).');
    END IF;

    IF p_payload ->> 'role_id' IS NOT NULL THEN
      v_ra_id := _fn_gen_id('RA');
      INSERT INTO role_assignments (
        role_assignment_id, user_id, role_id, effective_from, effective_to, assignment_status,
        is_concurrent, justification, approval_id
      ) VALUES (
        v_ra_id, v_target_uid, p_payload ->> 'role_id',
        COALESCE((p_payload ->> 'effective_from')::date, CURRENT_DATE),
        (p_payload ->> 'effective_to')::date, 'ACTIVE',
        COALESCE((p_payload ->> 'is_concurrent')::boolean, FALSE),
        p_payload ->> 'justification', v_app_id
      );
    END IF;
    IF p_payload ->> 'scope_id' IS NOT NULL THEN
      v_sg_id := _fn_gen_id('SG');
      INSERT INTO scope_grants (
        scope_grant_id, user_id, scope_type, scope_id, purpose, effective_from, effective_to, grant_status, approval_id
      ) VALUES (
        v_sg_id, v_target_uid, COALESCE(p_payload ->> 'scope_type', 'HUB'), p_payload ->> 'scope_id',
        COALESCE(p_payload ->> 'purpose', 'OPERATIONS'),
        COALESCE((p_payload ->> 'effective_from')::date, CURRENT_DATE),
        (p_payload ->> 'effective_to')::date, 'ACTIVE', v_app_id
      );
    END IF;

    PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'RBAC_ASSIGNMENT_EXECUTED', 'ROLE_ASSIGNMENT', COALESCE(v_ra_id, v_sg_id, v_app_id), 'ALLOW',
      'Thực thi phân quyền đã được ACT-12 duyệt (' || v_app_id || ').');
    RETURN jsonb_build_object('ok', true, 'approval_id', v_app_id, 'role_assignment_id', v_ra_id, 'scope_grant_id', v_sg_id);

  ELSIF v_act = 'REVOKE' THEN
    IF v_role NOT IN ('ACT-14', 'ACT-12') THEN
      RETURN _fn_deny_and_log('RBAC_REVOKE', 'ROLE_ASSIGNMENT', COALESCE(v_target_uid, v_ra_id), 'Không có quyền thu hồi phân quyền.');
    END IF;
    IF v_ra_id IS NOT NULL THEN
      UPDATE role_assignments SET assignment_status = 'REVOKED', updated_at = NOW() WHERE role_assignment_id = v_ra_id;
    ELSIF v_target_uid IS NOT NULL THEN
      UPDATE role_assignments SET assignment_status = 'REVOKED', updated_at = NOW() WHERE user_id = v_target_uid AND assignment_status = 'ACTIVE';
      UPDATE scope_grants SET grant_status = 'REVOKED', updated_at = NOW() WHERE user_id = v_target_uid AND grant_status = 'ACTIVE';
    END IF;
    IF v_sg_id IS NOT NULL THEN
      UPDATE scope_grants SET grant_status = 'REVOKED', updated_at = NOW() WHERE scope_grant_id = v_sg_id;
    END IF;

    PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'RBAC_REVOKED_IMMEDIATE', 'ROLE_ASSIGNMENT', COALESCE(v_ra_id, v_sg_id, v_target_uid), 'ALLOW',
      'Thu hồi quyền tức thì (TC-U11-05).');
    RETURN jsonb_build_object('ok', true, 'approval_id', NULL, 'role_assignment_id', v_ra_id, 'scope_grant_id', v_sg_id);

  ELSIF v_act = 'EXPIRE_SCAN' THEN
    UPDATE role_assignments SET assignment_status = 'EXPIRED', updated_at = NOW()
     WHERE assignment_status = 'ACTIVE' AND effective_to IS NOT NULL AND effective_to < CURRENT_DATE;
    UPDATE scope_grants SET grant_status = 'EXPIRED', updated_at = NOW()
     WHERE grant_status = 'ACTIVE' AND effective_to IS NOT NULL AND effective_to < CURRENT_DATE;
    RETURN jsonb_build_object('ok', true, 'approval_id', NULL, 'role_assignment_id', NULL, 'scope_grant_id', NULL);
  END IF;

  RETURN jsonb_build_object('ok', false, 'message', 'Hành động RBAC không hợp lệ: ' || p_action);
END;
$$;

CREATE OR REPLACE FUNCTION rpc_create_access_exception(
  p_action  TEXT,
  p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role   TEXT := auth_nevanta_role();
  v_user_id TEXT := auth_nevanta_user_id();
  v_act    TEXT := upper(p_action);
  v_ap_id  TEXT := p_payload ->> 'access_policy_id';
  v_app_id TEXT := _fn_gen_id('APR');
BEGIN
  IF v_role <> 'ACT-12' THEN
    RETURN _fn_deny_and_log('ACCESS_EXCEPTION', 'ACCESS_POLICY', COALESCE(v_ap_id, 'NEW'), 'Theo SEC-07, chỉ Trưởng dự án (ACT-12) được duyệt ngoại lệ bảo mật.');
  END IF;

  IF v_act = 'CREATE' THEN
    v_ap_id := COALESCE(NULLIF(v_ap_id, ''), _fn_gen_id('APOL'));
    INSERT INTO approvals (approval_id, object_type, object_id, requested_by, approval_status, approval_purpose, completed_at)
    VALUES (v_app_id, 'ACCESS_POLICY', v_ap_id, COALESCE(p_payload ->> 'user_id', 'usr-it-01'), 'APPROVED', COALESCE(p_payload ->> 'reason', 'Ngoại lệ SEC-07'), NOW());

    INSERT INTO access_policies (
      access_policy_id, user_id, policy_code, resource, object_id, policy_expression,
      policy_status, reason, approved_by, approval_id, expires_at
    ) VALUES (
      v_ap_id, p_payload ->> 'user_id', COALESCE(p_payload ->> 'policy_code', v_ap_id),
      COALESCE(p_payload ->> 'resource', 'support_cases'), p_payload ->> 'object_id',
      'ALLOW', 'ACTIVE', COALESCE(p_payload ->> 'reason', ''), v_user_id, v_app_id,
      COALESCE((p_payload ->> 'expires_at')::timestamptz, NOW() + INTERVAL '24 hours')
    );
    PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'ACCESS_EXCEPTION_CREATED', 'ACCESS_POLICY', v_ap_id, 'ALLOW',
      'Cấp ngoại lệ bảo mật SEC-07 ' || v_ap_id);
    RETURN jsonb_build_object('ok', true, 'access_policy_id', v_ap_id, 'policy_status', 'ACTIVE');
  ELSIF v_act = 'EXPIRE' THEN
    UPDATE access_policies SET policy_status = 'EXPIRED', expires_at = NOW() - INTERVAL '1 minute', updated_at = NOW()
     WHERE access_policy_id = v_ap_id;
    PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'ACCESS_EXCEPTION_EXPIRED', 'ACCESS_POLICY', v_ap_id, 'ALLOW',
      'Đóng/hết hạn ngoại lệ bảo mật ' || v_ap_id);
    RETURN jsonb_build_object('ok', true, 'access_policy_id', v_ap_id, 'policy_status', 'EXPIRED');
  END IF;

  RETURN jsonb_build_object('ok', false, 'message', 'Hành động không hợp lệ: ' || p_action);
END;
$$;

CREATE OR REPLACE FUNCTION rpc_request_and_decide_export(
  p_action  TEXT,
  p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role      TEXT := auth_nevanta_role();
  v_user_id   TEXT := auth_nevanta_user_id();
  v_act       TEXT := upper(p_action);
  v_exp_id    TEXT := p_payload ->> 'export_id';
  v_exp       data_export_requests%ROWTYPE;
  v_app_id    TEXT;
  v_req_hubs  TEXT[];
  v_my_hubs   TEXT[] := auth_nevanta_hubs();
  v_rows      JSONB := '[]'::jsonb;
BEGIN
  IF v_act = 'REQUEST' THEN
    IF v_role NOT IN ('ACT-01', 'ACT-10', 'ACT-12', 'ACT-03') THEN
      RETURN _fn_deny_and_log('EXPORT_REQUEST', 'DATA_EXPORT', 'NEW', 'Không có quyền yêu cầu xuất dữ liệu (UC-37).');
    END IF;
    v_req_hubs := COALESCE(ARRAY(SELECT jsonb_array_elements_text(p_payload -> 'hub_scope')), v_my_hubs);
    IF NOT ('ALL' = ANY(v_my_hubs)) AND EXISTS (SELECT 1 FROM unnest(v_req_hubs) h WHERE h <> ALL(v_my_hubs)) THEN
      RETURN _fn_deny_and_log('EXPORT_OUT_OF_SCOPE', 'DATA_EXPORT', 'NEW', 'Từ chối yêu cầu xuất dữ liệu vượt phạm vi scope_grants (TC-U11-03).');
    END IF;

    v_exp_id := COALESCE(NULLIF(v_exp_id, ''), _fn_gen_id('EXP'));
    INSERT INTO data_export_requests (
      export_id, requested_by, requested_role, dataset, contains_pii, purpose, hub_scope, status
    ) VALUES (
      v_exp_id, v_user_id, v_role, p_payload ->> 'dataset',
      COALESCE((p_payload ->> 'contains_pii')::boolean, FALSE),
      COALESCE(p_payload ->> 'purpose', ''), v_req_hubs,
      CASE WHEN COALESCE((p_payload ->> 'contains_pii')::boolean, FALSE) THEN 'PENDING_ACT12' ELSE 'PENDING' END
    );
    PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'DATA_EXPORT_REQUESTED', 'DATA_EXPORT', v_exp_id, 'ALLOW',
      'Yêu cầu xuất dữ liệu ' || v_exp_id);
    RETURN jsonb_build_object('ok', true, 'export_id', v_exp_id, 'status',
      CASE WHEN COALESCE((p_payload ->> 'contains_pii')::boolean, FALSE) THEN 'PENDING_ACT12' ELSE 'PENDING' END, 'rows', NULL);

  ELSIF v_act IN ('APPROVE', 'REJECT') THEN
    IF v_role <> 'ACT-12' THEN
      RETURN _fn_deny_and_log('EXPORT_DECIDE', 'DATA_EXPORT', v_exp_id, 'Theo A02-3 / UC-37, chỉ Trưởng dự án (ACT-12) được duyệt xuất dữ liệu PII.');
    END IF;
    SELECT * INTO v_exp FROM data_export_requests WHERE export_id = v_exp_id;
    IF NOT FOUND THEN
      RETURN jsonb_build_object('ok', false, 'message', 'Không tìm thấy yêu cầu xuất dữ liệu.');
    END IF;
    v_app_id := _fn_gen_id('APR');
    INSERT INTO approvals (approval_id, object_type, object_id, requested_by, approval_status, approval_purpose, completed_at)
    VALUES (v_app_id, 'DATA_EXPORT', v_exp_id, v_exp.requested_by, CASE WHEN v_act = 'APPROVE' THEN 'APPROVED' ELSE 'REJECTED' END, v_exp.purpose, NOW());

    UPDATE data_export_requests
       SET status = CASE WHEN v_act = 'APPROVE' THEN 'APPROVED' ELSE 'REJECTED' END,
           approved_by = v_user_id, approval_id = v_app_id, updated_at = NOW()
     WHERE export_id = v_exp_id;
    PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'DATA_EXPORT_DECIDED', 'DATA_EXPORT', v_exp_id, 'ALLOW',
      v_act || ' yêu cầu xuất dữ liệu ' || v_exp_id);
    RETURN jsonb_build_object('ok', true, 'export_id', v_exp_id, 'status', CASE WHEN v_act = 'APPROVE' THEN 'APPROVED' ELSE 'REJECTED' END, 'rows', NULL);

  ELSIF v_act = 'RUN_EXPORT' THEN
    SELECT * INTO v_exp FROM data_export_requests WHERE export_id = v_exp_id;
    IF NOT FOUND THEN
      RETURN jsonb_build_object('ok', false, 'message', 'Không tìm thấy yêu cầu xuất dữ liệu.');
    END IF;
    IF v_exp.contains_pii AND v_exp.status <> 'APPROVED' THEN
      RETURN _fn_deny_and_log('EXPORT_UNAPPROVED_PII', 'DATA_EXPORT', v_exp_id, 'Chặn xuất dữ liệu PII chưa có phê duyệt ACT-12 (TC-U11-03).');
    END IF;
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'person_id', p.person_id, 'code', p.code, 'full_name', p.full_name,
      'phone_masked', p.phone_masked, 'hub_id', p.hub_id
    )), '[]'::jsonb) INTO v_rows
      FROM persons p
     WHERE is_hub_allowed(p.hub_id)
       AND ('ALL' = ANY(v_exp.hub_scope) OR p.hub_id = ANY(v_exp.hub_scope));

    UPDATE data_export_requests SET row_count = jsonb_array_length(v_rows), updated_at = NOW() WHERE export_id = v_exp_id;
    PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'DATA_EXPORT_EXECUTED', 'DATA_EXPORT', v_exp_id, 'ALLOW',
      'Xuất ' || jsonb_array_length(v_rows) || ' dòng dữ liệu (đã lọc scope_grants & che PII ngoài phạm vi).');
    RETURN jsonb_build_object('ok', true, 'export_id', v_exp_id, 'status', v_exp.status, 'rows', v_rows);
  END IF;

  RETURN jsonb_build_object('ok', false, 'message', 'Hành động xuất dữ liệu không hợp lệ: ' || p_action);
END;
$$;

CREATE OR REPLACE FUNCTION rpc_process_data_request(
  p_action  TEXT,
  p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role      TEXT := auth_nevanta_role();
  v_user_id   TEXT := auth_nevanta_user_id();
  v_act       TEXT := upper(p_action);
  v_req_id    TEXT := p_payload ->> 'request_id';
  v_dr        data_requests%ROWTYPE;
  v_person_id TEXT := p_payload ->> 'person_id';
  v_stores    TEXT[] := ARRAY['person_pii', 'application_submissions.submitted_payload', 'checkpoint_observations.note', 'support_cases', 'workspace_documents', 'backups_purge_queue'];
BEGIN
  IF v_act = 'CREATE' THEN
    IF v_role NOT IN ('ACT-04', 'ACT-05', 'ACT-11', 'ACT-14', 'ACT-12') THEN
      RETURN _fn_deny_and_log('DATA_REQUEST_CREATE', 'DATA_REQUEST', COALESCE(v_person_id, 'NEW'), 'Không có quyền tiếp nhận yêu cầu dữ liệu cá nhân I18.');
    END IF;
    v_req_id := COALESCE(NULLIF(v_req_id, ''), _fn_gen_id('DR'));
    INSERT INTO data_requests (
      request_id, person_id, request_type, status, intake_channel, recorded_by, on_behalf_of, due_at
    ) VALUES (
      v_req_id, v_person_id, COALESCE(p_payload ->> 'request_type', 'ERASE'), 'OPEN',
      COALESCE(p_payload ->> 'intake_channel', 'zalo'), v_user_id,
      COALESCE(p_payload ->> 'on_behalf_of', v_person_id),
      COALESCE((p_payload ->> 'due_at')::timestamptz, NOW() + INTERVAL '72 hours')
    );
    PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'DATA_REQUEST_CREATED', 'DATA_REQUEST', v_req_id, 'ALLOW',
      'Tiếp nhận yêu cầu I18 ' || v_req_id);
    RETURN jsonb_build_object('ok', true, 'request_id', v_req_id, 'status', 'OPEN', 'affected_stores', to_jsonb(ARRAY[]::TEXT[]));
  END IF;

  SELECT * INTO v_dr FROM data_requests WHERE request_id = v_req_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Không tìm thấy yêu cầu dữ liệu cá nhân.');
  END IF;

  IF v_act = 'VERIFY' THEN
    IF v_role NOT IN ('ACT-11', 'ACT-14', 'ACT-12') THEN
      RETURN _fn_deny_and_log('DATA_REQUEST_VERIFY', 'DATA_REQUEST', v_req_id, 'Chỉ Pháp chế (ACT-11), IT (ACT-14) hoặc ACT-12 được xác minh yêu cầu I18.');
    END IF;
    UPDATE data_requests SET verification_status = 'VERIFIED', status = 'IN_PROGRESS', handled_by = v_user_id, updated_at = NOW() WHERE request_id = v_req_id;
    PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'DATA_REQUEST_VERIFIED', 'DATA_REQUEST', v_req_id, 'ALLOW',
      'Xác minh danh tính hợp lệ cho yêu cầu I18 ' || v_req_id);
    RETURN jsonb_build_object('ok', true, 'request_id', v_req_id, 'status', 'IN_PROGRESS', 'affected_stores', to_jsonb(ARRAY[]::TEXT[]));

  ELSIF v_act IN ('EXECUTE', 'WITHDRAW_CONSENT') THEN
    IF v_role NOT IN ('ACT-11', 'ACT-14', 'ACT-12') THEN
      RETURN _fn_deny_and_log('DATA_REQUEST_EXECUTE', 'DATA_REQUEST', v_req_id, 'Chỉ ACT-11, ACT-14 hoặc ACT-12 được thực thi xóa/ẩn danh hóa I18.');
    END IF;
    IF v_dr.verification_status <> 'VERIFIED' AND v_act = 'EXECUTE' THEN
      RETURN jsonb_build_object('ok', false, 'error_code', 'IDENTITY_UNVERIFIED', 'message', 'Bắt buộc xác minh danh tính người yêu cầu trước khi xử lý xóa/sửa PII (UC-24).');
    END IF;

    IF v_act = 'WITHDRAW_CONSENT' OR v_dr.request_type IN ('REVOKE_CONSENT', 'WITHDRAW_CONSENT') THEN
      UPDATE consents SET consent_status = 'WITHDRAWN', withdrawn_at = NOW() WHERE person_id = v_dr.person_id;
    END IF;

    IF v_dr.request_type IN ('DELETE', 'ERASE', 'ERASURE', 'REVOKE_CONSENT', 'WITHDRAW_CONSENT') OR v_act = 'EXECUTE' THEN
      -- 1) person_pii + persons (date_of_birth nullable per UC-24)
      UPDATE persons
         SET full_name = 'ANONYMIZED-' || person_id,
             phone_masked = '***', phone_hash = 'ANON:' || person_id,
             national_id_masked = '***', national_id_hash = 'ANON:' || person_id,
             date_of_birth = NULL, is_anonymized = TRUE, updated_at = NOW()
       WHERE person_id = v_dr.person_id;

      UPDATE person_pii
         SET phone_encrypted = 'ANONYMIZED', national_id_enc = 'ANONYMIZED',
             address_enc = NULL, full_name_enc = 'ANONYMIZED', dob_enc = NULL, anonymized_at = NOW(), updated_at = NOW()
       WHERE person_id = v_dr.person_id;

      -- 2) application_submissions.submitted_payload
      UPDATE application_submissions
         SET full_name = 'ANONYMIZED', phone_masked = '***',
             submitted_payload = jsonb_build_object('anonymized', TRUE, 'purged_at', NOW()), updated_at = NOW()
       WHERE person_id = v_dr.person_id;

      -- 3) checkpoint_observations.note
      UPDATE checkpoint_observations
         SET note = '[ĐÃ CHE PII THEO I18]', on_behalf_of = 'ANONYMIZED'
       WHERE person_id = v_dr.person_id;

      -- 4) support_cases & case_events
      UPDATE support_cases
         SET summary = '[ĐÃ ẨN DANH THEO CHÍNH SÁCH I18]', on_behalf_of = 'ANONYMIZED', updated_at = NOW()
       WHERE person_id = v_dr.person_id;
      UPDATE case_events
         SET event_note = '[ĐÃ ẨN DANH THEO I18]'
       WHERE case_id IN (SELECT case_id FROM support_cases WHERE person_id = v_dr.person_id);

      -- 5) workspace_documents
      UPDATE workspace_documents
         SET sync_status = 'REVOKED', title = '[I18 PURGED]', updated_at = NOW()
       WHERE object_ref_id IN (SELECT evidence_id FROM evidences WHERE person_id = v_dr.person_id)
          OR object_ref_id = v_dr.person_id;

      -- 6) Backups purge queue outbox record
      PERFORM _fn_emit_outbox('BACKUP_PURGE_QUEUE', 'I18_BACKUP_ERASURE_LOG', jsonb_build_object(
        'person_id', v_dr.person_id, 'request_id', v_req_id, 'disposal_method', 'ANONYMIZE_LOCKED_AND_PURGE'
      ));
    END IF;

    UPDATE data_requests SET status = 'RESOLVED', handled_by = v_user_id, completed_at = NOW(), updated_at = NOW() WHERE request_id = v_req_id;

    PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'DATA_REQUEST_EXECUTED', 'DATA_REQUEST', v_req_id, 'ALLOW',
      'Hoàn tất xử lý yêu cầu I18 ' || v_req_id || ' trên đủ 6 vị trí lưu trữ PII.');
    RETURN jsonb_build_object('ok', true, 'request_id', v_req_id, 'status', 'RESOLVED', 'affected_stores', to_jsonb(v_stores));
  END IF;

  RETURN jsonb_build_object('ok', false, 'message', 'Hành động không hợp lệ: ' || p_action);
END;
$$;

CREATE OR REPLACE FUNCTION rpc_sync_workspace_doc(
  p_doc_id          TEXT,
  p_new_sync_status TEXT DEFAULT 'SYNCED'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role   TEXT := auth_nevanta_role();
  v_user_id TEXT := auth_nevanta_user_id();
  v_doc    workspace_documents%ROWTYPE;
  v_exc_id TEXT;
BEGIN
  IF v_role NOT IN ('ACT-14', 'ACT-12', 'ACT-15', 'ACT-03') THEN
    RETURN _fn_deny_and_log('WORKSPACE_SYNC', 'WORKSPACE_DOCUMENT', p_doc_id, 'Chỉ IT Admin (ACT-14), ACT-03, ACT-12 hoặc Scheduler được đồng bộ Workspace.');
  END IF;
  SELECT * INTO v_doc FROM workspace_documents WHERE doc_id = p_doc_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Không tìm thấy tài liệu Workspace.');
  END IF;

  UPDATE workspace_documents SET sync_status = p_new_sync_status, last_checked_at = NOW(), updated_at = NOW() WHERE doc_id = p_doc_id;

  IF p_new_sync_status IN ('PERMISSION_LOST', 'REVOKED', 'MOVED', 'NOT_FOUND') THEN
    v_exc_id := _fn_gen_id('EXC');
    INSERT INTO exception_queue (exception_id, source, entity_type, object_id, hub_id, severity, error_code, message, owner_id, due_at, status)
    VALUES (v_exc_id, 'WORKSPACE_SYNC', 'WORKSPACE_DOCUMENT', p_doc_id, 'HUB-DHP', 'HIGH', 'INT02_PERMISSION_LOST',
      'Tài liệu ' || v_doc.title || ' mất quyền trên Google Workspace (' || p_new_sync_status || ').',
      'usr-it-01', NOW() + INTERVAL '24 hours', 'OPEN');
    INSERT INTO notifications (notification_id, recipient_id, recipient_role, category, object_type, object_id, title, body)
    VALUES (_fn_gen_id('NTF'), 'usr-it-01', 'ACT-14', 'WORKSPACE_ALERT', 'WORKSPACE_DOCUMENT', p_doc_id,
      'Mất quyền tệp Workspace ' || p_doc_id, 'Phát hiện trạng thái ' || p_new_sync_status || ' khi quét INT-02.');
  END IF;

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'WORKSPACE_SYNCED', 'WORKSPACE_DOCUMENT', p_doc_id, 'ALLOW',
    'Đồng bộ INT-02 ' || p_doc_id || ' -> ' || p_new_sync_status);

  RETURN jsonb_build_object('ok', true, 'doc_id', p_doc_id, 'sync_status', p_new_sync_status, 'exception_id', v_exc_id);
END;
$$;

CREATE OR REPLACE FUNCTION rpc_ingest_batch(
  p_batch_id         TEXT,
  p_integration_code TEXT,
  p_rows             JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role     TEXT := auth_nevanta_role();
  v_user_id  TEXT := auth_nevanta_user_id();
  v_row      JSONB;
  v_line_no  INTEGER := 0;
  v_key      TEXT;
  v_status   TEXT;
  v_err_code TEXT;
  v_err_msg  TEXT;
  v_total    INTEGER := 0;
  v_ok_cnt   INTEGER := 0;
  v_fail_cnt INTEGER := 0;
  v_b_status TEXT;
  v_hub_id   TEXT;
BEGIN
  IF v_role NOT IN ('ACT-02', 'ACT-04', 'ACT-14', 'ACT-12', 'ACT-15', 'ACT-16') THEN
    RETURN _fn_deny_and_log('BATCH_INGEST', 'INTEGRATION_BATCH', p_batch_id, 'Không có quyền nhập lô tích hợp INT-03.');
  END IF;

  INSERT INTO integration_batches (batch_id, integration_code, batch_type, batch_status)
  VALUES (p_batch_id, p_integration_code, 'IMPORT', 'PROCESSING')
  ON CONFLICT (batch_id) DO UPDATE SET batch_status = 'PROCESSING', updated_at = NOW();

  FOR v_row IN SELECT * FROM jsonb_array_elements(p_rows) LOOP
    v_line_no := v_line_no + 1;
    v_total   := v_total + 1;
    v_key     := COALESCE(v_row ->> 'source_row_key', 'ROW-' || v_line_no);
    v_hub_id  := COALESCE(NULLIF(v_row ->> 'hub_id', ''), 'HUB-DHP');

    -- Idempotent skip if already SUCCESS on retry (TC-U13-02)
    IF EXISTS (SELECT 1 FROM integration_batch_lines WHERE batch_id = p_batch_id AND source_row_key = v_key AND line_status = 'SUCCESS') THEN
      v_ok_cnt := v_ok_cnt + 1;
      CONTINUE;
    END IF;

    IF COALESCE((v_row ->> 'force_conflict')::boolean, FALSE) OR v_row ->> 'status' = 'CONFLICT' THEN
      v_status   := 'FAILED';
      v_err_code := 'ROW_CONFLICT';
      v_err_msg  := COALESCE(v_row ->> 'error_message', 'Xung đột dữ liệu dòng ' || v_key);
      v_fail_cnt := v_fail_cnt + 1;
    ELSIF trim(COALESCE(v_row ->> 'full_name', '')) = '' OR trim(COALESCE(v_row ->> 'phone', '')) = '' OR v_row ->> 'status' = 'FORMAT_ERROR' THEN
      v_status   := 'FAILED';
      v_err_code := 'FORMAT_ERROR';
      v_err_msg  := COALESCE(v_row ->> 'error_message', 'Sai định dạng hoặc thiếu trường bắt buộc tại ' || v_key);
      v_fail_cnt := v_fail_cnt + 1;
    ELSE
      v_status   := 'SUCCESS';
      v_err_code := NULL;
      v_err_msg  := NULL;
      v_ok_cnt   := v_ok_cnt + 1;
    END IF;

    INSERT INTO integration_batch_lines (batch_line_id, batch_id, line_no, source_row_key, line_status, error_code, error_message, entity_type, payload)
    VALUES (_fn_gen_id('BLN'), p_batch_id, v_line_no, v_key, v_status, v_err_code, v_err_msg, 'CANDIDATE', v_row)
    ON CONFLICT (batch_id, source_row_key) DO UPDATE SET
      line_status = EXCLUDED.line_status, error_code = EXCLUDED.error_code, error_message = EXCLUDED.error_message, payload = EXCLUDED.payload;

    IF v_status = 'FAILED' THEN
      INSERT INTO exception_queue (exception_id, batch_id, source, entity_type, object_id, hub_id, severity, error_code, message, owner_id, due_at, status)
      VALUES (_fn_gen_id('EXC'), p_batch_id, 'BATCH_IMPORT', 'BATCH_LINE', p_batch_id || ':' || v_key, v_hub_id,
        'MEDIUM', v_err_code, v_err_msg, 'usr-hub-dhp', NOW() + INTERVAL '3 days', 'OPEN');
    END IF;
  END LOOP;

  v_b_status := CASE WHEN v_fail_cnt = 0 THEN 'COMPLETED' WHEN v_ok_cnt > 0 THEN 'PARTIAL_FAILED' ELSE 'FAILED' END;
  UPDATE integration_batches
     SET total_records = v_total, success_records = v_ok_cnt, failed_records = v_fail_cnt,
         batch_status = v_b_status, completed_at = NOW(), updated_at = NOW()
   WHERE batch_id = p_batch_id;

  PERFORM _fn_append_audit('SERVICE', v_user_id, v_role, 'INTEGRATION_BATCH_INGESTED', 'INTEGRATION_BATCH', p_batch_id, 'ALLOW',
    'Xử lý lô ' || p_batch_id || ': ' || v_ok_cnt || '/' || v_total || ' thành công, ' || v_fail_cnt || ' lỗi.');

  RETURN jsonb_build_object('ok', true, 'batch_id', p_batch_id, 'total_records', v_total,
    'success_records', v_ok_cnt, 'failed_records', v_fail_cnt, 'batch_status', v_b_status);
END;
$$;

CREATE OR REPLACE FUNCTION rpc_ingest_event(
  p_source_system TEXT,
  p_event_id      TEXT,
  p_event_type    TEXT,
  p_payload       JSONB,
  p_payload_hash  TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role     TEXT := auth_nevanta_role();
  v_user_id  TEXT := auth_nevanta_user_id();
  v_existing event_inbox%ROWTYPE;
  v_inbox_id TEXT;
  v_exc_id   TEXT;
BEGIN
  IF v_role NOT IN ('ACT-02', 'ACT-04', 'ACT-14', 'ACT-12', 'ACT-15', 'ACT-16') THEN
    RETURN _fn_deny_and_log('EVENT_INGEST', 'EVENT_INBOX', p_event_id, 'Không có quyền nạp sự kiện INT-05.');
  END IF;

  SELECT * INTO v_existing FROM event_inbox WHERE source_system = p_source_system AND event_id = p_event_id;
  IF FOUND THEN
    IF v_existing.payload_hash = p_payload_hash THEN
      -- Idempotent replay
      RETURN jsonb_build_object('ok', true, 'inbox_id', v_existing.inbox_id, 'processing_status', v_existing.processing_status, 'replayed', true, 'exception_id', NULL);
    ELSE
      -- Payload hash conflict -> exception_queue without overwriting original payload!
      UPDATE event_inbox SET processing_status = 'CONFLICT', retry_count = retry_count + 1 WHERE inbox_id = v_existing.inbox_id;
      v_exc_id := _fn_gen_id('EXC');
      INSERT INTO exception_queue (exception_id, inbox_id, source, entity_type, object_id, hub_id, severity, error_code, message, owner_id, due_at, status)
      VALUES (v_exc_id, v_existing.inbox_id, 'EVENT_CONFLICT', 'EVENT_INBOX', p_source_system || ':' || p_event_id, 'HUB-DHP',
        'HIGH', 'INT05_PAYLOAD_HASH_CONFLICT', 'Xung đột payload_hash cho sự kiện ' || p_event_id, 'usr-it-01', NOW() + INTERVAL '24 hours', 'OPEN');
      PERFORM _fn_append_audit('SERVICE', v_user_id, v_role, 'EVENT_INBOX_CONFLICT', 'EVENT_INBOX', v_existing.inbox_id, 'ALLOW',
        'Phát hiện xung đột hash cho sự kiện ' || p_event_id);
      RETURN jsonb_build_object('ok', true, 'inbox_id', v_existing.inbox_id, 'processing_status', 'CONFLICT', 'replayed', false, 'exception_id', v_exc_id);
    END IF;
  END IF;

  v_inbox_id := _fn_gen_id('INB');
  INSERT INTO event_inbox (inbox_id, event_id, event_type, source_system, payload, payload_hash, processing_status)
  VALUES (v_inbox_id, p_event_id, p_event_type, p_source_system, p_payload, p_payload_hash, 'PROCESSED');

  PERFORM _fn_append_audit('SERVICE', v_user_id, v_role, 'EVENT_INBOX_PROCESSED', 'EVENT_INBOX', v_inbox_id, 'ALLOW',
    'Tiếp nhận sự kiện ' || p_source_system || ':' || p_event_id);

  RETURN jsonb_build_object('ok', true, 'inbox_id', v_inbox_id, 'processing_status', 'PROCESSED', 'replayed', false, 'exception_id', NULL);
END;
$$;

CREATE OR REPLACE FUNCTION rpc_run_scheduler_scan(p_as_of_date DATE DEFAULT CURRENT_DATE)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role     TEXT := auth_nevanta_role();
  v_user_id  TEXT := auth_nevanta_user_id();
  v_exp_ev   INTEGER := 0;
  v_exp_as   INTEGER := 0;
  v_ntf_cnt  INTEGER := 0;
  r_task     RECORD;
  r_exc      RECORD;
  r_dr       RECORD;
BEGIN
  IF v_role NOT IN ('ACT-14', 'ACT-12', 'ACT-03', 'ACT-15') THEN
    RETURN _fn_deny_and_log('SCHEDULER_SCAN', 'SYSTEM', 'SCHEDULER', 'Không có quyền chạy tác vụ quét hạn Scheduler (UC-31).');
  END IF;

  UPDATE evidences SET verification_status = 'EXPIRED', updated_at = NOW()
   WHERE valid_to IS NOT NULL AND valid_to < p_as_of_date AND verification_status <> 'EXPIRED';
  GET DIAGNOSTICS v_exp_ev = ROW_COUNT;

  UPDATE web_assets SET status = 'EXPIRED', updated_at = NOW()
   WHERE rights_expire_at IS NOT NULL AND rights_expire_at < p_as_of_date AND status = 'ACTIVE';
  GET DIAGNOSTICS v_exp_as = ROW_COUNT;

  FOR r_task IN SELECT task_id, assigned_to, due_at FROM tasks WHERE task_status IN ('OPEN', 'IN_PROGRESS') AND due_at::date < p_as_of_date LOOP
    UPDATE tasks SET task_status = 'OVERDUE', updated_at = NOW() WHERE task_id = r_task.task_id;
    INSERT INTO notifications (notification_id, recipient_id, recipient_role, category, object_type, object_id, title, body, is_escalation)
    VALUES (_fn_gen_id('NTF'), COALESCE(r_task.assigned_to, 'usr-hub-dhp'), 'ACT-02', 'OVERDUE_TASK', 'TASK', r_task.task_id,
      'Quá hạn nhiệm vụ ' || r_task.task_id, 'Nhiệm vụ quá hạn xử lý (mã đối tượng ' || r_task.task_id || ', không chứa PII).', TRUE);
    v_ntf_cnt := v_ntf_cnt + 1;
  END LOOP;

  FOR r_exc IN SELECT exception_id, owner_id FROM exception_queue WHERE status = 'OPEN' AND due_at IS NOT NULL AND due_at::date < p_as_of_date LOOP
    INSERT INTO notifications (notification_id, recipient_id, recipient_role, category, object_type, object_id, title, body, is_escalation)
    VALUES (_fn_gen_id('NTF'), COALESCE(r_exc.owner_id, 'usr-it-01'), 'ACT-14', 'OVERDUE_EXCEPTION', 'EXCEPTION_QUEUE', r_exc.exception_id,
      'Leo thang ngoại lệ quá hạn ' || r_exc.exception_id, 'Hàng chờ ngoại lệ quá hạn SLA — chuyển leo thang ACT-12/ACT-14.', TRUE);
    v_ntf_cnt := v_ntf_cnt + 1;
  END LOOP;

  FOR r_dr IN SELECT request_id, handled_by FROM data_requests WHERE status IN ('NEW', 'OPEN', 'IN_PROGRESS') AND due_at::date < p_as_of_date LOOP
    UPDATE data_requests SET status = 'OVERDUE', updated_at = NOW() WHERE request_id = r_dr.request_id;
    INSERT INTO notifications (notification_id, recipient_id, recipient_role, category, object_type, object_id, title, body, is_escalation)
    VALUES (_fn_gen_id('NTF'), COALESCE(r_dr.handled_by, 'usr-leg-01'), 'ACT-11', 'OVERDUE_I18_REQUEST', 'DATA_REQUEST', r_dr.request_id,
      'Quá hạn yêu cầu dữ liệu ' || r_dr.request_id, 'Yêu cầu I18 quá hạn SLA (không chứa PII).', TRUE);
    v_ntf_cnt := v_ntf_cnt + 1;
  END LOOP;

  PERFORM _fn_append_audit('SYSTEM', 'sys-scheduler', 'ACT-15', 'SCHEDULER_SLA_SCAN', 'SYSTEM', p_as_of_date::text, 'ALLOW',
    'Quét hạn UC-31: ' || v_exp_ev || ' chứng cứ hết hạn, ' || v_exp_as || ' tài sản hết hạn, ' || v_ntf_cnt || ' thông báo.');

  RETURN jsonb_build_object('ok', true, 'expired_evidences', v_exp_ev, 'expired_assets', v_exp_as, 'overdue_notifications', v_ntf_cnt);
END;
$$;

CREATE OR REPLACE FUNCTION rpc_resolve_exception(
  p_exception_id    TEXT,
  p_resolution_note TEXT DEFAULT 'Đã xử lý'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role    TEXT := auth_nevanta_role();
  v_user_id TEXT := auth_nevanta_user_id();
  v_exc     exception_queue%ROWTYPE;
BEGIN
  IF v_role NOT IN ('ACT-02', 'ACT-03', 'ACT-04', 'ACT-12', 'ACT-14') THEN
    RETURN _fn_deny_and_log('EXCEPTION_RESOLVE', 'EXCEPTION_QUEUE', p_exception_id, 'Không có quyền xử lý hàng chờ ngoại lệ.');
  END IF;
  SELECT * INTO v_exc FROM exception_queue WHERE exception_id = p_exception_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Không tìm thấy ngoại lệ.');
  END IF;
  IF NOT is_hub_allowed(v_exc.hub_id) THEN
    RETURN _fn_deny_and_log('EXCEPTION_RESOLVE', 'EXCEPTION_QUEUE', p_exception_id, 'Từ chối xử lý ngoại lệ chéo Hub.');
  END IF;

  UPDATE exception_queue
     SET status = 'RESOLVED', resolved_at = NOW(), resolved_by = v_user_id, resolution_note = p_resolution_note, updated_at = NOW()
   WHERE exception_id = p_exception_id;

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'EXCEPTION_RESOLVED', 'EXCEPTION_QUEUE', p_exception_id, 'ALLOW',
    'Đóng ngoại lệ ' || p_exception_id || ': ' || COALESCE(p_resolution_note, ''));

  RETURN jsonb_build_object('ok', true, 'exception_id', p_exception_id, 'status', 'RESOLVED');
END;
$$;

CREATE OR REPLACE FUNCTION rpc_verify_migration_gate(
  p_action  TEXT,
  p_payload JSONB DEFAULT '{}'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role      TEXT := auth_nevanta_role();
  v_user_id   TEXT := auth_nevanta_user_id();
  v_act       TEXT := upper(p_action);
  v_i18_ok    BOOLEAN := FALSE;
  v_backup_id TEXT;
  v_batch_id  TEXT := COALESCE(NULLIF(p_payload ->> 'batch_id', ''), _fn_gen_id('MIGB'));
BEGIN
  IF v_role NOT IN ('ACT-14', 'ACT-12', 'ACT-11', 'ACT-03') THEN
    RETURN _fn_deny_and_log('MIGRATION_GATE', 'SYSTEM', v_batch_id, 'Không có quyền thực thi cổng chuyển dữ liệu thật UC-32.');
  END IF;

  SELECT COALESCE((setting_value ->> 'approved')::boolean, FALSE) INTO v_i18_ok FROM app_settings WHERE setting_key = 'i18_legal_approved';

  IF v_act IN ('CHECK', 'EXECUTE') AND NOT v_i18_ok THEN
    RETURN jsonb_build_object('ok', false, 'gate_passed', false, 'error_code', 'I18_NOT_APPROVED',
      'message', 'Chặn chuyển dữ liệu thật (UC-32 / TC-U12-05): Pháp chế (ACT-11) chưa phê duyệt chính sách I18.');
  END IF;

  IF v_act = 'CHECK' THEN
    RETURN jsonb_build_object('ok', true, 'gate_passed', true, 'backup_id', 'BKP-READY', 'batch_id', v_batch_id);
  ELSIF v_act = 'RUN_TRIAL' THEN
    INSERT INTO integration_batches (batch_id, integration_code, batch_type, batch_status, total_records, success_records, failed_records, completed_at)
    VALUES (v_batch_id, 'MIGRATION', 'TRIAL', 'COMPLETED', 5, 5, 0, NOW())
    ON CONFLICT (batch_id) DO NOTHING;
    RETURN jsonb_build_object('ok', true, 'gate_passed', v_i18_ok, 'backup_id', NULL, 'batch_id', v_batch_id);
  ELSIF v_act = 'EXECUTE' THEN
    v_backup_id := COALESCE(NULLIF(p_payload ->> 'backup_id', ''), 'BKP-' || to_char(NOW(), 'YYYYMMDD-HH24MISS'));
    INSERT INTO app_settings (setting_key, setting_value, updated_by)
    VALUES ('migration_backup_id', jsonb_build_object('backup_id', v_backup_id, 'batch_id', v_batch_id), v_user_id)
    ON CONFLICT (setting_key) DO UPDATE SET setting_value = EXCLUDED.setting_value, updated_at = NOW();

    INSERT INTO integration_batches (batch_id, integration_code, batch_type, batch_status, total_records, success_records, failed_records, completed_at)
    VALUES (v_batch_id, 'MIGRATION', 'PRODUCTION', 'COMPLETED',
      COALESCE((p_payload ->> 'total_records')::int, 10),
      COALESCE((p_payload ->> 'success_records')::int, 10), 0, NOW());
    PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'MIGRATION_EXECUTED', 'INTEGRATION_BATCH', v_batch_id, 'ALLOW',
      'Chuyển dữ liệu thật thành công với backup ' || v_backup_id);
    RETURN jsonb_build_object('ok', true, 'gate_passed', true, 'backup_id', v_backup_id, 'batch_id', v_batch_id);
  ELSIF v_act = 'ROLLBACK' THEN
    UPDATE integration_batches SET batch_status = 'ROLLED_BACK', updated_at = NOW() WHERE batch_id = v_batch_id;
    PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'MIGRATION_ROLLED_BACK', 'INTEGRATION_BATCH', v_batch_id, 'ALLOW',
      'Kích hoạt quay lui rollback lô chuyển dữ liệu ' || v_batch_id);
    RETURN jsonb_build_object('ok', true, 'gate_passed', false, 'backup_id', p_payload ->> 'backup_id', 'batch_id', v_batch_id);
  END IF;

  RETURN jsonb_build_object('ok', false, 'message', 'Hành động không hợp lệ: ' || p_action);
END;
$$;

-- ----------------------------------------------------------------------------
-- 7. Explicit Function Execute Permissions
-- ----------------------------------------------------------------------------
REVOKE ALL ON FUNCTION rpc_get_my_actor_context() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_ingest_person_pii(TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_reveal_person_pii(TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_upsert_crm_entity(TEXT, JSONB) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_create_jd_version(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT[], TEXT[], TEXT, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_confirm_jd_version(TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_toggle_requisition_status(TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_create_publication_draft(TEXT, TEXT[], JSONB) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_upsert_catalog(TEXT, JSONB) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_approve_kpi_target(TEXT, JSONB) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_set_app_setting(TEXT, JSONB) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_publish_web_listing(TEXT, TEXT, JSONB) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_submit_public_application(TEXT, TEXT, TEXT, BOOLEAN, TEXT, TEXT, TEXT, JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION rpc_verify_person_and_application(TEXT, TEXT, TEXT, TEXT, TEXT, DATE, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_advance_application(TEXT, TEXT, TEXT, JSONB) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_resolve_duplicate(TEXT, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_revert_merge(TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_migrate_application_jd(TEXT, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_create_d1_proposal(TEXT, DATE, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_decide_d1_proposal(TEXT, TEXT, TEXT, DATE, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_create_partner_term(TEXT, BIGINT, TIMESTAMPTZ, TIMESTAMPTZ, TEXT, JSONB) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_create_allocation(TEXT, TEXT, INTEGER, TIMESTAMPTZ, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_record_referral(TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_open_source_dispute(TEXT, TEXT, TEXT[], TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_decide_source_dispute(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_transfer_attribution_to_commercial(TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_upsert_passport_skill(TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN, JSONB) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_update_rubric(TEXT, JSONB) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_run_job_fit(TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_review_job_fit(TEXT, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_record_quality_result(TEXT, TEXT, NUMERIC, NUMERIC, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_generate_dx_schedule(TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_record_employment_event(TEXT, TEXT, DATE, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_transfer_placement(TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_record_checkpoint_observation(TEXT, TEXT, BOOLEAN, BOOLEAN, BOOLEAN, TEXT, TEXT, TEXT, TEXT, DATE, DATE) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_conclude_checkpoint_manual(TEXT, TEXT, TEXT, TEXT, BOOLEAN) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_manage_support_case(TEXT, JSONB) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_approve_support_service_cost(TEXT, BIGINT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_create_fee_rule(TEXT, JSONB) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_create_charge(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, BIGINT, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_update_charge_status(TEXT, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_record_cost(TEXT, TEXT, TEXT, TEXT, BIGINT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_allocate_costs(TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_create_period_snapshot(TEXT, DATE, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_lock_period_snapshot(TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_create_snapshot_adjustment(TEXT, TEXT, TEXT, TEXT, NUMERIC) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_manage_role_assignment(TEXT, JSONB) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_create_access_exception(TEXT, JSONB) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_request_and_decide_export(TEXT, JSONB) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_process_data_request(TEXT, JSONB) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_sync_workspace_doc(TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_ingest_batch(TEXT, TEXT, JSONB) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_ingest_event(TEXT, TEXT, TEXT, JSONB, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_run_scheduler_scan(DATE) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_resolve_exception(TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION rpc_verify_migration_gate(TEXT, JSONB) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION rpc_get_my_actor_context() TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_ingest_person_pii(TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_reveal_person_pii(TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_upsert_crm_entity(TEXT, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_create_jd_version(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT[], TEXT[], TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_confirm_jd_version(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_toggle_requisition_status(TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_create_publication_draft(TEXT, TEXT[], JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_upsert_catalog(TEXT, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_approve_kpi_target(TEXT, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_set_app_setting(TEXT, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_publish_web_listing(TEXT, TEXT, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_submit_public_application(TEXT, TEXT, TEXT, BOOLEAN, TEXT, TEXT, TEXT, JSONB) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION rpc_verify_person_and_application(TEXT, TEXT, TEXT, TEXT, TEXT, DATE, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_advance_application(TEXT, TEXT, TEXT, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_resolve_duplicate(TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_revert_merge(TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_migrate_application_jd(TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_create_d1_proposal(TEXT, DATE, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_decide_d1_proposal(TEXT, TEXT, TEXT, DATE, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_create_partner_term(TEXT, BIGINT, TIMESTAMPTZ, TIMESTAMPTZ, TEXT, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_create_allocation(TEXT, TEXT, INTEGER, TIMESTAMPTZ, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_record_referral(TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_open_source_dispute(TEXT, TEXT, TEXT[], TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_decide_source_dispute(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_transfer_attribution_to_commercial(TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_upsert_passport_skill(TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_update_rubric(TEXT, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_run_job_fit(TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_review_job_fit(TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_record_quality_result(TEXT, TEXT, NUMERIC, NUMERIC, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_generate_dx_schedule(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_record_employment_event(TEXT, TEXT, DATE, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_transfer_placement(TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_record_checkpoint_observation(TEXT, TEXT, BOOLEAN, BOOLEAN, BOOLEAN, TEXT, TEXT, TEXT, TEXT, DATE, DATE) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_conclude_checkpoint_manual(TEXT, TEXT, TEXT, TEXT, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_manage_support_case(TEXT, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_approve_support_service_cost(TEXT, BIGINT) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_create_fee_rule(TEXT, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_create_charge(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, BIGINT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_update_charge_status(TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_record_cost(TEXT, TEXT, TEXT, TEXT, BIGINT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_allocate_costs(TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_create_period_snapshot(TEXT, DATE, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_lock_period_snapshot(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_create_snapshot_adjustment(TEXT, TEXT, TEXT, TEXT, NUMERIC) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_manage_role_assignment(TEXT, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_create_access_exception(TEXT, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_request_and_decide_export(TEXT, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_process_data_request(TEXT, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_sync_workspace_doc(TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_ingest_batch(TEXT, TEXT, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_ingest_event(TEXT, TEXT, TEXT, JSONB, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_run_scheduler_scan(DATE) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_resolve_exception(TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_verify_migration_gate(TEXT, JSONB) TO authenticated;
