#!/usr/bin/env node
/**
 * NEVANTA UAT Auth Provisioning & Seed Runner
 *
 * Usage:
 *   SUPABASE_SERVICE_ROLE_KEY=... UAT_USER_PASSWORD=... node supabase/scripts/provision-uat-auth.mjs
 *
 * Flags:
 *   --skip-seed   Skip applying supabase/seed.sql via `supabase db query --remote`
 */

import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..', '..');
const seedFilePath = resolve(repoRoot, 'supabase', 'seed.sql');

const BLOCKED_PROD_PROJECT_REF = 'cqhdivxbfupocoidmjqx';
const SUPABASE_URL = (process.env.SUPABASE_URL || 'http://127.0.0.1:54321').replace(/\/+$/, '');
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const UAT_PASSWORD = process.env.UAT_USER_PASSWORD;

let parsedUrl;
try {
  parsedUrl = new URL(SUPABASE_URL);
} catch {
  console.error(`[SAFETY GUARD] Invalid SUPABASE_URL: ${SUPABASE_URL}`);
  process.exit(1);
}
const isLocalHost = parsedUrl.hostname === '127.0.0.1' || parsedUrl.hostname === 'localhost';
if (!isLocalHost || SUPABASE_URL.toLowerCase().includes(BLOCKED_PROD_PROJECT_REF)) {
  console.error(`[SAFETY GUARD] Refusing to run provision-uat-auth.mjs against non-local host (${SUPABASE_URL}). Only 127.0.0.1/localhost is permitted.`);
  process.exit(1);
}

