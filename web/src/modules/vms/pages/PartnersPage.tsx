import React, { useState, useMemo } from 'react';
import {
  Handshake,
  Share2,
  Users,
  Star,
  Plus,
  FileSignature,
  UserPlus,
  AlertTriangle,
} from 'lucide-react';
import { useNevantaStore } from '../../../store/useNevantaStore';
import { PageHeader } from '../../../components/layout';
import {
  KpiCard,
  Card,
  CardHeader,
  CardBody,
  FilterBar,
  SelectInput,
  TextInput,
  DataTable,
  L3StatusPill,
  StatusPill,
  HighlightMetricBar,
  ReadOnlyField,
  Button,
  LockedButton,
  Callout,
  Modal,
  ToastBanner,
  type ToastMessage,
} from '../../../components/ui';

const formatDateVn = (iso?: string): string => {
  if (!iso) return '—';
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
};

const PAYMENT_TERM_LABELS: Record<string, string> = {
  D1_CONFIRMED: 'Khi xác nhận đi làm',
  D30_CONFIRMED: 'Khi đủ 30 ngày làm việc',
};

export const PartnersPage: React.FC = () => {
  const {
    currentRole,
    partners,
    partnerTerms,
    allocations,
    referrals,
    requisitions,
    persons,
    evidences,
    hubs,
    isHubVisible,
    createPartnerTerm,
    createAllocation,
    recordReferral,
  } = useNevantaStore();

  const [search, setSearch] = useState('');
  const [hubFilter, setHubFilter] = useState('ALL');
  const [selectedPartnerId, setSelectedPartnerId] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [lastWarning, setLastWarning] = useState<string | null>(null);

  // Modal 1: Create Partner + Initial Term
  const [newPartnerModal, setNewPartnerModal] = useState(false);
  const [npCode, setNpCode] = useState('');
  const [npName, setNpName] = useState('');
  const [npTier, setNpTier] = useState<'STRATEGIC' | 'STANDARD'>('STANDARD');
  const [npHubId, setNpHubId] = useState('HUB-DHP');
  const [npCapacity, setNpCapacity] = useState('30');
  const [npFeeRate, setNpFeeRate] = useState('500000');
  const [npEffFrom, setNpEffFrom] = useState('2027-01-01');
  const [npEffTo, setNpEffTo] = useState('2027-12-31');

  // Modal 2: Add Partner Term
  const [termModal, setTermModal] = useState(false);
  const [termFeeRate, setTermFeeRate] = useState('550000');
  const [termEffFrom, setTermEffFrom] = useState('2027-04-01');
  const [termEffTo, setTermEffTo] = useState('2027-12-31');
  const [termPaymentTerms, setTermPaymentTerms] = useState('D1_CONFIRMED');

  // Modal 3: Create Allocation
  const [allocModal, setAllocModal] = useState(false);
  const [allocReqId, setAllocReqId] = useState('');
  const [allocQuota, setAllocQuota] = useState('15');
  const [allocDueAt, setAllocDueAt] = useState('2027-06-30');

  // Modal 4: Record Referral
  const [refModal, setRefModal] = useState(false);
  const [refAllocId, setRefAllocId] = useState('');
  const [refPersonId, setRefPersonId] = useState('');
  const [refEvidenceId, setRefEvidenceId] = useState('');
  const [refIntakePoint, setRefIntakePoint] = useState('Nội bộ');

  const hubMap = useMemo(() => Object.fromEntries(hubs.map((h) => [h.hubId, h.name])), [hubs]);
  const reqMap = useMemo(
    () => Object.fromEntries(requisitions.map((r) => [r.requisitionId, r])),
    [requisitions]
  );
  const personMap = useMemo(() => Object.fromEntries(persons.map((p) => [p.personId, p])), [persons]);

  const filteredPartners = useMemo(() => {
    return partners.filter((p) => {
      const q = search.trim().toLowerCase();
      const matchSearch =
        !q || p.code.toLowerCase().includes(q) || p.name.toLowerCase().includes(q);
      const matchHub = hubFilter === 'ALL' || p.hubIds.includes(hubFilter);
      return matchSearch && matchHub;
    });
  }, [partners, search, hubFilter]);

  const selectedPartner =
    filteredPartners.find((p) => p.partnerId === selectedPartnerId) ?? filteredPartners[0] ?? null;

  const selectedPartnerTerms = useMemo(
    () =>
      selectedPartner
        ? partnerTerms.filter((t) => t.partnerId === selectedPartner.partnerId)
        : [],
    [partnerTerms, selectedPartner]
  );

  const partnerAllocations = useMemo(
    () =>
      selectedPartner
        ? allocations.filter(
            (a) => a.partnerId === selectedPartner.partnerId && isHubVisible(a.hubId)
          )
        : [],
    [allocations, selectedPartner, isHubVisible]
  );

  const partnerReferrals = useMemo(
    () =>
      selectedPartner
        ? referrals.filter((r) => r.partnerId === selectedPartner.partnerId)
        : [],
    [referrals, selectedPartner]
  );

  const visibleOpenReqs = useMemo(
    () => requisitions.filter((r) => isHubVisible(r.hubId) && r.status === 'OPEN'),
    [requisitions, isHubVisible]
  );

  const visiblePersons = useMemo(
    () => persons.filter((p) => isHubVisible(p.hubId)),
    [persons, isHubVisible]
  );

  const canManagePartnerTerms = ['ACT-06', 'ACT-01', 'ACT-12'].includes(currentRole.roleId);
  const canAllocate = ['ACT-02', 'ACT-06', 'ACT-12'].includes(currentRole.roleId);
  const canRefer = ['ACT-06', 'ACT-02', 'ACT-12'].includes(currentRole.roleId);

  const formatVnd = (n: number) => `${n.toLocaleString('vi-VN')}\u00A0đ`;

  const handleCreatePartnerWithTerm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!npName.trim()) return;
    setBusy(true);
    setLastWarning(null);
    try {
      const res = await createPartnerTerm({
        partnerId: '',
        feeRate: Number(npFeeRate) || 500000,
        effectiveFrom: `${npEffFrom}T00:00:00Z`,
        effectiveTo: npEffTo ? `${npEffTo}T23:59:59Z` : undefined,
        paymentTerms: 'D1_CONFIRMED',
        partnerPayload: {
          ...(npCode.trim() ? { code: npCode.trim() } : {}),
          name: npName.trim(),
          tier: npTier,
          hub_ids: [npHubId],
          monthly_capacity: Number(npCapacity) || 30,
          quality_rating: 4.5,
        },
      });
      setToast({ ok: res.ok, text: res.message });
      if (res.ok) {
        if (res.data?.partnerId) setSelectedPartnerId(res.data.partnerId);
        setNewPartnerModal(false);
      } else {
        setLastWarning(res.message);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleAddTerm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPartner) return;
    setBusy(true);
    setLastWarning(null);
    try {
      const res = await createPartnerTerm({
        partnerId: selectedPartner.partnerId,
        feeRate: Number(termFeeRate) || 500000,
        effectiveFrom: `${termEffFrom}T00:00:00Z`,
        effectiveTo: termEffTo ? `${termEffTo}T23:59:59Z` : undefined,
        paymentTerms: termPaymentTerms,
      });
      setToast({ ok: res.ok, text: res.message });
      if (res.ok) {
        setTermModal(false);
      } else {
        setLastWarning(res.message);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCreateAllocation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPartner) return;
    const reqId = allocReqId || visibleOpenReqs[0]?.requisitionId || '';
    if (!reqId) {
      setToast({ ok: false, text: 'Không có đơn tuyển đang mở trong khu vực để giao chỉ tiêu.' });
      return;
    }
    setBusy(true);
    try {
      const res = await createAllocation({
        requisitionId: reqId,
        partnerId: selectedPartner.partnerId,
        targetQuota: Number(allocQuota) || 10,
        dueAt: allocDueAt ? `${allocDueAt}T23:59:59Z` : undefined,
      });
      setToast({ ok: res.ok, text: res.message });
      if (res.ok) setAllocModal(false);
    } finally {
      setBusy(false);
    }
  };

  const handleRecordReferral = async (e: React.FormEvent) => {
    e.preventDefault();
    const allocationId = refAllocId || partnerAllocations[0]?.allocationId || '';
    const personId = refPersonId || visiblePersons[0]?.personId || '';
    const evidenceId = refEvidenceId.trim() || evidences[0]?.evidenceId || 'EVD-VMS-01';
    if (!allocationId || !personId) {
      setToast({ ok: false, text: 'Vui lòng chọn đơn tuyển và ứng viên cần giới thiệu.' });
      return;
    }
    setBusy(true);
    setLastWarning(null);
    try {
      const res = await recordReferral({
        allocationId,
        personId,
        evidenceId,
        intakePoint: refIntakePoint,
      });
      setToast({ ok: res.ok, text: res.message });
      if (res.ok) {
        if (res.data?.disputeId || res.data?.routedToException) {
          setLastWarning(res.message);
        }
        setRefModal(false);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Đối tác cung ứng"
        subtitle="Quản lý đối tác nguồn tuyển, mức phí nhận việc, giao chỉ tiêu và ghi nhận ứng viên giới thiệu."
        actions={
          !currentRole.readOnly && canManagePartnerTerms ? (
            <Button
              size="sm"
              variant="primary"
              disabled={busy}
              icon={<Plus className="w-4 h-4" />}
              onClick={() => {
                setNpCode('');
                setNpName('');
                setNpHubId(hubs[0]?.hubId ?? 'HUB-DHP');
                setNewPartnerModal(true);
              }}
            >
              Thêm đối tác mới
            </Button>
          ) : undefined
        }
      />

      {/* 3-Col KPI Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <KpiCard
          variant="hero"
          label="Đối tác đang hợp tác"
          value={partners.filter((p) => p.status === 'ACTIVE').length}
          unit="đối tác"
          icon={<Handshake className="w-4 h-4" />}
        />
        <KpiCard
          label="Đơn đang giao chỉ tiêu"
          value={allocations.filter((a) => a.status === 'OPEN' && isHubVisible(a.hubId)).length}
          unit="đơn"
          icon={<Share2 className="w-4 h-4" />}
        />
        <KpiCard
          label="Ứng viên đã giới thiệu"
          value={referrals.length}
          unit="lượt"
          icon={<Users className="w-4 h-4" />}
        />
      </div>

      {lastWarning && (
        <Callout tone="warning" title="Lưu ý nghiệp vụ">
          <div className="flex items-start gap-2 text-xs">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{lastWarning}</span>
          </div>
        </Callout>
      )}

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Tìm theo tên đối tác..."
      >
        <SelectInput
          value={hubFilter}
          onChange={(e) => setHubFilter(e.target.value)}
          className="w-full sm:w-48"
          options={[
            { value: 'ALL', label: 'Tất cả khu vực' },
            ...hubs.map((h) => ({ value: h.hubId, label: h.name })),
          ]}
        />
      </FilterBar>

      {/* 7:5 Master-Detail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 min-w-0">
          <DataTable
            data={filteredPartners}
            rowKey={(p) => p.partnerId}
            selectedKey={selectedPartner?.partnerId}
            onSelectRow={(p) => setSelectedPartnerId(p.partnerId)}
            sourceFooter="Chọn một đối tác để xem điều khoản phí, chỉ tiêu và danh sách ứng viên đã giới thiệu."
            columns={[
              {
                key: 'partner',
                header: 'Đối tác',
                render: (p) => (
                  <div>
                    <p className="font-semibold text-[#0F172A]">{p.name}</p>
                    <p className="text-xs text-[#64748B]">
                      {p.hubIds.map((id) => hubMap[id] ?? id).join(', ')}
                    </p>
                  </div>
                ),
              },
              {
                key: 'tier',
                header: 'Hạng & Năng lực',
                render: (p) => (
                  <div>
                    <StatusPill
                      label={p.tier === 'STRATEGIC' ? 'Chiến lược' : 'Tiêu chuẩn'}
                      tone={p.tier === 'STRATEGIC' ? 'info' : 'neutral'}
                    />
                    <p className="text-xs text-[#64748B] mt-1 tabular-nums">
                      {p.monthlyCapacity} người/tháng
                    </p>
                  </div>
                ),
              },
              {
                key: 'fee',
                header: 'Phí nhận việc',
                align: 'right',
                render: (p) => (
                  <span className="font-semibold text-[#1D5CE5] tabular-nums whitespace-nowrap">
                    {formatVnd(p.d1FeeAmount)}
                  </span>
                ),
              },
              {
                key: 'rating',
                header: 'Đánh giá',
                align: 'right',
                render: (p) => (
                  <span className="inline-flex items-center gap-1 font-semibold tabular-nums">
                    <Star className="w-3.5 h-3.5 text-[#A16207]" />
                    {p.qualityRating.toFixed(1)}
                  </span>
                ),
              },
              {
                key: 'status',
                header: 'Trạng thái',
                render: (p) => <L3StatusPill status={p.status} />,
              },
            ]}
          />
        </div>

        {/* Right 5-col Inspector */}
        <div className="lg:col-span-5 min-w-0 space-y-4">
          {selectedPartner ? (
            <Card>
              <CardHeader
                title={selectedPartner.name}
                subtitle={`Đánh giá ${selectedPartner.qualityRating}/5.0`}
                right={<L3StatusPill status={selectedPartner.status} />}
              />
              <CardBody className="space-y-4">
                <HighlightMetricBar
                  label="Mức phí nhận việc"
                  value={formatVnd(selectedPartner.d1FeeAmount)}
                  sublabel={`Năng lực cam kết: ${selectedPartner.monthlyCapacity} lao động/tháng`}
                />

                <ReadOnlyField
                  label="Khu vực hoạt động"
                  value={selectedPartner.hubIds.map((id) => hubMap[id] ?? id).join(' · ')}
                />

                {/* Partner Terms */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-[#475569]">
                      Điều khoản phí
                    </h4>
                    {!currentRole.readOnly && canManagePartnerTerms && (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        icon={<FileSignature className="w-3.5 h-3.5" />}
                        onClick={() => setTermModal(true)}
                      >
                        Thêm điều khoản
                      </Button>
                    )}
                  </div>
                  <div className="space-y-2">
                    {selectedPartnerTerms.length === 0 ? (
                      <p className="text-xs text-[#64748B]">Chưa có điều khoản chi tiết.</p>
                    ) : (
                      selectedPartnerTerms.map((t) => (
                        <div
                          key={t.partnerTermId}
                          className="rounded-lg border border-[#E4EAF2] bg-[#F8FAFC] p-3 flex items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <p className="font-semibold text-[#0F172A] tabular-nums">
                              {formatVnd(t.feeRate)} · {PAYMENT_TERM_LABELS[t.paymentTerms] ?? t.paymentTerms}
                            </p>
                            <p className="text-[#64748B] tabular-nums mt-0.5">
                              {formatDateVn(t.effectiveFrom)} –{' '}
                              {t.effectiveTo ? formatDateVn(t.effectiveTo) : 'Không thời hạn'}
                            </p>
                          </div>
                          <L3StatusPill status={t.status} />
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Allocations */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-[#475569]">
                      Chỉ tiêu đơn tuyển được giao
                    </h4>
                    {!currentRole.readOnly && canAllocate && (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        icon={<Plus className="w-3.5 h-3.5" />}
                        onClick={() => {
                          setAllocReqId(visibleOpenReqs[0]?.requisitionId ?? '');
                          setAllocModal(true);
                        }}
                      >
                        Giao chỉ tiêu
                      </Button>
                    )}
                  </div>
                  <div className="space-y-2">
                    {partnerAllocations.length === 0 ? (
                      <p className="text-xs text-[#64748B]">
                        Chưa có chỉ tiêu nào trong khu vực này.
                      </p>
                    ) : (
                      partnerAllocations.map((al) => (
                        <div
                          key={al.allocationId}
                          className="rounded-lg border border-[#E4EAF2] bg-[#F8FAFC] p-3 flex items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <p className="font-semibold text-[#0F172A]">
                              {reqMap[al.requisitionId]?.title ?? al.requisitionId}
                            </p>
                            <p className="text-[#64748B] tabular-nums mt-0.5">
                              Đã giới thiệu: <strong>{al.referredCount}</strong> / {al.targetQuota} người
                            </p>
                          </div>
                          <L3StatusPill status={al.status} />
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Referrals */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-[#475569]">
                      Ứng viên đã giới thiệu
                    </h4>
                    {!currentRole.readOnly && canRefer && (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        icon={<UserPlus className="w-3.5 h-3.5" />}
                        onClick={() => {
                          setRefAllocId(partnerAllocations[0]?.allocationId ?? '');
                          setRefPersonId(visiblePersons[0]?.personId ?? '');
                          setRefEvidenceId(evidences[0]?.evidenceId ?? 'EVD-VMS-01');
                          setRefModal(true);
                        }}
                      >
                        Ghi nhận giới thiệu
                      </Button>
                    )}
                  </div>
                  <div className="space-y-2">
                    {partnerReferrals.length === 0 ? (
                      <p className="text-xs text-[#64748B]">Chưa có ứng viên nào được giới thiệu.</p>
                    ) : (
                      partnerReferrals.map((ref) => (
                        <div
                          key={ref.referralId}
                          className="rounded-lg border border-[#E4EAF2] p-3 flex items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <p className="font-semibold text-[#0F172A]">
                              {personMap[ref.personId]?.fullName ?? ref.personId}
                            </p>
                            <p className="text-[#64748B] text-[11px] mt-0.5">
                              Ngày giới thiệu: {formatDateVn(ref.referredAt)}
                            </p>
                          </div>
                          <L3StatusPill status={ref.attributionStatus} />
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {currentRole.readOnly && (
                  <LockedButton
                    label="Quản trị đối tác bị khóa"
                    reason="Tài khoản hiện tại chỉ có quyền xem."
                  />
                )}
              </CardBody>
            </Card>
          ) : (
            <Card>
              <CardBody className="text-center py-10 text-xs text-[#64748B]">
                Chọn đối tác để xem điều khoản và chỉ tiêu phân bổ.
              </CardBody>
            </Card>
          )}
        </div>
      </div>

      {/* Modal 1: Create Partner + Initial Term */}
      <Modal
        open={newPartnerModal}
        onClose={() => setNewPartnerModal(false)}
        title="Thêm đối tác cung ứng mới"
        subtitle="Thiết lập thông tin đối tác và mức phí nhận việc ban đầu."
        size="lg"
        footer={
          <>
            <Button variant="secondary" disabled={busy} onClick={() => setNewPartnerModal(false)}>
              Hủy
            </Button>
            <Button
              variant="primary"
              disabled={busy}
              onClick={(e) => void handleCreatePartnerWithTerm(e)}
            >
              {busy ? 'Đang lưu...' : 'Lưu đối tác'}
            </Button>
          </>
        }
      >
        <form onSubmit={(e) => void handleCreatePartnerWithTerm(e)} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <TextInput
              label="Mã đối tác (tùy chọn)"
              value={npCode}
              onChange={(e) => setNpCode(e.target.value)}
              placeholder="Tự sinh nếu để trống"
            />
            <SelectInput
              label="Hạng đối tác"
              value={npTier}
              onChange={(e) => setNpTier(e.target.value as 'STRATEGIC' | 'STANDARD')}
              options={[
                { value: 'STANDARD', label: 'Tiêu chuẩn' },
                { value: 'STRATEGIC', label: 'Chiến lược' },
              ]}
            />
          </div>
          <TextInput
            label="Tên đối tác cung ứng"
            required
            value={npName}
            onChange={(e) => setNpName(e.target.value)}
            placeholder="Công ty Cung ứng Nhân lực Bình Minh"
          />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <SelectInput
              label="Khu vực hoạt động"
              value={npHubId}
              onChange={(e) => setNpHubId(e.target.value)}
              options={hubs.map((h) => ({ value: h.hubId, label: h.name }))}
            />
            <TextInput
              label="Năng lực/tháng"
              type="number"
              value={npCapacity}
              onChange={(e) => setNpCapacity(e.target.value)}
            />
            <TextInput
              label="Phí nhận việc (đ)"
              type="number"
              required
              value={npFeeRate}
              onChange={(e) => setNpFeeRate(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <TextInput
              label="Hiệu lực từ"
              type="date"
              required
              value={npEffFrom}
              onChange={(e) => setNpEffFrom(e.target.value)}
            />
            <TextInput
              label="Hiệu lực đến"
              type="date"
              value={npEffTo}
              onChange={(e) => setNpEffTo(e.target.value)}
            />
          </div>
        </form>
      </Modal>

      {/* Modal 2: Add Partner Term */}
      <Modal
        open={termModal}
        onClose={() => setTermModal(false)}
        title={`Thêm điều khoản phí — ${selectedPartner?.name ?? ''}`}
        subtitle="Thời gian hiệu lực không được trùng với điều khoản đang áp dụng."
        footer={
          <>
            <Button variant="secondary" disabled={busy} onClick={() => setTermModal(false)}>
              Hủy
            </Button>
            <Button variant="primary" disabled={busy} onClick={(e) => void handleAddTerm(e)}>
              {busy ? 'Đang lưu...' : 'Lưu điều khoản'}
            </Button>
          </>
        }
      >
        <form onSubmit={(e) => void handleAddTerm(e)} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <TextInput
              label="Mức phí nhận việc (đ)"
              type="number"
              required
              value={termFeeRate}
              onChange={(e) => setTermFeeRate(e.target.value)}
            />
            <SelectInput
              label="Điều kiện thanh toán"
              value={termPaymentTerms}
              onChange={(e) => setTermPaymentTerms(e.target.value)}
              options={[
                { value: 'D1_CONFIRMED', label: 'Khi xác nhận đi làm' },
                { value: 'D30_CONFIRMED', label: 'Khi đủ 30 ngày làm việc' },
              ]}
            />
            <TextInput
              label="Hiệu lực từ"
              type="date"
              required
              value={termEffFrom}
              onChange={(e) => setTermEffFrom(e.target.value)}
            />
            <TextInput
              label="Hiệu lực đến (trống = không hạn)"
              type="date"
              value={termEffTo}
              onChange={(e) => setTermEffTo(e.target.value)}
            />
          </div>
        </form>
      </Modal>

      {/* Modal 3: Create Allocation */}
      <Modal
        open={allocModal}
        onClose={() => setAllocModal(false)}
        title={`Giao chỉ tiêu — ${selectedPartner?.name ?? ''}`}
        subtitle="Chọn đơn tuyển đang mở trong khu vực để giao chỉ tiêu cho đối tác."
        footer={
          <>
            <Button variant="secondary" disabled={busy} onClick={() => setAllocModal(false)}>
              Hủy
            </Button>
            <Button
              variant="primary"
              disabled={busy}
              onClick={(e) => void handleCreateAllocation(e)}
            >
              {busy ? 'Đang giao...' : 'Giao chỉ tiêu'}
            </Button>
          </>
        }
      >
        <form onSubmit={(e) => void handleCreateAllocation(e)} className="space-y-3">
          <SelectInput
            label="Đơn tuyển đang mở"
            required
            value={allocReqId}
            onChange={(e) => setAllocReqId(e.target.value)}
            options={
              visibleOpenReqs.length > 0
                ? visibleOpenReqs.map((r) => ({
                    value: r.requisitionId,
                    label: r.title,
                  }))
                : [{ value: '', label: 'Không có đơn tuyển nào đang mở' }]
            }
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <TextInput
              label="Số lượng giao"
              type="number"
              required
              value={allocQuota}
              onChange={(e) => setAllocQuota(e.target.value)}
            />
            <TextInput
              label="Hạn hoàn thành"
              type="date"
              value={allocDueAt}
              onChange={(e) => setAllocDueAt(e.target.value)}
            />
          </div>
        </form>
      </Modal>

      {/* Modal 4: Record Referral */}
      <Modal
        open={refModal}
        onClose={() => setRefModal(false)}
        title={`Ghi nhận ứng viên giới thiệu — ${selectedPartner?.name ?? ''}`}
        subtitle="Nếu ứng viên đã được đối tác khác gửi trên cùng đơn, hệ thống sẽ tự động mở xử lý trùng nguồn và tạm giữ phí."
        footer={
          <>
            <Button variant="secondary" disabled={busy} onClick={() => setRefModal(false)}>
              Hủy
            </Button>
            <Button
              variant="primary"
              disabled={busy}
              onClick={(e) => void handleRecordReferral(e)}
            >
              {busy ? 'Đang lưu...' : 'Ghi nhận giới thiệu'}
            </Button>
          </>
        }
      >
        <form onSubmit={(e) => void handleRecordReferral(e)} className="space-y-3">
          <SelectInput
            label="Đơn tuyển đã giao"
            required
            value={refAllocId}
            onChange={(e) => setRefAllocId(e.target.value)}
            options={
              partnerAllocations.length > 0
                ? partnerAllocations.map((al) => ({
                    value: al.allocationId,
                    label: reqMap[al.requisitionId]?.title ?? al.requisitionId,
                  }))
                : [{ value: '', label: 'Chưa có đơn tuyển nào được giao' }]
            }
          />
          <SelectInput
            label="Ứng viên được giới thiệu"
            required
            value={refPersonId}
            onChange={(e) => setRefPersonId(e.target.value)}
            options={visiblePersons.map((p) => ({
              value: p.personId,
              label: `${p.fullName} (${p.phoneMasked})`,
            }))}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {evidences.length > 0 ? (
              <SelectInput
                label="Chứng từ xác nhận nguồn"
                required
                value={refEvidenceId}
                onChange={(e) => setRefEvidenceId(e.target.value)}
                options={evidences.map((ev) => ({
                  value: ev.evidenceId,
                  label: ev.title || ev.evidenceId,
                }))}
              />
            ) : (
              <TextInput
                label="Mã chứng từ xác nhận nguồn"
                required
                value={refEvidenceId}
                onChange={(e) => setRefEvidenceId(e.target.value)}
              />
            )}
            <TextInput
              label="Kênh tiếp nhận"
              value={refIntakePoint}
              onChange={(e) => setRefIntakePoint(e.target.value)}
            />
          </div>
        </form>
      </Modal>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default PartnersPage;
