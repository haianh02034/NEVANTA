import {
  DashboardKpiError,
  classifyDashboardKpiError,
  fetchDashboardKpi,
  type DashboardKpiMetrics,
} from './dashboardKpi';

export type DashboardKpiState =
  | {
      status: 'idle' | 'loading';
      metrics: null;
      source: null;
      asOf: null;
      scopeHub: string | null;
      message: null;
    }
  | {
      status: 'rpc';
      metrics: DashboardKpiMetrics;
      source: 'RPC';
      asOf: string;
      scopeHub: string;
      message: null;
    }
  | {
      status: 'fallback';
      metrics: null;
      source: 'STORE_FALLBACK';
      asOf: string;
      scopeHub: string | null;
      reason: 'NETWORK' | 'EMPTY';
      message: string;
    }
  | {
      status: 'denied';
      metrics: null;
      source: null;
      asOf: string;
      scopeHub: string | null;
      message: string;
    };

export const INITIAL_DASHBOARD_KPI_STATE: DashboardKpiState = {
  status: 'idle',
  metrics: null,
  source: null,
  asOf: null,
  scopeHub: null,
  message: null,
};

export const FALLBACK_LABEL_VI = 'tạm tính, không dùng để chốt';

export function shouldShowFallbackNumbers(state: DashboardKpiState): boolean {
  return state.status === 'fallback';
}

export function resolveDashboardKpiErrorState(
  err: unknown,
  scopeHub: string | null,
  nowIso: string = new Date().toISOString()
): DashboardKpiState {
  const kind =
    err instanceof DashboardKpiError ? err.kind : classifyDashboardKpiError(err);

  if (kind === 'PERMISSION_DENIED') {
    const message =
      err instanceof Error && err.message
        ? err.message
        : 'Bạn không có quyền xem chỉ số KPI vận hành.';
    return {
      status: 'denied',
      metrics: null,
      source: null,
      asOf: nowIso,
      scopeHub,
      message,
    };
  }

  const reason: 'NETWORK' | 'EMPTY' = kind === 'EMPTY' ? 'EMPTY' : 'NETWORK';
  const defaultMsg =
    reason === 'EMPTY'
      ? 'Máy chủ không trả về dữ liệu KPI.'
      : 'Không thể kết nối máy chủ để tải KPI.';

  return {
    status: 'fallback',
    metrics: null,
    source: 'STORE_FALLBACK',
    asOf: nowIso,
    scopeHub,
    reason,
    message: err instanceof Error && err.message ? err.message : defaultMsg,
  };
}

export interface LoadDashboardKpiOptions {
  hubId: string | null;
  fetcher?: (hubId?: string | null) => ReturnType<typeof fetchDashboardKpi>;
  isCurrent?: () => boolean;
  now?: () => string;
}

export async function loadDashboardKpiState({
  hubId,
  fetcher = fetchDashboardKpi,
  isCurrent = () => true,
  now = () => new Date().toISOString(),
}: LoadDashboardKpiOptions): Promise<DashboardKpiState | null> {
  try {
    const res = await fetcher(hubId);
    if (!isCurrent()) return null;

    if (!res || res.ok !== true || !res.metrics) {
      return resolveDashboardKpiErrorState(
        new DashboardKpiError('Máy chủ không trả về dữ liệu KPI.', 'EMPTY'),
        hubId,
        now()
      );
    }

    return {
      status: 'rpc',
      metrics: res.metrics,
      source: 'RPC',
      asOf: res.asOf || now(),
      scopeHub: res.scopeHub || hubId || 'ALL_ALLOWED',
      message: null,
    };
  } catch (err) {
    if (!isCurrent()) return null;
    return resolveDashboardKpiErrorState(err, hubId, now());
  }
}
