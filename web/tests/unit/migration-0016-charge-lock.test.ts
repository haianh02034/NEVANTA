import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const MIGRATION_PATH = path.resolve(
  __dirname,
  '../../../supabase/migrations/202612240016_charge_period_lock_guard.sql'
);

describe('Migration 0016 — rpc_create_charge period lock guard (contract check)', () => {
  const sql = fs.readFileSync(MIGRATION_PATH, 'utf8');

  it('drops the previous 13-arg overload and exposes optional p_period_code', () => {
    expect(sql).toMatch(/DROP FUNCTION IF EXISTS public\.rpc_create_charge\(/);
    expect(sql).toMatch(/p_period_code\s+TEXT\s+DEFAULT\s+NULL/);
    expect(sql).toMatch(/REVOKE ALL ON FUNCTION public\.rpc_create_charge\(/);
    expect(sql).toMatch(/GRANT EXECUTE ON FUNCTION public\.rpc_create_charge\([\s\S]+?\)\s+TO\s+authenticated;/);
  });

  it('derives period_code using Option A (explicit -> checkpoints.due_date -> placements.d1_date -> VN today)', () => {
    expect(sql).toMatch(/FROM public\.checkpoints/);
    expect(sql).toMatch(/SELECT due_date INTO v_ref_date/);
    expect(sql).toMatch(/FROM public\.placements/);
    expect(sql).toMatch(/SELECT d1_date INTO v_ref_date/);
    expect(sql).toMatch(/Asia\/Ho_Chi_Minh/);
    expect(sql).toMatch(/to_char\(v_ref_date,\s*'"Q"Q\/YYYY'\)/);
  });

  it('serializes on the migration 0015 advisory lock namespace and checks (period_code, customer_id)', () => {
    expect(sql).toMatch(
      /pg_advisory_xact_lock\(hashtextextended\('nevanta:financial-period:' \|\| v_period, 0\)\)/
    );
    expect(sql).toMatch(/s\.status = 'LOCKED'/);
    expect(sql).toMatch(/s\.snapshot_type IN \('COMMERCIAL', 'CUSTOMER_BILLING'\)/);
    expect(sql).toMatch(/s\.customer_id IS NULL/);
    expect(sql).toMatch(/s\.customer_id = v_customer_id/);
    expect(sql).toMatch(/'error_code', 'PERIOD_LOCKED'/);
    expect(sql).toMatch(/rpc_create_snapshot_adjustment/);
  });

  it('preserves direction-specific entitlement_key and K03A_NOT_ACHIEVED guard from 0015', () => {
    expect(sql).toMatch(/p_direction \|\| ':' \|\| p_object_ref_id \|\| ':' \|\| p_fee_type \|\| ':' \|\| p_milestone/);
    expect(sql).toMatch(/'K03A_NOT_ACHIEVED'/);
    expect(sql).toMatch(/'DRAFT_RULE_BLOCKED'/);
  });
});
