import React, { useMemo, useState } from 'react';
import {
  Shield,
  MapPin,
  KeyRound,
  Download,
  CheckCircle2,
  XCircle,
  Clock,
  Plus,
  Ban,
  Play,
  ShieldAlert,
  RefreshCw,
} from 'lucide-react';
import { useNevantaStore } from '../../store/useNevantaStore';
import { PageHeader } from '../../components/layout';
import { resolveUserName, resolveHubName } from '../../utils/displayNames';
import {
  KpiCard,
  Card,
  CardHeader,
  CardBody,
  UnderlineTabs,
  DataTable,
  L3StatusPill,
  StatusPill,
  Callout,
  Button,
  LockedButton,
  TextInput,
  SelectInput,
  TextareaInput,
  Modal,
  ToastBanner,
  type ToastMessage,
  type DataTableColumn,
} from '../../components/ui';
import type {
  AccessPolicy,
  ActorRoleId,
  ApprovalRecord,
  RoleAssignment,
  ScopeGrant,
} from '../../types/domain';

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

const formatVnDate = (iso?: string) => {
  if (!iso) return '—';
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
};

const RbacExportPage: React.FC = () => {
  const {
    currentRole,
    roles,
    hubs,
    nevantaUsers,
    approvals,
    roleAssignments,
    scopeGrants,
    accessPolicies,
    exportRequests,
    manageRoleAssignment,
    manageAccessException,
    manageExportRequest,
  } = useNevantaStore();

  const [tab, setTab] = useState<'matrix' | 'lifecycle' | 'exceptions' | 'exports'>('lifecycle');

  // Role assignment request / execute form
  const [reqUserId, setReqUserId] = useState(nevantaUsers[0]?.userId ?? 'usr-hub-dhp');
  const [reqJustification, setReqJustification] = useState(
    'Bổ sung kiêm nhiệm tạm thời hỗ trợ Hub Quảng Yên'
  );
  const [execApprovalId, setExecApprovalId] = useState('');
  const [execRoleId, setExecRoleId] = useState<ActorRoleId>('ACT-02');
  const [execScopeType, setExecScopeType] = useState<'HUB' | 'CUSTOMER'>('HUB');
  const [execScopeId, setExecScopeId] = useState('HUB-QY');
  const [execEffectiveTo, setExecEffectiveTo] = useState('2027-06-30');
  const [execConcurrent, setExecConcurrent] = useState(true);

  // Access exception SEC-07 modal
  const [excModalOpen, setExcModalOpen] = useState(false);
  const [excUserId, setExcUserId] = useState('usr-rec-01');
  const [excResource, setExcResource] = useState('support_cases');
  const [excObjectId, setExcObjectId] = useState('');
  const [excReason, setExcReason] = useState('Hỗ trợ phối hợp xử lý hồ sơ khẩn cấp (SEC-07)');
  const [excExpiresAt, setExcExpiresAt] = useState('2027-12-31T23:59:59Z');

  // Export request modal
  const [expModalOpen, setExpModalOpen] = useState(false);
  const [expDataset, setExpDataset] = useState('DANH_SACH_UNG_VIEN_HUB');
  const [expContainsPii, setExpContainsPii] = useState(true);
  const [expHubScope, setExpHubScope] = useState('HUB-DHP');
  const [expPurpose, setExpPurpose] = useState('Đối soát nhận việc với khách hàng');
  const [exportedPreview, setExportedPreview] = useState<{
    exportId: string;
    rows: unknown[];
  } | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const pendingExports = exportRequests.filter(
    (e) => e.status === 'PENDING_ACT12' || e.status === 'PENDING'
  ).length;
  const rbacApprovals = useMemo(
    () => approvals.filter((a) => a.objectType === 'ROLE_ASSIGNMENT'),
    [approvals]
  );

  const isAct12 = !currentRole.readOnly && currentRole.roleId === 'ACT-12';
  const canRequestRbac =
    !currentRole.readOnly && ['ACT-14', 'ACT-12', 'ACT-03'].includes(currentRole.roleId);
  const canExecuteRbac =
    !currentRole.readOnly && ['ACT-14', 'ACT-12'].includes(currentRole.roleId);
  const canRequestExport =
    !currentRole.readOnly &&
    ['ACT-01', 'ACT-10', 'ACT-12', 'ACT-03'].includes(currentRole.roleId);

  const handleRequestRole = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await manageRoleAssignment('REQUEST', {
        user_id: reqUserId,
        justification: reqJustification.trim(),
      });
      setToast({ ok: res.ok, text: res.message });
      if (res.ok && res.data?.approvalId) {
        setExecApprovalId(res.data.approvalId);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleApproveRbac = async (approvalId: string) => {
    setSubmitting(true);
    try {
      const res = await manageRoleAssignment('APPROVE', {
        approval_id: approvalId,
        reason: 'ACT-12 phê duyệt cấp/kiêm nhiệm quyền UC-38',
      });
      setToast({ ok: res.ok, text: res.message });
      if (res.ok) setExecApprovalId(approvalId);
    } finally {
      setSubmitting(false);
    }
  };

  const handleExecuteRbac = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await manageRoleAssignment('EXECUTE', {
        approval_id: execApprovalId.trim() || null,
        user_id: reqUserId,
        role_id: execRoleId,
        scope_type: execScopeType,
        scope_id: execScopeId,
        effective_from: new Date().toISOString().slice(0, 10),
        effective_to: execEffectiveTo || null,
        is_concurrent: execConcurrent,
        justification: reqJustification.trim(),
      });
      setToast({ ok: res.ok, text: res.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevoke = async (payload: {
    role_assignment_id?: string;
    scope_grant_id?: string;
  }) => {
    setSubmitting(true);
    try {
      const res = await manageRoleAssignment('REVOKE', payload);
      setToast({ ok: res.ok, text: res.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleExpireScan = async () => {
    setSubmitting(true);
    try {
      const res = await manageRoleAssignment('EXPIRE_SCAN', {});
      setToast({ ok: res.ok, text: res.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateException = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await manageAccessException('CREATE', {
        user_id: excUserId,
        resource: excResource,
        object_id: excObjectId.trim() || null,
        reason: excReason.trim(),
        expires_at: excExpiresAt,
      });
      setToast({ ok: res.ok, text: res.message });
      if (res.ok) setExcModalOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleExpireException = async (accessPolicyId: string) => {
    setSubmitting(true);
    try {
      const res = await manageAccessException('EXPIRE', { access_policy_id: accessPolicyId });
      setToast({ ok: res.ok, text: res.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateExportRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await manageExportRequest('REQUEST', {
        dataset: expDataset.trim(),
        contains_pii: expContainsPii,
        purpose: expPurpose.trim(),
        hub_scope: expHubScope === 'ALL' ? ['ALL'] : [expHubScope],
      });
      setToast({ ok: res.ok, text: res.message });
      if (res.ok) setExpModalOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleExportDecision = async (exportId: string, approve: boolean) => {
    setSubmitting(true);
    try {
      const res = await manageExportRequest(approve ? 'APPROVE' : 'REJECT', {
        export_id: exportId,
      });
      setToast({ ok: res.ok, text: res.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRunExport = async (exportId: string) => {
    setSubmitting(true);
    try {
      const res = await manageExportRequest('RUN_EXPORT', { export_id: exportId });
      setToast({ ok: res.ok, text: res.message });
      if (res.ok && res.data?.rows) {
        setExportedPreview({ exportId, rows: res.data.rows });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const assignmentColumns: DataTableColumn<RoleAssignment>[] = [
    {
      key: 'user',
      header: 'Nhân sự & Vai trò',
      render: (ra) => (
        <div>
          <p className="font-semibold text-[#0F172A]">{resolveUserName(ra.userId)}</p>
          <p className="text-xs text-[#64748B] font-mono">
            {ra.roleAssignmentId} · {ra.roleId} {ra.isConcurrent ? '· Kiêm nhiệm' : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'eff',
      header: 'Hiệu lực',
      render: (ra) => (
        <span className="text-xs tabular-nums text-[#475569]">
          {formatVnDate(ra.effectiveFrom)} → {ra.effectiveTo ? formatVnDate(ra.effectiveTo) : 'Vô thời hạn'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Trạng thái',
      render: (ra) => <L3StatusPill status={ra.assignmentStatus} />,
    },
    {
      key: 'act',
      header: 'Thao tác',
      align: 'right',
      render: (ra) =>
        canExecuteRbac && ra.assignmentStatus === 'ACTIVE' ? (
          <Button
            size="sm"
            variant="danger"
            icon={<Ban className="w-3.5 h-3.5" />}
            onClick={() => handleRevoke({ role_assignment_id: ra.roleAssignmentId })}
            disabled={submitting}
          >
            Thu hồi ngay
          </Button>
        ) : (
          <span className="text-xs text-[#94A3B8]">—</span>
        ),
    },
  ];

  const scopeColumns: DataTableColumn<ScopeGrant>[] = [
    {
      key: 'user',
      header: 'Nhân sự & Phạm vi',
      render: (sg) => (
        <div>
          <p className="font-semibold text-[#0F172A]">{resolveUserName(sg.userId)}</p>
          <p className="text-xs text-[#64748B] font-mono">
            {sg.scopeType}: {sg.scopeId} · {sg.purpose}
          </p>
        </div>
      ),
    },
    {
      key: 'eff',
      header: 'Hiệu lực',
      render: (sg) => (
        <span className="text-xs tabular-nums text-[#475569]">
          {formatVnDate(sg.effectiveFrom)} → {sg.effectiveTo ? formatVnDate(sg.effectiveTo) : 'Vô thời hạn'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Trạng thái',
      render: (sg) => <L3StatusPill status={sg.grantStatus} />,
    },
    {
      key: 'act',
      header: 'Thao tác',
      align: 'right',
      render: (sg) =>
        canExecuteRbac && sg.grantStatus === 'ACTIVE' ? (
          <Button
            size="sm"
            variant="danger"
            onClick={() => handleRevoke({ scope_grant_id: sg.scopeGrantId })}
            disabled={submitting}
          >
            Thu hồi
          </Button>
        ) : (
          <span className="text-xs text-[#94A3B8]">—</span>
        ),
    },
  ];

  const approvalColumns: DataTableColumn<ApprovalRecord>[] = [
    {
      key: 'id',
      header: 'Mã phê duyệt & Đối tượng',
      render: (ap) => (
        <div>
          <p className="font-mono text-xs font-semibold text-[#0F172A]">{ap.approvalId}</p>
          <p className="text-xs text-[#64748B]">
            Người nhận: {resolveUserName(ap.objectId)} · Đề xuất: {resolveUserName(ap.requestedBy)}
          </p>
        </div>
      ),
    },
    {
      key: 'purpose',
      header: 'Mục đích',
      render: (ap) => <span className="text-xs text-[#475569]">{ap.approvalPurpose}</span>,
    },
    {
      key: 'status',
      header: 'Trạng thái',
      render: (ap) => <L3StatusPill status={ap.approvalStatus} />,
    },
    {
      key: 'act',
      header: 'Thao tác',
      align: 'right',
      render: (ap) =>
        ap.approvalStatus === 'PENDING' && isAct12 ? (
          <Button
            size="sm"
            icon={<CheckCircle2 className="w-3.5 h-3.5" />}
            onClick={() => handleApproveRbac(ap.approvalId)}
            disabled={submitting}
          >
            ACT-12 Duyệt
          </Button>
        ) : ap.approvalStatus === 'APPROVED' ? (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setExecApprovalId(ap.approvalId)}
          >
            Chọn thực thi
          </Button>
        ) : (
          <span className="text-xs text-[#94A3B8]">Chờ ACT-12</span>
        ),
    },
  ];

  const accessPolicyColumns: DataTableColumn<AccessPolicy>[] = [
    {
      key: 'pol',
      header: 'Chính sách ngoại lệ SEC-07',
      render: (ap) => (
        <div>
          <p className="font-semibold text-[#0F172A]">
            {resolveUserName(ap.userId)} → {ap.resource} {ap.objectId ? `(${ap.objectId})` : ''}
          </p>
          <p className="text-xs text-[#64748B]">{ap.reason}</p>
        </div>
      ),
    },
    {
      key: 'exp',
      header: 'Hết hạn',
      render: (ap) => (
        <span className="text-xs tabular-nums text-[#475569]">
          {ap.expiresAt ? formatVnDate(ap.expiresAt) : 'Không hạn'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Trạng thái',
      render: (ap) => <L3StatusPill status={ap.policyStatus} />,
    },
    {
      key: 'act',
      header: 'Thao tác',
      align: 'right',
      render: (ap) =>
        isAct12 && ap.policyStatus === 'ACTIVE' ? (
          <Button
            size="sm"
            variant="danger"
            onClick={() => handleExpireException(ap.accessPolicyId)}
            disabled={submitting}
          >
            Hết hạn ngay
          </Button>
        ) : (
          <span className="text-xs text-[#94A3B8]">—</span>
        ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Phân quyền RBAC, Ngoại lệ SEC-07 & Xuất dữ liệu"
        subtitle="Vòng đời cấp/kiêm nhiệm/thu hồi quyền (UC-38 — chặn IT Admin tự duyệt), ngoại lệ truy cập (UC-23) và xuất dữ liệu kiểm soát (UC-37)."
        badge={{ label: 'Chặn tự duyệt · Thu hồi tức thì', tone: 'info' }}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Phân quyền đang hoạt động"
          value={roleAssignments.filter((r) => r.assignmentStatus === 'ACTIVE').length}
          unit="quyền"
          icon={<Shield className="w-4 h-4" />}
          variant="hero"
        />
        <KpiCard
          label="Phạm vi Hub / Dữ liệu"
          value={scopeGrants.filter((s) => s.grantStatus === 'ACTIVE').length}
          unit="cấp phép"
          icon={<MapPin className="w-4 h-4" />}
          variant="neutral"
        />
        <KpiCard
          label="Ngoại lệ bảo mật SEC-07"
          value={accessPolicies.filter((p) => p.policyStatus === 'ACTIVE').length}
          unit="ngoại lệ"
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

      <Card>
        <div className="px-5 pt-3">
          <UnderlineTabs
            tabs={[
              { id: 'lifecycle', label: 'Vòng đời Phân quyền (UC-38)', count: roleAssignments.length },
              { id: 'exceptions', label: 'Ngoại lệ SEC-07 (UC-23)', count: accessPolicies.length },
              { id: 'exports', label: 'Xuất dữ liệu kiểm soát (UC-37)', count: exportRequests.length },
              { id: 'matrix', label: 'Ma trận 5 chiều RBAC', count: RBAC_5DIM_MATRIX.length },
            ]}
            activeId={tab}
            onChange={(id) => setTab(id as typeof tab)}
          />
        </div>

        <CardBody>
          {tab === 'lifecycle' && (
            <div className="space-y-5">
              <Callout tone="info" title="Tách biệt Đề xuất → Phê duyệt ACT-12 → Thực thi ACT-14 (UC-38)">
                IT Admin (ACT-14) bị chặn thực thi cấp quyền nếu thiếu phê duyệt <code className="font-mono">APPROVED</code> từ Trưởng dự án (ACT-12). Khi thu hồi (<code className="font-mono">REVOKE</code>), PostgreSQL vô hiệu hóa quyền truy cập ngay lập tức (không dùng cache JWT cũ).
              </Callout>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <div className="lg:col-span-5 space-y-4">
                  <Card>
                    <CardHeader
                      title="1. Đề xuất cấp / kiêm nhiệm quyền"
                      subtitle="Gửi yêu cầu để ACT-12 phê duyệt"
                    />
                    <CardBody>
                      <form onSubmit={handleRequestRole} className="space-y-3">
                        <SelectInput
                          label="Nhân sự được cấp quyền"
                          value={reqUserId}
                          onChange={(e) => setReqUserId(e.target.value)}
                          options={
                            nevantaUsers.length > 0
                              ? nevantaUsers
                                  .filter((u) => u.accountType === 'HUMAN')
                                  .map((u) => ({
                                    value: u.userId,
                                    label: `${u.fullName} (${u.userId})`,
                                  }))
                              : [{ value: 'usr-hub-dhp', label: 'Điều phối Hub Đông HP' }]
                          }
                        />
                        <TextareaInput
                          label="Lý do cấp / kiêm nhiệm quyền"
                          required
                          value={reqJustification}
                          onChange={(e) => setReqJustification(e.target.value)}
                        />
                        {canRequestRbac ? (
                          <Button type="submit" className="w-full" disabled={submitting}>
                            Gửi yêu cầu phân quyền (REQUEST)
                          </Button>
                        ) : (
                          <LockedButton
                            label="Gửi yêu cầu phân quyền"
                            reason="Chỉ IT Admin (ACT-14), ACT-03 hoặc ACT-12 được gửi yêu cầu."
                          />
                        )}
                      </form>
                    </CardBody>
                  </Card>

                  <Card>
                    <CardHeader
                      title="2. Thực thi cấp Role / Scope (ACT-14 / ACT-12)"
                      subtitle="Bắt buộc chọn Approval đã được ACT-12 APPROVED"
                    />
                    <CardBody>
                      <form onSubmit={handleExecuteRbac} className="space-y-3">
                        <TextInput
                          label="Mã Approval đã duyệt (approval_id)"
                          value={execApprovalId}
                          onChange={(e) => setExecApprovalId(e.target.value)}
                          placeholder="Để trống hoặc nhập mã PENDING để kiểm tra chặn tự duyệt"
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <SelectInput
                            label="Vai trò cấp"
                            value={execRoleId}
                            onChange={(e) => setExecRoleId(e.target.value as ActorRoleId)}
                            options={roles.map((r) => ({
                              value: r.roleId,
                              label: `${r.roleId} — ${r.roleNameVi}`,
                            }))}
                          />
                          <SelectInput
                            label="Loại phạm vi"
                            value={execScopeType}
                            onChange={(e) => setExecScopeType(e.target.value as 'HUB' | 'CUSTOMER')}
                            options={[
                              { value: 'HUB', label: 'HUB' },
                              { value: 'CUSTOMER', label: 'CUSTOMER' },
                            ]}
                          />
                          <SelectInput
                            label="Mã phạm vi (scope_id)"
                            value={execScopeId}
                            onChange={(e) => setExecScopeId(e.target.value)}
                            options={[
                              { value: 'ALL', label: 'ALL (Toàn hệ thống)' },
                              ...hubs.map((h) => ({ value: h.hubId, label: `${h.hubId} — ${h.name}` })),
                            ]}
                          />
                          <TextInput
                            label="Hiệu lực đến ngày"
                            type="date"
                            value={execEffectiveTo}
                            onChange={(e) => setExecEffectiveTo(e.target.value)}
                          />
                        </div>
                        <label className="inline-flex items-center gap-2 text-xs text-[#0F172A] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={execConcurrent}
                            onChange={(e) => setExecConcurrent(e.target.checked)}
                            className="rounded border-[#CBD5E1]"
                          />
                          Quyền kiêm nhiệm tạm thời (is_concurrent)
                        </label>
                        {canExecuteRbac ? (
                          <Button type="submit" className="w-full" disabled={submitting}>
                            Thực thi phân quyền (EXECUTE)
                          </Button>
                        ) : (
                          <LockedButton
                            label="Thực thi phân quyền"
                            reason="Chỉ IT Admin (ACT-14) hoặc ACT-12 được thực thi phân quyền."
                          />
                        )}
                      </form>
                    </CardBody>
                  </Card>
                </div>

                <div className="lg:col-span-7 space-y-4">
                  <Card>
                    <CardHeader
                      title="Yêu cầu phê duyệt RBAC (approvals)"
                      subtitle="Trưởng dự án (ACT-12) duyệt trước khi IT Admin thực thi"
                      right={
                        canExecuteRbac && (
                          <Button
                            size="sm"
                            variant="secondary"
                            icon={<RefreshCw className="w-3.5 h-3.5" />}
                            onClick={handleExpireScan}
                            disabled={submitting}
                          >
                            Quét hết hạn
                          </Button>
                        )
                      }
                    />
                    <CardBody className="p-0">
                      <DataTable
                        columns={approvalColumns}
                        data={rbacApprovals}
                        rowKey={(a) => a.approvalId}
                        sourceFooter="Phê duyệt phân quyền RBAC"
                      />
                    </CardBody>
                  </Card>

                  <Card>
                    <CardHeader
                      title="Danh sách gán vai trò (role_assignments)"
                      subtitle="Hỗ trợ thu hồi tức thì (REVOKE)"
                    />
                    <CardBody className="p-0">
                      <DataTable
                        columns={assignmentColumns}
                        data={roleAssignments}
                        rowKey={(r) => r.roleAssignmentId}
                        sourceFooter="Bảng role_assignments"
                      />
                    </CardBody>
                  </Card>

                  <Card>
                    <CardHeader
                      title="Danh sách cấp phạm vi (scope_grants)"
                      subtitle="Phạm vi Hub / Khách hàng đang hiệu lực"
                    />
                    <CardBody className="p-0">
                      <DataTable
                        columns={scopeColumns}
                        data={scopeGrants}
                        rowKey={(s) => s.scopeGrantId}
                        sourceFooter="Bảng scope_grants"
                      />
                    </CardBody>
                  </Card>
                </div>
              </div>
            </div>
          )}

          {tab === 'exceptions' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <Callout tone="warning" title="Ngoại lệ truy cập có thời hạn SEC-07 (UC-23)">
                  Chỉ Trưởng dự án (ACT-12) được cấp ngoại lệ tạm thời cho tài khoản (ví dụ mở tạm quyền xem <code className="font-mono">support_cases</code> cho ACT-04) kèm lý do và thời điểm hết hạn.
                </Callout>
                {isAct12 && (
                  <Button
                    icon={<Plus className="w-4 h-4" />}
                    onClick={() => setExcModalOpen(true)}
                    disabled={submitting}
                  >
                    Cấp ngoại lệ SEC-07
                  </Button>
                )}
              </div>

              <DataTable
                columns={accessPolicyColumns}
                data={accessPolicies}
                rowKey={(ap) => ap.accessPolicyId}
                sourceFooter="Bảng access_policies — Ngoại lệ bảo mật SEC-07"
              />
            </div>
          )}

          {tab === 'exports' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <Callout tone="info" title="Xuất dữ liệu kiểm soát (UC-37)">
                  Xuất dữ liệu chứa thông tin cá nhân (PII) bắt buộc có phê duyệt của Trưởng dự án (ACT-12). Kết quả xuất luôn tự động lọc theo <code className="font-mono">scope_grants</code> và che trường nhạy cảm.
                </Callout>
                {canRequestExport && (
                  <Button
                    icon={<Plus className="w-4 h-4" />}
                    onClick={() => setExpModalOpen(true)}
                    disabled={submitting}
                  >
                    Tạo yêu cầu xuất dữ liệu
                  </Button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {exportRequests.map((ex) => (
                  <div
                    key={ex.exportId}
                    className="rounded-lg border border-[#E4EAF2] p-4 space-y-2.5 bg-white"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[13px] font-semibold text-[#0F172A]">
                          {ex.exportId} · {ex.dataset}
                        </p>
                        <p className="text-xs text-[#64748B] mt-0.5 tabular-nums">
                          Đề nghị: {resolveUserName(ex.requestedBy)} ({ex.requestedRole}) ·{' '}
                          {formatVnDate(ex.requestedAt)}
                        </p>
                      </div>
                      <L3StatusPill status={ex.status} />
                    </div>

                    <p className="text-xs text-[#475569]">Mục đích: {ex.purpose}</p>
                    <p className="text-xs text-[#64748B] font-mono">
                      Phạm vi Hub: {(ex.hubScope ?? []).join(', ') || 'Theo quyền user'} · Số dòng:{' '}
                      {ex.rowCount ?? 'Chưa chạy'}
                    </p>

                    <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                      <StatusPill
                        label={ex.containsPii ? 'Có thông tin cá nhân (PII)' : 'Dữ liệu tổng hợp'}
                        tone={ex.containsPii ? 'danger' : 'success'}
                      />
                      {ex.approvedBy && (
                        <span className="text-[11px] text-[#64748B]">
                          Duyệt bởi: {resolveUserName(ex.approvedBy)}
                        </span>
                      )}
                    </div>

                    <div className="pt-2 border-t border-[#E4EAF2] flex flex-wrap gap-2">
                      {(ex.status === 'PENDING_ACT12' || ex.status === 'PENDING') &&
                        (isAct12 ? (
                          <>
                            <Button
                              size="sm"
                              icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                              onClick={() => handleExportDecision(ex.exportId, true)}
                              disabled={submitting}
                            >
                              Phê duyệt xuất
                            </Button>
                            <Button
                              size="sm"
                              variant="danger"
                              icon={<XCircle className="w-3.5 h-3.5" />}
                              onClick={() => handleExportDecision(ex.exportId, false)}
                              disabled={submitting}
                            >
                              Từ chối
                            </Button>
                          </>
                        ) : (
                          <LockedButton
                            label="Chờ Trưởng dự án duyệt"
                            reason="Chỉ Trưởng dự án (ACT-12) được duyệt xuất dữ liệu PII."
                          />
                        ))}
                      {!currentRole.readOnly && (
                        <Button
                          size="sm"
                          variant="secondary"
                          icon={<Play className="w-3.5 h-3.5" />}
                          onClick={() => handleRunExport(ex.exportId)}
                          disabled={submitting}
                        >
                          Chạy xuất dữ liệu
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {exportedPreview && (
                <Card>
                  <CardHeader
                    title={`Kết quả xuất dữ liệu — ${exportedPreview.exportId}`}
                    subtitle={`Trả về ${exportedPreview.rows.length} bản ghi theo scope_grants (đã che PII)`}
                  />
                  <CardBody>
                    <pre className="text-xs font-mono bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg p-3 overflow-x-auto max-h-60">
                      {JSON.stringify(exportedPreview.rows, null, 2)}
                    </pre>
                  </CardBody>
                </Card>
              )}
            </div>
          )}

          {tab === 'matrix' && (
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
                          <p className="text-xs font-mono text-[#64748B]">{row.roleId}</p>
                        </td>
                        <td className="px-4 py-3 text-[#475569]">{row.objects}</td>
                        <td className="px-4 py-3">
                          <StatusPill label={row.docTier} tone="neutral" />
                        </td>
                        <td className="px-4 py-3 text-[#0F172A]">{row.actions}</td>
                        <td className="px-4 py-3 text-xs font-medium text-[#475569]">
                          {row.hubScope}
                        </td>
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
          )}
        </CardBody>
      </Card>

      {/* SEC-07 Access Exception Modal */}
      <Modal
        open={excModalOpen}
        onClose={() => setExcModalOpen(false)}
        title="Cấp ngoại lệ bảo mật SEC-07 (UC-23)"
        subtitle="Chỉ Trưởng dự án (ACT-12) được cấp ngoại lệ tạm thời có thời hạn hết hạn."
        footer={
          <>
            <Button variant="secondary" onClick={() => setExcModalOpen(false)}>
              Hủy
            </Button>
            <Button onClick={handleCreateException} disabled={submitting}>
              {submitting ? 'Đang cấp...' : 'Cấp ngoại lệ SEC-07'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateException} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <SelectInput
              label="Tài khoản được cấp"
              value={excUserId}
              onChange={(e) => setExcUserId(e.target.value)}
              options={
                nevantaUsers.length > 0
                  ? nevantaUsers
                      .filter((u) => u.accountType === 'HUMAN')
                      .map((u) => ({ value: u.userId, label: `${u.fullName} (${u.userId})` }))
                  : [{ value: 'usr-rec-01', label: 'Tuyển dụng (usr-rec-01)' }]
              }
            />
            <SelectInput
              label="Tài nguyên (resource)"
              value={excResource}
              onChange={(e) => setExcResource(e.target.value)}
              options={[
                { value: 'support_cases', label: 'support_cases (Hồ sơ hỗ trợ)' },
                { value: 'evidences', label: 'evidences (Chứng từ SUPPORT_ONLY)' },
                { value: 'SUPPORT_ONLY', label: 'SUPPORT_ONLY (Toàn nhóm hỗ trợ)' },
              ]}
            />
            <TextInput
              label="Mã đối tượng cụ thể (object_id, tùy chọn)"
              value={excObjectId}
              onChange={(e) => setExcObjectId(e.target.value)}
              placeholder="Để trống = áp dụng cho resource"
            />
            <TextInput
              label="Hết hạn lúc (ISO timestamp)"
              value={excExpiresAt}
              onChange={(e) => setExcExpiresAt(e.target.value)}
            />
          </div>
          <TextareaInput
            label="Lý do cấp ngoại lệ"
            required
            value={excReason}
            onChange={(e) => setExcReason(e.target.value)}
          />
        </form>
      </Modal>

      {/* Create Export Request Modal */}
      <Modal
        open={expModalOpen}
        onClose={() => setExpModalOpen(false)}
        title="Tạo yêu cầu xuất dữ liệu (UC-37)"
        subtitle="Yêu cầu vượt phạm vi Hub sẽ bị chặn. Dữ liệu PII phải chờ ACT-12 phê duyệt."
        footer={
          <>
            <Button variant="secondary" onClick={() => setExpModalOpen(false)}>
              Hủy
            </Button>
            <Button onClick={handleCreateExportRequest} disabled={submitting}>
              {submitting ? 'Đang gửi...' : 'Gửi yêu cầu xuất'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateExportRequest} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <TextInput
              label="Tên tập dữ liệu (dataset)"
              required
              value={expDataset}
              onChange={(e) => setExpDataset(e.target.value)}
            />
            <SelectInput
              label="Phạm vi Hub (hub_scope)"
              value={expHubScope}
              onChange={(e) => setExpHubScope(e.target.value)}
              options={[
                ...hubs.map((h) => ({ value: h.hubId, label: `${h.hubId} — ${h.name}` })),
                { value: 'ALL', label: 'ALL (Toàn hệ thống)' },
              ]}
            />
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-[#0F172A] cursor-pointer">
            <input
              type="checkbox"
              checked={expContainsPii}
              onChange={(e) => setExpContainsPii(e.target.checked)}
              className="rounded border-[#CBD5E1]"
            />
            Có chứa thông tin cá nhân (contains_pii — bắt buộc ACT-12 duyệt)
          </label>
          <TextareaInput
            label="Mục đích sử dụng"
            required
            value={expPurpose}
            onChange={(e) => setExpPurpose(e.target.value)}
          />
        </form>
      </Modal>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default RbacExportPage;
