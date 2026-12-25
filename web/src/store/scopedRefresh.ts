import { canRoleReadTable } from '../lib/rbac';
import { selectForRole } from '../store/nevantaStoreTypes';
import type { ActorRoleId } from '../types/domain/auth';

/**
 * PLAN-PER-02: MODULE_TABLES mapping 10 functional modules to all 78 store tables
 * loaded by refreshAll(), strictly adhering to role permissions via canRoleReadTable / selectForRole.
 */
export const MODULE_TABLES: Record<string, readonly string[]> = {
  crm: ['hubs', 'customers', 'customer_contacts', 'sites', 'campaigns', 'job_catalog', 'skills_catalog'],
  careers: ['web_publications', 'publication_drafts', 'web_contents', 'web_assets', 'publication_events'],
  ats: [
    'requisitions',
    'jd_versions',
    'persons',
    'consents',
    'application_submissions',
    'applications',
    'interview_appointments',
    'duplicate_candidates',
    'person_merge_history',
    'd1_proposals',
  ],
  vms: [
    'partners',
    'partner_terms',
    'partner_capabilities',
    'allocations',
    'referrals',
    'source_disputes',
    'attribution_decisions',
  ],
  'job-fit': ['job_rubrics', 'job_value_scores', 'job_fit_results', 'job_fit_result_items', 'job_fit_reviews', 'quality_results'],
  workforce: [
    'worker_passports',
    'passport_skills',
    'evidences',
    'cohorts',
    'cohort_members',
    'placements',
    'placement_transitions',
    'employment_events',
    'checkpoints',
    'checkpoint_observations',
    'checkpoint_conclusions',
    'tasks',
    'support_cases',
    'case_events',
  ],
  commercial: [
    'contract_policies',
    'contract_appendices',
    'fee_rules',
    'charges',
    'charge_documents',
    'charge_adjustments',
    'cost_records',
    'cost_allocations',
    'period_snapshots',
    'snapshot_lines',
  ],
  reporting: ['period_snapshots', 'snapshot_lines', 'snapshot_adjustments', 'kpi_targets', 'audit_logs', 'data_export_requests'],
  notification: ['notifications', 'event_inbox', 'event_outbox'],
  admin: [
    'nevanta_users',
    'role_assignments',
    'scope_grants',
    'access_policies',
    'retention_policies',
    'app_settings',
    'workspace_documents',
    'approvals',
    'data_requests',
    'exception_queue',
    'integration_batches',
    'integration_batch_lines',
  ],
};

/**
 * Parent-child table pairs that MUST be refreshed together because store mappers join them.
 */
export const PARENT_CHILD_TABLE_PAIRS: Readonly<Record<string, string>> = {
  worker_passports: 'passport_skills',
  job_fit_results: 'job_fit_result_items',
  checkpoints: 'checkpoint_observations',
  period_snapshots: 'snapshot_lines',
};

/**
 * Expands a list of table names to include required child tables without duplicates.
 */
export function expandTablesWithChildren(tables: readonly string[]): string[] {
  const result = new Set<string>();
  for (const table of tables) {
    result.add(table);
    const child = PARENT_CHILD_TABLE_PAIRS[table];
    if (child) {
      result.add(child);
    }
  }
  return Array.from(result);
}

/**
 * T1 / GAP-04: Canonical mapping from write RPC name to minimal MODULE_TABLES IDs
 * (derived from docs/agent-log.md §3.2).
 *
 * Intentionally NOT listed here (fall back to refreshAll or handled locally):
 * - `rpc_set_app_setting`: affects global actor/system flags (`act03_absent`, `i18_legal_approved`)
 *   read by actorContext across multiple subsystems -> requires full refreshAll().
 * - `rpc_reveal_person_pii`: returns PII directly without modifying store tables.
 * - `rpc_mark_notification_read`, `rpc_mark_all_notifications_read`,
 *   `rpc_archive_notification`, `rpc_upsert_notification_preferences`: optimistic local updates.
 */
