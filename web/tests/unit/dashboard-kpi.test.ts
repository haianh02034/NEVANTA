import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchDashboardKpi } from '../../src/lib/dashboardKpi';
import { clearInFlightDedupCache } from '../../src/lib/requestDedup';
import { supabase } from '../../src/lib/supabase';

describe('PLAN-PER-09 fetchDashboardKpi', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    clearInFlightDedupCache();
  });

  it('maps server-side KPI metrics cleanly and passes hub filter', async () => {
    const rpcSpy = vi.spyOn(supabase, 'rpc').mockResolvedValue({
      data: {
        ok: true,
        scope_hub: 'HUB-DHP',
        as_of: '2026-12-23T12:00:00Z',
        metrics: {
          total_persons: 120,
          total_applications: 85,
          active_requisitions: 4,
          published_listings: 3,
          pending_d1: 2,
          total_placements: 40,
        },
      },
      error: null,
    } as never);

    const res = await fetchDashboardKpi('HUB-DHP');
    expect(rpcSpy).toHaveBeenCalledWith('rpc_get_dashboard_kpi', { p_hub_id: 'HUB-DHP' });
    expect(res.ok).toBe(true);
    expect(res.scopeHub).toBe('HUB-DHP');
    expect(res.metrics.totalPersons).toBe(120);
    expect(res.metrics.pendingD1).toBe(2);
  });

  it('fails closed when RPC denies access', async () => {
    vi.spyOn(supabase, 'rpc').mockResolvedValue({
      data: { ok: false, error_code: 'FORBIDDEN', message: 'Không có quyền xem chỉ số vận hành.' },
      error: null,
    } as never);

    await expect(fetchDashboardKpi(null)).rejects.toThrow('Không có quyền xem chỉ số vận hành.');
  });
});
