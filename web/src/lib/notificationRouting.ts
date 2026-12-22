import type { ActorRoleId, NotificationItem, NotificationSeverity } from '../types/domain';
import { canAccessRoute } from './rbac';

export interface NotificationCategoryMeta {
  label: string;
  group: 'SLA' | 'WORKFLOW' | 'GOVERNANCE' | 'SYSTEM';
  canMute: boolean;
}

export const NOTIFICATION_CATEGORY_META: Record<string, NotificationCategoryMeta> = {
  SLA_REMINDER: { label: 'Cảnh báo SLA', group: 'SLA', canMute: false },
  OVERDUE_TASK: { label: 'Nhiệm vụ quá hạn', group: 'SLA', canMute: false },
  OVERDUE_EXCEPTION: { label: 'Ngoại lệ quá hạn', group: 'SLA', canMute: false },
  OVERDUE_I18_REQUEST: { label: 'Yêu cầu I18 quá hạn', group: 'SLA', canMute: false },
  VL04_SUPPORT_OVERDUE: { label: 'Vụ việc hỗ trợ quá hạn', group: 'SLA', canMute: false },
  VL02_CHECKPOINT_DUE: { label: 'Mốc D7/D30/D60/D90', group: 'WORKFLOW', canMute: true },
  VL04_SUPPORT_ASSIGNED: { label: 'Giao vụ việc hỗ trợ', group: 'WORKFLOW', canMute: true },
  VL04_SUPPORT_REOPENED: { label: 'Mở lại vụ việc hỗ trợ', group: 'WORKFLOW', canMute: false },
  JD_PENDING_CONFIRMATION: { label: 'JD chờ xác nhận', group: 'WORKFLOW', canMute: true },
  CRM_JD_UPDATED: { label: 'Cập nhật phiên bản JD', group: 'WORKFLOW', canMute: true },
  CRM_REQUISITION_STATUS: { label: 'Tạm dừng / đóng đơn', group: 'WORKFLOW', canMute: true },
  D1_PROPOSAL: { label: 'Đề nghị xác nhận D1', group: 'WORKFLOW', canMute: true },
  SOURCE_DISPUTE: { label: 'Tranh chấp nguồn', group: 'WORKFLOW', canMute: true },
  EXCEPTION_OPEN: { label: 'Ngoại lệ mới', group: 'GOVERNANCE', canMute: true },
  I18_DATA_REQUEST: { label: 'Yêu cầu dữ liệu I18', group: 'GOVERNANCE', canMute: true },
  EXPORT_REQUEST_PENDING: { label: 'Duyệt xuất dữ liệu', group: 'GOVERNANCE', canMute: true },
  EXPORT_REQUEST_DECIDED: { label: 'Kết quả xuất dữ liệu', group: 'GOVERNANCE', canMute: true },
  WORKSPACE_ALERT: { label: 'Cảnh báo Workspace', group: 'SYSTEM', canMute: false },
  SYSTEM_ALERT: { label: 'Cảnh báo hệ thống', group: 'SYSTEM', canMute: false },
};

export function getCategoryLabel(category: string): string {
  return NOTIFICATION_CATEGORY_META[category]?.label ?? category;
}

export function getSeverityMeta(severity: NotificationSeverity): {
  label: string;
  barClass: string;
  pillTone: 'danger' | 'warning' | 'info';
} {
  switch (severity) {
    case 'CRITICAL':
      return { label: 'Khẩn cấp', barClass: 'bg-[#DC2626]', pillTone: 'danger' };
    case 'WARNING':
      return { label: 'Cảnh báo', barClass: 'bg-[#F59E0B]', pillTone: 'warning' };
    default:
      return { label: 'Thông tin', barClass: 'bg-[#1D5CE5]', pillTone: 'info' };
  }
}

export function canRoleViewSystemNotifications(roleId: ActorRoleId): boolean {
  return roleId === 'ACT-03' || roleId === 'ACT-12' || roleId === 'ACT-14';
}

