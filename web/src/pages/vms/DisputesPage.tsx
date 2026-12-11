import React, { useState, useMemo } from 'react';
import { Scale, Clock, AlertTriangle, CheckCircle2, Plus, ArrowRight } from 'lucide-react';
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

export const DisputesPage: React.FC = () => {
  const {
    currentRole,
    disputes,
    partners,
    referrals,
    persons,
    requisitions,
    charges,
    hubs,
    isHubVisible,
    openSourceDispute,
    decideSourceDispute,
  } = useNevantaStore();

  const [selectedDisputeId, setSelectedDisputeId] = useState<string>(disputes[0]?.disputeId ?? '');
  const [winnerPartnerId, setWinnerPartnerId] = useState<string>('');
  const [decisionReason, setDecisionReason] = useState(
    'Căn cứ thời điểm giới thiệu sớm hơn và chứng từ hợp lệ của đối tác.'
  );
  const [openModal, setOpenModal] = useState(false);
  const [newPersonId, setNewPersonId] = useState(persons[0]?.personId ?? '');
  const [newReqId, setNewReqId] = useState(requisitions[0]?.requisitionId ?? '');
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

  const canDecideRole = currentRole.roleId === 'ACT-03' || currentRole.roleId === 'ACT-12';

  const effectiveWinner =
    winnerPartnerId && selectedDispute?.claimPartnerIds.includes(winnerPartnerId)
      ? winnerPartnerId
      : selectedDispute?.claimPartnerIds[0] ?? '';

  const handleDecide = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDispute || !effectiveWinner) return;
    const res = decideSourceDispute(selectedDispute.disputeId, effectiveWinner, decisionReason);
    setToast({ ok: res.ok, text: res.message });
  };

  const handleOpenDispute = (e: React.FormEvent) => {
    e.preventDefault();
    const res = openSourceDispute(
      newPersonId,
      newReqId,
      partners.slice(0, 2).map((p) => p.partnerId)
    );
    setToast({ ok: res.ok, text: res.message });
    if (res.ok) setOpenModal(false);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Tranh chấp nguồn ứng viên"
        subtitle="Phân xử khi nhiều đối tác cùng giới thiệu một ứng viên và tạm giữ khoản phí liên quan."
        badge={{
          label: `${visibleDisputes.filter((d) => d.disputeStatus !== 'DECIDED').length} vụ đang mở`,
          tone: visibleDisputes.some((d) => d.disputeStatus !== 'DECIDED') ? 'danger' : 'success',
        }}
        actions={
          <Button
            variant="primary"
            disabled={currentRole.readOnly}
            icon={<Plus className="w-4 h-4" />}
            onClick={() => setOpenModal(true)}
          >
            Mở tranh chấp mới
          </Button>
        }
      />

      {/* 4-Col KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          variant="hero"
          label="Tranh chấp đang mở"
          value={visibleDisputes.filter((d) => d.disputeStatus === 'OPENED').length}
          unit="vụ"
          icon={<Scale className="w-4 h-4" />}
        />
        <KpiCard
          variant="warning"
          label="Chờ bổ sung bằng chứng"
          value={visibleDisputes.filter((d) => d.disputeStatus === 'PENDING_EVIDENCE').length}
          unit="vụ"
          icon={<Clock className="w-4 h-4" />}
        />
        <KpiCard
          variant="danger"
          label="Khoản phí đang tạm giữ"
          value={onHoldChargesCount}
          unit="khoản"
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
          Hiện có <strong>{onHoldChargesCount}</strong> khoản phí trả đối tác đang được{' '}
          <strong>tạm giữ</strong> do tranh chấp chưa kết thúc. Bộ phận tài chính chưa thể chi trả
          cho đến khi Quản lý chốt kết quả phân xử.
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
            sourceFooter="Danh sách vụ tranh chấp nguồn giữa các đối tác"
            columns={[
              {
                key: 'id',
                header: 'Ứng viên',
                render: (d) => (
                  <div>
                    <p className="font-semibold text-[#0F172A]">
                      {personMap[d.personId]?.fullName ?? d.personId}
                    </p>
                    <p className="text-xs text-[#64748B]">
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
                header: 'Hạn xử lý',
                render: (d) => (
                  <div>
                    <p className="font-semibold text-[#C92A3E] tabular-nums">{formatDateVn(d.slaDueDate)}</p>
                    <p className="text-xs text-[#64748B]">{hubMap[d.hubId] ?? d.hubId}</p>
                  </div>
                ),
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
                  label="Ứng viên đang tranh chấp"
                  value={personMap[selectedDispute.personId]?.fullName ?? selectedDispute.personId}
                  sublabel={`Mở ngày ${formatDateVn(selectedDispute.openedAt)} · Hạn xử lý ${formatDateVn(selectedDispute.slaDueDate)}`}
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
                              {p?.name ?? pid}
                            </span>
                            {isWinner ? (
                              <StatusPill label="Được công nhận nguồn" tone="success" />
                            ) : (
                              <L3StatusPill status={ref?.attributionStatus ?? 'DISPUTED'} />
                            )}
                          </div>
                          <p className="text-[#475569] text-[11px]">
                            Ngày giới thiệu: {ref?.referredAt ? formatDateVn(ref.referredAt) : 'Chưa có'} · Chứng từ:{' '}
                            {ref?.evidenceId ?? 'Chưa có'}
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
                      label="Chốt kết quả phân xử"
                      reason="Chỉ Quản lý vận hành hoặc Trưởng dự án được chốt kết quả phân xử tranh chấp."
                    />
                  ) : (
                    <form
                      onSubmit={handleDecide}
                      className="space-y-3 pt-3 border-t border-[#E4EAF2]"
                    >
                      <SelectInput
                        label="Đối tác được công nhận nguồn"
                        required
                        value={effectiveWinner}
                        onChange={(e) => setWinnerPartnerId(e.target.value)}
                        options={selectedDispute.claimPartnerIds.map((pid) => ({
                          value: pid,
                          label: partnerMap[pid]?.name ?? pid,
                        }))}
                      />
                      <TextareaInput
                        label="Lý do phân xử"
                        required
                        value={decisionReason}
                        onChange={(e) => setDecisionReason(e.target.value)}
                      />
                      <Button
                        type="submit"
                        variant="primary"
                        className="w-full"
                        icon={<Scale className="w-4 h-4" />}
                      >
                        Chốt phân xử & Mở khóa phí
                      </Button>
                    </form>
                  )
                ) : (
                  <Callout tone="success" title="Đã chốt kết quả phân xử">
                    <p>
                      Đối tác được công nhận nguồn:{' '}
                      <strong>
                        {partnerMap[selectedDispute.winnerPartnerId ?? '']?.name ??
                          selectedDispute.winnerPartnerId}
                      </strong>
                    </p>
                    <p className="text-xs mt-1">
                      Người phân xử: {resolveUserName(selectedDispute.assessedBy)} ({formatDateVn(selectedDispute.decidedAt)}) —{' '}
                      {selectedDispute.decisionReason}
                    </p>
                  </Callout>
                )}

                {/* Commercial Fee Handoff */}
                <div className="pt-3 border-t border-[#E4EAF2] space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-[#475569]">
                      Khoản phí đối tác liên quan
                    </h4>
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1D5CE5]">
                      Thanh toán phí <ArrowRight className="w-3 h-3" />
                    </span>
                  </div>
                  {relatedCharges.length === 0 ? (
                    <p className="text-xs text-[#64748B]">
                      Chưa phát sinh khoản phí trả đối tác cho ứng viên này.
                    </p>
                  ) : (
                    relatedCharges.map((ch) => (
                      <div
                        key={ch.chargeId}
                        className="rounded-lg border border-[#E4EAF2] p-3 text-xs space-y-1"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-[#0F172A] tabular-nums">
                            {ch.amount.toLocaleString('vi-VN')} VNĐ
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
        title="Mở tranh chấp nguồn mới"
        subtitle="Hệ thống tự động đặt hạn xử lý 7 ngày và tạm giữ các khoản phí trả đối tác liên quan."
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpenModal(false)}>
              Hủy
            </Button>
            <Button variant="primary" onClick={handleOpenDispute}>
              Mở tranh chấp & Tạm giữ phí
            </Button>
          </>
        }
      >
        <form onSubmit={handleOpenDispute} className="space-y-3.5">
          <SelectInput
            label="Ứng viên tranh chấp"
            required
            value={newPersonId}
            onChange={(e) => setNewPersonId(e.target.value)}
            options={persons.map((p) => ({
              value: p.personId,
              label: `${p.fullName} (${p.code})`,
            }))}
          />
          <SelectInput
            label="Đơn tuyển liên quan"
            required
            value={newReqId}
            onChange={(e) => setNewReqId(e.target.value)}
            options={requisitions.map((r) => ({
              value: r.requisitionId,
              label: r.title,
            }))}
          />
          <Callout tone="info" title="Các bên tham gia tranh chấp">
            Hệ thống sẽ ghi nhận tranh chấp giữa{' '}
            <strong>{partners.slice(0, 2).map((p) => p.name).join(' và ')}</strong>.
          </Callout>
        </form>
      </Modal>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default DisputesPage;
