import type { ActorRoleId } from '../types/domain/auth';

/**
 * Ma trận phân quyền truy cập tuyến đường (Route) dùng chung cho:
 * 1. RoleRouteGuard (chặn màn hình 403 trên App.tsx)
 * 2. Sidebar & Mobile Quick-Nav (ẩn mục ngoài quyền trên AppShell.tsx)
 * 3. OpsOverviewPage (ẩn thẻ KPI & hàng chờ không thuộc quyền để không hiện số 0 giả)
 *
 * Nếu một route không liệt kê (hoặc giá trị `undefined`), mọi vai trò nội bộ đã xác thực đều được vào.
 */
export const ROUTE_ALLOWED_ROLES: Record<string, readonly ActorRoleId[] | undefined> = {
  '/ops': undefined,
  '/notifications': undefined,

  // 1. Đơn tuyển & Nguồn
  '/crm/customers': ['ACT-01', 'ACT-02', 'ACT-03', 'ACT-12', 'ACT-13'],
  '/crm/jds': ['ACT-01', 'ACT-02', 'ACT-03', 'ACT-04', 'ACT-09', 'ACT-11', 'ACT-12', 'ACT-13'],
  '/web-publications': ['ACT-01', 'ACT-02', 'ACT-03', 'ACT-09', 'ACT-11', 'ACT-12', 'ACT-13'],
  '/vms/partners': ['ACT-01', 'ACT-02', 'ACT-03', 'ACT-06', 'ACT-12', 'ACT-13'],
  '/vms/disputes': ['ACT-01', 'ACT-03', 'ACT-06', 'ACT-10', 'ACT-12', 'ACT-13'],

  // 2. Tuyển dụng & Đánh giá
  '/ats/intake': ['ACT-02', 'ACT-03', 'ACT-04', 'ACT-05', 'ACT-12', 'ACT-13'],
  '/job-fit': ['ACT-03', 'ACT-04', 'ACT-06', 'ACT-12', 'ACT-13'],
  '/ats/pipeline': ['ACT-01', 'ACT-02', 'ACT-03', 'ACT-04', 'ACT-05', 'ACT-12', 'ACT-13'],
  '/passport': ['ACT-03', 'ACT-04', 'ACT-06', 'ACT-12', 'ACT-13'],

  // 3. Đi làm & Theo dõi
  '/ats/d1': ['ACT-02', 'ACT-03', 'ACT-04', 'ACT-05', 'ACT-12', 'ACT-13'],
  '/employment/dx': ['ACT-02', 'ACT-03', 'ACT-05', 'ACT-12', 'ACT-13'],
  '/employment/k03': ['ACT-01', 'ACT-02', 'ACT-03', 'ACT-05', 'ACT-10', 'ACT-12', 'ACT-13'],
  // ACT-04 cách ly khỏi SUPPORT_ONLY theo quy tắc HC-04 (trừ khi có ngoại lệ SEC-07 kiểm tra riêng)
  '/employment/support': ['ACT-02', 'ACT-03', 'ACT-05', 'ACT-11', 'ACT-12', 'ACT-13'],

  // 4. Tài chính & Chốt kỳ
  '/commercial/contracts': ['ACT-01', 'ACT-03', 'ACT-10', 'ACT-11', 'ACT-12', 'ACT-13'],
  '/commercial/charges': ['ACT-01', 'ACT-03', 'ACT-06', 'ACT-10', 'ACT-12', 'ACT-13'],
  '/commercial/costs': ['ACT-01', 'ACT-03', 'ACT-10', 'ACT-12', 'ACT-13'],
  '/commercial/period-lock': ['ACT-01', 'ACT-03', 'ACT-10', 'ACT-12', 'ACT-13', 'ACT-17'],

  // 5. Hệ thống & Cấu hình
  '/crm/catalogs': ['ACT-01', 'ACT-02', 'ACT-03', 'ACT-12', 'ACT-13', 'ACT-14', 'ACT-17'],
  '/admin/rbac': ['ACT-01', 'ACT-03', 'ACT-10', 'ACT-12', 'ACT-13', 'ACT-14'],
  '/admin/pii': ['ACT-11', 'ACT-12', 'ACT-13', 'ACT-14'],
  '/admin/integrations': ['ACT-03', 'ACT-11', 'ACT-12', 'ACT-13', 'ACT-14'],
  '/admin/audit': ['ACT-03', 'ACT-12', 'ACT-13', 'ACT-14'],
};

export function canAccessRoute(path: string, roleId: ActorRoleId): boolean {
  const allowed = ROUTE_ALLOWED_ROLES[path];
  if (!allowed) return true;
  return allowed.includes(roleId);
}

/**
 * Ma trận bảng được phép gọi SELECT trong `refreshAll()` (Đợt 1 — 32 bảng nhạy cảm + các bảng quản trị đã khóa).
 * Tránh gọi truy vấn thừa lên các bảng mà vai trò không bao giờ có dữ liệu đọc được.
 */