if (!SERVICE_ROLE_KEY || !SERVICE_ROLE_KEY.trim()) {
  console.error('[ERROR] Missing required environment variable: SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}
if (!UAT_PASSWORD || UAT_PASSWORD.trim().length < 8) {
  console.error('[ERROR] Missing or too-short required environment variable: UAT_USER_PASSWORD (min 8 chars)');
  process.exit(1);
}

const UAT_USERS = [
  { userId: 'usr-bd-01',   roleId: 'ACT-01', email: 'bd@nevanta.vn',        fullName: 'Trần Minh Quang',          hubScope: ['ALL'] },
  { userId: 'usr-hub-dhp', roleId: 'ACT-02', email: 'hub-dhp@nevanta.vn',   fullName: 'Lê Thị Hương',             hubScope: ['HUB-DHP'] },
  { userId: 'usr-hub-qy',  roleId: 'ACT-02', email: 'hub-qy@nevanta.vn',    fullName: 'Nguyễn Văn Hải',           hubScope: ['HUB-QY'] },
  { userId: 'usr-hub-thp', roleId: 'ACT-02', email: 'hub-thp@nevanta.vn',   fullName: 'Phạm Thị Lan',             hubScope: ['HUB-THP'] },
  { userId: 'usr-ops-huu', roleId: 'ACT-03', email: 'ops-huu@nevanta.vn',   fullName: 'Nguyễn Công Hữu',          hubScope: ['ALL'] },
  { userId: 'usr-rec-01',  roleId: 'ACT-04', email: 'recruiter@nevanta.vn', fullName: 'Phạm Thu Trang',           hubScope: ['ALL'] },
  { userId: 'usr-ons-01',  roleId: 'ACT-05', email: 'onsite@nevanta.vn',    fullName: 'Đỗ Văn Nam',               hubScope: ['HUB-DHP', 'HUB-QY'] },
  { userId: 'usr-vms-01',  roleId: 'ACT-06', email: 'vms@nevanta.vn',       fullName: 'Vũ Hoàng Long',            hubScope: ['ALL'] },
  { userId: 'usr-gmd-01',  roleId: 'ACT-09', email: 'gmd@nevanta.vn',       fullName: 'Nguyễn Lan Anh',           hubScope: ['ALL'] },
  { userId: 'usr-fin-01',  roleId: 'ACT-10', email: 'finance@nevanta.vn',   fullName: 'Hoàng Thanh Mai',          hubScope: ['ALL'] },
  { userId: 'usr-leg-01',  roleId: 'ACT-11', email: 'legal@nevanta.vn',     fullName: 'Lê Bảo Ngọc',              hubScope: ['ALL'] },
  { userId: 'usr-pm-01',   roleId: 'ACT-12', email: 'pm@nevanta.vn',        fullName: 'Trần Quốc Bảo',            hubScope: ['ALL'] },
  { userId: 'usr-aud-01',  roleId: 'ACT-13', email: 'auditor@nevanta.vn',   fullName: 'Ngô Minh Đức (Kiểm toán)', hubScope: ['ALL'] },
  { userId: 'usr-it-01',   roleId: 'ACT-14', email: 'it-admin@nevanta.vn',  fullName: 'Bùi Tuấn Anh',             hubScope: ['ALL'] },
  { userId: 'usr-spd-01',  roleId: 'ACT-17', email: 'spd@nevanta.vn',       fullName: 'Đinh Thu Hà',              hubScope: ['ALL'] },
];

const headers = {
  apikey: SERVICE_ROLE_KEY,
  Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
  'Content-Type': 'application/json',
};

async function apiFetch(path, options = {}) {
  const res = await fetch(`${SUPABASE_URL}${path}`, {
    ...options,
    headers: { ...headers, ...(options.headers || {}) },
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} ${options.method || 'GET'} ${path}: ${JSON.stringify(json)}`);
  }
  return json;
}

async function listAllAuthUsers() {
  const users = [];
  let page = 1;
  while (true) {
    const data = await apiFetch(`/auth/v1/admin/users?page=${page}&per_page=200`);
    const batch = Array.isArray(data?.users) ? data.users : [];
    users.push(...batch);
    if (batch.length < 200) break;
    page += 1;
  }
  return users;
}

async function ensureAuthUser(existingByEmail, u) {
  const existing = existingByEmail.get(u.email.toLowerCase());
  const payload = {
    email: u.email,
    password: UAT_PASSWORD,
    email_confirm: true,
    user_metadata: { full_name: u.fullName, user_id: u.userId },
    app_metadata: { nevanta_user_id: u.userId, nevanta_role: u.roleId, hub_scope: u.hubScope },
  };

  if (existing) {
    const updated = await apiFetch(`/auth/v1/admin/users/${existing.id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    return { id: updated.id || existing.id, action: 'updated' };
  }

  const created = await apiFetch('/auth/v1/admin/users', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return { id: created.id, action: 'created' };
}

async function main() {
  const skipSeed = process.argv.includes('--skip-seed');

  console.log('[1/3] Local-only mode: apply seed.sql via `supabase db reset` (never `--remote`).');

  console.log('[2/3] Provisioning Supabase Auth accounts for ACT-01..ACT-17...');
  const existingUsers = await listAllAuthUsers();
  const existingByEmail = new Map(
    existingUsers.filter((u) => u.email).map((u) => [u.email.toLowerCase(), u])
  );

  const results = [];
  for (const u of UAT_USERS) {
    const { id, action } = await ensureAuthUser(existingByEmail, u);
    await apiFetch(`/rest/v1/nevanta_users?user_id=eq.${encodeURIComponent(u.userId)}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ auth_uid: id, account_status: 'ACTIVE' }),
    });
    results.push({ ...u, authUid: id, action });
    console.log(`  - ${u.roleId} (${u.userId}) <${u.email}> [${u.hubScope.join(',')}] -> ${action} (auth_uid=${id})`);
  }

  console.log('[3/3] Verifying non-login service/system actors (ACT-15, ACT-16) in nevanta_users...');
  const sysUsers = await apiFetch(
    '/rest/v1/nevanta_users?user_id=in.(sys-scheduler,svc-external)&select=user_id,email,account_type,account_status'
  );
  console.log(`  - System/Service accounts verified: ${sysUsers.map((s) => `${s.user_id}(${s.account_type})`).join(', ')}`);
  console.log(`Done. Provisioned ${results.length} interactive UAT accounts + ${sysUsers.length} system/service actors.`);
}

main().catch((err) => {
  console.error('[FATAL]', err.message || err);
  process.exit(1);
});
