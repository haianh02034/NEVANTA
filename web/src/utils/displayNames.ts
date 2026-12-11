import { ROLE_PROFILES } from '../store/seedData';

const USER_NAME_MAP: Record<string, string> = Object.fromEntries(
  ROLE_PROFILES.map((r) => [r.userId, r.userName])
);

const ROLE_NAME_MAP: Record<string, string> = Object.fromEntries(
  ROLE_PROFILES.map((r) => [r.roleId, r.roleNameVi])
);

const EXTRA_USER_NAMES: Record<string, string> = {
  'usr-legal-01': 'Phòng Pháp chế',
  'usr-sys-01': 'Hệ thống tự động',
  system: 'Hệ thống tự động',
};

export function resolveUserName(userId?: string | null): string {
  if (!userId) return '—';
  return USER_NAME_MAP[userId] ?? EXTRA_USER_NAMES[userId] ?? ROLE_NAME_MAP[userId] ?? userId;
}

export function resolveHubName(hubId: string, hubs: { hubId: string; name: string }[]): string {
  const found = hubs.find((h) => h.hubId === hubId);
  return found ? found.name.replace(/^Hub\s+/i, '') : hubId;
}
