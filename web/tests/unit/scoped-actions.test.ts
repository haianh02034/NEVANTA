import { describe, expect, it, vi } from 'vitest';
import {
  MODULE_TABLES,
  PARENT_CHILD_TABLE_PAIRS,
  RPC_REFRESH_MODULES,
  refreshTables,
  resolveTablesForModules,
} from '../../src/store/scopedRefresh';
import { AuthSessionContext, useAuthSessionOptional } from '../../src/store/AuthSessionContext';

const ALL_STORE_TABLES = new Set(Object.values(MODULE_TABLES).flat());

describe('ĐỢT 2 — 2.2 Scoped Actions & AuthSessionContext (T1 / GAP-04)', () => {
  it('1. Mọi RPC ghi trong RPC_REFRESH_MODULES đều tải ít hơn 78 bảng (strict subset)', () => {
    const entries = Object.entries(RPC_REFRESH_MODULES);
    expect(entries.length).toBeGreaterThanOrEqual(45);
    expect(ALL_STORE_TABLES.size).toBe(78);

    for (const [rpcName, modules] of entries) {
      expect(modules.length, `${rpcName} must target at least 1 module`).toBeGreaterThan(0);
      const resolved = resolveTablesForModules(modules);
      expect(resolved.length, `${rpcName} must not trigger full 78-table refresh`).toBeLessThan(
        ALL_STORE_TABLES.size
      );
      // No duplicates
      expect(new Set(resolved).size, `${rpcName} resolved tables must be unique`).toBe(
        resolved.length
      );
    }
  });

  it('2. Giữ nguyên đầy đủ 4 cặp bảng cha–con khi làm mới theo module/action', () => {
    const checks: Array<{ rpc: string; parent: string; child: string }> = [
      { rpc: 'rpc_upsert_passport_skill', parent: 'worker_passports', child: 'passport_skills' },
      { rpc: 'rpc_run_job_fit', parent: 'job_fit_results', child: 'job_fit_result_items' },
      {
        rpc: 'rpc_record_checkpoint_observation',
        parent: 'checkpoints',
        child: 'checkpoint_observations',
      },
      { rpc: 'rpc_create_period_snapshot', parent: 'period_snapshots', child: 'snapshot_lines' },
    ];

    for (const c of checks) {
      expect(PARENT_CHILD_TABLE_PAIRS[c.parent]).toBe(c.child);
      const tables = resolveTablesForModules(RPC_REFRESH_MODULES[c.rpc]);
      expect(tables, `${c.rpc} missing parent ${c.parent}`).toContain(c.parent);
      expect(tables, `${c.rpc} missing child ${c.child}`).toContain(c.child);
    }
  });

  it('3. rpc_set_app_setting và các RPC optimistic/read-only KHÔNG nằm trong RPC_REFRESH_MODULES', () => {
    expect(RPC_REFRESH_MODULES.rpc_set_app_setting).toBeUndefined();
    expect(RPC_REFRESH_MODULES.rpc_reveal_person_pii).toBeUndefined();
    expect(RPC_REFRESH_MODULES.rpc_mark_notification_read).toBeUndefined();
    expect(RPC_REFRESH_MODULES.rpc_mark_all_notifications_read).toBeUndefined();
    expect(RPC_REFRESH_MODULES.rpc_archive_notification).toBeUndefined();
    expect(RPC_REFRESH_MODULES.rpc_upsert_notification_preferences).toBeUndefined();
  });

  it('4. refreshTables chỉ gọi fetcher cho bảng trong phạm vi và bỏ qua bảng ngoài quyền RBAC', async () => {
    const fetcher = vi.fn().mockResolvedValue([{ id: 'r1' }]);
    const scoped = resolveTablesForModules(RPC_REFRESH_MODULES.rpc_advance_application);
    expect(scoped).toEqual(MODULE_TABLES.ats);
    expect(scoped).toHaveLength(10);

    // ACT-04 (Recruiter) can read ATS tables
    const atsResult = await refreshTables(scoped, 'ACT-04', fetcher, 'ats');
    expect(fetcher.mock.calls.length).toBeGreaterThan(0);
    expect(fetcher.mock.calls.length).toBeLessThanOrEqual(scoped.length);
    for (const [, table] of fetcher.mock.calls) {
      expect(scoped).toContain(table);
    }
    expect(atsResult.applications).toEqual([{ id: 'r1' }]);
  });

  it('5. Benchmark trước/sau trên cùng bộ dữ liệu giả lập (request count & thời gian)', async () => {
    const mockFetch = vi.fn(async (_roleId: string, table: string) => {
      // Simulate lightweight deterministic I/O work per table
      await Promise.resolve();
      return [{ id: `${table}-1` }];
    });

    const t0Full = performance.now();
    await refreshTables(Array.from(ALL_STORE_TABLES), 'ACT-01', mockFetch, 'full-78');
    const fullCalls = mockFetch.mock.calls.length;
    const fullMs = performance.now() - t0Full;

    mockFetch.mockClear();
    const t0Scoped = performance.now();
    await refreshTables(
      resolveTablesForModules(RPC_REFRESH_MODULES.rpc_advance_application),
      'ACT-01',
      mockFetch,
      'ats-scoped'
    );
    const scopedCalls = mockFetch.mock.calls.length;
    const scopedMs = performance.now() - t0Scoped;

    const reductionPct = (((fullCalls - scopedCalls) / fullCalls) * 100).toFixed(1);
    console.log(
      `[BENCHMARK][T1] Full=${fullCalls} req (${fullMs.toFixed(2)}ms) vs ATS Scoped=${scopedCalls} req (${scopedMs.toFixed(2)}ms) | reduction=${reductionPct}%`
    );

    expect(fullCalls).toBe(70); // ACT-01 is permitted 70/78 tables via canRoleReadTable
    expect(scopedCalls).toBe(8); // ACT-01 is permitted 8/10 ATS tables via canRoleReadTable
    expect(scopedCalls).toBeLessThan(fullCalls);
  });

  it('6. AuthSessionContext được export hợp lệ để tách re-render auth/session khỏi domain store', () => {
    expect(AuthSessionContext).toBeDefined();
    expect(typeof useAuthSessionOptional).toBe('function');
  });
});
