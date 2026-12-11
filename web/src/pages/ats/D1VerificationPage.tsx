import React, { useState, useMemo } from 'react';
import { XCircle, FileCheck, ShieldCheck, Layers } from 'lucide-react';
import { useNevantaStore } from '../../store/useNevantaStore';
import { PageHeader } from '../../components/layout';
import { resolveUserName } from '../../utils/displayNames';
import type { OnBehalfOfMeta } from '../../types/domain';
import {
  Card,
  CardHeader,
  CardBody,
  DataTable,
  L3StatusPill,
  StatusPill,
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
} from '../../components/ui';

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
    d1Proposals,
    hubs,
    isHubVisible,
    createD1Proposal,
    approveD1Proposal,
    rejectD1Proposal,
  } = useNevantaStore();

  const [mode, setMode] = useState<'single' | 'batch'>('single');
  const [selectedAppId, setSelectedAppId] = useState<string>('');
  const [proposedD1Date, setProposedD1Date] = useState('2027-04-02');
  const [batchCode, setBatchCode] = useState('BATCH-DHP-20270402');
  const [onBehalfOf, setOnBehalfOf] = useState(customerContacts[0]?.fullName ?? '');
  const [intakeChannel, setIntakeChannel] =
    useState<OnBehalfOfMeta['intakeChannel']>('paper_timesheet');
  const [evidenceFile, setEvidenceFile] = useState<string>('EVD-D1-CHAMCONG-20270402.pdf');

  const [selectedProposalId, setSelectedProposalId] = useState<string>(
    d1Proposals[0]?.proposalId ?? ''
  );
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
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

  const effectiveAppId =
    eligibleApps.find((a) => a.applicationId === selectedAppId)?.applicationId ??
    eligibleApps[0]?.applicationId ??
    '';

  const visibleProposals = useMemo(
    () => d1Proposals.filter((p) => isHubVisible(p.hubId)),
    [d1Proposals, isHubVisible]
  );

  const selectedProposal =
    visibleProposals.find((p) => p.proposalId === selectedProposalId) ?? visibleProposals[0] ?? null;

  const isSameMaker = selectedProposal
    ? selectedProposal.onBehalfOfMeta.recordedBy === currentRole.userId
    : false;
  const canCheckRole = currentRole.roleId === 'ACT-02' || currentRole.roleId === 'ACT-12';

  const handleCreateProposal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveAppId) {
      setToast({ ok: false, text: 'Không có ứng viên đủ điều kiện ghi nhận ngày đi làm trong khu vực này.' });
      return;
    }
    const res = createD1Proposal({
      applicationId: effectiveAppId,
      proposedD1Date,
      batchCode: mode === 'batch' ? batchCode : undefined,
      onBehalfOfMeta: {
        recordedBy: currentRole.userId,
        onBehalfOf,
        intakeChannel,
        evidenceId: evidenceFile,
      },
    });
    setToast({ ok: res.ok, text: res.message });
    if (res.ok && res.data) {
      setSelectedProposalId(res.data.proposalId);
    }
  };

  const handleApprove = () => {
    if (!selectedProposal) return;
    const res = approveD1Proposal(selectedProposal.proposalId);
    setToast({ ok: res.ok, text: res.message });
  };

  const handleReject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProposal || !rejectReason.trim()) return;
    const res = rejectD1Proposal(selectedProposal.proposalId, rejectReason.trim());
    setToast({ ok: res.ok, text: res.message });
    if (res.ok) {
      setRejectOpen(false);
      setRejectReason('');
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Xác nhận Ngày đi làm"
        subtitle="Nhân sự tại nhà máy ghi nhận ngày đầu ứng viên đi làm và chuyển Điều phối khu vực kiểm tra chéo."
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
            title="Ghi nhận Ngày đầu đi làm"
            subtitle="Điền thông tin ứng viên nhận việc và đính kèm chứng từ xác nhận từ nhà máy."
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
            <form onSubmit={handleCreateProposal} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <SelectInput
                  label="Ứng viên đủ điều kiện nhận việc"
                  required
                  value={effectiveAppId}
                  onChange={(e) => setSelectedAppId(e.target.value)}
                  options={
                    eligibleApps.length > 0
                      ? eligibleApps.map((a) => {
                          const p = personMap[a.personId];
                          return {
                            value: a.applicationId,
                            label: p?.fullName ?? 'Ứng viên',
                          };
                        })
                      : [{ value: '', label: 'Không có ứng viên chờ xác nhận' }]
                  }
                />
                <TextInput
                  label="Ngày bắt đầu đi làm"
                  type="date"
                  required
                  value={proposedD1Date}
                  onChange={(e) => setProposedD1Date(e.target.value)}
                />
              </div>

              {mode === 'batch' && (
                <TextInput
                  label="Mã lô nhập liệu"
                  required
                  value={batchCode}
                  onChange={(e) => setBatchCode(e.target.value)}
                  className="font-mono text-xs"
                />
              )}

              {/* Mandatory 4-Field Confirmation Block */}
              <div className="rounded-lg border border-[#D6E4FF] bg-[#EEF4FF]/40 p-4 space-y-3">
                <p className="text-xs font-bold text-[#1646B8]">
                  THÔNG TIN XÁC NHẬN TỪ NHÀ MÁY (BẮT BUỘC)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <ReadOnlyField
                    label="1. Người ghi nhận"
                    value={currentRole.userName}
                  />
                  <SelectInput
                    label="2. Đại diện khách hàng xác nhận"
                    required
                    value={onBehalfOf}
                    onChange={(e) => setOnBehalfOf(e.target.value)}
                    options={customerContacts
                      .filter((cc) => cc.canConfirmD1 && cc.active)
                      .map((cc) => ({
                        value: cc.fullName,
                        label: `${cc.fullName} (${cc.title})`,
                      }))}
                  />
                  <SelectInput
                    label="3. Hình thức nhận xác nhận"
                    required
                    value={intakeChannel}
                    onChange={(e) =>
                      setIntakeChannel(e.target.value as OnBehalfOfMeta['intakeChannel'])
                    }
                    options={[
                      { value: 'paper_timesheet', label: 'Bảng chấm công giấy có ký xác nhận' },
                      { value: 'email', label: 'Email xác nhận từ HR Nhà máy' },
                      { value: 'zalo', label: 'Zalo nhóm vận hành nhà máy' },
                      { value: 'onsite_direct', label: 'Điểm danh trực tiếp tại cổng nhà máy' },
                    ]}
                  />
                  <ReadOnlyField
                    label="4. Tệp chứng từ đính kèm"
                    value={evidenceFile}
                    mono
                  />
                </div>
                <EvidenceDropzone
                  fileName={evidenceFile}
                  onSelectMock={() =>
                    setEvidenceFile(`EVD-D1-${proposedD1Date.replace(/-/g, '')}-SIGNED.pdf`)
                  }
                />
              </div>

              <ReadOnlyField
                label="Mã kiểm tra chống trùng lịch"
                value="Đã kiểm tra không trùng ngày đi làm"
              />

              {currentRole.readOnly ? (
                <LockedButton
                  label="Ghi nhận bị khóa"
                  reason="Tài khoản hiện tại chỉ có quyền xem."
                />
              ) : (
                <Button
                  type="submit"
                  variant="primary"
                  className="w-full"
                  icon={<FileCheck className="w-4 h-4" />}
                >
                  Gửi đề nghị kiểm tra chéo
                </Button>
              )}
            </form>
          </CardBody>
        </Card>

        {/* Right 5-col: Checker Inspector */}
        <Card className="lg:col-span-5 min-w-0">
          <CardHeader
            title="Kiểm tra chéo & Phê duyệt"
            subtitle="Người phê duyệt phải khác người ghi nhận để đảm bảo tính minh bạch."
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
                    <span className="font-semibold text-[#1D5CE5]">
                      {currentRole.userName}
                    </span>
                  </div>
                  <div className="flex flex-wrap justify-between gap-x-2 gap-y-0.5">
                    <span className="text-[#64748B]">Đại diện khách hàng:</span>
                    <span className="font-medium text-[#0F172A]">
                      {customerContacts.find((cc) => cc.contactId === selectedProposal.onBehalfOfMeta.onBehalfOf)?.fullName ??
                        selectedProposal.onBehalfOfMeta.onBehalfOf}
                    </span>
                  </div>
                  <div className="flex flex-wrap justify-between gap-x-2 gap-y-0.5">
                    <span className="text-[#64748B]">Hình thức & Chứng từ:</span>
                    <span className="text-[#0F172A] break-all">
                      {INTAKE_CHANNEL_LABELS[selectedProposal.onBehalfOfMeta.intakeChannel] ??
                        selectedProposal.onBehalfOfMeta.intakeChannel}{' '}
                      ·{' '}
                      <span className="font-medium">
                        {selectedProposal.onBehalfOfMeta.evidenceId
                          ? selectedProposal.onBehalfOfMeta.evidenceId.includes('.')
                            ? selectedProposal.onBehalfOfMeta.evidenceId
                            : 'Đã đính kèm chứng từ'
                          : 'Chưa có'}
                      </span>
                    </span>
                  </div>
                  {selectedProposal.batchCode && (
                    <div className="flex flex-wrap justify-between gap-x-2 gap-y-0.5">
                      <span className="text-[#64748B]">Mã lô:</span>
                      <span className="font-mono text-[#1D5CE5] break-all">{selectedProposal.batchCode}</span>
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
                      reason="Người lập và người duyệt phải khác nhau. Hãy chuyển sang vai trò Điều phối khu vực hoặc Trưởng dự án để kiểm tra chéo."
                    />
                  ) : !canCheckRole ? (
                    <LockedButton
                      label="Chỉ Điều phối khu vực hoặc Trưởng dự án được duyệt"
                      reason="Vai trò hiện tại không có quyền kiểm tra chéo xác nhận nhận việc."
                    />
                  ) : (
                    <div className="space-y-2.5">
                      <Callout tone="success" title="Đủ điều kiện kiểm tra chéo">
                        Người duyệt khác người ghi nhận. Khi phê duyệt, hệ thống sẽ chốt ngày đi làm
                        và tự động tạo lịch theo dõi mốc 30 ngày.
                      </Callout>
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                        <Button
                          variant="primary"
                          className="flex-1"
                          icon={<ShieldCheck className="w-4 h-4" />}
                          onClick={handleApprove}
                        >
                          Duyệt nhận việc & Tạo lịch theo dõi
                        </Button>
                        <Button
                          variant="danger"
                          icon={<XCircle className="w-4 h-4" />}
                          onClick={() => setRejectOpen(true)}
                        >
                          Từ chối
                        </Button>
                      </div>
                    </div>
                  )
                ) : selectedProposal.proposalStatus === 'APPROVED' ? (
                  <Callout tone="success" title="Đã duyệt ngày đầu đi làm">
                    Đã kiểm tra chéo bởi <strong>{resolveUserName(selectedProposal.checkedBy)}</strong>. Hồ sơ đã được
                    chốt nhận việc và tạo lịch theo dõi mốc 30 ngày.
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
                  {customerMap[p.customerId]?.name ?? p.customerId} · {hubMap[p.hubId] ?? p.hubId}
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
            render: (p) => <span className="font-semibold tabular-nums">{formatDateVn(p.proposedD1Date)}</span>,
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
            <Button variant="secondary" onClick={() => setRejectOpen(false)}>
              Hủy
            </Button>
            <Button variant="danger" onClick={handleReject}>
              Xác nhận từ chối
            </Button>
          </>
        }
      >
        <form onSubmit={handleReject} className="space-y-3">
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
