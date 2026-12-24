export const MODULE_ID = 'reporting' as const;
export { fetchDashboardKpi, type DashboardKpiMetrics as DashboardKpiSummary } from '../../lib/dashboardKpi';
export { selectPage, dedupedRequest, withTimeout, type PaginatedResult } from '../../core/api';
