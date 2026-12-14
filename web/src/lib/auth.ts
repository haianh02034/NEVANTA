import { supabase, isUatSwitcherEnabled, getUatPassword } from './supabase';
import { ROLE_PROFILES } from '../store/seedData';
import type { ActorContext, ActorRoleId, RoleProfile } from '../types/domain';

export interface AuthActionResult {
  ok: boolean;
  message: string;
  actorContext?: ActorContext | null;
}

export function formatSupabaseError(err: unknown, fallback = 'Thao tác thất bại.'): string {
  const raw =
    typeof err === 'string'
      ? err
      : err && typeof err === 'object' && 'message' in err
        ? String((err as { message?: unknown }).message ?? '')
        : '';

  if (!raw) return fallback;
  const lower = raw.toLowerCase();

  if (lower.includes('trg_approval_steps_maker_checker') || lower.includes('maker-checker')) {
    return 'Vi phạm nguyên tắc Maker-Checker: Người lập yêu cầu không được tự phê duyệt.';
  }
  if (lower.includes('trg_period_snapshots_locked_immutable') || lower.includes('locked')) {
    return 'Bản chốt kỳ đã khóa (LOCKED) là bất biến — không thể chỉnh sửa hoặc xóa. Hãy tạo bản điều chỉnh qua parent_snapshot_id.';
  }
  if (lower.includes('trg_applications_no_terminal_to_d1')) {
    return 'Ràng buộc ATS: Hồ sơ ở trạng thái kết thúc (REJECTED/WITHDRAWN/OFFER_EXPIRED/NO_SHOW/MERGED) tuyệt đối không thể chuyển sang D1_CONFIRMED.';
  }
  if (lower.includes('excl_partner_terms_no_overlap')) {
    return 'Điều khoản đối tác bị trùng khoảng hiệu lực [effective_from, effective_to) với một điều khoản đang ACTIVE khác.';
  }
  if (lower.includes('excl_fee_rules_no_overlap')) {
    return 'Quy tắc phí bị trùng khoảng hiệu lực [effective_from, effective_to) với quy tắc đang ACTIVE cùng loại.';
  }
  if (lower.includes('excl_job_rubrics_no_overlap')) {
    return 'Thang điểm Rubric bị trùng khoảng hiệu lực với phiên bản đang ACTIVE.';
  }
  if (lower.includes('excl_contract_appendices_no_overlap') || lower.includes('excl_contract_policies_no_overlap')) {
    return 'Phụ lục / chính sách hợp đồng bị trùng khoảng hiệu lực với bản đang ACTIVE.';
  }
  if (lower.includes('uq_charges_entitlement')) {
    return 'Chặn trùng quyền hưởng phí (A02-5): Khoản phí cho đối tượng và mốc này đã tồn tại trên hệ thống.';
  }
  if (lower.includes('uq_checkpoints_member_type_age')) {
    return 'Mốc theo dõi Dx cho thành viên nhóm này đã tồn tại (không tạo trùng khi chuyển xưởng).';
  }
  if (lower.includes('row-level security') || lower.includes('42501') || lower.includes('permission denied')) {
    return 'Không đủ quyền truy cập hoặc bị chặn bởi chính sách bảo mật (RBAC / Hub Scope / HC-04).';
  }
  if (lower.includes('invalid login credentials')) {
    return 'Email hoặc mật khẩu không chính xác.';
  }
  if (lower.includes('23505') || lower.includes('duplicate key')) {
    return `Dữ liệu bị trùng khóa duy nhất: ${raw}`;
  }
  if (lower.includes('23503') || lower.includes('foreign key')) {
    return `Thiếu dữ liệu liên kết hợp lệ (khóa ngoại): ${raw}`;
  }
  return raw;
}

