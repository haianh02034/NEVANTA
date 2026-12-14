import React, { useState, useMemo } from 'react';
import {
  Scale,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Plus,
  ArrowRight,
  RotateCcw,
  ClipboardCheck,
  Banknote,
} from 'lucide-react';
import { useNevantaStore } from '../../store/useNevantaStore';
import { resolveUserName } from '../../utils/displayNames';
import { PageHeader } from '../../components/layout';
import {
  KpiCard,
  Card,
  CardHeader,
  CardBody,
  DataTable,
  L3StatusPill,
  StatusPill,
  Callout,
  Button,
  LockedButton,
  Modal,
  SelectInput,
  TextInput,
  TextareaInput,
  HighlightMetricBar,
  ToastBanner,
  type ToastMessage,
} from '../../components/ui';

const formatDateVn = (iso?: string): string => {
  if (!iso) return '—';
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
};

const calcSlaDaysLeft = (slaDueDate?: string): number | null => {
  if (!slaDueDate) return null;
  const due = new Date(`${slaDueDate.slice(0, 10)}T23:59:59Z`).getTime();
  const now = Date.now();
  return Math.ceil((due - now) / (1000 * 60 * 60 * 24));
};

export const DisputesPage: React.FC = () => {
  const {
    currentRole,
    disputes,
    attributionDecisions,
    partners,
    referrals,
    persons,
    requisitions,
    charges,
    evidences,
    hubs,
    isHubVisible,
    openSourceDispute,
    decideSourceDispute,
    transferAttributionToCommercial,
  } = useNevantaStore();

  const [selectedDisputeId, setSelectedDisputeId] = useState<string>('');
  const [winnerPartnerId, setWinnerPartnerId] = useState<string>('');
  const [decisionReason, setDecisionReason] = useState(
    'Căn cứ thời điểm giới thiệu sớm hơn và chứng từ hợp lệ của đối tác.'
  );
  const [decisionEvidenceId, setDecisionEvidenceId] = useState('');
  const [openModal, setOpenModal] = useState(false);
  const [newPersonId, setNewPersonId] = useState('');
  const [newReqId, setNewReqId] = useState('');
  const [newPartnerIds, setNewPartnerIds] = useState<string[]>([]);
  const [newReason, setNewReason] = useState('Phát hiện nhiều đối tác cùng gửi 1 ứng viên.');

  const [reopenOpen, setReopenOpen] = useState(false);
  const [reopenReason, setReopenReason] = useState('Bổ sung chứng từ xác nhận nguồn mới từ đối tác.');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const partnerMap = useMemo(
    () => Object.fromEntries(partners.map((p) => [p.partnerId, p])),
    [partners]
  );
  const personMap = useMemo(() => Object.fromEntries(persons.map((p) => [p.personId, p])), [persons]);
  const reqMap = useMemo(
    () => Object.fromEntries(requisitions.map((r) => [r.requisitionId, r])),
    [requisitions]
  );
  const hubMap = useMemo(() => Object.fromEntries(hubs.map((h) => [h.hubId, h.name])), [hubs]);

  const visibleDisputes = useMemo(
    () => disputes.filter((d) => isHubVisible(d.hubId)),
    [disputes, isHubVisible]
  );

  const selectedDispute =
    visibleDisputes.find((d) => d.disputeId === selectedDisputeId) ?? visibleDisputes[0] ?? null;

  const relatedCharges = useMemo(() => {
    if (!selectedDispute) return [];
    return charges.filter(
      (c) => c.personId === selectedDispute.personId && c.direction === 'PAYABLE_PARTNER'
    );
  }, [charges, selectedDispute]);

  const onHoldChargesCount = useMemo(
    () => charges.filter((c) => c.direction === 'PAYABLE_PARTNER' && c.chargeStatus === 'ON_HOLD').length,
    [charges]
  );

  const relatedReferrals = useMemo(() => {
    if (!selectedDispute) return [];
    return referrals.filter(
      (r) =>
        r.personId === selectedDispute.personId &&
        selectedDispute.claimPartnerIds.includes(r.partnerId)
    );
  }, [referrals, selectedDispute]);

  const disputeDecisions = useMemo(() => {
    if (!selectedDispute) return [];
    return attributionDecisions.filter((ad) => ad.disputeId === selectedDispute.disputeId);
  }, [attributionDecisions, selectedDispute]);

  const canOpenRole = ['ACT-06', 'ACT-03', 'ACT-12'].includes(currentRole.roleId);
  const canDecideRole = currentRole.roleId === 'ACT-03' || currentRole.roleId === 'ACT-12';
  const canTransferFee = ['ACT-06', 'ACT-12', 'ACT-10', 'ACT-01'].includes(currentRole.roleId);

  const effectiveWinner =
    winnerPartnerId && selectedDispute?.claimPartnerIds.includes(winnerPartnerId)
      ? winnerPartnerId
      : selectedDispute?.winnerPartnerId ?? selectedDispute?.claimPartnerIds[0] ?? '';

  const effectiveNewPersonId = newPersonId || persons[0]?.personId || '';
  const effectiveNewReqId = newReqId || requisitions[0]?.requisitionId || '';

  const handleAssess = async () => {
    if (!selectedDispute || !effectiveWinner) return;
    setBusy(true);
    try {
      const res = await decideSourceDispute(
        selectedDispute.disputeId,
        effectiveWinner,
        decisionReason,
        'ASSESS',
        decisionEvidenceId.trim() || undefined
      );
      setToast({ ok: res.ok, text: res.message });
    } finally {
      setBusy(false);
    }
  };

  const handleDecide = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDispute || !effectiveWinner) return;
    setBusy(true);
    try {
      const res = await decideSourceDispute(
        selectedDispute.disputeId,
        effectiveWinner,
        decisionReason,
        'APPROVE',
        decisionEvidenceId.trim() || undefined
      );
      setToast({ ok: res.ok, text: res.message });
    } finally {
      setBusy(false);
    }
  };

  const handleReopen = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDispute || !reopenReason.trim()) return;
    setBusy(true);
    try {
      const res = await decideSourceDispute(
        selectedDispute.disputeId,
        '',
        reopenReason.trim(),
        'REOPEN'
      );
      setToast({ ok: res.ok, text: res.message });
      if (res.ok) setReopenOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const handleTransferToCommercial = async () => {
    if (!selectedDispute) return;
    setBusy(true);
    try {
      const res = await transferAttributionToCommercial({
        disputeId: selectedDispute.disputeId,
      });
      setToast({ ok: res.ok, text: res.message });
    } finally {
      setBusy(false);
    }
  };

  const handleOpenDispute = async (e: React.FormEvent) => {
    e.preventDefault();
    const pids =
      newPartnerIds.length >= 2
        ? newPartnerIds
        : partners.slice(0, 2).map((p) => p.partnerId);
    if (!effectiveNewPersonId || !effectiveNewReqId || pids.length < 2) {
      setToast({
        ok: false,
        text: 'Cần chọn Ứng viên, Đơn tuyển và ít nhất 2 Đối tác tranh chấp.',
      });
      return;
    }
    setBusy(true);
    try {
      const res = await openSourceDispute(
        effectiveNewPersonId,
        effectiveNewReqId,
        pids,
        newReason.trim()
      );
      setToast({ ok: res.ok, text: res.message });
      if (res.ok) {
        if (res.data?.disputeId) setSelectedDisputeId(res.data.disputeId);
        setOpenModal(false);
      }
    } finally {
      setBusy(false);
    }
  };

  const togglePartnerInNew = (pid: string) => {
    setNewPartnerIds((prev) =>
      prev.includes(pid) ? prev.filter((id) => id !== pid) : [...prev, pid]
    );
  };

  const slaDaysLeft = selectedDispute ? calcSlaDaysLeft(selectedDispute.slaDueDate) : null;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Tranh chấp nguồn ứng viên (UC-11 / UC-12)"
        subtitle="Phân xử SLA 5–7 ngày (A04-4) khi nhiều đối tác giới thiệu 1 ứng viên, tạm giữ phí ON_HOLD và chuyển quyền sang Thương mại (UC-20)."
        badge={{
          label: `${visibleDisputes.filter((d) => d.disputeStatus !== 'DECIDED').length} vụ đang mở`,
          tone: visibleDisputes.some((d) => d.disputeStatus !== 'DECIDED') ? 'danger' : 'success',
        }}
        actions={
          !currentRole.readOnly && canOpenRole ? (
            <Button
              variant="primary"
              disabled={busy}
              icon={<Plus className="w-4 h-4" />}
              onClick={() => {
                setNewPersonId(persons[0]?.personId ?? '');
                setNewReqId(requisitions[0]?.requisitionId ?? '');
                setNewPartnerIds(partners.slice(0, 2).map((p) => p.partnerId));
                setOpenModal(true);
              }}
            >
              Mở tranh chấp mới
            </Button>
          ) : undefined
        }
      />

      {/* 4-Col KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          variant="hero"
          label="Tranh chấp đang mở"
          value={
            visibleDisputes.filter(
              (d) => d.disputeStatus === 'OPENED' || d.disputeStatus === 'REOPENED'
            ).length
          }
          unit="vụ"
          icon={<Scale className="w-4 h-4" />}
        />
        <KpiCard
          variant="warning"
          label="Chờ bằng chứng / Thẩm định"
          value={visibleDisputes.filter((d) => d.disputeStatus === 'PENDING_EVIDENCE').length}
          unit="vụ"
          icon={<Clock className="w-4 h-4" />}
        />
        <KpiCard
          variant="danger"
          label="Khoản phí đang tạm giữ"
          value={onHoldChargesCount}
          unit="khoản ON_HOLD"
          icon={<AlertTriangle className="w-4 h-4" />}
        />
        <KpiCard
          label="Đã phân xử"
          value={visibleDisputes.filter((d) => d.disputeStatus === 'DECIDED').length}
          unit="vụ"
          icon={<CheckCircle2 className="w-4 h-4" />}
        />
      </div>

      {onHoldChargesCount > 0 && (
        <Callout tone="warning" title="Khoản phí đang được tạm giữ tự động">
          Hiện có <strong>{onHoldChargesCount}</strong> khoản phí trả đối tác đang ở trạng thái{' '}
          <strong>ON_HOLD</strong> do tranh chấp chưa kết thúc. Tài chính chưa thể lập lệnh chi cho
          đến khi chốt phân xử.
        </Callout>
      )}

      {/* 7:5 Master-Detail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 min-w-0">
          <DataTable
            data={visibleDisputes}
            rowKey={(d) => d.disputeId}
            selectedKey={selectedDispute?.disputeId}
            onSelectRow={(d) => setSelectedDisputeId(d.disputeId)}
            sourceFooter="Danh sách vụ tranh chấp nguồn giữa các đối tác (SLA 5–7 ngày)"
            columns={[
              {
                key: 'id',
                header: 'Ứng viên',
                render: (d) => (
                  <div>
                    <p className="font-semibold text-[#0F172A]">
                      {personMap[d.personId]?.fullName ?? d.personId}
                    </p>
                    <p className="text-xs text-[#64748B] font-mono">
                      {d.disputeId} · {hubMap[d.hubId] ?? d.hubId}
                    </p>
                  </div>
                ),
              },
              {
                key: 'parties',
                header: 'Các bên tranh chấp',
                render: (d) => (
                  <div className="flex flex-wrap gap-1">
                    {d.claimPartnerIds.map((pid) => (
                      <StatusPill
                        key={pid}
                        label={partnerMap[pid]?.name ?? pid}
                        tone={d.winnerPartnerId === pid ? 'success' : 'neutral'}
                      />
                    ))}
                  </div>
                ),
              },
              {
                key: 'sla',
                header: 'Hạn xử lý (SLA)',
                render: (d) => {
                  const left = calcSlaDaysLeft(d.slaDueDate);
                  return (
                    <div>
                      <p className="font-semibold text-[#C92A3E] tabular-nums">
                        {formatDateVn(d.slaDueDate)}
                      </p>
                      <p className="text-xs text-[#64748B]">
                        {d.disputeStatus === 'DECIDED'
                          ? 'Đã hoàn tất'
                          : left !== null && left < 0
                          ? `Quá hạn ${Math.abs(left)} ngày`
                          : left !== null
                          ? `Còn ${left} ngày (SLA 5–7d)`
                          : 'SLA 5–7 ngày'}
                      </p>
                    </div>
                  );
                },
              },
              {
                key: 'status',
                header: 'Trạng thái',
                render: (d) => <L3StatusPill status={d.disputeStatus} />,
              },
            ]}
          />
        </div>

        {/* Right 5-col Inspector */}
        <div className="lg:col-span-5 min-w-0 space-y-4">
          {selectedDispute ? (
            <Card>
              <CardHeader
                title={`Tranh chấp — ${personMap[selectedDispute.personId]?.fullName ?? selectedDispute.personId}`}
                subtitle={`Đơn tuyển: ${reqMap[selectedDispute.requisitionId]?.title ?? reqMap[selectedDispute.requisitionId]?.code ?? selectedDispute.requisitionId}`}
                right={<L3StatusPill status={selectedDispute.disputeStatus} />}
              />
              <CardBody className="space-y-4">
                <HighlightMetricBar
                  label="Hạn xử lý SLA 5–7 ngày (A04-4)"
                  value={formatDateVn(selectedDispute.slaDueDate)}
                  sublabel={`Mở ngày ${formatDateVn(selectedDispute.openedAt)} · ${
                    selectedDispute.disputeStatus === 'DECIDED'
                      ? 'Đã phân xử'
                      : slaDaysLeft !== null && slaDaysLeft < 0
                      ? `Quá hạn ${Math.abs(slaDaysLeft)} ngày`
                      : `Còn ${slaDaysLeft ?? '—'} ngày`
                  }`}
                />

                {/* N-Party Claims & Evidence Comparison */}
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-[#475569] mb-2">
                    Đối chiếu bằng chứng các bên
                  </h4>
                  <div className="space-y-2">
                    {selectedDispute.claimPartnerIds.map((pid) => {
                      const p = partnerMap[pid];
                      const ref = relatedReferrals.find((r) => r.partnerId === pid);
                      const isWinner = selectedDispute.winnerPartnerId === pid;
                      return (
                        <div
                          key={pid}
                          className={`rounded-lg border p-3 text-xs space-y-1 ${
                            isWinner
                              ? 'bg-[#E8F7EE]/60 border-[#BBF7D0]'
                              : 'bg-[#F8FAFC] border-[#E4EAF2]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#0F172A]">
                              {p?.name ?? pid} ({pid})
                            </span>
                            {isWinner ? (
                              <StatusPill label="Được công nhận nguồn" tone="success" />
                            ) : (
                              <L3StatusPill status={ref?.attributionStatus ?? 'DISPUTED'} />
                            )}
                          </div>
                          <p className="text-[#475569] text-[11px]">
                            Ngày giới thiệu: {ref?.referredAt ? formatDateVn(ref.referredAt) : 'Chưa có'}{' '}
                            · Chứng từ: {ref?.evidenceId ?? 'Chưa có'}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Decision Form or Decided Result */}
                {selectedDispute.disputeStatus !== 'DECIDED' ? (
                  currentRole.readOnly || !canDecideRole ? (
                    <LockedButton
                      label="Thẩm định / Chốt phân xử bị khóa"
                      reason="Chỉ Anh Hữu (ACT-03) hoặc Trưởng dự án (ACT-12) được thẩm định & chốt phân xử."
                    />
                  ) : (
                    <form
                      onSubmit={(e) => void handleDecide(e)}
                      className="space-y-3 pt-3 border-t border-[#E4EAF2]"
                    >
                      <SelectInput
                        label="Đối tác được công nhận nguồn"
                        required
                        value={effectiveWinner}
                        onChange={(e) => setWinnerPartnerId(e.target.value)}
                        options={selectedDispute.claimPartnerIds.map((pid) => ({
                          value: pid,
                          label: `${partnerMap[pid]?.name ?? pid} (${pid})`,
                        }))}
                      />
                      <SelectInput
                        label="Chứng từ căn cứ (tùy chọn)"
                        value={decisionEvidenceId}
                        onChange={(e) => setDecisionEvidenceId(e.target.value)}
                        options={[
                          { value: '', label: 'Dùng chứng từ của lượt giới thiệu' },
                          ...evidences.map((ev) => ({
                            value: ev.evidenceId,
                            label: `${ev.evidenceId} — ${ev.title}`,
                          })),
                        ]}
                      />
                      <TextareaInput
                        label="Lý do thẩm định / phân xử"
                        required
                        value={decisionReason}
                        onChange={(e) => setDecisionReason(e.target.value)}
                      />
                      <div className="flex flex-col sm:flex-row gap-2">
                        <Button
                          type="button"
                          variant="secondary"
                          disabled={busy}
                          className="flex-1"
                          icon={<ClipboardCheck className="w-4 h-4" />}
                          onClick={() => void handleAssess()}
                        >
                          Thẩm định (ACT-03)
                        </Button>
                        <Button
                          type="submit"
                          variant="primary"
                          disabled={busy}
                          className="flex-1"
                          icon={<Scale className="w-4 h-4" />}
                        >
                          {busy ? 'Đang chốt...' : 'Chốt phân xử (APPROVE)'}
                        </Button>
                      </div>
                    </form>
                  )
                ) : (
                  <div className="space-y-3">
                    <Callout tone="success" title="Đã chốt kết quả phân xử">
                      <p>
                        Đối tác được công nhận nguồn:{' '}
                        <strong>
                          {partnerMap[selectedDispute.winnerPartnerId ?? '']?.name ??
                            selectedDispute.winnerPartnerId}
                        </strong>
                      </p>
                      <p className="text-xs mt-1">
                        Người phân xử: {resolveUserName(selectedDispute.assessedBy)} (
                        {formatDateVn(selectedDispute.decidedAt)}) —{' '}
                        {selectedDispute.decisionReason}
                      </p>
                    </Callout>

                    {!currentRole.readOnly && (
                      <div className="flex flex-wrap gap-2">
                        {canTransferFee && selectedDispute.winnerPartnerId && (
                          <Button
                            variant="primary"
                            size="sm"
                            disabled={busy}
                            icon={<Banknote className="w-3.5 h-3.5" />}
                            onClick={() => void handleTransferToCommercial()}
                          >
                            Chuyển nguồn sang Thương mại (UC-12 → UC-20)
                          </Button>
                        )}
                        {canDecideRole && (
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={busy}
                            icon={<RotateCcw className="w-3.5 h-3.5" />}
                            onClick={() => setReopenOpen(true)}
                          >
                            Mở lại tranh chấp
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Decision History */}
                {disputeDecisions.length > 0 && (
                  <div className="pt-3 border-t border-[#E4EAF2] space-y-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-[#475569]">
                      Lịch sử quyết định quy nguồn ({disputeDecisions.length})
                    </h4>
                    {disputeDecisions.map((ad) => (
                      <div
                        key={ad.decisionId}
                        className="rounded-lg border border-[#E4EAF2] bg-[#F8FAFC] p-2.5 text-xs space-y-0.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-semibold text-[#1D5CE5]">
                            {ad.decisionId} (v{ad.decisionVersion})
                          </span>
                          <span className="text-[#64748B] tabular-nums">
                            {formatDateVn(ad.decidedAt)}
                          </span>
                        </div>
                        <p className="text-[#0F172A]">
                          Thắng nguồn: <strong>{ad.winnerPartnerId ?? ad.decision}</strong> · Người
                          chốt: {resolveUserName(ad.decidedBy)}
                        </p>
                        <p className="text-[#475569]">{ad.reason}</p>
                      </div>
                    ))}
                  </div>
                )}

                {/* Commercial Fee Handoff */}
                <div className="pt-3 border-t border-[#E4EAF2] space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-[#475569]">
                      Khoản phí đối tác liên quan (UC-20)
                    </h4>
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1D5CE5]">
                      Thanh toán phí <ArrowRight className="w-3 h-3" />
                    </span>
                  </div>
                  {relatedCharges.length === 0 ? (
                    <p className="text-xs text-[#64748B]">
                      Chưa phát sinh khoản phí trả đối tác cho ứng viên này. Sau khi đạt D1 và chốt
                      tranh chấp, bấm "Chuyển nguồn sang Thương mại" để tạo khoản phải trả.
                    </p>
                  ) : (
                    relatedCharges.map((ch) => (
                      <div
                        key={ch.chargeId}
                        className="rounded-lg border border-[#E4EAF2] p-3 text-xs space-y-1"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-[#0F172A] tabular-nums">
                            {ch.chargeId} · {ch.amount.toLocaleString('vi-VN')} VNĐ ({ch.counterpartyName})
                          </span>
                          <L3StatusPill status={ch.chargeStatus} />
                        </div>
                        {ch.holdReason && (
                          <p className="text-[#A16207] text-[11px]">{ch.holdReason}</p>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </CardBody>
            </Card>
          ) : (
            <Card>
              <CardBody className="text-center py-10 text-xs text-[#64748B]">
                Chọn một vụ tranh chấp để xem chi tiết.
              </CardBody>
            </Card>
          )}
        </div>
      </div>

      {/* Modal: Open New Dispute */}
      <Modal
        open={openModal}
        onClose={() => setOpenModal(false)}
        title="Mở tranh chấp nguồn mới (UC-11)"
        subtitle="Hệ thống tự động đặt hạn xử lý 7 ngày (SLA) và tạm giữ các khoản phí trả đối tác liên quan (ON_HOLD)."
        footer={
          <>
            <Button variant="secondary" disabled={busy} onClick={() => setOpenModal(false)}>
              Hủy
            </Button>
            <Button variant="primary" disabled={busy} onClick={(e) => void handleOpenDispute(e)}>
              {busy ? 'Đang mở...' : 'Mở tranh chấp & Tạm giữ phí'}
            </Button>
          </>
        }
      >
        <form onSubmit={(e) => void handleOpenDispute(e)} className="space-y-3.5">
          <SelectInput
            label="Ứng viên tranh chấp"
            required
            value={effectiveNewPersonId}
            onChange={(e) => setNewPersonId(e.target.value)}
            options={persons.map((p) => ({
              value: p.personId,
              label: `${p.fullName} (${p.code})`,
            }))}
          />
          <SelectInput
            label="Đơn tuyển liên quan"
            required
            value={effectiveNewReqId}
            onChange={(e) => setNewReqId(e.target.value)}
            options={requisitions.map((r) => ({
              value: r.requisitionId,
              label: `${r.code} — ${r.title}`,
            }))}
          />
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-[#475569]">
              Chọn các đối tác tham gia tranh chấp (tối thiểu 2):
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {partners.map((p) => (
                <label
                  key={p.partnerId}
                  className="flex items-center gap-2 p-2.5 rounded-lg border border-[#E4EAF2] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={newPartnerIds.includes(p.partnerId)}
                    onChange={() => togglePartnerInNew(p.partnerId)}
                  />
                  <span>
                    {p.name} ({p.code})
                  </span>
                </label>
              ))}
            </div>
          </div>
          <TextInput
            label="Lý do mở tranh chấp"
            required
            value={newReason}
            onChange={(e) => setNewReason(e.target.value)}
          />
        </form>
      </Modal>

      {/* Modal: Reopen Dispute */}
      <Modal
        open={reopenOpen}
        onClose={() => setReopenOpen(false)}
        title={`Mở lại tranh chấp — ${selectedDispute?.disputeId ?? ''}`}
        subtitle="Yêu cầu phê duyệt và ghi nhật ký kiểm toán khi mở lại vụ đã DECIDED."
        footer={
          <>
            <Button variant="secondary" disabled={busy} onClick={() => setReopenOpen(false)}>
              Hủy
            </Button>
            <Button variant="primary" disabled={busy} onClick={(e) => void handleReopen(e)}>
              {busy ? 'Đang mở lại...' : 'Xác nhận mở lại'}
            </Button>
          </>
        }
      >
        <form onSubmit={(e) => void handleReopen(e)} className="space-y-3">
          <TextareaInput
            label="Lý do mở lại tranh chấp"
            required
            value={reopenReason}
            onChange={(e) => setReopenReason(e.target.value)}
          />
        </form>
      </Modal>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default DisputesPage;