export const WAVE1_TABLE_READ_ROLES: Record<string, readonly ActorRoleId[]> = {
  // Nhóm Tài chính, Hợp đồng, Chi phí & Chốt kỳ
  contract_policies: ['ACT-01', 'ACT-03', 'ACT-10', 'ACT-11', 'ACT-12', 'ACT-13'],
  contract_appendices: ['ACT-01', 'ACT-03', 'ACT-10', 'ACT-11', 'ACT-12', 'ACT-13'],
  fee_rules: ['ACT-01', 'ACT-03', 'ACT-10', 'ACT-11', 'ACT-12', 'ACT-13'],
  charges: ['ACT-01', 'ACT-03', 'ACT-06', 'ACT-10', 'ACT-12', 'ACT-13'],
  charge_documents: ['ACT-01', 'ACT-03', 'ACT-06', 'ACT-10', 'ACT-12', 'ACT-13'],
  charge_adjustments: ['ACT-01', 'ACT-03', 'ACT-06', 'ACT-10', 'ACT-12', 'ACT-13'],
  cost_records: ['ACT-01', 'ACT-03', 'ACT-10', 'ACT-12', 'ACT-13'],
  cost_allocation_rules: ['ACT-01', 'ACT-03', 'ACT-10', 'ACT-12', 'ACT-13'],
  cost_allocations: ['ACT-01', 'ACT-03', 'ACT-10', 'ACT-12', 'ACT-13'],
  period_snapshots: ['ACT-01', 'ACT-03', 'ACT-10', 'ACT-12', 'ACT-13', 'ACT-17'],
  snapshot_lines: ['ACT-01', 'ACT-03', 'ACT-10', 'ACT-12', 'ACT-13', 'ACT-17'],
  snapshot_adjustments: ['ACT-01', 'ACT-03', 'ACT-10', 'ACT-12', 'ACT-13', 'ACT-17'],

  // Nhóm VMS Phí & Tranh chấp
  partner_terms: ['ACT-01', 'ACT-02', 'ACT-03', 'ACT-06', 'ACT-10', 'ACT-12', 'ACT-13'],
  source_attributions: ['ACT-01', 'ACT-03', 'ACT-06', 'ACT-10', 'ACT-12', 'ACT-13'],
  source_disputes: ['ACT-01', 'ACT-03', 'ACT-06', 'ACT-10', 'ACT-12', 'ACT-13'],
  dispute_claims: ['ACT-01', 'ACT-03', 'ACT-06', 'ACT-10', 'ACT-12', 'ACT-13'],
  attribution_decisions: ['ACT-01', 'ACT-03', 'ACT-06', 'ACT-10', 'ACT-12', 'ACT-13'],

  // Nhóm Hỗ trợ NLĐ & Bằng chứng (ACT-04 giữ truy vấn để nhận dòng nếu có ngoại lệ SEC-07)
  support_cases: ['ACT-02', 'ACT-03', 'ACT-04', 'ACT-05', 'ACT-11', 'ACT-12', 'ACT-13'],
  case_events: ['ACT-02', 'ACT-03', 'ACT-04', 'ACT-05', 'ACT-11', 'ACT-12', 'ACT-13'],
  evidences: ['ACT-01', 'ACT-02', 'ACT-03', 'ACT-04', 'ACT-05', 'ACT-06', 'ACT-10', 'ACT-11', 'ACT-12', 'ACT-13'],

  // Nhóm PII Đầu mối KH & Payload ứng tuyển
  customer_contacts: ['ACT-01', 'ACT-02', 'ACT-03', 'ACT-05', 'ACT-10', 'ACT-12', 'ACT-13'],
  application_submissions: ['ACT-02', 'ACT-03', 'ACT-04', 'ACT-05', 'ACT-11', 'ACT-12', 'ACT-13'],

  // Nhóm Quản trị I18, Xuất dữ liệu, Tài liệu Workspace, Audit & Event
  consents: ['ACT-03', 'ACT-04', 'ACT-11', 'ACT-12', 'ACT-13'],
  data_requests: ['ACT-03', 'ACT-04', 'ACT-05', 'ACT-11', 'ACT-12', 'ACT-13', 'ACT-14'],
  retention_policies: ['ACT-03', 'ACT-11', 'ACT-12', 'ACT-13', 'ACT-14'],
  data_export_requests: ['ACT-01', 'ACT-03', 'ACT-10', 'ACT-12', 'ACT-13', 'ACT-14'],
  workspace_documents: ['ACT-01', 'ACT-02', 'ACT-03', 'ACT-04', 'ACT-05', 'ACT-06', 'ACT-10', 'ACT-11', 'ACT-12', 'ACT-13', 'ACT-14'],
  event_inbox: ['ACT-03', 'ACT-12', 'ACT-13', 'ACT-14'],
  event_outbox: ['ACT-01', 'ACT-03', 'ACT-04', 'ACT-10', 'ACT-11', 'ACT-12', 'ACT-13', 'ACT-14', 'ACT-17'],
  audit_logs: ['ACT-03', 'ACT-12', 'ACT-13', 'ACT-14'],
};

export function canRoleReadTable(table: string, roleId: ActorRoleId | string): boolean {
  if (roleId === 'ANON' || roleId === 'REVOKED' || roleId === 'UNMAPPED' || roleId === 'ACT-15' || roleId === 'ACT-16') {
    return false;
  }
  const allowed = WAVE1_TABLE_READ_ROLES[table];
  if (!allowed) return true;
  return allowed.includes(roleId as ActorRoleId);
}
