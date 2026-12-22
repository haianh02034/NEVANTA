import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  canAccessRoute,
  canRoleReadTable,
  ROUTE_ALLOWED_ROLES,
  WAVE1_TABLE_READ_ROLES,
} from '../../src/lib/rbac';
import { safeSelect, selectForRole } from '../../src/store/nevantaStoreTypes';
import { supabase } from '../../src/lib/supabase';

const WAVE1_32_TABLES = [
  'contract_policies',
  'contract_appendices',
  'fee_rules',
  'charges',
  'charge_documents',
  'charge_adjustments',
  'cost_records',
  'cost_allocation_rules',
  'cost_allocations',
  'period_snapshots',
  'snapshot_lines',
  'snapshot_adjustments',
  'partner_terms',
  'source_attributions',
  'source_disputes',
  'dispute_claims',
  'attribution_decisions',
  'support_cases',
  'case_events',
  'evidences',
  'evidence_links',
  'customer_contacts',
  'application_submissions',
  'consents',
  'data_requests',
  'retention_policies',
  'data_export_requests',
  'approvals',
  'approval_steps',
  'workspace_documents',
  'event_inbox',
  'event_outbox',
] as const;

describe('Wave 1 RBAC Matrix, Non-Swallowing safeSelect & Migration 0008 Static Audit', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('1. Locks all commercial & system routes from ACT-04 (Recruiter) and ACT-09 (Web Editor)', () => {
    // Recruiter sees core ATS routes, never Finance or System or HC-04 Support
    expect(canAccessRoute('/ops', 'ACT-04')).toBe(true);
    expect(canAccessRoute('/ats/intake', 'ACT-04')).toBe(true);
    expect(canAccessRoute('/ats/pipeline', 'ACT-04')).toBe(true);
    expect(canAccessRoute('/job-fit', 'ACT-04')).toBe(true);
    expect(canAccessRoute('/passport', 'ACT-04')).toBe(true);
    expect(canAccessRoute('/employment/support', 'ACT-04')).toBe(false);
    expect(canAccessRoute('/commercial/contracts', 'ACT-04')).toBe(false);
    expect(canAccessRoute('/commercial/charges', 'ACT-04')).toBe(false);
    expect(canAccessRoute('/commercial/costs', 'ACT-04')).toBe(false);
    expect(canAccessRoute('/commercial/period-lock', 'ACT-04')).toBe(false);
    expect(canAccessRoute('/admin/rbac', 'ACT-04')).toBe(false);
    expect(canAccessRoute('/admin/pii', 'ACT-04')).toBe(false);
    expect(canAccessRoute('/admin/integrations', 'ACT-04')).toBe(false);
    expect(canAccessRoute('/admin/audit', 'ACT-04')).toBe(false);

    // Web Editor (ACT-09) only accesses /ops, /crm/jds, /web-publications
    const act09Allowed = Object.keys(ROUTE_ALLOWED_ROLES).filter((r) =>
      canAccessRoute(r, 'ACT-09')
    );
    expect(act09Allowed.sort()).toEqual(['/crm/jds', '/notifications', '/ops', '/web-publications']);

    // Project Director (ACT-12) & Auditor (ACT-13) can access all 23 routes
    for (const route of Object.keys(ROUTE_ALLOWED_ROLES)) {
      expect(canAccessRoute(route, 'ACT-12')).toBe(true);
      expect(canAccessRoute(route, 'ACT-13')).toBe(true);
    }
  });

  it('2. Blocks non-login system actors (ACT-15/16), ANON/REVOKED, and strips ACT-14 of CV & finance reads', () => {
    for (const table of Object.keys(WAVE1_TABLE_READ_ROLES)) {
      expect(canRoleReadTable(table, 'ANON')).toBe(false);
      expect(canRoleReadTable(table, 'REVOKED')).toBe(false);
      expect(canRoleReadTable(table, 'UNMAPPED')).toBe(false);
      expect(canRoleReadTable(table, 'ACT-15')).toBe(false);
      expect(canRoleReadTable(table, 'ACT-16')).toBe(false);
    }

    // IT Admin (ACT-14) blocked from finance, support, CVs/submissions, consents, contacts
    expect(canRoleReadTable('charges', 'ACT-14')).toBe(false);
    expect(canRoleReadTable('contract_appendices', 'ACT-14')).toBe(false);
    expect(canRoleReadTable('fee_rules', 'ACT-14')).toBe(false);
    expect(canRoleReadTable('cost_records', 'ACT-14')).toBe(false);
    expect(canRoleReadTable('period_snapshots', 'ACT-14')).toBe(false);
    expect(canRoleReadTable('partner_terms', 'ACT-14')).toBe(false);
    expect(canRoleReadTable('application_submissions', 'ACT-14')).toBe(false);
    expect(canRoleReadTable('consents', 'ACT-14')).toBe(false);
    expect(canRoleReadTable('support_cases', 'ACT-14')).toBe(false);
    expect(canRoleReadTable('evidences', 'ACT-14')).toBe(false);
    expect(canRoleReadTable('customer_contacts', 'ACT-14')).toBe(false);

    // IT Admin retains technical governance tables
    expect(canRoleReadTable('audit_logs', 'ACT-14')).toBe(true);
    expect(canRoleReadTable('retention_policies', 'ACT-14')).toBe(true);
    expect(canRoleReadTable('data_requests', 'ACT-14')).toBe(true);
  });

  it('3. safeSelect throws explicit errors instead of swallowing them; selectForRole skips unauthorized tables', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const fromSpy = vi.spyOn(supabase, 'from').mockReturnValue({
      select: () => ({
        order: async () => ({
          data: null,
          error: { message: 'infinite recursion detected in policy', code: '42P17' },
        }),
      }),
    } as never);

    await expect(
      safeSelect('approvals', { column: 'requested_at', ascending: false })
    ).rejects.toThrow(/Không thể tải bảng approvals.*42P17/);
    expect(errSpy).toHaveBeenCalledTimes(1);

    // selectForRole for unauthorized role must NOT call supabase.from at all
    fromSpy.mockClear();
    const skipped = await selectForRole('ACT-04', 'charges', {
      column: 'created_at',
      ascending: false,
    });
    expect(skipped).toEqual([]);
    expect(fromSpy).not.toHaveBeenCalled();
  });

  it('4. Validates Migration 0008 SQL contract: exact 32 Wave-1 tables, fail-closed CASE, no recursion, no ACT-15/16', () => {
    const sqlPath = path.resolve(
      process.cwd(),
      '../supabase/migrations/202612160008_wave1_sensitive_rls.sql'
    );
    expect(fs.existsSync(sqlPath)).toBe(true);
    const sql = fs.readFileSync(sqlPath, 'utf8');

    expect(WAVE1_32_TABLES.length).toBe(32);

    const dropped = [...sql.matchAll(/DROP POLICY IF EXISTS\s+\w+\s+ON\s+public\.(\w+)/g)].map(
      (m) => m[1]
    );
    const created = [...sql.matchAll(/CREATE POLICY\s+\w+\s+ON\s+public\.(\w+)/g)].map(
      (m) => m[1]
    );

    expect(dropped.sort()).toEqual([...WAVE1_32_TABLES].sort());
    expect(created.sort()).toEqual([...WAVE1_32_TABLES].sort());

    // Priority-ordered CASE ... ELSE FALSE on evidences, workspace_documents, event_outbox
    expect(sql).toMatch(/CREATE POLICY rls_evidences_select[\s\S]*?CASE[\s\S]*?ELSE FALSE[\s\S]*?END/);
    expect(sql).toMatch(/CREATE POLICY rls_workspace_documents_select[\s\S]*?CASE[\s\S]*?ELSE FALSE[\s\S]*?END/);
    expect(sql).toMatch(/CREATE POLICY rls_event_outbox_select[\s\S]*?CASE target_system[\s\S]*?ELSE FALSE[\s\S]*?END/);

    // Non-recursive one-way helper shared by approvals and approval_steps
    expect(sql).toMatch(
      /CREATE POLICY rls_approvals_select ON public\.approvals\s+FOR SELECT USING \(\s*app_rls\.can_read_approval\(approval_id\)\s*\);/
    );
    expect(sql).toMatch(
      /CREATE POLICY rls_approval_steps_select ON public\.approval_steps\s+FOR SELECT USING \(\s*app_rls\.can_read_approval\(approval_id\)\s*\);/
    );

    // Fail-closed helpers defined
    expect(sql).toContain('CREATE OR REPLACE FUNCTION app_rls.resolve_evidence_hub');
    expect(sql).toContain('CREATE OR REPLACE FUNCTION app_rls.can_read_batch');

    // No policy positively grants SELECT (`IN (...)`) to ACT-15 or ACT-16 (`NOT IN (...)` is fine)
    const policySection = sql.slice(sql.indexOf('-- 3. Wave 1 Policies'));
    expect(policySection).not.toMatch(/(?<!NOT\s)IN\s*\([^)]*'ACT-15'/);
    expect(policySection).not.toMatch(/(?<!NOT\s)IN\s*\([^)]*'ACT-16'/);
  });
});