export function resolveNotificationRoute(
  n: Pick<NotificationItem, 'actionUrl' | 'objectType' | 'metadata'>,
  roleId: ActorRoleId
): string {
  let candidate = n.actionUrl || '';

  if (!candidate) {
    switch (n.objectType) {
      case 'JD_VERSION':
      case 'REQUISITION':
        candidate = '/crm/jds';
        break;
      case 'D1_PROPOSAL':
        candidate = '/ats/d1';
        break;
      case 'SOURCE_DISPUTE':
        candidate = '/vms/disputes';
        break;
      case 'CHECKPOINT':
        candidate = n.metadata?.milestone === 'D30' ? '/employment/k03' : '/employment/dx';
        break;
      case 'SUPPORT_CASE':
        candidate = '/employment/support';
        break;
      case 'EXCEPTION_QUEUE':
        candidate =
          n.metadata?.source_code === 'K03_RECONCILIATION'
            ? '/employment/k03'
            : '/admin/integrations';
        break;
      case 'DATA_REQUEST':
      case 'DATA_EXPORT_REQUEST':
        candidate = '/admin/pii';
        break;
      case 'WORKSPACE_DOCUMENT':
      case 'INTEGRATION_BATCH':
      case 'EVENT_INBOX':
      case 'EVENT_OUTBOX':
        candidate = '/admin/integrations';
        break;
      default:
        candidate = '/ops';
    }
  }

  return canAccessRoute(candidate, roleId) ? candidate : '/notifications';
}

export function formatRelativeTimeVi(iso: string, nowMs = Date.now()): string {
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return '';
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 60) return 'Vừa xong';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} giờ trước`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return 'Hôm qua';
  if (diffDay < 7) return `${diffDay} ngày trước`;
  return new Date(iso).toLocaleDateString('vi-VN');
}

export type TimeGroupLabel = 'Hôm nay' | 'Hôm qua' | 'Trước đó';

export interface GroupedNotifications {
  label: TimeGroupLabel;
  items: NotificationItem[];
}

export function groupNotificationsByDate(
  items: NotificationItem[],
  nowMs = Date.now()
): GroupedNotifications[] {
  const now = new Date(nowMs);
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startYesterday = startToday - 86_400_000;

  const today: NotificationItem[] = [];
  const yesterday: NotificationItem[] = [];
  const earlier: NotificationItem[] = [];

  for (const item of items) {
    const ts = new Date(item.createdAt).getTime();
    if (ts >= startToday) {
      today.push(item);
    } else if (ts >= startYesterday) {
      yesterday.push(item);
    } else {
      earlier.push(item);
    }
  }

  const groups: GroupedNotifications[] = [];
  if (today.length > 0) groups.push({ label: 'Hôm nay', items: today });
  if (yesterday.length > 0) groups.push({ label: 'Hôm qua', items: yesterday });
  if (earlier.length > 0) groups.push({ label: 'Trước đó', items: earlier });
  return groups;
}

export interface GroupedFanoutItem {
  key: string;
  primary: NotificationItem;
  recipients: Array<{ id: string; name?: string; role?: string }>;
}

/** Gom các thông báo fan-out cùng dedupeKey trong tab "Toàn hệ thống" */
export function groupFanoutNotifications(items: NotificationItem[]): GroupedFanoutItem[] {
  const map = new Map<string, GroupedFanoutItem>();
  const order: GroupedFanoutItem[] = [];

  for (const item of items) {
    const groupKey = item.dedupeKey || item.notificationId;
    const existing = map.get(groupKey);
    const rec = {
      id: item.recipientId,
      name: item.recipientName,
      role: item.recipientRole,
    };
    if (existing) {
      if (!existing.recipients.some((r) => r.id === rec.id)) {
        existing.recipients.push(rec);
      }
    } else {
      const entry: GroupedFanoutItem = {
        key: groupKey,
        primary: item,
        recipients: [rec],
      };
      map.set(groupKey, entry);
      order.push(entry);
    }
  }

  return order;
}
