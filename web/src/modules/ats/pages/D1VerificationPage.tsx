import React, { useState, useMemo } from 'react';
import { XCircle, FileCheck, ShieldCheck, Layers } from 'lucide-react';
import { useNevantaStore } from '../../../store/useNevantaStore';
import { PageHeader } from '../../../components/layout';
import { resolveUserName } from '../../../utils/displayNames';
import type { OnBehalfOfMeta } from '../../../types/domain';
import {
  Card,
  CardHeader,
  CardBody,
  DataTable,
  L3StatusPill,
  Callout,
  Button,
  LockedButton,
  TextInput,
  SelectInput,
  TextareaInput,
  ReadOnlyField,
  EvidenceDropzone,
  Modal,
  HighlightMetricBar,
  ToastBanner,
  type ToastMessage,
} from '../../../components/ui';

const TERMINAL_BLOCKED = ['REJECTED', 'WITHDRAWN', 'OFFER_EXPIRED', 'NO_SHOW', 'MERGED'];

const INTAKE_CHANNEL_LABELS: Record<OnBehalfOfMeta['intakeChannel'], string> = {
  paper_timesheet: 'Bảng chấm công giấy có ký xác nhận',
  email: 'Email xác nhận từ HR Nhà máy',
  zalo: 'Zalo nhóm vận hành nhà máy',
  phone: 'Gọi điện xác nhận',
  onsite_direct: 'Điểm danh trực tiếp tại cổng nhà máy',
  web_portal: 'Cổng tuyển dụng trực tuyến',
};

const formatDateVn = (iso?: string): string => {
  if (!iso) return '—';
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
};

