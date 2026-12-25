import React, { useMemo, useState } from 'react';
import {
  Shield,
  MapPin,
  KeyRound,
  Download,
  CheckCircle2,
  XCircle,
  Plus,
  Ban,
  Play,
  RefreshCw,
} from 'lucide-react';
import { useNevantaStore } from '../../../store/useNevantaStore';
import { PageHeader } from '../../../components/layout';
import { resolveUserName, resolveHubName } from '../../../utils/displayNames';
import {
  KpiCard,
  Card,
  CardHeader,
  CardBody,
  UnderlineTabs,
  DataTable,
  L3StatusPill,
  StatusPill,
  Button,
  LockedButton,
  TextInput,
  SelectInput,
  TextareaInput,
  Modal,
  ToastBanner,
  type ToastMessage,
  type DataTableColumn,
} from '../../../components/ui';
import type {
  AccessPolicy,
  ActorRoleId,
  ApprovalRecord,
  RoleAssignment,
  ScopeGrant,
} from '../../../types/domain';
import { RBAC_5DIM_MATRIX } from './rbacMatrixData';

const formatVnDate = (iso?: string) => {
  if (!iso) return '—';
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
};

const RESOURCE_LABELS: Record<string, string> = {
  support_cases: 'Hồ sơ hỗ trợ',
  evidences: 'Chứng từ hỗ trợ',
  SUPPORT_ONLY: 'Toàn bộ mục hỗ trợ',
};

