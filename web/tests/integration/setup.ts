import fs from 'node:fs';
import path from 'node:path';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

function loadEnvLocal(): Record<string, string> {
  const result: Record<string, string> = {};
  const envPath = path.resolve(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return result;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    result[key] = val;
  }
  return result;
}

const localEnv = loadEnvLocal();

export const BLOCKED_PROD_PROJECT_REF = 'cqhdivxbfupocoidmjqx';

export function assertNotProductionSupabaseUrl(url: string): void {
  if (url.toLowerCase().includes(BLOCKED_PROD_PROJECT_REF)) {
    throw new Error(
      `[SAFETY GUARD] Dừng thực thi test! URL đang chứa project production (${BLOCKED_PROD_PROJECT_REF}): ${url}. Chỉ được chạy test trên Supabase local hoặc staging.`
    );
  }
}

export const SUPABASE_URL = (process.env.VITE_SUPABASE_URL || localEnv.VITE_SUPABASE_URL || '').trim();
export const SUPABASE_ANON_KEY = (
  process.env.VITE_SUPABASE_ANON_KEY ||
  localEnv.VITE_SUPABASE_ANON_KEY ||
  ''
).trim();
export const UAT_PASSWORD = (
  process.env.TEST_UAT_PASSWORD ||
  process.env.VITE_UAT_PASSWORD ||
  localEnv.VITE_UAT_PASSWORD ||
  ''
).trim();
export const SERVICE_ROLE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  throw new Error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in process.env or web/.env.local.');
}

// Chốt chặn cứng: từ chối chạy mọi bộ test nếu URL trỏ tới production cqhdivxbfupocoidmjqx
assertNotProductionSupabaseUrl(SUPABASE_URL);

if (!UAT_PASSWORD) {
  throw new Error('Missing TEST_UAT_PASSWORD (preferred) or VITE_UAT_PASSWORD in process.env for test runner.');
}
if (!SERVICE_ROLE_KEY) {
  throw new Error(
    'Missing SUPABASE_SERVICE_ROLE_KEY in process.env for local/staging test runner.'
  );
}

export const adminClient: SupabaseClient = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

