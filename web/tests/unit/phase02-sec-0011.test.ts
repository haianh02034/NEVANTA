import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const MIGRATION_0011 = path.resolve(
  process.cwd(),
  '../supabase/migrations/202612230011_phase02_sec_hardening.sql'
);

describe('Phase 02 Security Hardening Migration 0011 Static Contract', () => {
  const rawSql = fs.readFileSync(MIGRATION_0011, 'utf8');
  const sql = rawSql.replace(/--[^\r\n]*/g, '');

  it('enforces real MFA (AAL2) and strict Fail-Closed in rpc_reveal_person_pii', () => {
    expect(sql).toContain("v_aal      TEXT := COALESCE(auth.jwt() ->> 'aal', 'aal1')");
    expect(sql).toContain("IF v_aal <> 'aal2' THEN");
    expect(sql).toContain("'error_code', 'DECRYPTION_FAILED'");
    expect(sql).not.toMatch(/v_phone\s*:=\s*v_row\.phone_encrypted/);
    expect(sql).not.toMatch(/v_nid\s*:=\s*v_row\.national_id_enc/);
    expect(sql).not.toMatch(/v_addr\s*:=\s*v_row\.address_enc/);
  });

  it('never trusts client p_hub_id in rpc_verify_person_and_application', () => {
    expect(sql).not.toContain('is_hub_allowed(COALESCE(p_hub_id');
    expect(sql).not.toContain('COALESCE(p_hub_id, v_req.hub_id)');
    expect(sql).toContain('IF NOT is_hub_allowed(v_req.hub_id) THEN');
    expect(sql).toContain('IF NOT is_hub_allowed(v_existing_p.hub_id) THEN');
  });

  it('revokes EXECUTE from PUBLIC and anon on hardened SECURITY DEFINER RPCs', () => {
    expect(sql).toContain('REVOKE EXECUTE ON FUNCTION public.rpc_reveal_person_pii(TEXT, TEXT) FROM PUBLIC, anon;');
    expect(sql).toContain(
      'REVOKE EXECUTE ON FUNCTION public.rpc_verify_person_and_application(TEXT, TEXT, TEXT, TEXT, TEXT, DATE, TEXT, TEXT) FROM PUBLIC, anon;'
    );
  });
});
