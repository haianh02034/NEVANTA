-- ============================================================================
-- NEVANTA Database Migration 0004: Row-Level Security (RLS) & Access Policies
-- ============================================================================

-- Helper functions reading JWT claims (role & hub_scope)
CREATE OR REPLACE FUNCTION auth_nevanta_role()
RETURNS TEXT AS $$
  SELECT COALESCE(current_setting('request.jwt.claims', true)::jsonb ->> 'nevanta_role', 'ACT-13');
$$ LANGUAGE sql STABLE;

CREATE OR REPLACE FUNCTION auth_nevanta_hubs()
RETURNS TEXT[] AS $$
  SELECT COALESCE(
    ARRAY(SELECT jsonb_array_elements_text(current_setting('request.jwt.claims', true)::jsonb -> 'hub_scope')),
    ARRAY['ALL']::TEXT[]
  );
$$ LANGUAGE sql STABLE;

CREATE OR REPLACE FUNCTION is_hub_allowed(target_hub_id TEXT)
RETURNS BOOLEAN AS $$
  SELECT 'ALL' = ANY(auth_nevanta_hubs()) OR target_hub_id = ANY(auth_nevanta_hubs());
$$ LANGUAGE sql STABLE;

-- Enable RLS on core hub-scoped tables
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE requisitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE persons ENABLE ROW LEVEL SECURITY;
ALTER TABLE person_pii ENABLE ROW LEVEL SECURITY;
ALTER TABLE applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE d1_proposals ENABLE ROW LEVEL SECURITY;
ALTER TABLE placements ENABLE ROW LEVEL SECURITY;
ALTER TABLE checkpoints ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE charges ENABLE ROW LEVEL SECURITY;
ALTER TABLE cost_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE exception_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Hub-isolated read policies
CREATE POLICY hub_read_customers ON customers FOR SELECT USING (is_hub_allowed(hub_id));
CREATE POLICY hub_read_requisitions ON requisitions FOR SELECT USING (is_hub_allowed(hub_id));
CREATE POLICY hub_read_persons ON persons FOR SELECT USING (is_hub_allowed(hub_id));
CREATE POLICY hub_read_applications ON applications FOR SELECT USING (is_hub_allowed(hub_id));
CREATE POLICY hub_read_d1_proposals ON d1_proposals FOR SELECT USING (is_hub_allowed(hub_id));
CREATE POLICY hub_read_placements ON placements FOR SELECT USING (is_hub_allowed(hub_id));
CREATE POLICY hub_read_checkpoints ON checkpoints FOR SELECT USING (is_hub_allowed(hub_id));
CREATE POLICY hub_read_support_cases ON support_cases FOR SELECT USING (is_hub_allowed(hub_id));
CREATE POLICY hub_read_charges ON charges FOR SELECT USING (is_hub_allowed(hub_id));
CREATE POLICY hub_read_cost_records ON cost_records FOR SELECT USING (is_hub_allowed(hub_id));
CREATE POLICY hub_read_exception_queue ON exception_queue FOR SELECT USING (is_hub_allowed(hub_id));

-- PII Vault restricted to Project Director (ACT-12) or Recruiter (ACT-04)
CREATE POLICY pii_vault_restricted ON person_pii
  FOR ALL USING (auth_nevanta_role() IN ('ACT-12', 'ACT-04'));

-- Audit logs readable by Project Director (ACT-12) and Independent Auditor (ACT-13)
CREATE POLICY audit_logs_read ON audit_logs
  FOR SELECT USING (auth_nevanta_role() IN ('ACT-12', 'ACT-13', 'ACT-03'));

-- Block all writes for Read-Only Auditor (ACT-13)
CREATE POLICY block_writes_auditor_requisitions ON requisitions
  FOR ALL USING (auth_nevanta_role() <> 'ACT-13' AND is_hub_allowed(hub_id));
