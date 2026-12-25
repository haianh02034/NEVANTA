import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DashboardKpiError,
  classifyDashboardKpiError,
  fetchDashboardKpi,
} from '../../src/lib/dashboardKpi';
import {
  FALLBACK_LABEL_VI,
  loadDashboardKpiState,
  resolveDashboardKpiErrorState,
  shouldShowFallbackNumbers,
} from '../../src/lib/dashboardKpiState';
import { clearInFlightDedupCache } from '../../src/lib/requestDedup';
import { supabase } from '../../src/lib/supabase';

const FIXED_NOW = '2026-12-25T02:50:00.000Z';

describe('ĐỢT 1 — 1.2 KPI fallback & Fail-Closed (TM-04, TM-05, SEC-01)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    clearInFlightDedupCache();
  });

  it('1. Thành công (RPC): trả nguồn RPC kèm metrics và timestamp asOf', async () => {
    vi.spyOn(supabase, 'rpc').mockResolvedValue({
      data: {
        ok: true,
        scope_hub: 'HUB-DHP',
        as_of: '2026-12-25T02:49:12Z',
        metrics: {
          total_persons: 42,
          total_applications: 30,
          active_requisitions: 5,
          published_listings: 4,
          pending_d1: 3,
          total_placements: 18,
        },
      },
      error: null,
    } as never);

    const state = await loadDashboardKpiState({
      hubId: 'HUB-DHP',
      now: () => FIXED_NOW,
    });

    expect(state).not.toBeNull();
    expect(state?.status).toBe('rpc');
    expect(state?.source).toBe('RPC');
    expect(state?.asOf).toBe('2026-12-25T02:49:12Z');
    expect(state?.scopeHub).toBe('HUB-DHP');
    expect(state?.metrics).toEqual({
      totalPersons: 42,
      totalApplications: 30,
      activeRequisitions: 5,
      publishedListings: 4,
      pendingD1: 3,
      totalPlacements: 18,
    });
    expect(shouldShowFallbackNumbers(state!)).toBe(false);
  });

  it('2. Lỗi mạng: chuyển sang STORE_FALLBACK kèm nhãn tạm tính và timestamp', async () => {
    vi.spyOn(supabase, 'rpc').mockRejectedValue(new TypeError('Failed to fetch'));

    const state = await loadDashboardKpiState({
      hubId: 'HUB-THP',
      now: () => FIXED_NOW,
    });

    expect(state?.status).toBe('fallback');
    expect(state?.source).toBe('STORE_FALLBACK');
    expect(state?.metrics).toBeNull();
    expect(state?.asOf).toBe(FIXED_NOW);
    expect(shouldShowFallbackNumbers(state!)).toBe(true);
    expect(FALLBACK_LABEL_VI).toBe('tạm tính, không dùng để chốt');
  });

  it('3. RPC trả null: chuyển sang STORE_FALLBACK (reason=EMPTY), không văng lỗi', async () => {
    vi.spyOn(supabase, 'rpc').mockResolvedValue({
      data: null,
      error: null,
    } as never);

    const state = await loadDashboardKpiState({
      hubId: null,
      now: () => FIXED_NOW,
    });

    expect(state?.status).toBe('fallback');
    if (state?.status === 'fallback') {
      expect(state.reason).toBe('EMPTY');
    }
    expect(state?.source).toBe('STORE_FALLBACK');
    expect(state?.asOf).toBe(FIXED_NOW);
    expect(shouldShowFallbackNumbers(state!)).toBe(true);
  });

  it('4. Thiếu quyền (401/403/PGRST301/42501): Fail-Closed, KHÔNG hiển thị số fallback', async () => {
    const cases: Array<{ label: string; error: Record<string, unknown> }> = [
      { label: 'HTTP 401', error: { status: 401, message: 'Unauthorized' } },
      { label: 'HTTP 403', error: { status: 403, message: 'Forbidden' } },
      { label: 'PGRST301', error: { code: 'PGRST301', message: 'JWT expired' } },
      { label: '42501', error: { code: '42501', message: 'permission denied for function rpc_get_dashboard_kpi' } },
    ];

    for (const c of cases) {
      clearInFlightDedupCache();
      vi.spyOn(supabase, 'rpc').mockResolvedValue({
        data: null,
        error: c.error,
      } as never);

      const state = await loadDashboardKpiState({
        hubId: 'HUB-DHP',
        now: () => FIXED_NOW,
      });

      expect(classifyDashboardKpiError(c.error), c.label).toBe('PERMISSION_DENIED');
      expect(state?.status, c.label).toBe('denied');
      expect(state?.source, c.label).toBeNull();
      expect(state?.metrics, c.label).toBeNull();
      expect(shouldShowFallbackNumbers(state!), c.label).toBe(false);
    }

    // Direct resolveDashboardKpiErrorState guard for DashboardKpiError('PERMISSION_DENIED')
    const deniedState = resolveDashboardKpiErrorState(
      new DashboardKpiError('Từ chối truy cập chỉ số KPI.', 'PERMISSION_DENIED', 'FORBIDDEN'),
      'HUB-DHP',
      FIXED_NOW
    );
    expect(deniedState.status).toBe('denied');
    expect(shouldShowFallbackNumbers(deniedState)).toBe(false);
  });

  it('5. Đổi Hub: hủy bỏ phản hồi trễ của hub cũ và nạp đúng hub mới', async () => {
    let resolveOldHub!: (value: unknown) => void;
    const oldHubPromise = new Promise((resolve) => {
      resolveOldHub = resolve;
    });

    let currentHub = 'HUB-DHP';
    const fakeFetcher = vi.fn((hubId?: string | null) => {
      if (hubId === 'HUB-DHP') {
        return oldHubPromise as ReturnType<typeof fetchDashboardKpi>;
      }
      return Promise.resolve({
        ok: true,
        scopeHub: 'HUB-QY',
        asOf: '2026-12-25T02:51:00Z',
        metrics: {
          totalPersons: 15,
          totalApplications: 10,
          activeRequisitions: 2,
          publishedListings: 1,
          pendingD1: 1,
          totalPlacements: 7,
        },
      });
    });

    const oldRequest = loadDashboardKpiState({
      hubId: 'HUB-DHP',
      fetcher: fakeFetcher,
      isCurrent: () => currentHub === 'HUB-DHP',
      now: () => FIXED_NOW,
    });

    // User switches Hub before HUB-DHP resolves
    currentHub = 'HUB-QY';
    const newState = await loadDashboardKpiState({
      hubId: 'HUB-QY',
      fetcher: fakeFetcher,
      isCurrent: () => currentHub === 'HUB-QY',
      now: () => FIXED_NOW,
    });

    // Now the stale HUB-DHP response arrives late
    resolveOldHub({
      ok: true,
      scopeHub: 'HUB-DHP',
      asOf: '2026-12-25T02:50:10Z',
      metrics: {
        totalPersons: 999,
        totalApplications: 999,
        activeRequisitions: 99,
        publishedListings: 99,
        pendingD1: 99,
        totalPlacements: 999,
      },
    });
    const staleResult = await oldRequest;

    expect(staleResult).toBeNull();
    expect(newState?.status).toBe('rpc');
    expect(newState?.scopeHub).toBe('HUB-QY');
    expect(newState?.metrics?.totalPlacements).toBe(7);
  });
});