export const RPC_REFRESH_MODULES: Readonly<Record<string, readonly string[]>> = {
  // Store / PII ingest
  rpc_ingest_person_pii: ['ats'],

  // CRM & Careers
  rpc_upsert_crm_entity: ['crm', 'ats'],
  rpc_create_jd_version: ['ats'],
  rpc_confirm_jd_version: ['ats', 'admin'],
  rpc_toggle_requisition_status: ['ats', 'careers', 'vms'],
  rpc_create_publication_draft: ['careers'],
  rpc_publish_web_listing: ['careers', 'admin'],
  rpc_submit_public_application: ['ats'],
  rpc_upsert_catalog: ['crm'],
  rpc_approve_kpi_target: ['reporting', 'admin'],

  // ATS & Onsite D1
  rpc_verify_person_and_application: ['ats'],
  rpc_resolve_duplicate: ['ats', 'vms', 'commercial', 'admin'],
  rpc_revert_merge: ['ats', 'vms', 'admin'],
  rpc_advance_application: ['ats'],
  rpc_migrate_application_jd: ['ats', 'admin'],
  rpc_create_d1_proposal: ['ats'],
  rpc_decide_d1_proposal: ['ats', 'workforce', 'admin'],

  // VMS Partners
  rpc_create_partner_term: ['vms', 'admin'],
  rpc_create_allocation: ['vms'],
  rpc_record_referral: ['vms', 'commercial', 'admin'],
  rpc_open_source_dispute: ['vms', 'commercial'],
  rpc_decide_source_dispute: ['vms', 'admin'],
  rpc_transfer_attribution_to_commercial: ['commercial'],

  // Quality / Job Fit / Passport
  rpc_upsert_passport_skill: ['workforce'],
  rpc_update_rubric: ['job-fit', 'admin'],
  rpc_run_job_fit: ['job-fit', 'ats'],
  rpc_review_job_fit: ['job-fit'],
  rpc_record_quality_result: ['job-fit'],

  // Employment Dx / K03 / Support
  rpc_generate_dx_schedule: ['workforce'],
  rpc_record_employment_event: ['workforce', 'commercial'],
  rpc_transfer_placement: ['workforce', 'admin'],
  rpc_record_checkpoint_observation: ['workforce', 'admin'],
  rpc_conclude_checkpoint_manual: ['workforce', 'commercial', 'admin'],
  rpc_manage_support_case: ['workforce'],
  rpc_approve_support_service_cost: ['workforce', 'commercial', 'admin'],

  // Commercial / Finance / Period Snapshots
  rpc_create_fee_rule: ['commercial', 'admin'],
  rpc_create_charge: ['commercial'],
  rpc_update_charge_status: ['commercial'],
  rpc_record_cost: ['commercial'],
  rpc_allocate_costs: ['commercial'],
  rpc_create_period_snapshot: ['commercial', 'reporting'],
  rpc_lock_period_snapshot: ['commercial', 'reporting', 'notification', 'admin'],
  rpc_create_snapshot_adjustment: ['commercial', 'reporting', 'notification', 'admin'],

  // Governance / Admin / Integrations
  rpc_manage_role_assignment: ['admin', 'reporting'],
  rpc_create_access_exception: ['admin', 'reporting'],
  rpc_request_and_decide_export: ['reporting', 'admin'],
  rpc_process_data_request: ['admin', 'ats', 'workforce', 'notification'],
  rpc_sync_workspace_doc: ['admin', 'notification'],
  rpc_ingest_batch: ['admin', 'notification'],
  rpc_ingest_event: ['notification', 'admin'],
  rpc_resolve_exception: ['admin'],
  rpc_run_scheduler_scan: ['workforce', 'careers', 'notification', 'admin'],
  rpc_verify_migration_gate: ['admin'],
};

/**
 * Resolves the deduplicated list of tables for one or more module IDs,
 * always expanding parent-child pairs so mappers receive complete data.
 */
export function resolveTablesForModules(moduleIds: readonly string[]): string[] {
  const tables: string[] = [];
  for (const moduleId of moduleIds) {
    const modTables = MODULE_TABLES[moduleId];
    if (!modTables) {
      throw new Error(`[resolveTablesForModules] Không tìm thấy module hợp lệ: "${moduleId}"`);
    }
    tables.push(...modTables);
  }
  return expandTablesWithChildren(tables);
}

export type TableFetcher = (roleId: ActorRoleId | string, table: string) => Promise<Record<string, unknown>[]>;

/**
 * Fetches an explicit deduplicated set of tables for the given role,
 * strictly verifying canRoleReadTable for each table.
 */
export async function refreshTables(
  tables: readonly string[],
  roleId: ActorRoleId | string,
  fetcher: TableFetcher = selectForRole,
  scopeLabel = 'scoped'
): Promise<Record<string, Record<string, unknown>[]>> {
  const uniqueTables = expandTablesWithChildren(tables);
  const results: Record<string, Record<string, unknown>[]> = {};

  await Promise.all(
    uniqueTables.map(async (table) => {
      if (!canRoleReadTable(table, roleId)) {
        results[table] = [];
        return;
      }
      try {
        const rows = await fetcher(roleId, table);
        results[table] = rows ?? [];
      } catch (err) {
        console.error(`[NEVANTA][refreshTables] Lỗi tải bảng "${table}" (${scopeLabel}):`, err);
        results[table] = [];
      }
    })
  );

  return results;
}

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

  return refreshTables(tables, roleId, fetcher, moduleId);
}
