import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');
const SCRIPTS_DIR = path.join(REPO_ROOT, 'supabase', 'scripts');

const BLOCKED_PROD_PROJECT_REF = 'cqhdivxbfupocoidmjqx';

const PREFLIGHT_FILE = path.join(SCRIPTS_DIR, 't3_0015_preflight.sql');
const T3_ROLLBACK_FILE = path.join(SCRIPTS_DIR, 't3_0015_rollback.sql');
const WAVE1_ROLLBACK_FILE = path.join(SCRIPTS_DIR, 'rollback_202612160008_wave1.sql');

function readSql(filePath: string): string {
  return fs.readFileSync(filePath, 'utf8');
}

/**
 * NOTE: These are STATIC / CONTRACT checks on preflight and rollback SQL scripts
 * (TC-U15-02 preflight & TC-U15-03 rollback safety). They do NOT constitute a
 * live Production backup/restore or RTO/RPO disaster recovery drill.
 */
describe('U15 Static/Contract Verification: Preflight (TC-U15-02) & Rollback Scripts (TC-U15-03)', () => {
  const scripts = [
    { name: 't3_0015_preflight.sql', file: PREFLIGHT_FILE },
    { name: 't3_0015_rollback.sql', file: T3_ROLLBACK_FILE },
    { name: 'rollback_202612160008_wave1.sql', file: WAVE1_ROLLBACK_FILE },
  ];

  it('all referenced preflight and rollback SQL scripts exist and are non-empty', () => {
    for (const s of scripts) {
      expect(fs.existsSync(s.file), `Missing script: ${s.name}`).toBe(true);
      expect(readSql(s.file).trim().length, `Empty script: ${s.name}`).toBeGreaterThan(100);
    }
  });

  it('no script contains unguarded DROP DATABASE, TRUNCATE, or Production project ref', () => {
    for (const s of scripts) {
      const sql = readSql(s.file);
      expect(sql, `${s.name} contains DROP DATABASE`).not.toMatch(/\bDROP\s+DATABASE\b/i);
      expect(sql, `${s.name} contains TRUNCATE`).not.toMatch(/\bTRUNCATE\b/i);
      expect(sql, `${s.name} references Production project_ref`).not.toContain(BLOCKED_PROD_PROJECT_REF);
    }
  });

  it('TC-U15-02 static check: t3_0015_preflight.sql runs READ ONLY and checks all 3 duplicate entities', () => {
    const sql = readSql(PREFLIGHT_FILE);
    expect(sql).toMatch(/BEGIN\s+ISOLATION\s+LEVEL\s+REPEATABLE\s+READ\s+READ\s+ONLY\s*;/i);
    expect(sql).toMatch(/COMMIT\s*;/i);
    expect(sql).toContain("'placements'");
    expect(sql).toContain("'charges'");
    expect(sql).toContain("'checkpoint_conclusions'");
    expect(sql).not.toMatch(/\b(INSERT|UPDATE|DELETE|DROP|ALTER|CREATE)\b/i);
  });

  it('TC-U15-03 static check: t3_0015_rollback.sql is transactional, guards key collisions, and rebuilds unique index', () => {
    const sql = readSql(T3_ROLLBACK_FILE);
    expect(sql).toMatch(/\bBEGIN\s*;/i);
    expect(sql).toMatch(/\bCOMMIT\s*;/i);
    expect(sql).toContain('LOCK TABLE public.charges');
    expect(sql).toContain('T3_0015_ROLLBACK_CONFLICT');
    expect(sql).toContain('CREATE UNIQUE INDEX uq_charges_entitlement_active');
    expect(sql).toContain('nevanta_t3_0015_recovery');
  });

  it('TC-U15-03 static check: rollback_202612160008_wave1.sql is transactional and restores all 32 policies before dropping app_rls', () => {
    const sql = readSql(WAVE1_ROLLBACK_FILE);
    expect(sql).toMatch(/\bBEGIN\s*;/i);
    expect(sql).toMatch(/\bCOMMIT\s*;/i);
    const policyMatches = sql.match(/CREATE\s+POLICY\s+rls_/gi) ?? [];
    expect(policyMatches.length).toBe(32);

    const lastPolicyIdx = sql.lastIndexOf('CREATE POLICY');
    const dropAppRlsIdx = sql.search(/DROP\s+SCHEMA\s+IF\s+EXISTS\s+app_rls\s+CASCADE\s*;/i);
    expect(dropAppRlsIdx).toBeGreaterThan(lastPolicyIdx);
  });
});