const SCOPE_TYPE_LABELS: Record<string, string> = {
  HUB: 'Cụm vận hành',
  CUSTOMER: 'Khách hàng',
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
    'Bổ sung kiêm nhiệm tạm thời hỗ trợ cụm Quảng Yên'
  );
  const [execApprovalId, setExecApprovalId] = useState('');
  const [execRoleId, setExecRoleId] = useState<ActorRoleId>('ACT-02');
  const [execScopeType, setExecScopeType] = useState<'HUB' | 'CUSTOMER'>('HUB');
  const [execScopeId, setExecScopeId] = useState('HUB-QY');
  const [execEffectiveTo, setExecEffectiveTo] = useState('2027-06-30');
  const [execConcurrent, setExecConcurrent] = useState(true);

  // Temporary Access Exception modal
  const [excModalOpen, setExcModalOpen] = useState(false);
  const [excUserId, setExcUserId] = useState('usr-rec-01');
  const [excResource, setExcResource] = useState('support_cases');
  const [excObjectId, setExcObjectId] = useState('');
  const [excReason, setExcReason] = useState('Hỗ trợ phối hợp xử lý hồ sơ khẩn cấp');
  const [excExpiresAt, setExcExpiresAt] = useState('2027-12-31');

  // Export request modal
  const [expModalOpen, setExpModalOpen] = useState(false);
  const [expDataset, setExpDataset] = useState('Danh sách ứng viên theo cụm');
  const [expContainsPii, setExpContainsPii] = useState(true);
  const [expHubScope, setExpHubScope] = useState('HUB-DHP');
  const [expPurpose, setExpPurpose] = useState('Đối soát nhận việc với khách hàng');
  const [exportedPreview, setExportedPreview] = useState<{
    exportId: string;
    rows: unknown[];
  } | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const getRoleName = (roleId: string) =>
    roles.find((r) => r.roleId === roleId)?.roleNameVi ?? roleId;

  const formatScopeLabel = (scopeType: string, scopeId: string) => {
    if (scopeId === 'ALL') return 'Toàn hệ thống';
    if (scopeType === 'HUB') return `Cụm ${resolveHubName(scopeId, hubs)}`;
    return `${SCOPE_TYPE_LABELS[scopeType] ?? scopeType}: ${scopeId}`;
  };

  const pendingExports = exportRequests.filter(
    (e) => e.status === 'PENDING_ACT12' || e.status === 'PENDING'
  ).length;
  const rbacApprovals = useMemo(
    () => approvals.filter((a) => a.objectType === 'ROLE_ASSIGNMENT'),
    [approvals]
  );
  const approvedRbacList = useMemo(
    () => rbacApprovals.filter((a) => a.approvalStatus === 'APPROVED'),
    [rbacApprovals]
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
        reason: 'Trưởng dự án phê duyệt cấp quyền',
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
      const expiresIso = excExpiresAt.includes('T')
        ? excExpiresAt
        : `${excExpiresAt}T23:59:59Z`;
      const res = await manageAccessException('CREATE', {
        user_id: excUserId,
        resource: excResource,
        object_id: excObjectId.trim() || null,
        reason: excReason.trim(),
        expires_at: expiresIso,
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
          <p className="text-xs text-[#64748B]">
            {getRoleName(ra.roleId)} {ra.isConcurrent ? '· Kiêm nhiệm' : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'eff',
      header: 'Hiệu lực',
      render: (ra) => (
        <span className="text-xs tabular-nums text-[#475569] whitespace-nowrap">
          {formatVnDate(ra.effectiveFrom)} – {ra.effectiveTo ? formatVnDate(ra.effectiveTo) : 'Không hạn'}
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
            Thu hồi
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
          <p className="text-xs text-[#64748B]">
            {formatScopeLabel(sg.scopeType, sg.scopeId)}
            {sg.purpose ? ` · ${sg.purpose}` : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'eff',
      header: 'Hiệu lực',
      render: (sg) => (
        <span className="text-xs tabular-nums text-[#475569] whitespace-nowrap">
          {formatVnDate(sg.effectiveFrom)} – {sg.effectiveTo ? formatVnDate(sg.effectiveTo) : 'Không hạn'}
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
      header: 'Nhân sự được đề xuất',
      render: (ap) => (
        <div>
          <p className="font-semibold text-[#0F172A] text-xs">{resolveUserName(ap.objectId)}</p>
          <p className="text-xs text-[#64748B]">Người gửi: {resolveUserName(ap.requestedBy)}</p>
        </div>
      ),
    },
    {
      key: 'purpose',
      header: 'Lý do',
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
            Phê duyệt
          </Button>
        ) : ap.approvalStatus === 'APPROVED' ? (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setExecApprovalId(ap.approvalId);
              setReqUserId(ap.objectId);
            }}
          >
            Chọn cấp quyền
          </Button>
        ) : (
          <span className="text-xs text-[#94A3B8]">Chờ duyệt</span>
        ),
    },
  ];

  const accessPolicyColumns: DataTableColumn<AccessPolicy>[] = [
    {
      key: 'pol',
      header: 'Nhân sự & Mục được mở',
      render: (ap) => (
        <div>
          <p className="font-semibold text-[#0F172A]">
            {resolveUserName(ap.userId)} → {RESOURCE_LABELS[ap.resource] ?? ap.resource}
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
            Kết thúc ngay
          </Button>
        ) : (
          <span className="text-xs text-[#94A3B8]">—</span>
        ),
    },
  ];

  const humanUsers = useMemo(
    () => nevantaUsers.filter((u) => u.accountType === 'HUMAN'),
    [nevantaUsers]
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Phân quyền & Xuất dữ liệu"
        subtitle="Quản lý vai trò nhân sự, phạm vi khu vực, quyền truy cập tạm thời và phê duyệt xuất dữ liệu."
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Quyền đang hoạt động"
          value={roleAssignments.filter((r) => r.assignmentStatus === 'ACTIVE').length}
          unit="quyền"
          icon={<Shield className="w-4 h-4" />}
          variant="hero"
        />
        <KpiCard
          label="Phạm vi khu vực"
          value={scopeGrants.filter((s) => s.grantStatus === 'ACTIVE').length}
          unit="cấp phép"
          icon={<MapPin className="w-4 h-4" />}
          variant="neutral"
        />
        <KpiCard
          label="Quyền truy cập tạm"
          value={accessPolicies.filter((p) => p.policyStatus === 'ACTIVE').length}
          unit="đang mở"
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
              { id: 'lifecycle', label: 'Cấp & thu hồi quyền', count: roleAssignments.length },
              { id: 'exceptions', label: 'Quyền truy cập tạm thời', count: accessPolicies.length },
              { id: 'exports', label: 'Yêu cầu xuất dữ liệu', count: exportRequests.length },
              { id: 'matrix', label: 'Bảng phân quyền', count: RBAC_5DIM_MATRIX.length },
            ]}
            activeId={tab}
            onChange={(id) => setTab(id as typeof tab)}
          />
        </div>

        <CardBody>
          {tab === 'lifecycle' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-5 space-y-4">
                <Card>
                  <CardHeader
                    title="Bước 1: Đề xuất cấp quyền"
                    subtitle="Gửi yêu cầu để Trưởng dự án phê duyệt trước khi cấp"
                  />
                  <CardBody>
                    <form onSubmit={handleRequestRole} className="space-y-3">
                      <SelectInput
                        label="Nhân sự"
                        value={reqUserId}
                        onChange={(e) => setReqUserId(e.target.value)}
                        options={
                          humanUsers.length > 0
                            ? humanUsers.map((u) => ({
                                value: u.userId,
                                label: u.fullName,
                              }))
                            : [{ value: 'usr-hub-dhp', label: 'Điều phối Đông Hải Phòng' }]
                        }
                      />
                      <TextareaInput
                        label="Lý do cấp / kiêm nhiệm"
                        required
                        value={reqJustification}
                        onChange={(e) => setReqJustification(e.target.value)}
                      />
                      {canRequestRbac ? (
                        <Button type="submit" className="w-full" disabled={submitting}>
                          Gửi đề xuất phân quyền
                        </Button>
                      ) : (
                        <LockedButton
                          label="Gửi đề xuất phân quyền"
                          reason="Chỉ Quản trị hệ thống, Đầu mối vận hành hoặc Trưởng dự án được gửi đề xuất."
                        />
                      )}
                    </form>
                  </CardBody>
                </Card>

                <Card>
                  <CardHeader
                    title="Bước 2: Áp dụng quyền đã duyệt"
                    subtitle="Chọn đề xuất đã được Trưởng dự án duyệt để kích hoạt"
                  />
                  <CardBody>
                    <form onSubmit={handleExecuteRbac} className="space-y-3">
                      <SelectInput
                        label="Đề xuất đã duyệt"
                        value={execApprovalId}
                        onChange={(e) => setExecApprovalId(e.target.value)}
                        options={[
                          { value: '', label: 'Chọn đề xuất đã được duyệt...' },
                          ...approvedRbacList.map((ap) => ({
                            value: ap.approvalId,
                            label: `${resolveUserName(ap.objectId)} — ${ap.approvalPurpose}`,
                          })),
                        ]}
                      />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <SelectInput
                          label="Vai trò cấp"
                          value={execRoleId}
                          onChange={(e) => setExecRoleId(e.target.value as ActorRoleId)}
                          options={roles.map((r) => ({
                            value: r.roleId,
                            label: r.roleNameVi,
                          }))}
                        />
                        <SelectInput
                          label="Loại phạm vi"
                          value={execScopeType}
                          onChange={(e) => setExecScopeType(e.target.value as 'HUB' | 'CUSTOMER')}
                          options={[
                            { value: 'HUB', label: 'Theo cụm vận hành' },
                            { value: 'CUSTOMER', label: 'Theo khách hàng' },
                          ]}
                        />
                        <SelectInput
                          label="Khu vực áp dụng"
                          value={execScopeId}
                          onChange={(e) => setExecScopeId(e.target.value)}
                          options={[
                            { value: 'ALL', label: 'Toàn hệ thống' },
                            ...hubs.map((h) => ({ value: h.hubId, label: h.name })),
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
                        Quyền kiêm nhiệm tạm thời
                      </label>
                      {canExecuteRbac ? (
                        <Button type="submit" className="w-full" disabled={submitting}>
                          Kích hoạt quyền
                        </Button>
                      ) : (
                        <LockedButton
                          label="Kích hoạt quyền"
                          reason="Chỉ Quản trị hệ thống hoặc Trưởng dự án được kích hoạt quyền."
                        />
                      )}
                    </form>
                  </CardBody>
                </Card>
              </div>

              <div className="lg:col-span-7 space-y-4">
                <Card>
                  <CardHeader
                    title="Đề xuất chờ duyệt"
                    subtitle="Trưởng dự án duyệt trước khi kích hoạt quyền mới"
                    right={
                      canExecuteRbac && (
                        <Button
                          size="sm"
                          variant="secondary"
                          icon={<RefreshCw className="w-3.5 h-3.5" />}
                          onClick={handleExpireScan}
                          disabled={submitting}
                        >
                          Quét quyền hết hạn
                        </Button>
                      )
                    }
                  />
                  <CardBody className="p-0">
                    <DataTable
                      columns={approvalColumns}
                      data={rbacApprovals}
                      rowKey={(a) => a.approvalId}
                    />
                  </CardBody>
                </Card>

                <Card>
                  <CardHeader
                    title="Vai trò đang gán"
                    subtitle="Có thể thu hồi ngay lập tức khi nhân sự đổi vị trí"
                  />
                  <CardBody className="p-0">
                    <DataTable
                      columns={assignmentColumns}
                      data={roleAssignments}
                      rowKey={(r) => r.roleAssignmentId}
                    />
                  </CardBody>
                </Card>

                <Card>
                  <CardHeader
                    title="Phạm vi khu vực đang áp dụng"
                    subtitle="Giới hạn dữ liệu nhân sự được phép xem"
                  />
                  <CardBody className="p-0">
                    <DataTable
                      columns={scopeColumns}
                      data={scopeGrants}
                      rowKey={(s) => s.scopeGrantId}
                    />
                  </CardBody>
                </Card>
              </div>
            </div>
          )}

          {tab === 'exceptions' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-[#64748B]">
                  Trưởng dự án có thể mở quyền truy cập tạm thời cho nhân sự kèm lý do và ngày hết hạn.
                </p>
                {isAct12 && (
                  <Button
                    size="sm"
                    icon={<Plus className="w-4 h-4" />}
                    onClick={() => setExcModalOpen(true)}
                    disabled={submitting}
                  >
                    Mở quyền tạm thời
                  </Button>
                )}
              </div>

              <DataTable
                columns={accessPolicyColumns}
                data={accessPolicies}
                rowKey={(ap) => ap.accessPolicyId}
              />
            </div>
          )}

          {tab === 'exports' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-[#64748B]">
                  File xuất chứa thông tin cá nhân cần Trưởng dự án duyệt và luôn được giới hạn theo khu vực phụ trách.
                </p>
                {canRequestExport && (
                  <Button
                    size="sm"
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
                        <p className="text-[13px] font-semibold text-[#0F172A]">{ex.dataset}</p>
                        <p className="text-xs text-[#64748B] mt-0.5 tabular-nums">
                          Người đề nghị: {resolveUserName(ex.requestedBy)} ·{' '}
                          {formatVnDate(ex.requestedAt)}
                        </p>
                      </div>
                      <L3StatusPill status={ex.status} />
                    </div>

                    <p className="text-xs text-[#475569]">Mục đích: {ex.purpose}</p>
                    <p className="text-xs text-[#64748B]">
                      Khu vực:{' '}
                      {(ex.hubScope ?? [])
                        .map((h) => (h === 'ALL' ? 'Toàn hệ thống' : resolveHubName(h, hubs)))
                        .join(', ') || 'Theo phạm vi tài khoản'}
                      {ex.rowCount != null ? ` · ${ex.rowCount} dòng` : ''}
                    </p>

                    <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                      <StatusPill
                        label={ex.containsPii ? 'Có thông tin cá nhân' : 'Dữ liệu tổng hợp'}
                        tone={ex.containsPii ? 'danger' : 'success'}
                      />
                      {ex.approvedBy && (
                        <span className="text-[11px] text-[#64748B]">
                          Người duyệt: {resolveUserName(ex.approvedBy)}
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
                              Phê duyệt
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
                            reason="Chỉ Trưởng dự án được duyệt xuất dữ liệu cá nhân."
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
                          Xuất dữ liệu
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {exportedPreview && (
                <Card>
                  <CardHeader
                    title="Kết quả xuất dữ liệu"
                    subtitle={`Đã xuất ${exportedPreview.rows.length} dòng (thông tin nhạy cảm đã được che)`}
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
                    <th className="px-4 py-3">Nhóm nghiệp vụ</th>
                    <th className="px-4 py-3">Quyền thao tác</th>
                    <th className="px-4 py-3">Khu vực</th>
                    <th className="px-4 py-3 text-center">Bảo mật 2 lớp</th>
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
                        <td className="px-4 py-3 font-semibold text-[#0F172A] whitespace-nowrap">
                          {row.roleName}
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

      {/* Access Exception Modal */}
      <Modal
        open={excModalOpen}
        onClose={() => setExcModalOpen(false)}
        title="Mở quyền truy cập tạm thời"
        subtitle="Cấp quyền xem bổ sung trong thời gian ngắn cho nhân sự khi cần phối hợp."
        footer={
          <>
            <Button variant="secondary" onClick={() => setExcModalOpen(false)}>
              Hủy
            </Button>
            <Button onClick={handleCreateException} disabled={submitting}>
              {submitting ? 'Đang lưu...' : 'Xác nhận mở quyền'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateException} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <SelectInput
              label="Nhân sự"
              value={excUserId}
              onChange={(e) => setExcUserId(e.target.value)}
              options={
                humanUsers.length > 0
                  ? humanUsers.map((u) => ({ value: u.userId, label: u.fullName }))
                  : [{ value: 'usr-rec-01', label: 'Chuyên viên tuyển dụng' }]
              }
            />
            <SelectInput
              label="Mục dữ liệu được mở"
              value={excResource}
              onChange={(e) => setExcResource(e.target.value)}
              options={[
                { value: 'support_cases', label: 'Hồ sơ hỗ trợ' },
                { value: 'evidences', label: 'Chứng từ hỗ trợ' },
                { value: 'SUPPORT_ONLY', label: 'Toàn bộ mục hỗ trợ' },
              ]}
            />
            <TextInput
              label="Mã hồ sơ cụ thể (không bắt buộc)"
              value={excObjectId}
              onChange={(e) => setExcObjectId(e.target.value)}
              placeholder="Để trống nếu mở toàn mục"
            />
            <TextInput
              label="Hết hạn vào ngày"
              type="date"
              value={excExpiresAt.slice(0, 10)}
              onChange={(e) => setExcExpiresAt(e.target.value)}
            />
          </div>
          <TextareaInput
            label="Lý do mở quyền tạm"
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
        title="Tạo yêu cầu xuất dữ liệu"
        subtitle="Nếu dữ liệu có thông tin cá nhân, yêu cầu sẽ được gửi Trưởng dự án phê duyệt."
        footer={
          <>
            <Button variant="secondary" onClick={() => setExpModalOpen(false)}>
              Hủy
            </Button>
            <Button onClick={handleCreateExportRequest} disabled={submitting}>
              {submitting ? 'Đang gửi...' : 'Gửi yêu cầu'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateExportRequest} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <TextInput
              label="Tên danh sách cần xuất"
              required
              value={expDataset}
              onChange={(e) => setExpDataset(e.target.value)}
            />
            <SelectInput
              label="Khu vực dữ liệu"
              value={expHubScope}
              onChange={(e) => setExpHubScope(e.target.value)}
              options={[
                ...hubs.map((h) => ({ value: h.hubId, label: h.name })),
                { value: 'ALL', label: 'Toàn hệ thống' },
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
            Có chứa thông tin cá nhân (cần Trưởng dự án duyệt)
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
