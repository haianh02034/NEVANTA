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
    roleName: 'Kinh doanh',
    objects: 'Khách hàng, Nhà máy, Chiến dịch, Đơn tuyển, Tin tuyển dụng',
    docTier: 'Kinh doanh',
    actions: 'Tạo mới, Chỉnh sửa nháp, Gửi duyệt',
    hubScope: 'Theo khu vực phụ trách',
    mfaRequired: false,
  },
  {
    roleId: 'ACT-02',
    roleName: 'Điều phối khu vực',
    objects: 'Đề nghị nhận việc, Nhóm đi làm, Xử lý ngoại lệ',
    docTier: 'Vận hành khu vực',
    actions: 'Kiểm tra chéo nhận việc, Phân bổ nhân sự',
    hubScope: 'Khu vực được gán (Đông HP / Quảng Yên / Tây HP)',
    mfaRequired: true,
  },
  {
    roleId: 'ACT-03',
    roleName: 'Đầu mối vận hành',
    objects: 'Tin tuyển dụng, Tranh chấp nguồn, Theo dõi mốc, Duyệt chi đến 5 triệu',
    docTier: 'Điều hành nghiệp vụ',
    actions: 'Xác nhận tin tuyển, Thẩm định tranh chấp, Tự duyệt chi đến 5 triệu',
    hubScope: 'Toàn hệ thống',
    mfaRequired: true,
  },
  {
    roleId: 'ACT-04',
    roleName: 'Tuyển dụng',
    objects: 'Ứng viên, Sàng lọc, Đánh giá phù hợp, SĐT/CCCD (tách riêng hồ sơ hỗ trợ)',
    docTier: 'Tuyển dụng',
    actions: 'Tiếp nhận, Đánh giá ứng viên, Xem SĐT/CCCD theo khu vực',
    hubScope: 'Theo cụm được cấp',
    mfaRequired: true,
  },
  {
    roleId: 'ACT-05',
    roleName: 'Nhân sự hiện trường',
    objects: 'Đề nghị nhận việc, Theo dõi mốc đi làm, Hồ sơ hỗ trợ',
    docTier: 'Hiện trường',
    actions: 'Lập đề nghị nhận việc (không tự duyệt), Cập nhật tình trạng đi làm',
    hubScope: 'Khu vực / Nhà máy được gán',
    mfaRequired: false,
  },
  {
    roleId: 'ACT-10',
    roleName: 'Tài chính',
    objects: 'Phụ lục hợp đồng, Công nợ, Hóa đơn, Lệnh chi, Chi phí',
    docTier: 'Tài chính',
    actions: 'Lập bảng phí, Xuất hóa đơn, Lập lệnh chi và nháp chốt sổ',
    hubScope: 'Toàn hệ thống',
    mfaRequired: true,
  },
  {
    roleId: 'ACT-12',
    roleName: 'Trưởng dự án',
    objects: 'Toàn bộ phân hệ, Chốt sổ kỳ, Duyệt xuất dữ liệu, Phân quyền',
    docTier: 'Quản trị cao nhất',
    actions: 'Phê duyệt cuối, Chốt sổ kỳ, Duyệt xuất dữ liệu cá nhân, Cấp quyền tạm',
    hubScope: 'Toàn hệ thống',
    mfaRequired: true,
  },
  {
    roleId: 'ACT-13',
    roleName: 'Kiểm tra độc lập',
    objects: 'Bản chốt sổ, Chứng từ đối chiếu, Nhật ký hoạt động',
    docTier: 'Kiểm tra (Chỉ xem)',
    actions: 'Chỉ xem toàn bộ dữ liệu và đối chiếu chứng từ',
    hubScope: 'Toàn hệ thống',
    mfaRequired: true,
  },
  {
    roleId: 'ACT-14',
    roleName: 'Quản trị hệ thống',
    objects: 'Thực thi phân quyền đã duyệt, Tài liệu Drive, Nhập danh sách, Chuyển dữ liệu',
    docTier: 'Hệ thống',
    actions: 'Cấp quyền sau khi được duyệt, Quét hạn nhắc việc, Đồng bộ hệ thống',
    hubScope: 'Toàn hệ thống',
    mfaRequired: true,
  },
];