export function createAnonClient(): SupabaseClient {
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export interface UatAccount {
  key: string;
  userId: string;
  roleId: string;
  email: string;
  hubs: string[];
}

export const UAT_ACCOUNTS = {
  'ACT-01': { key: 'ACT-01', userId: 'usr-bd-01', roleId: 'ACT-01', email: 'bd@nevanta.vn', hubs: ['ALL'] },
  'ACT-02-DHP': { key: 'ACT-02-DHP', userId: 'usr-hub-dhp', roleId: 'ACT-02', email: 'hub-dhp@nevanta.vn', hubs: ['HUB-DHP'] },
  'ACT-02-QY': { key: 'ACT-02-QY', userId: 'usr-hub-qy', roleId: 'ACT-02', email: 'hub-qy@nevanta.vn', hubs: ['HUB-QY'] },
  'ACT-02-THP': { key: 'ACT-02-THP', userId: 'usr-hub-thp', roleId: 'ACT-02', email: 'hub-thp@nevanta.vn', hubs: ['HUB-THP'] },
  'ACT-03': { key: 'ACT-03', userId: 'usr-ops-huu', roleId: 'ACT-03', email: 'ops-huu@nevanta.vn', hubs: ['ALL'] },
  'ACT-04': { key: 'ACT-04', userId: 'usr-rec-01', roleId: 'ACT-04', email: 'recruiter@nevanta.vn', hubs: ['ALL'] },
  'ACT-05': { key: 'ACT-05', userId: 'usr-ons-01', roleId: 'ACT-05', email: 'onsite@nevanta.vn', hubs: ['HUB-DHP', 'HUB-QY'] },
  'ACT-06': { key: 'ACT-06', userId: 'usr-vms-01', roleId: 'ACT-06', email: 'vms@nevanta.vn', hubs: ['ALL'] },
  'ACT-09': { key: 'ACT-09', userId: 'usr-gmd-01', roleId: 'ACT-09', email: 'gmd@nevanta.vn', hubs: ['ALL'] },
  'ACT-10': { key: 'ACT-10', userId: 'usr-fin-01', roleId: 'ACT-10', email: 'finance@nevanta.vn', hubs: ['ALL'] },
  'ACT-11': { key: 'ACT-11', userId: 'usr-leg-01', roleId: 'ACT-11', email: 'legal@nevanta.vn', hubs: ['ALL'] },
  'ACT-12': { key: 'ACT-12', userId: 'usr-pm-01', roleId: 'ACT-12', email: 'pm@nevanta.vn', hubs: ['ALL'] },
  'ACT-13': { key: 'ACT-13', userId: 'usr-aud-01', roleId: 'ACT-13', email: 'auditor@nevanta.vn', hubs: ['ALL'] },
  'ACT-14': { key: 'ACT-14', userId: 'usr-it-01', roleId: 'ACT-14', email: 'it-admin@nevanta.vn', hubs: ['ALL'] },
  'ACT-17': { key: 'ACT-17', userId: 'usr-spd-01', roleId: 'ACT-17', email: 'spd@nevanta.vn', hubs: ['ALL'] },
} as const satisfies Record<string, UatAccount>;

export type UatActorKey = keyof typeof UAT_ACCOUNTS;

const clientCache = new Map<string, SupabaseClient>();

export async function freshSignInAs(actorKey: UatActorKey): Promise<SupabaseClient> {
  const acct = UAT_ACCOUNTS[actorKey];
  const client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await client.auth.signInWithPassword({
    email: acct.email,
    password: UAT_PASSWORD,
  });
  if (error) {
    throw new Error(`Failed sign-in for ${actorKey} (${acct.email}): ${error.message}`);
  }
  return client;
}

export async function signInAs(actorKey: UatActorKey): Promise<SupabaseClient> {
  const cached = clientCache.get(actorKey);
  if (cached) return cached;
  const client = await freshSignInAs(actorKey);
  clientCache.set(actorKey, client);
  return client;
}

export function clearSignInCache(): void {
  clientCache.clear();
}

export function uniqueId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${rand}`;
}

export async function callRpc<T = Record<string, unknown>>(
  client: SupabaseClient,
  fnName: string,
  args: Record<string, unknown> = {}
): Promise<{ data: T | null; error: { message: string; code?: string } | null }> {
  const { data, error } = await client.rpc(fnName, args);
  return {
    data: (data as T | null) ?? null,
    error: error ? { message: error.message, code: error.code } : null,
  };
}

export async function restoreBaselineSettings(): Promise<void> {
  await adminClient.from('app_settings').upsert(
    [
      { setting_key: 'act03_absent', setting_value: { enabled: false }, updated_by: 'usr-pm-01' },
      { setting_key: 'i18_legal_approved', setting_value: { approved: false }, updated_by: 'usr-leg-01' },
    ],
    { onConflict: 'setting_key' }
  );
  await adminClient.from('app_settings').delete().eq('setting_key', 'migration_backup_id');

  // Restore baseline user roles/scopes in case any security test toggled them
  await adminClient
    .from('role_assignments')
    .update({ assignment_status: 'ACTIVE' })
    .in('role_assignment_id', [
      'RA-BD-01', 'RA-HUB-DHP', 'RA-HUB-QY', 'RA-HUB-THP', 'RA-OPS-HUU',
      'RA-REC-01', 'RA-ONS-01', 'RA-VMS-01', 'RA-GMD-01', 'RA-FIN-01',
      'RA-LEG-01', 'RA-PM-01', 'RA-AUD-01', 'RA-IT-01', 'RA-SPD-01',
    ]);
  await adminClient
    .from('scope_grants')
    .update({ grant_status: 'ACTIVE' })
    .in('scope_grant_id', [
      'SG-BD-01', 'SG-HUB-DHP', 'SG-HUB-QY', 'SG-HUB-THP', 'SG-OPS-HUU',
      'SG-REC-01', 'SG-ONS-DHP', 'SG-ONS-QY', 'SG-VMS-01', 'SG-GMD-01',
      'SG-FIN-01', 'SG-LEG-01', 'SG-PM-01', 'SG-AUD-01', 'SG-IT-01', 'SG-SPD-01',
    ]);

  // Restore baseline counters & statuses
  await adminClient.from('requisitions').update({ status: 'OPEN', filled_count: 3 }).eq('requisition_id', 'REQ-01');
  await adminClient.from('requisitions').update({ status: 'OPEN', filled_count: 1 }).eq('requisition_id', 'REQ-02');
  await adminClient.from('allocations').update({ status: 'OPEN', submitted_count: 6 }).eq('allocation_id', 'ALC-01');
  await adminClient.from('allocations').update({ status: 'OPEN', submitted_count: 4 }).eq('allocation_id', 'ALC-02');
  await adminClient.from('cohorts').update({ member_count: 3 }).eq('cohort_id', 'COH-DHP-202703');
  await adminClient.from('cohorts').update({ member_count: 1 }).eq('cohort_id', 'COH-QY-202703');
}

const BASELINE_IDS = {
  customers: new Set(['KH-01', 'KH-02']),
  sites: new Set(['SITE-01', 'SITE-01B', 'SITE-02']),
  customer_contacts: new Set(['CC-01', 'CC-02']),
  campaigns: new Set(['CMP-01', 'CMP-02']),
  requisitions: new Set(['REQ-01', 'REQ-02']),
  jd_versions: new Set(['JDV-01-V1', 'JDV-02-V1', 'JDV-02-V2', 'JDV-01-V2-DRAFT']),
  publication_drafts: new Set(['DFT-01', 'DFT-02']),
  web_contents: new Set(['WC-01-VI', 'WC-01-EN', 'WC-02-VI', 'WC-02-EN', 'WC-STATIC-I18-VI', 'WC-STATIC-I18-EN']),
  web_assets: new Set(['AST-01', 'AST-02']),
  web_publications: new Set(['PUB-01', 'PUB-02']),
  persons: new Set(['PER-01', 'PER-02', 'PER-03', 'PER-03-DUP', 'PER-04', 'PER-05']),
  applications: new Set(['APP-01', 'APP-02', 'APP-03', 'APP-04', 'APP-05']),
  application_submissions: new Set(['SUB-001']),
  consents: new Set(['CNS-001']),
  duplicate_candidates: new Set(['DUP-01']),
  d1_proposals: new Set(['D1P-01', 'D1P-04', 'D1P-05']),
  partners: new Set(['DT-A', 'DT-B']),
  partner_terms: new Set(['PT-DTA-2027-v1', 'PT-DTB-2027-v1']),
  allocations: new Set(['ALC-01', 'ALC-02']),
  referrals: new Set(['REF-01', 'REF-02']),
  source_disputes: new Set(['DSP-01']),
  evidences: new Set(['EV-SK-01', 'EV-SK-EXP', 'EV-SUP-01', 'EV-D1-01', 'EV-DX-01', 'EV-DX-04', 'EV-DISP-A', 'EV-DISP-B']),
  worker_passports: new Set(['PP-01', 'PP-02']),
  job_rubrics: new Set(['RUB-SMT-V1', 'RUB-CNC-V1']),
  job_fit_rule_sets: new Set(['JFRS-01', 'JFRS-02']),
  job_fit_results: new Set(['FIT-01']),
  quality_rule_sets: new Set(['QRS-01']),
  quality_results: new Set(['QR-01']),
  cohorts: new Set(['COH-DHP-202703', 'COH-QY-202703']),
  cohort_members: new Set(['CM-01', 'CM-03', 'CM-04', 'CM-05']),
  placements: new Set(['PLC-01', 'PLC-03', 'PLC-04', 'PLC-05']),
  checkpoints: new Set(['CP-01-D30', 'CP-03-D30', 'CP-04-D30', 'CP-05-D30']),
  support_cases: new Set(['CASE-01']),
  contract_policies: new Set(['POL-01', 'POL-02']),
  contract_appendices: new Set(['APX-01', 'APX-02']),
  fee_rules: new Set(['FR-KH01-START', 'FR-KH01-D30', 'FR-KH02-START']),
  charges: new Set(['CHG-01', 'CHG-02', 'CHG-03', 'CHG-04', 'CHG-05']),
  cost_records: new Set(['COST-01']),
  period_snapshots: new Set(['SNAP-KPI-2027Q1', 'SNAP-BIL-2027Q1']),
  kpi_targets: new Set(['KPI-2027-Q1-DHP', 'KPI-2027-Q1-QY', 'KPI-2027-Q2-DHP']),
  job_catalog: new Set(['JOB-SMT-01', 'JOB-CNC-02', 'JOB-QC-03']),
  skills_catalog: new Set(['SKL-01', 'SKL-02', 'SKL-03', 'SKL-04']),
  workspace_documents: new Set(['WSD-01', 'WSD-02']),
  data_requests: new Set(['DR-01']),
  data_export_requests: new Set(['EXP-01', 'EXP-02']),
  exception_queue: new Set(['EXC-01', 'EXC-02']),
  role_assignments: new Set([
    'RA-BD-01', 'RA-HUB-DHP', 'RA-HUB-QY', 'RA-HUB-THP', 'RA-OPS-HUU',
    'RA-REC-01', 'RA-ONS-01', 'RA-VMS-01', 'RA-GMD-01', 'RA-FIN-01',
    'RA-LEG-01', 'RA-PM-01', 'RA-AUD-01', 'RA-IT-01', 'RA-SPD-01', 'RA-SCH-01', 'RA-SVC-01',
  ]),
  scope_grants: new Set([
    'SG-BD-01', 'SG-HUB-DHP', 'SG-HUB-QY', 'SG-HUB-THP', 'SG-OPS-HUU',
    'SG-REC-01', 'SG-ONS-DHP', 'SG-ONS-QY', 'SG-VMS-01', 'SG-GMD-01',
    'SG-FIN-01', 'SG-LEG-01', 'SG-PM-01', 'SG-AUD-01', 'SG-IT-01', 'SG-SPD-01', 'SG-SCH-01', 'SG-SVC-01',
  ]),
};

export class FixtureTracker {
  private startedAt = new Date(Date.now() - 1000).toISOString();
  private tracked: Record<string, Set<string>> = {};

  track(table: string, id: string | null | undefined): void {
    if (!id) return;
    if (!this.tracked[table]) this.tracked[table] = new Set();
    this.tracked[table].add(id);
  }

  private async delByIds(table: string, pkCol: string, ids: string[]): Promise<void> {
    if (ids.length === 0) return;
    const base = BASELINE_IDS[table as keyof typeof BASELINE_IDS];
    const safeIds = base ? ids.filter((id) => !base.has(id)) : ids;
    if (safeIds.length === 0) return;
    await adminClient.from(table).delete().in(pkCol, safeIds);
  }

  private async delSince(table: string, pkCol: string, tsCol = 'created_at'): Promise<void> {
    const base = BASELINE_IDS[table as keyof typeof BASELINE_IDS];
    const { data, error } = await adminClient
      .from(table)
      .select(pkCol)
      .gte(tsCol, this.startedAt);
    if (error) {
      throw new Error(`Cleanup query failed on ${table}.${tsCol}: ${error.message}`);
    }
    const ids = ((data ?? []) as unknown as Record<string, unknown>[])
      .map((r) => String(r[pkCol] ?? ''))
      .filter((id) => id && (!base || !base.has(id)));
    if (ids.length > 0) {
      await adminClient.from(table).delete().in(pkCol, ids);
    }
  }

  async cleanup(): Promise<void> {
    await restoreBaselineSettings();

    const custIds = [...(this.tracked.customers ?? [])].filter((id) => !BASELINE_IDS.customers.has(id));
    const personIds = [...(this.tracked.persons ?? [])].filter((id) => !BASELINE_IDS.persons.has(id));
    const reqIds = [...(this.tracked.requisitions ?? [])].filter((id) => !BASELINE_IDS.requisitions.has(id));
    const pubIds = [...(this.tracked.web_publications ?? [])].filter((id) => !BASELINE_IDS.web_publications.has(id));
    const partnerIds = [...(this.tracked.partners ?? [])].filter((id) => !BASELINE_IDS.partners.has(id));
    const batchIds = [...(this.tracked.integration_batches ?? [])];

    // 1. Delete DRAFT snapshots (LOCKED snapshots are protected by DB immutability trigger)
    const { data: draftSnaps } = await adminClient
      .from('period_snapshots')
      .select('snapshot_id')
      .eq('status', 'DRAFT')
      .gte('created_at', this.startedAt);
    const draftSnapIds = ((draftSnaps ?? []) as { snapshot_id: string }[])
      .map((s) => s.snapshot_id)
      .filter((id) => !BASELINE_IDS.period_snapshots.has(id));
    if (draftSnapIds.length > 0) {
      await adminClient.from('snapshot_adjustments').delete().in('snapshot_id', draftSnapIds);
      await adminClient.from('snapshot_lines').delete().in('snapshot_id', draftSnapIds);
      await adminClient.from('period_snapshots').delete().in('snapshot_id', draftSnapIds);
    }

    // 2. Notifications, Outbox, Inbox, Exceptions, Batches
    await this.delSince('notifications', 'notification_id');
    await this.delSince('event_outbox', 'outbox_id');
    await this.delSince('exception_queue', 'exception_id');
    await this.delSince('event_inbox', 'inbox_id', 'received_at');
    if (batchIds.length > 0) {
      await adminClient.from('integration_batch_lines').delete().in('batch_id', batchIds);
      await adminClient.from('integration_batches').delete().in('batch_id', batchIds);
    }
    await this.delSince('integration_batch_lines', 'batch_line_id');
    await this.delSince('integration_batches', 'batch_id');

    // 3. Costs & Charges & Contracts
    await this.delSince('cost_allocations', 'cost_allocation_id');
    await this.delSince('cost_records', 'cost_id');
    await this.delSince('charge_adjustments', 'adjustment_id', 'adjusted_at');
    await this.delSince('charge_documents', 'document_id');
    if (personIds.length > 0) {
      await adminClient.from('charges').update({ superseded_by_charge_id: null }).in('person_id', personIds);
      await adminClient.from('charges').delete().in('person_id', personIds);
    }
    await this.delSince('charges', 'charge_id');
    await this.delSince('fee_rules', 'fee_rule_id');
    await this.delSince('contract_appendices', 'appendix_id');
    await this.delSince('contract_policies', 'policy_id');

    // 4. Support cases
    await this.delSince('case_events', 'case_event_id', 'occurred_at');
    await this.delSince('support_cases', 'case_id');

    // 5. Checkpoints, Placements, Cohorts
    await this.delSince('tasks', 'task_id');
    await this.delSince('checkpoint_conclusions', 'conclusion_id');
    await this.delSince('checkpoint_observations', 'observation_id', 'recorded_at');
    await this.delSince('checkpoints', 'checkpoint_id');
    await this.delSince('employment_events', 'event_id');
    await this.delSince('placement_transitions', 'transition_id', 'transitioned_at');
    if (personIds.length > 0) {
      await adminClient.from('placements').update({ old_placement_id: null }).in('person_id', personIds);
      await adminClient.from('placements').delete().in('person_id', personIds);
    }
    await this.delSince('placements', 'placement_id');
    if (personIds.length > 0) {
      await adminClient.from('cohort_members').delete().in('person_id', personIds);
    }
    await this.delSince('cohort_members', 'cohort_member_id');

    // Delete empty test cohorts
    for (const cid of this.tracked.cohorts ?? []) {
      if (BASELINE_IDS.cohorts.has(cid)) continue;
      const { count } = await adminClient
        .from('cohort_members')
        .select('cohort_member_id', { count: 'exact', head: true })
        .eq('cohort_id', cid);
      if ((count ?? 0) === 0) {
        await adminClient.from('cohorts').delete().eq('cohort_id', cid);
      }
    }

    // 6. Passport, Job Fit, Rubrics, Quality
    await this.delSince('quality_results', 'quality_result_id');
    await this.delSince('quality_rule_sets', 'quality_rule_id');
    await this.delSince('job_fit_reviews', 'review_id');
    await this.delSince('job_fit_result_items', 'fit_item_id');
    await this.delSince('job_fit_results', 'fit_id', 'evaluated_at');
    await this.delSince('job_fit_rule_sets', 'rule_set_id');
    await this.delSince('job_value_scores', 'job_value_id');
    await this.delSince('job_rubrics', 'rubric_id');
    await this.delSince('passport_skills', 'passport_skill_id');
    if (personIds.length > 0) {
      await adminClient.from('worker_passports').delete().in('person_id', personIds);
    }
    await this.delSince('worker_passports', 'passport_id', 'updated_at');

    // 7. VMS
    await this.delSince('attribution_decisions', 'decision_id');
    await this.delSince('dispute_claims', 'claim_id');
    await this.delSince('source_disputes', 'dispute_id');
    await this.delSince('source_attributions', 'attribution_id');
    await this.delSince('referrals', 'referral_id', 'submitted_at');
    await this.delSince('allocations', 'allocation_id');
    await this.delSince('partner_capabilities', 'capability_id');
    await this.delSince('partner_terms', 'partner_term_id');
    await this.delByIds('partners', 'partner_id', partnerIds);

    // 8. ATS & Persons
    await this.delSince('d1_proposals', 'proposal_id', 'recorded_at');
    await this.delSince('offer_responses', 'response_id', 'responded_at');
    await this.delSince('offers', 'offer_id');
    await this.delSince('interview_results', 'interview_result_id');
    await this.delSince('interview_appointments', 'appointment_id');
    await this.delSince('application_jd_migrations', 'migration_id', 'migrated_at');
    await this.delSince('application_status_history', 'status_history_id', 'effective_at');
    await this.delSince('application_screenings', 'screening_id');
    await this.delSince('duplicate_candidates', 'duplicate_id');
    await this.delSince('person_merge_items', 'merge_item_id', 'moved_at');
    await this.delSince('person_merge_history', 'merge_id', 'merged_at');
    await this.delSince('application_submissions', 'submission_id', 'submitted_at');
    if (personIds.length > 0) {
      await adminClient.from('applications').delete().in('person_id', personIds);
    }
    await this.delSince('applications', 'application_id');

    // 9. Evidences, Consents, Data Requests, Persons
    await this.delSince('evidence_links', 'evidence_link_id');
    await this.delSince('evidences', 'evidence_id');
    await this.delSince('consents', 'consent_id');
    await this.delSince('data_requests', 'request_id');
    if (personIds.length > 0) {
      await adminClient.from('data_requests').delete().in('person_id', personIds);
      await adminClient.from('person_external_ids').delete().in('person_id', personIds);
      await adminClient.from('person_pii').delete().in('person_id', personIds);
      await adminClient.from('persons').update({ merged_into_person_id: null }).in('person_id', personIds);
      await adminClient.from('persons').delete().in('person_id', personIds);
    }
    await this.delSince('persons', 'person_id');

    // 10. Web & CRM
    await this.delSince('publication_events', 'publication_event_id', 'occurred_at');
    await this.delSince('web_assets', 'asset_id');
    await this.delByIds('web_publications', 'publication_id', pubIds);
    await this.delSince('web_publications', 'publication_id');
    await this.delSince('web_contents', 'content_id');
    await this.delSince('publication_drafts', 'draft_id');

    if (reqIds.length > 0) {
      await adminClient.from('requisitions').update({ active_jd_version_id: null }).in('requisition_id', reqIds);
    }
    await this.delSince('jd_change_history', 'change_id', 'changed_at');
    const { data: testJds } = await adminClient
      .from('jd_versions')
      .select('jd_version_id')
      .gte('created_at', this.startedAt);
    const testJdIds = ((testJds ?? []) as { jd_version_id: string }[])
      .map((j) => j.jd_version_id)
      .filter((id) => !BASELINE_IDS.jd_versions.has(id));
    if (testJdIds.length > 0) {
      await adminClient.from('jd_versions').update({ superseded_by: null }).in('jd_version_id', testJdIds);
      await adminClient.from('jd_versions').delete().in('jd_version_id', testJdIds);
    }
    await this.delByIds('requisitions', 'requisition_id', reqIds);
    await this.delSince('requisitions', 'requisition_id');
    await this.delSince('campaigns', 'campaign_id');
    await this.delSince('customer_contacts', 'contact_id');
    await this.delSince('sites', 'site_id');
    await this.delByIds('customers', 'customer_id', custIds);
    await this.delSince('customers', 'customer_id');

    // 11. Admin, RBAC, Workspace, Catalogs
    await this.delSince('workspace_documents', 'doc_id', 'updated_at');
    await this.delSince('data_export_requests', 'export_id');
    await this.delSince('access_policies', 'access_policy_id');
    await this.delSince('scope_grants', 'scope_grant_id');
    await this.delSince('role_assignments', 'role_assignment_id');
    await this.delSince('kpi_targets', 'target_id');
    await this.delSince('job_catalog', 'job_id');
    await this.delSince('skills_catalog', 'skill_id');

    // Delete approvals not pinned by LOCKED period_snapshots or snapshot_adjustments
    const { data: lockedSnaps } = await adminClient
      .from('period_snapshots')
      .select('approval_id')
      .not('approval_id', 'is', null);
    const { data: lockedAdjs } = await adminClient
      .from('snapshot_adjustments')
      .select('approval_id')
      .not('approval_id', 'is', null);
    const pinnedApprovals = new Set([
      ...((lockedSnaps ?? []) as { approval_id: string }[]).map((r) => r.approval_id),
      ...((lockedAdjs ?? []) as { approval_id: string }[]).map((r) => r.approval_id),
    ]);
    const { data: testApprovals } = await adminClient
      .from('approvals')
      .select('approval_id')
      .gte('created_at', this.startedAt);
    const deletableApprovals = ((testApprovals ?? []) as { approval_id: string }[])
      .map((r) => r.approval_id)
      .filter((id) => !pinnedApprovals.has(id));
    if (deletableApprovals.length > 0) {
      await adminClient.from('approval_steps').delete().in('approval_id', deletableApprovals);
      await adminClient.from('approvals').delete().in('approval_id', deletableApprovals);
    }
  }
}
