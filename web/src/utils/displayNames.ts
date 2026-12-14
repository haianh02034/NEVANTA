import { ROLE_PROFILES } from '../store/seedData';

const USER_NAME_MAP: Record<string, string> = Object.fromEntries(
  ROLE_PROFILES.map((r) => [r.userId, r.userName])
);

const ROLE_NAME_MAP: Record<string, string> = Object.fromEntries(
  ROLE_PROFILES.map((r) => [r.roleId, r.roleNameVi])
);

const EXTRA_USER_NAMES: Record<string, string> = {
  'usr-leg-01': 'Lê Bảo Ngọc (Pháp chế)',
  'usr-legal-01': 'Lê Bảo Ngọc (Pháp chế)',
  'usr-it-01': 'Bùi Tuấn Anh (IT Admin)',
  'usr-spd-01': 'Đinh Thu Hà (SPD)',
  'usr-hub-qy': 'Nguyễn Văn Hải (Quảng Yên)',
  'usr-hub-thp': 'Phạm Thị Lan (Tây HP)',
  'sys-scheduler': 'Hệ thống Scheduler (ACT-15)',
  'svc-external': 'Cổng Tích hợp Ngoài (ACT-16)',
  'usr-sys-01': 'Hệ thống tự động',
  SYSTEM_AUTO: 'Hệ thống tự động khớp (A05-4)',
  PUBLIC_WEB: 'Ứng viên Web công khai',
  PUBLIC_WEB_PORTAL: 'Cổng Tuyển dụng Công khai',
  system: 'Hệ thống tự động',
};

const EXTRA_ROLE_NAMES: Record<string, string> = {
  'ACT-02': 'Điều phối khu vực',
  'ACT-11': 'Pháp chế & Tuân thủ',
  'ACT-14': 'Quản trị IT',
  'ACT-15': 'Scheduler (Hệ thống)',
  'ACT-16': 'Hệ thống ngoài (Service)',
  'ACT-17': 'SPD — Dữ liệu & Chỉ tiêu',
};

const HUB_FALLBACK_MAP: Record<string, string> = {
  'HUB-DHP': 'Đông Hải Phòng',
  'HUB-QY': 'Quảng Yên',
  'HUB-THP': 'Tây Hải Phòng',
  ALL: 'Toàn hệ thống',
};

export function resolveUserName(userId?: string | null): string {
  if (!userId) return '—';
  return (
    USER_NAME_MAP[userId] ??
    EXTRA_USER_NAMES[userId] ??
    ROLE_NAME_MAP[userId] ??
    EXTRA_ROLE_NAMES[userId] ??
    userId
  );
}

export function resolveRoleName(roleId?: string | null): string {
  if (!roleId) return '—';
  return EXTRA_ROLE_NAMES[roleId] ?? ROLE_NAME_MAP[roleId] ?? roleId;
}

export function resolveHubName(hubId: string, hubs: { hubId: string; name: string }[]): string {
  const found = hubs.find((h) => h.hubId === hubId);
  if (found) return found.name.replace(/^Hub\s+/i, '');
  return HUB_FALLBACK_MAP[hubId] ?? hubId;
}
