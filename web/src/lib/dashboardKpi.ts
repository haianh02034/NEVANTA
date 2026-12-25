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

export type DashboardKpiErrorKind = 'PERMISSION_DENIED' | 'NETWORK' | 'EMPTY';

export class DashboardKpiError extends Error {
  readonly kind: DashboardKpiErrorKind;
  readonly statusCode?: number | string;

  constructor(message: string, kind: DashboardKpiErrorKind, statusCode?: number | string) {
    super(message);
    this.name = 'DashboardKpiError';
    this.kind = kind;
    this.statusCode = statusCode;
  }
}

const PERMISSION_CODES = new Set([
  '401',
  '403',
  'PGRST301',
  'PGRST302',
  '42501',
  'FORBIDDEN',
  'UNAUTHORIZED',
  'PERMISSION_DENIED',
  'AUTH_REQUIRED',
  'INSUFFICIENT_PRIVILEGE',
]);

const PERMISSION_PATTERN =
  /(từ chối truy cập|không có quyền|permission denied|insufficient[_\s]privilege|unauthorized|forbidden|jwt expired|invalid jwt)/i;

export function classifyDashboardKpiError(
  error: unknown,
  raw?: Record<string, unknown> | null
): DashboardKpiErrorKind {
  const errObj = (error && typeof error === 'object' ? error : {}) as Record<string, unknown>;
  const candidates = [
    errObj.status,
    errObj.statusCode,
    errObj.code,
    raw?.error_code,
    raw?.code,
  ]
    .filter((v) => v !== undefined && v !== null)
    .map((v) => String(v).toUpperCase());

  if (candidates.some((code) => PERMISSION_CODES.has(code))) {
    return 'PERMISSION_DENIED';
  }

  const msg = String(errObj.message ?? raw?.message ?? '');
  if (PERMISSION_PATTERN.test(msg)) {
    return 'PERMISSION_DENIED';
  }

  return 'NETWORK';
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

    if (error) {
      const errObj = error as unknown as Record<string, unknown>;
      const statusOrCode = (errObj.status ?? errObj.code) as number | string | undefined;
      throw new DashboardKpiError(
        error.message || 'Không thể tải KPI từ máy chủ.',
        classifyDashboardKpiError(error),
        statusOrCode
      );
    }

    if (!data || typeof data !== 'object') {
      throw new DashboardKpiError('Máy chủ không trả về dữ liệu KPI.', 'EMPTY');
    }

    const raw = data as Record<string, unknown>;
    if (raw.ok !== true) {
      throw new DashboardKpiError(
        String(raw.message || 'Từ chối truy cập chỉ số KPI.'),
        classifyDashboardKpiError(null, raw),
        raw.error_code ? String(raw.error_code) : undefined
      );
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
