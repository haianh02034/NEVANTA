export interface MatrixRow {
  roleId: string;
  roleName: string;
  objects: string;
  docTier: string;
  actions: string;
  hubScope: string;
  mfaRequired: boolean;
}

export const RBAC_5DIM_MATRIX: MatrixRow[] = [
  {
    roleId: 'ACT-01',
    roleName: 'Kinh doanh (BD)',
    objects: 'Khách hàng, Địa điểm, Chiến dịch, Đơn tuyển, JD nháp',
    docTier: 'Kinh doanh',
    actions: 'Tạo mới, Sửa nháp, Gửi duyệt',
    hubScope: 'Theo khu vực phụ trách',
    mfaRequired: false,
  },
  {
    roleId: 'ACT-02',
    roleName: 'Điều phối khu vực',
    objects: 'Đề nghị D1, Nhóm nhận việc, Ngoại lệ',
    docTier: 'Vận hành khu vực',
    actions: 'Kiểm tra chéo D1, Phân bổ nhân sự',
    hubScope: 'Khu vực được gán (DHP / QY / THP)',
    mfaRequired: true,
  },
  {
    roleId: 'ACT-03',
    roleName: 'Đầu mối vận hành',
    objects: 'JD, Tranh chấp, Kiểm tra Dx, Chi <= 5 triệu',
    docTier: 'Điều hành nghiệp vụ',
    actions: 'Xác nhận JD, Thẩm định, Tự duyệt chi <= 5M',
    hubScope: 'Toàn hệ thống',
    mfaRequired: true,
  },
  {
    roleId: 'ACT-04',
    roleName: 'Tuyển dụng (Recruiter)',
    objects: 'Ứng viên, Sàng lọc, Job Fit, PII (cách ly SUPPORT_ONLY)',
    docTier: 'Tuyển dụng',
    actions: 'Tiếp nhận, Chấm Job Fit, Xem PII theo Hub',
    hubScope: 'Theo Hub được cấp',
    mfaRequired: true,
  },
  {
    roleId: 'ACT-05',
    roleName: 'Nhân sự hiện trường (Onsite)',
    objects: 'Đề nghị D1, Theo dõi Dx, Vụ việc hỗ trợ',
    docTier: 'Hiện trường',
    actions: 'Lập đề nghị D1 (không tự duyệt), Ghi nhận Dx',
    hubScope: 'Khu vực / Nhà máy được gán',
    mfaRequired: false,
  },
  {
    roleId: 'ACT-10',
    roleName: 'Tài chính',
    objects: 'Phụ lục hợp đồng, Khoản phí, Hóa đơn, Lệnh chi, Chi phí',
    docTier: 'Tài chính',
    actions: 'Lập bảng phí, Xuất hóa đơn, Lập lệnh chi & nháp chốt kỳ',
    hubScope: 'Toàn hệ thống',
    mfaRequired: true,
  },
  {
    roleId: 'ACT-12',
    roleName: 'Trưởng dự án',
    objects: 'Toàn bộ phân hệ, Khóa kỳ LOCKED, Xuất PII, RBAC & SEC-07',
    docTier: 'Quản trị cao nhất',
    actions: 'Phê duyệt cuối, Khóa kỳ, Duyệt xuất PII, Cấp ngoại lệ',
    hubScope: 'Toàn hệ thống',
    mfaRequired: true,
  },
  {
    roleId: 'ACT-13',
    roleName: 'Kiểm tra độc lập (Auditor)',
    objects: 'Bản chốt kỳ, Chứng từ đối chiếu, Nhật ký hệ thống',
    docTier: 'Kiểm tra (Chỉ xem)',
    actions: 'Chỉ xem toàn bộ dữ liệu và đối chiếu chứng từ',
    hubScope: 'Toàn hệ thống',
    mfaRequired: true,
  },
  {
    roleId: 'ACT-14',
    roleName: 'Quản trị IT',
    objects: 'Thực thi phân quyền (sau duyệt ACT-12), Workspace, Batch, Migration',
    docTier: 'Hệ thống',
    actions: 'Thực thi phân quyền đã duyệt, Quét SLA, Đồng bộ tích hợp',
    hubScope: 'Toàn hệ thống',
    mfaRequired: true,
  },
];

