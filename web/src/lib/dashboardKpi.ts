import { supabase } from './supabase';
import { dedupedRequest, withTimeout } from './requestDedup';

export interface DashboardKpiMetrics {
  totalPersons: number;
  totalApplications: number;
  activeRequisitions: number;
  publishedListings: number;
  pendingD1: number;
  totalPlacements: number;
}

export interface DashboardKpiResult {
  ok: boolean;
  scopeHub: string;
  asOf: string;
  metrics: DashboardKpiMetrics;
  message?: string;
}

/**
 * PLAN-PER-09 (RULE-PER-11, RULE-PER-06):
 * Fetch server-side aggregated KPIs from `public.rpc_get_dashboard_kpi`
 * in a single deduplicated, bounded-timeout RPC call (never loads full tables).
 */
export async function fetchDashboardKpi(hubId?: string | null): Promise<DashboardKpiResult> {
  const normalizedHub = hubId && hubId.trim() ? hubId.trim() : null;
  const key = `kpi:${normalizedHub ?? 'ALL'}`;

  return dedupedRequest(key, async () => {
    const rpcCall = Promise.resolve(
      supabase.rpc('rpc_get_dashboard_kpi', { p_hub_id: normalizedHub })
    );
    const { data, error } = await withTimeout(rpcCall, 8000, 'rpc_get_dashboard_kpi');

    if (error || !data || typeof data !== 'object') {
      throw new Error(error?.message || 'Không thể tải KPI từ máy chủ.');
    }

    const raw = data as Record<string, unknown>;
    if (raw.ok !== true) {
      throw new Error(String(raw.message || 'Từ chối truy cập chỉ số KPI.'));
    }

    const m = (raw.metrics ?? {}) as Record<string, unknown>;
    return {
      ok: true,
      scopeHub: String(raw.scope_hub ?? 'ALL_ALLOWED'),
      asOf: String(raw.as_of ?? new Date().toISOString()),
      metrics: {
        totalPersons: Number(m.total_persons ?? 0),
        totalApplications: Number(m.total_applications ?? 0),
        activeRequisitions: Number(m.active_requisitions ?? 0),
        publishedListings: Number(m.published_listings ?? 0),
        pendingD1: Number(m.pending_d1 ?? 0),
        totalPlacements: Number(m.total_placements ?? 0),
      },
    };
  });
}
