import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  clearInFlightDedupCache,
  dedupedRequest,
  getInFlightDedupCount,
  withTimeout,
} from '../../src/lib/requestDedup';
import { selectPage } from '../../src/store/nevantaStoreTypes';
import { supabase } from '../../src/lib/supabase';

const MIGRATION_0013 = path.resolve(
  process.cwd(),
  '../supabase/migrations/202612230013_phase04_perf_indexes.sql'
);

describe('Phase 04 Performance Engineering Foundations', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    clearInFlightDedupCache();
  });

  it('dedupedRequest merges concurrent identical calls and clears cache on settle', async () => {
    let calls = 0;
    const fetcher = () =>
      new Promise<string>((resolve) => {
        calls += 1;
        setTimeout(() => resolve('ok'), 10);
      });

    const [a, b, c] = await Promise.all([
      dedupedRequest('k1', fetcher),
      dedupedRequest('k1', fetcher),
      dedupedRequest('k1', fetcher),
    ]);

    expect([a, b, c]).toEqual(['ok', 'ok', 'ok']);
    expect(calls).toBe(1);
    expect(getInFlightDedupCount()).toBe(0);
  });

  it('withTimeout rejects slow promises cleanly', async () => {
    const slow = new Promise<string>((resolve) => setTimeout(() => resolve('late'), 200));
    await expect(withTimeout(slow, 20, 'SlowOp')).rejects.toThrow('SlowOp timed out after 20ms');
  });

  it('selectPage sends explicit columns, exact count, bounded range, and computes hasMore', async () => {
    const orderMock = vi.fn().mockResolvedValue({
      data: [{ id: 1 }, { id: 2 }],
      error: null,
      count: 10,
    });
    const rangeMock = vi.fn().mockReturnValue({ order: orderMock });
    const selectMock = vi.fn().mockReturnValue({ range: rangeMock });
    vi.spyOn(supabase, 'from').mockReturnValue({ select: selectMock } as never);

    const res = await selectPage('applications', {
      columns: 'application_id, status',
      page: 2,
      pageSize: 2,
      orderBy: { column: 'created_at', ascending: false },
    });

    expect(selectMock).toHaveBeenCalledWith('application_id, status', { count: 'exact' });
    expect(rangeMock).toHaveBeenCalledWith(2, 3);
    expect(orderMock).toHaveBeenCalledWith('created_at', { ascending: false });
    expect(res).toEqual({
      rows: [{ id: 1 }, { id: 2 }],
      total: 10,
      page: 2,
      pageSize: 2,
      hasMore: true,
    });
  });

  it('migration 0013 uses IF NOT EXISTS targeted composite indexes only', () => {
    const sql = fs.readFileSync(MIGRATION_0013, 'utf8').replace(/--[^\r\n]*/g, '');
    expect(sql).toContain('CREATE INDEX IF NOT EXISTS idx_applications_hub_status_created');
    expect(sql).toContain('CREATE INDEX IF NOT EXISTS idx_web_publications_status_valid_window');
    expect(sql).toContain('CREATE INDEX IF NOT EXISTS idx_notifications_recipient_unread_created');
    expect(sql).not.toMatch(/\bDROP\b|\bTRUNCATE\b|\bDELETE\b/i);
  });
});