export async function fetchActorContext(): Promise<ActorContext | null> {
  const { data: sessionData } = await supabase.auth.getSession();
  if (!sessionData.session) {
    return null;
  }

  const { data, error } = await supabase.rpc('rpc_get_my_actor_context');
  if (error || !data) {
    return null;
  }

  const raw = data as Record<string, unknown>;
  const roleId = String(raw.role_id || 'REVOKED') as ActorContext['roleId'];
  const hubScope = Array.isArray(raw.hub_scope) ? raw.hub_scope.map(String) : [];

  return {
    userId: String(raw.user_id || 'UNMAPPED'),
    roleId,
    hubScope,
    fullName: String(raw.full_name || 'Người dùng NEVANTA'),
    email: String(raw.email || sessionData.session.user.email || ''),
    readOnly: Boolean(raw.read_only ?? roleId === 'ACT-13'),
    mfaEnabled: Boolean(raw.mfa_enabled ?? true),
    act03Absent: Boolean(raw.act03_absent ?? false),
    i18LegalApproved: Boolean(raw.i18_legal_approved ?? false),
  };
}

export async function signInWithPassword(email: string, password: string): Promise<AuthActionResult> {
  const { error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error) {
    return { ok: false, message: formatSupabaseError(error, 'Đăng nhập thất bại.') };
  }
  const actorContext = await fetchActorContext();
  if (!actorContext || actorContext.roleId === 'REVOKED' || actorContext.roleId === 'UNMAPPED') {
    return {
      ok: false,
      message: 'Tài khoản đã bị thu hồi quyền hoặc chưa được gán vai trò hoạt động.',
      actorContext,
    };
  }
  return {
    ok: true,
    message: `Đăng nhập thành công (${actorContext.fullName} · ${actorContext.roleId}).`,
    actorContext,
  };
}

export async function signOut(): Promise<void> {
  await supabase.auth.signOut();
}

export function findRoleProfile(identifier: string): RoleProfile | undefined {
  return (
    ROLE_PROFILES.find((r) => r.profileId === identifier) ??
    ROLE_PROFILES.find((r) => r.userId === identifier) ??
    ROLE_PROFILES.find((r) => r.roleId === identifier)
  );
}

export async function switchUatRole(profileIdOrRoleId: string): Promise<AuthActionResult> {
  if (!isUatSwitcherEnabled()) {
    return {
      ok: false,
      message: 'Chức năng chuyển nhanh vai trò UAT đang tắt (VITE_ENABLE_UAT_SWITCHER != true).',
    };
  }

  const profile = findRoleProfile(profileIdOrRoleId);
  if (!profile) {
    return { ok: false, message: `Không tìm thấy cấu hình vai trò: ${profileIdOrRoleId}` };
  }

  const uatPassword = getUatPassword();
  if (!uatPassword) {
    return {
      ok: false,
      message: 'Thiếu VITE_UAT_PASSWORD trong .env.local để đăng nhập chuyển vai trò UAT.',
    };
  }

  return signInWithPassword(profile.email, uatPassword);
}

export function roleProfileFromContext(ctx: ActorContext): RoleProfile {
  const matched =
    ROLE_PROFILES.find((r) => r.userId === ctx.userId) ??
    ROLE_PROFILES.find((r) => r.roleId === ctx.roleId);

  if (matched) {
    return {
      ...matched,
      userName: ctx.fullName || matched.userName,
      email: ctx.email || matched.email,
      hubScope: ctx.hubScope.length > 0 ? ctx.hubScope : matched.hubScope,
      readOnly: ctx.readOnly,
      mfaEnabled: ctx.mfaEnabled,
    };
  }

  const fallbackRole: ActorRoleId =
    ctx.roleId !== 'ANON' && ctx.roleId !== 'REVOKED' && ctx.roleId !== 'UNMAPPED'
      ? ctx.roleId
      : 'ACT-13';

  return {
    profileId: ctx.userId,
    roleId: fallbackRole,
    userId: ctx.userId,
    email: ctx.email,
    userName: ctx.fullName,
    roleNameVi: fallbackRole,
    roleNameEn: fallbackRole,
    department: 'NEVANTA',
    hubScope: ctx.hubScope,
    readOnly: ctx.readOnly,
    mfaEnabled: ctx.mfaEnabled,
    description: 'Tài khoản hệ thống NEVANTA',
  };
}
