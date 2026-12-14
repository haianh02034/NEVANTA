export type ActorRoleId =
  | 'ACT-01' // Kinh doanh (BD / Sales)
  | 'ACT-02' // Điều phối Hub
  | 'ACT-03' // Anh Hữu — Đầu mối nghiệp vụ / Vận hành
  | 'ACT-04' // Tuyển dụng (Recruiter)
  | 'ACT-05' // Onsite
  | 'ACT-06' // Quản trị nguồn (VMS)
  | 'ACT-09' // GMD & Biên tập
  | 'ACT-10' // Tài chính
  | 'ACT-11' // Pháp chế
  | 'ACT-12' // Trưởng dự án
  | 'ACT-13' // Kiểm tra ĐL (Read-only)
  | 'ACT-14' // Quản trị IT
  | 'ACT-15' // Scheduler (Hệ thống)
  | 'ACT-16' // Hệ thống ngoài (Service)
  | 'ACT-17'; // SPD — Dữ liệu & Chỉ tiêu

export type Locale = 'vi' | 'en';

export interface RoleProfile {
  profileId: string; // Unique key for UAT switcher (e.g. 'ACT-02-DHP', 'ACT-02-QY', 'ACT-02-THP', 'ACT-01')
  roleId: ActorRoleId;
  userId: string;
  email: string;
  userName: string;
  roleNameVi: string;
  roleNameEn: string;
  department: string;
  hubScope: string[]; // ['ALL'] or ['HUB-DHP'] / ['HUB-QY'] / ['HUB-THP']
  readOnly: boolean;
  mfaEnabled?: boolean;
  description: string;
}

export interface ActorContext {
  userId: string;
  roleId: ActorRoleId | 'ANON' | 'REVOKED' | 'UNMAPPED';
  hubScope: string[];
  fullName: string;
  email: string;
  readOnly: boolean;
  mfaEnabled: boolean;
  act03Absent: boolean;
  i18LegalApproved: boolean;
}

export interface OnBehalfOfMeta {
  recordedBy: string;
  onBehalfOf: string;
  intakeChannel: 'email' | 'zalo' | 'phone' | 'paper_timesheet' | 'onsite_direct' | 'web_portal';
  evidenceId?: string;
}

// ---------------------------------------------------------------------------
// 1. CRM, Catalogs & Public Website
// ---------------------------------------------------------------------------
