import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const MIGRATION_0012 = path.resolve(
  process.cwd(),
  '../supabase/migrations/202612230012_phase02_03_public_ratelimit_hmac.sql'
);

describe('Phase 02/03 Hardening Migration 0012 Static Contract', () => {
  const sql = fs.readFileSync(MIGRATION_0012, 'utf8').replace(/--[^\r\n]*/g, '');

  it('provisions keyed HMAC-SHA256 helper and revokes direct caller execution', () => {
    expect(sql).toContain("'person_pii_hmac_key'");
    expect(sql).toContain('extensions.hmac(');
    expect(sql).toContain('REVOKE EXECUTE ON FUNCTION public._fn_pii_hmac(TEXT) FROM PUBLIC, anon, authenticated;');
  });

  it('enforces rate limiting on rpc_submit_public_application', () => {
    expect(sql).toContain('private_secrets.public_rate_limits');
    expect(sql).toContain('IF v_hits > 20 THEN');
    expect(sql).toContain("'error_code', 'RATE_LIMITED'");
  });

  it('encrypts candidate full phone (Fail-Closed) and quarantines un-scanned CV metadata', () => {
    expect(sql).toContain("'ENCRYPTION_UNAVAILABLE'");
    expect(sql).toContain('extensions.pgp_sym_encrypt(trim(p_phone), v_pii_key)');
    expect(sql).toContain("'QUARANTINED'");
    expect(sql).not.toContain("'SYNCED'");
  });
});
