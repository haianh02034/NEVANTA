import { canRoleReadTable } from '../lib/rbac';
import { selectForRole } from '../store/nevantaStoreTypes';
import type { ActorRoleId } from '../types/domain/auth';

/**
 * PLAN-PER-02: MODULE_TABLES mapping 10 functional modules to their precise 3–12 tables.
 * Strict adherence to role permissions via canRoleReadTable / selectForRole.
 */
export const MODULE_TABLES: Record<string, readonly string[]> = {
  crm: ['customers', 'customer_contacts', 'sites', 'campaigns', 'job_catalog'],
  careers: ['web_publications', 'publication_drafts', 'web_contents', 'web_assets'],
  ats: ['requisitions', 'jd_versions', 'application_submissions', 'applications', 'interview_appointments', 'duplicate_candidates'],
  vms: ['partners', 'partner_terms', 'allocations', 'referrals', 'source_disputes', 'attribution_decisions'],
  'job-fit': ['job_rubrics', 'job_value_scores', 'job_fit_results', 'job_fit_reviews', 'quality_results'],
  workforce: ['worker_passports', 'cohorts', 'cohort_members', 'placements', 'placement_transitions', 'employment_events', 'checkpoints'],
  commercial: ['contract_policies', 'contract_appendices', 'fee_rules', 'charges', 'charge_documents', 'charge_adjustments', 'cost_records', 'cost_allocations', 'period_snapshots'],
  reporting: ['period_snapshots', 'snapshot_lines', 'snapshot_adjustments', 'audit_logs', 'data_export_requests'],
  notification: ['notifications', 'event_inbox', 'event_outbox'],
  admin: ['nevanta_users', 'role_assignments', 'scope_grants', 'access_policies', 'retention_policies', 'app_settings', 'workspace_documents'],
};

export type TableFetcher = (roleId: ActorRoleId | string, table: string) => Promise<Record<string, unknown>[]>;

/**
 * Refreshes only the tables belonging to the specified module for the given role,
 * strictly verifying canRoleReadTable for each table.
 * Accepts an optional injectable fetcher for unit testing.
 */
export async function refreshModuleTables(
  moduleId: string,
  roleId: ActorRoleId | string,
  fetcher: TableFetcher = selectForRole
): Promise<Record<string, Record<string, unknown>[]>> {
  const tables = MODULE_TABLES[moduleId];
  if (!tables) {
    throw new Error(`[refreshModuleTables] Không tìm thấy module hợp lệ: "${moduleId}"`);
  }

  const results: Record<string, Record<string, unknown>[]> = {};

  for (const table of tables) {
    if (!canRoleReadTable(table, roleId)) {
      results[table] = [];
      continue;
    }
    try {
      const rows = await fetcher(roleId, table);
      results[table] = rows ?? [];
    } catch (err) {
      console.error(`[NEVANTA][refreshModuleTables] Lỗi tải bảng "${table}" trong module "${moduleId}":`, err);
      results[table] = [];
    }
  }

  return results;
}
