import React, { useState } from 'react';
import {
  Shield,
  MapPin,
  KeyRound,
  Download,
  CheckCircle2,
  XCircle,
  Clock,
} from 'lucide-react';
import { useNevantaStore } from '../../store/useNevantaStore';
import { PageHeader } from '../../components/layout';
import { resolveUserName, resolveHubName } from '../../utils/displayNames';
import {
  KpiCard,
  Card,
  CardHeader,
  CardBody,
  L3StatusPill,
  StatusPill,
  Callout,
  Button,
  LockedButton,
  ToastBanner,
  type ToastMessage,
} from '../../components/ui';

interface MatrixRow {
  roleId: string;
  roleName: string;
  objects: string;
  docTier: string;
  actions: string;
  hubScope: string;
  mfaRequired: boolean;
}

const RBAC_5DIM_MATRIX: MatrixRow[] = [
  {
    roleId: 'ACT-01',
    roleName: 'Kinh doanh',
    objects: 'Khách hàng, Địa điểm, Chiến dịch, Đơn tuyển, Mô tả công việc nháp',
    docTier: 'Kinh doanh',
    actions: 'Tạo mới, Sửa nháp, Gửi duyệt',
    hubScope: 'Theo khu vực phụ trách',
    mfaRequired: false,
  },
  {
    roleId: 'ACT-02',
    roleName: 'Điều phối khu vực',
    objects: 'Đề nghị nhận việc, Nhóm nhận việc, Ngoại lệ',
    docTier: 'Vận hành khu vực',
    actions: 'Kiểm tra chéo nhận việc, Phân bổ nhân sự',
    hubScope: 'Khu vực được gán (VD: Đông HP)',
    mfaRequired: true,
  },
  {
    roleId: 'ACT-03',
    roleName: 'Đầu mối vận hành',
    objects: 'Mô tả công việc, Tranh chấp, Kiểm tra mốc, Chi ≤ 5 triệu',
    docTier: 'Điều hành nghiệp vụ',
    actions: 'Xác nhận mô tả công việc, Thẩm định, Tự duyệt chi nhỏ',
    hubScope: 'Toàn hệ thống',
    mfaRequired: true,
  },
  {
    roleId: 'ACT-05',
    roleName: 'Nhân sự hiện trường',
    objects: 'Đề nghị nhận việc, Theo dõi đi làm, Vụ việc hỗ trợ',
    docTier: 'Hiện trường',
    actions: 'Lập đề nghị nhận việc (không tự duyệt), Ghi nhận đi làm',
    hubScope: 'Khu vực / Nhà máy được gán',
    mfaRequired: false,
  },
  {
    roleId: 'ACT-10',
    roleName: 'Tài chính',
    objects: 'Phụ lục hợp đồng, Khoản phí, Hóa đơn, Lệnh chi, Chi phí',
    docTier: 'Tài chính',
    actions: 'Lập bảng phí, Xuất hóa đơn, Lập lệnh chi và chốt kỳ',
    hubScope: 'Toàn hệ thống',
    mfaRequired: true,
  },
  {
    roleId: 'ACT-12',
    roleName: 'Trưởng dự án',
    objects: 'Toàn bộ phân hệ, Khóa kỳ chốt, Xuất dữ liệu cá nhân, Quy tắc',
    docTier: 'Quản trị cao nhất',
    actions: 'Phê duyệt cuối, Khóa kỳ chốt, Duyệt xuất dữ liệu cá nhân',
    hubScope: 'Toàn hệ thống',
    mfaRequired: true,
  },
  {
    roleId: 'ACT-13',
    roleName: 'Kiểm tra độc lập',
    objects: 'Bản chốt kỳ, Tài liệu đối chiếu, Lịch sử thao tác',
    docTier: 'Kiểm tra (Chỉ xem)',
    actions: 'Chỉ xem toàn bộ dữ liệu và đối chiếu chứng từ',
    hubScope: 'Toàn hệ thống',
    mfaRequired: true,
  },
];

const formatVnDate = (iso?: string) => {
  if (!iso) return '—';
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
};