export const D1VerificationPage: React.FC = () => {
  const {
    currentRole,
    applications,
    persons,
    customers,
    customerContacts,
    evidences,
    d1Proposals,
    hubs,
    isHubVisible,
    createD1Proposal,
    decideD1Proposal,
  } = useNevantaStore();

  const [mode, setMode] = useState<'single' | 'batch'>('single');
  const [selectedAppId, setSelectedAppId] = useState<string>('');
  const [selectedBatchAppIds, setSelectedBatchAppIds] = useState<string[]>([]);
  const [proposedD1Date, setProposedD1Date] = useState(() => new Date().toISOString().slice(0, 10));
  const [shift, setShift] = useState('Ca ngày');
  const [batchCode, setBatchCode] = useState('');
  const [onBehalfOf, setOnBehalfOf] = useState('');
  const [intakeChannel, setIntakeChannel] =
    useState<OnBehalfOfMeta['intakeChannel']>('paper_timesheet');
  const [evidenceFile, setEvidenceFile] = useState<string>('');
  const [createIdemKey, setCreateIdemKey] = useState('');

  const [selectedProposalId, setSelectedProposalId] = useState<string>('');
  const [overrideD1Date, setOverrideD1Date] = useState('');
  const [decideIdemKey, setDecideIdemKey] = useState('');
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const personMap = useMemo(() => Object.fromEntries(persons.map((p) => [p.personId, p])), [persons]);
  const customerMap = useMemo(
    () => Object.fromEntries(customers.map((c) => [c.customerId, c])),
    [customers]
  );
  const hubMap = useMemo(() => Object.fromEntries(hubs.map((h) => [h.hubId, h.name])), [hubs]);

  const eligibleApps = useMemo(
    () =>
      applications.filter(
        (a) =>
          isHubVisible(a.hubId) &&
          !TERMINAL_BLOCKED.includes(a.applicationStatus) &&
          a.applicationStatus !== 'D1_CONFIRMED'
      ),
    [applications, isHubVisible]
  );

  const effectiveApp =
    eligibleApps.find((a) => a.applicationId === selectedAppId) ?? null;
  const effectiveAppId = effectiveApp?.applicationId ?? '';

  // Active customer contacts with canConfirmD1 = true (strictly scoped to selected application's customer)
  const validContacts = useMemo(() => {
    if (!effectiveApp) return [];
    return customerContacts.filter(
      (cc) => cc.canConfirmD1 && cc.active && cc.customerId === effectiveApp.customerId
    );
  }, [customerContacts, effectiveApp]);

  const effectiveOnBehalfOf =
    validContacts.find((cc) => cc.contactId === onBehalfOf || cc.fullName === onBehalfOf)
      ?.contactId ?? '';

  const effectiveEvidenceId = evidenceFile;

  const visibleProposals = useMemo(
    () => d1Proposals.filter((p) => isHubVisible(p.hubId)),
    [d1Proposals, isHubVisible]
  );

  const selectedProposal =
    visibleProposals.find((p) => p.proposalId === selectedProposalId) ??
    visibleProposals[0] ??
    null;

  const isSameMaker = selectedProposal
    ? selectedProposal.onBehalfOfMeta.recordedBy === currentRole.userId
    : false;
  const canCheckRole = currentRole.roleId === 'ACT-02' || currentRole.roleId === 'ACT-12';
  const canProposeRole = ['ACT-05', 'ACT-02', 'ACT-12'].includes(currentRole.roleId);

  const handleCreateProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveAppId) {
      setToast({
        ok: false,
        text: 'Không có ứng viên đủ điều kiện ghi nhận ngày đi làm trong khu vực này.',
      });
      return;
    }
    if (!effectiveOnBehalfOf) {
      setToast({
        ok: false,
        text: 'Chưa có đầu mối khách hàng hợp lệ có quyền xác nhận D1 (can_confirm_d1).',
      });
      return;
    }
    if (!effectiveEvidenceId) {
      setToast({
        ok: false,
        text: 'Vui lòng chọn bằng chứng D1 hợp lệ trước khi gửi đề xuất.',
      });
      return;
    }
    setBusy(true);
    try {
      if (mode === 'batch') {
        const targetIds =
          selectedBatchAppIds.length > 0 ? selectedBatchAppIds : [effectiveAppId];
        let okCount = 0;
        const failedIds: string[] = [];
        let lastProposalId = '';
        for (const appId of targetIds) {
          const idem =
            createIdemKey.trim()
              ? `${createIdemKey.trim()}-${appId}`
              : typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
                ? `d1-batch-${crypto.randomUUID()}`
                : undefined;
          const res = await createD1Proposal({
            applicationId: appId,
            proposedD1Date,
            batchCode: batchCode.trim() || undefined,
            shift,
            idempotencyKey: idem,
            onBehalfOfMeta: {
              recordedBy: currentRole.userId,
              onBehalfOf: effectiveOnBehalfOf,
              intakeChannel,
              evidenceId: effectiveEvidenceId,
            },
          });
          if (res.ok) {
            okCount += 1;
            if (res.data?.proposalId) lastProposalId = res.data.proposalId;
          } else {
            failedIds.push(appId);
          }
        }
        setToast({
          ok: failedIds.length === 0,
          text:
            failedIds.length === 0
              ? `Đã gửi thành công ${okCount}/${targetIds.length} đề nghị D1 trong lô ${batchCode.trim() || 'không mã'}.`
              : `Gửi theo lô hoàn tất: ${okCount} thành công, ${failedIds.length} thất bại (${failedIds.join(', ')}).`,
        });
        if (lastProposalId) setSelectedProposalId(lastProposalId);
        if (failedIds.length === 0) setSelectedBatchAppIds([]);
        return;
      }

      const res = await createD1Proposal({
        applicationId: effectiveAppId,
        proposedD1Date,
        batchCode: undefined,
        shift,
        idempotencyKey: createIdemKey.trim() || undefined,
        onBehalfOfMeta: {
          recordedBy: currentRole.userId,
          onBehalfOf: effectiveOnBehalfOf,
          intakeChannel,
          evidenceId: effectiveEvidenceId,
        },
      });
      setToast({ ok: res.ok, text: res.message });
      if (res.ok && res.data?.proposalId) {
        setSelectedProposalId(res.data.proposalId);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleApprove = async () => {
    if (!selectedProposal) return;
    setBusy(true);
    try {
      const res = await decideD1Proposal({
        proposalId: selectedProposal.proposalId,
        decision: 'APPROVED',
        overrideD1Date: overrideD1Date.trim() || undefined,
        idempotencyKey: decideIdemKey.trim() || undefined,
      });
      setToast({ ok: res.ok, text: res.message });
      if (res.ok) setOverrideD1Date('');
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProposal || !rejectReason.trim()) return;
    setBusy(true);
    try {
      const res = await decideD1Proposal({
        proposalId: selectedProposal.proposalId,
        decision: 'REJECTED',
        reason: rejectReason.trim(),
      });
      setToast({ ok: res.ok, text: res.message });
      if (res.ok) {
        setRejectOpen(false);
        setRejectReason('');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Xác nhận Ngày đi làm D1 (UC-09)"
        subtitle="Onsite/Điều phối lập đề nghị D1 theo ủy quyền khách hàng (A01-5) và kiểm tra chéo Maker-Checker tạo Placement + lịch Dx."
        badge={{
          label: `${visibleProposals.filter((p) => p.proposalStatus === 'PENDING_CHECK').length} đề nghị chờ duyệt`,
          tone: 'warning',
        }}
      />

      {/* 7:5 Split: Left Proposal Form | Right Checker Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left 7-col: Onsite Proposal Form */}
        <Card className="lg:col-span-7 min-w-0">
          <CardHeader
            title="Ghi nhận Ngày đầu đi làm (D1)"
            subtitle="Bắt buộc đủ 4 trường truy vết on_behalf_of và chứng từ xác nhận từ nhà máy."
            right={
              <div className="inline-flex rounded-lg bg-[#F1F5F9] p-0.5 border border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => setMode('single')}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors duration-200 cursor-pointer ${
                    mode === 'single' ? 'bg-white text-[#1D5CE5] shadow-sm' : 'text-[#64748B]'
                  }`}
                >
                  Đơn lẻ
                </button>
                <button
                  type="button"
                  onClick={() => setMode('batch')}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors duration-200 cursor-pointer inline-flex items-center gap-1 ${
                    mode === 'batch' ? 'bg-white text-[#1D5CE5] shadow-sm' : 'text-[#64748B]'
                  }`}
                >
                  <Layers className="w-3 h-3" />
                  Theo lô
                </button>
              </div>
            }
          />
          <CardBody>
            <form onSubmit={(e) => void handleCreateProposal(e)} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <SelectInput
                  label="Ứng viên đủ điều kiện D1"
                  required
                  value={effectiveAppId}
                  onChange={(e) => setSelectedAppId(e.target.value)}
                  options={
                    eligibleApps.length > 0
                      ? eligibleApps.map((a) => {
                          const p = personMap[a.personId];
                          return {
                            value: a.applicationId,
                            label: `${p?.fullName ?? a.personId} (${a.applicationId})`,
                          };
                        })
                      : [{ value: '', label: 'Không có ứng viên chờ xác nhận' }]
                  }
                />
                <TextInput
                  label="Ngày bắt đầu đi làm (D1)"
                  type="date"
                  required
                  value={proposedD1Date}
                  onChange={(e) => setProposedD1Date(e.target.value)}
                />
                <TextInput
                  label="Ca làm việc"
                  value={shift}
                  onChange={(e) => setShift(e.target.value)}
                />
              </div>

              {mode === 'batch' && (
                <div className="space-y-3">
                  <TextInput
                    label="Mã lô nhập liệu"
                    required
                    value={batchCode}
                    onChange={(e) => setBatchCode(e.target.value)}
                    placeholder="VD: BATCH-DHP-20261224"
                    className="font-mono text-xs"
                  />
                  {eligibleApps.length > 0 && (
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-700">
                          Chọn ứng viên cùng lô ({selectedBatchAppIds.length}/{eligibleApps.length})
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedBatchAppIds(
                              selectedBatchAppIds.length === eligibleApps.length
                                ? []
                                : eligibleApps.map((a) => a.applicationId)
                            )
                          }
                          className="text-xs font-medium text-[#1D5CE5] hover:underline"
                        >
                          {selectedBatchAppIds.length === eligibleApps.length
                            ? 'Bỏ chọn tất cả'
                            : 'Chọn tất cả'}
                        </button>
                      </div>
                      <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                        {eligibleApps.map((a) => {
                          const p = personMap[a.personId];
                          const checked = selectedBatchAppIds.includes(a.applicationId);
                          return (
                            <label
                              key={a.applicationId}
                              className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer"
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setSelectedBatchAppIds((prev) => [...prev, a.applicationId]);
                                    if (!selectedAppId) setSelectedAppId(a.applicationId);
                                  } else {
                                    setSelectedBatchAppIds((prev) =>
                                      prev.filter((id) => id !== a.applicationId)
                                    );
                                  }
                                }}
                                className="rounded border-slate-300"
                              />
                              <span>
                                {p?.fullName ?? a.personId}{' '}
                                <span className="text-slate-400 font-mono">
                                  ({a.applicationId})
                                </span>
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Mandatory 4-Field Confirmation Block (A01-5) */}
              <div className="rounded-lg border border-[#D6E4FF] bg-[#EEF4FF]/40 p-4 space-y-3">
                <p className="text-xs font-bold text-[#1646B8]">
                  THÔNG TIN XÁC NHẬN TỪ NHÀ MÁY — A01-5 (BẮT BUỘC)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <ReadOnlyField label="1. Người ghi nhận (recorded_by)" value={currentRole.userName} />
                  <SelectInput
                    label="2. Đại diện KH xác nhận (on_behalf_of)"
                    required
                    value={effectiveOnBehalfOf}
                    onChange={(e) => setOnBehalfOf(e.target.value)}
                    options={
                      validContacts.length > 0
                        ? validContacts.map((cc) => ({
                            value: cc.contactId,
                            label: `${cc.fullName} — ${cc.title} (${customerMap[cc.customerId]?.code ?? cc.customerId})`,
                          }))
                        : [{ value: '', label: 'Chưa có đầu mối can_confirm_d1' }]
                    }
                  />
                  <SelectInput
                    label="3. Hình thức nhận xác nhận (intake_channel)"
                    required
                    value={intakeChannel}
                    onChange={(e) =>
                      setIntakeChannel(e.target.value as OnBehalfOfMeta['intakeChannel'])
                    }
                    options={[
                      { value: 'paper_timesheet', label: 'Bảng chấm công giấy có ký xác nhận' },
                      { value: 'email', label: 'Email xác nhận từ HR Nhà máy' },
                      { value: 'zalo', label: 'Zalo nhóm vận hành nhà máy' },
                      { value: 'phone', label: 'Gọi điện xác nhận' },
                      { value: 'onsite_direct', label: 'Điểm danh trực tiếp tại cổng nhà máy' },
                    ]}
                  />
                  <TextInput
                    label="4. Mã / Tệp chứng từ (evidence_id)"
                    required
                    value={effectiveEvidenceId}
                    onChange={(e) => setEvidenceFile(e.target.value)}
                    className="font-mono text-xs"
                  />
                </div>
                <EvidenceDropzone
                  fileName={effectiveEvidenceId}
                  onSelectMock={() =>
                    setEvidenceFile(`EVD-D1-${proposedD1Date.replace(/-/g, '')}-SIGNED.pdf`)
                  }
                />
              </div>

              <TextInput
                label="Khóa chống trùng lập đề nghị (idempotency_key — tùy chọn)"
                value={createIdemKey}
                onChange={(e) => setCreateIdemKey(e.target.value)}
                placeholder="d1-prop-unique-key"
                className="font-mono text-xs"
              />

              {currentRole.readOnly ? (
                <LockedButton
                  label="Ghi nhận bị khóa"
                  reason="Tài khoản hiện tại chỉ có quyền xem."
                />
              ) : !canProposeRole ? (
                <LockedButton
                  label="Chỉ ACT-05, ACT-02 hoặc ACT-12 được lập đề nghị D1"
                  reason="Vai trò hiện tại không có quyền lập đề nghị xác nhận ngày đi làm."
                />
              ) : (
                <Button
                  type="submit"
                  variant="primary"
                  disabled={busy}
                  className="w-full"
                  icon={<FileCheck className="w-4 h-4" />}
                >
                  {busy ? 'Đang gửi đề nghị...' : 'Gửi đề nghị kiểm tra chéo'}
                </Button>
              )}
            </form>
          </CardBody>
        </Card>

        {/* Right 5-col: Checker Inspector */}
        <Card className="lg:col-span-5 min-w-0">
          <CardHeader
            title="Kiểm tra chéo & Phê duyệt (Maker-Checker)"
            subtitle="Người phê duyệt (checked_by) phải khác người ghi nhận (recorded_by)."
            right={selectedProposal && <L3StatusPill status={selectedProposal.proposalStatus} />}
          />
          <CardBody className="space-y-4">
            {selectedProposal ? (
              <>
                <HighlightMetricBar
                  label={personMap[selectedProposal.personId]?.fullName ?? selectedProposal.personId}
                  value={formatDateVn(selectedProposal.proposedD1Date)}
                  sublabel={`${customerMap[selectedProposal.customerId]?.name ?? 'Khách hàng'} · ${hubMap[selectedProposal.hubId] ?? selectedProposal.hubId}`}
                />

                <div className="space-y-2 text-xs rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                  <div className="flex flex-wrap justify-between gap-x-2 gap-y-0.5">
                    <span className="text-[#64748B]">Người ghi nhận:</span>
                    <span className="font-semibold text-[#0F172A]">
                      {resolveUserName(selectedProposal.onBehalfOfMeta.recordedBy)}
                    </span>
                  </div>
                  <div className="flex flex-wrap justify-between gap-x-2 gap-y-0.5">
                    <span className="text-[#64748B]">Người duyệt hiện tại:</span>
                    <span className="font-semibold text-[#1D5CE5]">{currentRole.userName}</span>
                  </div>
                  <div className="flex flex-wrap justify-between gap-x-2 gap-y-0.5">
                    <span className="text-[#64748B]">Đại diện khách hàng:</span>
                    <span className="font-medium text-[#0F172A]">
                      {customerContacts.find(
                        (cc) =>
                          cc.contactId === selectedProposal.onBehalfOfMeta.onBehalfOf ||
                          cc.contactId === selectedProposal.customerContactId
                      )?.fullName ?? selectedProposal.onBehalfOfMeta.onBehalfOf}
                    </span>
                  </div>
                  <div className="flex flex-wrap justify-between gap-x-2 gap-y-0.5">
                    <span className="text-[#64748B]">Hình thức & Chứng từ:</span>
                    <span className="text-[#0F172A] break-all">
                      {INTAKE_CHANNEL_LABELS[selectedProposal.onBehalfOfMeta.intakeChannel] ??
                        selectedProposal.onBehalfOfMeta.intakeChannel}{' '}
                      ·{' '}
                      <span className="font-mono font-medium">
                        {selectedProposal.onBehalfOfMeta.evidenceId ?? 'Chưa có'}
                      </span>
                    </span>
                  </div>
                  {selectedProposal.batchCode && (
                    <div className="flex flex-wrap justify-between gap-x-2 gap-y-0.5">
                      <span className="text-[#64748B]">Mã lô:</span>
                      <span className="font-mono text-[#1D5CE5] break-all">
                        {selectedProposal.batchCode}
                      </span>
                    </div>
                  )}
                </div>

                {selectedProposal.proposalStatus === 'PENDING_CHECK' ? (
                  currentRole.readOnly ? (
                    <LockedButton
                      label="Phê duyệt bị khóa"
                      reason="Tài khoản hiện tại chỉ có quyền xem."
                    />
                  ) : isSameMaker ? (
                    <LockedButton
                      label="Không thể tự duyệt đề nghị của mình"
                      reason="Người lập và người duyệt phải khác nhau. Hãy chuyển sang Điều phối Hub (ACT-02) hoặc Trưởng dự án (ACT-12) để kiểm tra chéo."
                    />
                  ) : !canCheckRole ? (
                    <LockedButton
                      label="Chỉ Điều phối Hub hoặc Trưởng dự án được duyệt"
                      reason="Vai trò hiện tại không có quyền kiểm tra chéo xác nhận nhận việc."
                    />
                  ) : (
                    <div className="space-y-3">
                      <Callout tone="success" title="Đủ điều kiện kiểm tra chéo">
                        Người duyệt khác người ghi nhận. Khi phê duyệt, hệ thống tự tạo{' '}
                        <code>placement</code> và lịch mốc D7/D30/D60/D90 (idempotent).
                      </Callout>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <TextInput
                          label="Điều chỉnh ngày D1 (chỉ ACT-12)"
                          type="date"
                          value={overrideD1Date}
                          onChange={(e) => setOverrideD1Date(e.target.value)}
                          disabled={currentRole.roleId !== 'ACT-12'}
                        />
                        <TextInput
                          label="Idempotency Key duyệt (tùy chọn)"
                          value={decideIdemKey}
                          onChange={(e) => setDecideIdemKey(e.target.value)}
                          placeholder={`d1-${selectedProposal.proposalId}`}
                          className="font-mono text-xs"
                        />
                      </div>

                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                        <Button
                          variant="primary"
                          className="flex-1"
                          disabled={busy}
                          icon={<ShieldCheck className="w-4 h-4" />}
                          onClick={() => void handleApprove()}
                        >
                          {busy ? 'Đang duyệt...' : 'Duyệt D1 & Sinh lịch Dx'}
                        </Button>
                        <Button
                          variant="danger"
                          disabled={busy}
                          icon={<XCircle className="w-4 h-4" />}
                          onClick={() => setRejectOpen(true)}
                        >
                          Từ chối
                        </Button>
                      </div>
                    </div>
                  )
                ) : selectedProposal.proposalStatus === 'APPROVED' ||
                  selectedProposal.proposalStatus === 'CONFIRMED' ? (
                  <Callout tone="success" title="Đã duyệt ngày đầu đi làm">
                    Đã kiểm tra chéo bởi{' '}
                    <strong>{resolveUserName(selectedProposal.checkedBy)}</strong>. Hồ sơ đã được
                    chốt nhận việc và sinh lịch mốc D7/D30/D60/D90.
                  </Callout>
                ) : (
                  <Callout tone="danger" title="Đề nghị đã bị từ chối">
                    {selectedProposal.rejectReason ?? 'Đề nghị chưa được duyệt.'}
                  </Callout>
                )}
              </>
            ) : (
              <p className="text-xs text-[#64748B] text-center py-8">
                Chọn một đề nghị trong bảng bên dưới để kiểm tra và phê duyệt.
              </p>
            )}
          </CardBody>
        </Card>
      </div>

      {/* Bottom Table: Proposals Queue */}
      <DataTable
        data={visibleProposals}
        rowKey={(p) => p.proposalId}
        selectedKey={selectedProposal?.proposalId}
        onSelectRow={(p) => setSelectedProposalId(p.proposalId)}
        sourceFooter="Danh sách đề nghị xác nhận ngày đầu đi làm"
        columns={[
          {
            key: 'person',
            header: 'Ứng viên & Khách hàng',
            render: (p) => (
              <div>
                <p className="font-semibold text-[#0F172A]">
                  {personMap[p.personId]?.fullName ?? p.personId}
                </p>
                <p className="text-xs text-[#64748B]">
                  {customerMap[p.customerId]?.name ?? p.customerId} ·{' '}
                  {hubMap[p.hubId] ?? p.hubId}
                </p>
              </div>
            ),
          },
          {
            key: 'mode',
            header: 'Hình thức',
            render: (p) => (
              <div>
                <p className="font-medium text-[#0F172A]">
                  {p.batchCode ? 'Nhập theo lô' : 'Đơn lẻ'}
                </p>
                {p.batchCode && (
                  <p className="text-xs text-[#64748B] font-mono">{p.batchCode}</p>
                )}
              </div>
            ),
          },
          {
            key: 'date',
            header: 'Ngày đi làm',
            render: (p) => (
              <span className="font-semibold tabular-nums">{formatDateVn(p.proposedD1Date)}</span>
            ),
          },
          {
            key: 'maker',
            header: 'Người lập → Người duyệt',
            render: (p) => (
              <div className="text-xs text-[#475569]">
                <p>{resolveUserName(p.onBehalfOfMeta.recordedBy)}</p>
                <p className="text-[#1D5CE5]">
                  → {p.checkedBy ? resolveUserName(p.checkedBy) : 'Chờ kiểm tra chéo'}
                </p>
              </div>
            ),
          },
          {
            key: 'status',
            header: 'Trạng thái',
            render: (p) => <L3StatusPill status={p.proposalStatus} />,
          },
        ]}
      />

      {/* Reject Modal */}
      <Modal
        open={rejectOpen}
        onClose={() => setRejectOpen(false)}
        title={`Từ chối đề nghị — ${personMap[selectedProposal?.personId ?? '']?.fullName ?? 'Ứng viên'}`}
        subtitle="Vui lòng nhập lý do từ chối để lưu lịch sử xử lý."
        footer={
          <>
            <Button variant="secondary" disabled={busy} onClick={() => setRejectOpen(false)}>
              Hủy
            </Button>
            <Button variant="danger" disabled={busy} onClick={(e) => void handleReject(e)}>
              {busy ? 'Đang từ chối...' : 'Xác nhận từ chối'}
            </Button>
          </>
        }
      >
        <form onSubmit={(e) => void handleReject(e)} className="space-y-3">
          <TextareaInput
            label="Lý do từ chối"
            required
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Ví dụ: Thiếu chữ ký xác nhận của đầu mối khách hàng trên bảng chấm công..."
          />
        </form>
      </Modal>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default D1VerificationPage;