const RbacExportPage: React.FC = () => {
  const { currentRole, roles, hubs, exportRequests, approveExportRequest } = useNevantaStore();
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const pendingExports = exportRequests.filter((e) => e.status === 'PENDING_ACT12').length;
  const isAct12 = !currentRole.readOnly && currentRole.roleId === 'ACT-12';

  const handleExportDecision = (exportId: string, approve: boolean) => {
    const res = approveExportRequest(exportId, approve);
    setToast({ ok: res.ok, text: res.message });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Phân quyền nhân sự"
        subtitle="Quản lý quyền truy cập theo vai trò, phạm vi khu vực và phê duyệt xuất dữ liệu cá nhân."
        badge={{ label: 'Xác thực 2 lớp bắt buộc', tone: 'info' }}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Vai trò hoạt động"
          value={roles.length}
          unit="vai trò"
          icon={<Shield className="w-4 h-4" />}
          variant="hero"
        />
        <KpiCard
          label="Khu vực hoạt động"
          value={hubs.length}
          unit="khu vực"
          icon={<MapPin className="w-4 h-4" />}
          variant="neutral"
        />
        <KpiCard
          label="Xác thực 2 lớp"
          value="Bắt buộc"
          icon={<KeyRound className="w-4 h-4" />}
          variant="neutral"
        />
        <KpiCard
          label="Chờ duyệt xuất dữ liệu"
          value={pendingExports}
          unit="yêu cầu"
          icon={<Download className="w-4 h-4" />}
          variant={pendingExports > 0 ? 'warning' : 'neutral'}
        />
      </div>

      {/* Role permissions table */}
      <Card>
        <CardHeader
          title="Bảng phân quyền nhân sự"
          subtitle="Phân chia phạm vi xem, sửa và phê duyệt theo từng chức vụ"
          right={<StatusPill label={`Đang dùng: ${currentRole.roleNameVi}`} tone="info" />}
        />
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F1F5FA] border-b border-[#E4EAF2] text-xs font-semibold text-[#475569]">
                <th className="px-4 py-3">Vai trò</th>
                <th className="px-4 py-3">Phạm vi dữ liệu</th>
                <th className="px-4 py-3">Nhóm tài liệu</th>
                <th className="px-4 py-3">Quyền thao tác</th>
                <th className="px-4 py-3">Khu vực</th>
                <th className="px-4 py-3 text-center">Xác thực 2 lớp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4EAF2] text-[13px]">
              {RBAC_5DIM_MATRIX.map((row) => {
                const isActive = row.roleId === currentRole.roleId;
                return (
                  <tr
                    key={row.roleId}
                    className={
                      isActive
                        ? 'bg-[#EEF4FF] border-l-[3px] border-l-[#1D5CE5]'
                        : 'hover:bg-[#F8FAFC]'
                    }
                  >
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#0F172A]">{row.roleName}</p>
                    </td>
                    <td className="px-4 py-3 text-[#475569]">{row.objects}</td>
                    <td className="px-4 py-3">
                      <StatusPill label={row.docTier} tone="neutral" />
                    </td>
                    <td className="px-4 py-3 text-[#0F172A]">{row.actions}</td>
                    <td className="px-4 py-3 text-xs font-medium text-[#475569]">{row.hubScope}</td>
                    <td className="px-4 py-3 text-center">
                      <StatusPill
                        label={row.mfaRequired ? 'Bắt buộc' : 'Khuyến nghị'}
                        tone={row.mfaRequired ? 'success' : 'neutral'}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Bottom 2-col cards: Scope Grants & Controlled Data Export Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        <Card>
          <CardHeader
            title="Phạm vi & Ủy quyền tạm thời"
            subtitle="Mọi quyền ủy quyền tạm thời sẽ tự động hết hạn theo lịch"
            right={<Clock className="w-4 h-4 text-[#1D5CE5]" />}
          />
          <CardBody className="space-y-3">
            <Callout tone="info" title="Ủy quyền khi vắng mặt">
              Khi Đầu mối vận hành vắng mặt, Trưởng dự án được ủy quyền tạm thời để xác nhận mô tả công việc và mọi thao tác đều được ghi trong Lịch sử thao tác.
            </Callout>

            <div className="divide-y divide-[#E4EAF2] border border-[#E4EAF2] rounded-lg">
              {roles.slice(0, 6).map((r) => (
                <div key={r.roleId} className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-[#0F172A] truncate">
                      {r.userName}
                    </p>
                    <p className="text-xs text-[#64748B] truncate">
                      {r.roleNameVi} · {r.department}
                    </p>
                  </div>
                  <StatusPill
                    label={
                      r.hubScope.includes('ALL')
                        ? 'Toàn hệ thống'
                        : r.hubScope.map((h) => resolveHubName(h, hubs)).join(', ')
                    }
                    tone={r.hubScope.includes('ALL') ? 'info' : 'neutral'}
                  />
                </div>
              ))}
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Duyệt xuất dữ liệu cá nhân"
            subtitle="Mọi lượt xuất dữ liệu có thông tin cá nhân cần Trưởng dự án phê duyệt"
            right={<Download className="w-4 h-4 text-[#1D5CE5]" />}
          />
          <CardBody className="space-y-3.5">
            {exportRequests.map((ex) => (
              <div
                key={ex.exportId}
                className="rounded-lg border border-[#E4EAF2] p-3.5 space-y-2.5 bg-white"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[13px] font-semibold text-[#0F172A]">
                      {ex.exportId} · {ex.dataset}
                    </p>
                    <p className="text-xs text-[#64748B] mt-0.5 tabular-nums">
                      Người đề nghị: {resolveUserName(ex.requestedBy)} · {formatVnDate(ex.requestedAt)}
                    </p>
                  </div>
                  <L3StatusPill status={ex.status} />
                </div>

                <p className="text-xs text-[#475569]">Mục đích: {ex.purpose}</p>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <StatusPill
                    label={ex.containsPii ? 'Có thông tin cá nhân' : 'Dữ liệu tổng hợp'}
                    tone={ex.containsPii ? 'danger' : 'success'}
                  />
                  {ex.approvedBy && (
                    <span className="text-[11px] text-[#64748B]">Duyệt bởi: {resolveUserName(ex.approvedBy)}</span>
                  )}
                </div>

                {ex.status === 'PENDING_ACT12' && (
                  <div className="pt-2 border-t border-[#E4EAF2]">
                    {isAct12 ? (
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                          onClick={() => handleExportDecision(ex.exportId, true)}
                        >
                          Phê duyệt xuất
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          icon={<XCircle className="w-3.5 h-3.5" />}
                          onClick={() => handleExportDecision(ex.exportId, false)}
                        >
                          Từ chối
                        </Button>
                      </div>
                    ) : (
                      <LockedButton
                        label="Phê duyệt xuất dữ liệu"
                        reason={
                          currentRole.readOnly
                            ? 'Tài khoản này ở chế độ Chỉ xem.'
                            : 'Chỉ Trưởng dự án được phê duyệt xuất dữ liệu cá nhân.'
                        }
                      />
                    )}
                  </div>
                )}
              </div>
            ))}
          </CardBody>
        </Card>
      </div>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default RbacExportPage;
