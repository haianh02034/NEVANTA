import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  PauseCircle,
  Plus,
  ShieldAlert,
  CheckCircle2,
  FileSpreadsheet,
  GitCompare,
} from 'lucide-react';
import { useNevantaStore } from '../../../store/useNevantaStore';
import { PageHeader } from '../../../components/layout';
import { resolveUserName } from '../../../utils/displayNames';
import {
  KpiCard,
  Card,
  CardHeader,
  CardBody,
  HighlightMetricBar,
  FilterBar,
  SelectInput,
  TextInput,
  DataTable,
  L3StatusPill,
  StatusPill,
  Callout,
  Button,
  LockedButton,
  ReadOnlyField,
  Modal,
  ToastBanner,
  type ToastMessage,
  type DataTableColumn,
} from '../../../components/ui';
import type { Charge, ChargeAdjustment, ChargeDirection } from '../../../types/domain';

const FEE_TYPE_LABELS: Record<string, string> = {
  START_FEE: 'Phí nhận việc',
  START: 'Phí nhận việc',
  BONUS_D30_K03A: 'Thưởng gắn bó 30 ngày',
  BONUS_D60_K03A: 'Thưởng gắn bó 60 ngày',
  BONUS_D90_K03A: 'Thưởng gắn bó 90 ngày',
  PARTNER_SOURCE_FEE: 'Phí nguồn đối tác',
};

const MILESTONE_LABELS: Record<string, string> = {
  D1: 'Ngày nhận việc',
  D30: 'Mốc 30 ngày',
  D60: 'Mốc 60 ngày',
  D90: 'Mốc 90 ngày',
};

const OBJECT_TYPE_LABELS: Record<string, string> = {
  PLACEMENT: 'Hồ sơ đi làm',
  PERSON_REFERRAL: 'Giới thiệu ứng viên',
  REFERRAL: 'Giới thiệu nguồn',
};

const ADJUSTMENT_TYPE_LABELS: Record<string, string> = {
  WARRANTY_REFUND: 'Hoàn phí bảo hành',
  REPLACE_OFFSET: 'Cấn trừ thay thế',
  POST_INVOICE_CORRECTION: 'Điều chỉnh sau hóa đơn',
};

const DOCUMENT_TYPE_LABELS: Record<string, string> = {
  INVOICE: 'Hóa đơn',
  PAYMENT_ORDER: 'Lệnh chi',
  CREDIT_NOTE: 'Phiếu điều chỉnh',
};

const formatVnDate = (iso?: string) => {
  if (!iso) return '—';
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
};

const ChargesPage: React.FC = () => {
  const {
    currentRole,
    charges,
    chargeDocuments,
    chargeAdjustments,
    feeRules,
    partnerTerms,
    persons,
    customers,
    partners,
    placements,
    referrals,
    hubs,
    isHubVisible,
    createCharge,
    updateChargeStatus,
  } = useNevantaStore();

  const [search, setSearch] = useState('');
  const [directionFilter, setDirectionFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedId, setSelectedId] = useState<string>(charges[0]?.chargeId ?? '');
  const [modalOpen, setModalOpen] = useState(false);

  // Create Charge Modal Form
  const [newDir, setNewDir] = useState<ChargeDirection>('RECEIVABLE_CUSTOMER');
  const [newCounterpartyId, setNewCounterpartyId] = useState('');
  const [newObjectType, setNewObjectType] = useState<'PLACEMENT' | 'PERSON_REFERRAL' | 'REFERRAL'>('PLACEMENT');
  const [newObjectRefId, setNewObjectRefId] = useState(placements[0]?.placementId ?? 'PLC-01');
  const [newPersonId, setNewPersonId] = useState('');
  const [newFeeType, setNewFeeType] = useState<Charge['feeType']>('START_FEE');
  const [newMilestone, setNewMilestone] = useState<'D1' | 'D30' | 'D60' | 'D90'>('D1');
  const [newFeeRuleId, setNewFeeRuleId] = useState('');
  const [newPartnerTermId, setNewPartnerTermId] = useState('');
  const [newAmount, setNewAmount] = useState('1800000');

  const [docNumber, setDocNumber] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const visiblePlacements = useMemo(
    () => placements.filter((p) => isHubVisible(p.hubId)),
    [placements, isHubVisible]
  );

  const visiblePersons = useMemo(
    () => persons.filter((p) => isHubVisible(p.hubId)),
    [persons, isHubVisible]
  );

  const getPersonLabel = (personId?: string) => {
    if (!personId) return 'Chưa gắn người lao động';
    const p = persons.find((x) => x.personId === personId);
    return p ? p.fullName : personId;
  };

  const getPartnerName = (partnerId: string) =>
    partners.find((p) => p.partnerId === partnerId)?.name ?? partnerId;

  const visibleCharges = useMemo(() => {
    return charges
      .filter((c) => isHubVisible(c.hubId))
      .filter((c) => directionFilter === 'ALL' || c.direction === directionFilter)
      .filter((c) => statusFilter === 'ALL' || c.chargeStatus === statusFilter)
      .filter((c) => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        const personName = getPersonLabel(c.personId).toLowerCase();
        return (
          c.counterpartyName.toLowerCase().includes(q) ||
          personName.includes(q) ||
          c.chargeId.toLowerCase().includes(q)
        );
      });
  }, [charges, isHubVisible, directionFilter, statusFilter, search, persons]);

  const selected = visibleCharges.find((c) => c.chargeId === selectedId) ?? visibleCharges[0] ?? null;

  const selectedDocs = useMemo(
    () => (selected ? chargeDocuments.filter((d) => d.chargeId === selected.chargeId) : []),
    [chargeDocuments, selected]
  );

  const selectedAdjustments = useMemo(
    () => (selected ? chargeAdjustments.filter((a) => a.chargeId === selected.chargeId) : []),
    [chargeAdjustments, selected]
  );

  const visibleAdjustments = useMemo(() => {
    const visibleIds = new Set(visibleCharges.map((c) => c.chargeId));
    return chargeAdjustments.filter((a) => visibleIds.has(a.chargeId));
  }, [chargeAdjustments, visibleCharges]);

  const receivableTotal = visibleCharges
    .filter((c) => c.direction === 'RECEIVABLE_CUSTOMER' && c.chargeStatus !== 'CANCELLED')
    .reduce((s, c) => s + c.amount, 0);
  const payableTotal = visibleCharges
    .filter((c) => c.direction === 'PAYABLE_PARTNER' && c.chargeStatus !== 'CANCELLED')
    .reduce((s, c) => s + c.amount, 0);
  const onHoldCount = visibleCharges.filter((c) => c.chargeStatus === 'ON_HOLD').length;

  const canOperateCommercial =
    !currentRole.readOnly && ['ACT-01', 'ACT-10', 'ACT-12', 'ACT-06'].includes(currentRole.roleId);
  const canUpdateStatus =
    !currentRole.readOnly && ['ACT-01', 'ACT-10', 'ACT-12'].includes(currentRole.roleId);

  const handleCreateCharge = async () => {
    const refId = newObjectRefId.trim();
    const isPlacement = newObjectType === 'PLACEMENT';
    const pl = isPlacement
      ? placements.find((p) => p.placementId === refId) ??
        visiblePlacements[0] ??
        placements[0]
      : undefined;

    const matchedReferral = !isPlacement
      ? referrals.find(
          (r) =>
            r.referralId === refId ||
            `${r.personId}-${r.requisitionId}` === refId
        ) ??
        (newDir === 'PAYABLE_PARTNER' && newCounterpartyId
          ? referrals.find(
              (r) => r.partnerId === newCounterpartyId && isHubVisible(r.hubId ?? '')
            ) ?? referrals.find((r) => r.partnerId === newCounterpartyId)
          : undefined)
      : undefined;

    const resolvedPersonId = isPlacement
      ? pl?.personId ?? persons[0]?.personId ?? ''
      : newPersonId || matchedReferral?.personId || '';

    const resolvedPlacementId = isPlacement ? pl?.placementId : undefined;
    const resolvedObjectRefId = isPlacement
      ? refId || pl?.placementId || 'PLC-01'
      : refId || matchedReferral?.referralId || '';

    if (!resolvedObjectRefId) {
      setToast({ ok: false, text: 'Vui lòng chọn hoặc nhập hồ sơ liên quan.' });
      return;
    }

    const cust =
      customers.find((c) => c.customerId === (newCounterpartyId || pl?.customerId)) ??
      customers.find((c) => isHubVisible(c.hubId)) ??
      customers[0];
    const partner =
      partners.find((p) => p.partnerId === (newCounterpartyId || matchedReferral?.partnerId)) ??
      partners[0];

    const counterpartyId =
      newDir === 'RECEIVABLE_CUSTOMER'
        ? cust?.customerId ?? 'KH-01'
        : partner?.partnerId ?? 'DT-A';
    const counterpartyName =
      newDir === 'RECEIVABLE_CUSTOMER'
        ? cust?.name ?? 'Khách hàng'
        : partner?.name ?? 'Đối tác';

    const selectedPerson = resolvedPersonId
      ? persons.find((p) => p.personId === resolvedPersonId)
      : undefined;
    const resolvedHubId = isPlacement
      ? pl?.hubId ?? cust?.hubId ?? 'HUB-DHP'
      : matchedReferral?.hubId ??
        selectedPerson?.hubId ??
        (newDir === 'RECEIVABLE_CUSTOMER' ? cust?.hubId : partner?.hubIds[0]) ??
        hubs.find((h) => isHubVisible(h.hubId))?.hubId ??
        hubs[0]?.hubId ??
        'HUB-DHP';

    setSubmitting(true);
    try {
      const res = await createCharge({
        direction: newDir,
        counterpartyId,
        counterpartyName,
        hubId: resolvedHubId,
        personId: (resolvedPersonId || null) as unknown as string,
        placementId: resolvedPlacementId,
        objectType: newObjectType,
        objectRefId: resolvedObjectRefId,
        feeType: newFeeType,
        milestone: newMilestone,
        amount: Number(newAmount) || 0,
        feeRuleId: newFeeRuleId || undefined,
        partnerTermId: newPartnerTermId || undefined,
      });
      setToast({ ok: res.ok, text: res.message });
      if (res.ok && res.data) {
        setSelectedId(res.data.chargeId);
        setModalOpen(false);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (chargeId: string, nextStatus: Charge['chargeStatus']) => {
    setSubmitting(true);
    try {
      const res = await updateChargeStatus(
        chargeId,
        nextStatus,
        docNumber.trim() || undefined
      );
      setToast({ ok: res.ok, text: res.message });
      if (res.ok) setDocNumber('');
    } finally {
      setSubmitting(false);
    }
  };

  const columns: DataTableColumn<Charge>[] = [
    {
      key: 'id',
      header: 'Khách hàng / Đối tác',
      render: (c) => (
        <div>
          <p className="font-semibold text-[#0F172A]">{c.counterpartyName}</p>
          <p className="text-xs text-[#64748B]">{getPersonLabel(c.personId)}</p>
        </div>
      ),
    },
    {
      key: 'direction',
      header: 'Loại công nợ',
      render: (c) =>
        c.direction === 'RECEIVABLE_CUSTOMER' ? (
          <StatusPill label="Phải thu KH" tone="info" />
        ) : (
          <StatusPill label="Phải trả ĐT" tone="warning" />
        ),
    },
    {
      key: 'key',
      header: 'Loại phí & Mốc',
      render: (c) => (
        <div>
          <p className="font-medium text-[#0F172A]">
            {FEE_TYPE_LABELS[c.feeType] ?? c.feeType}
          </p>
          <p className="text-xs text-[#64748B]">
            {MILESTONE_LABELS[c.milestone] ?? c.milestone}
          </p>
        </div>
      ),
    },
    {
      key: 'amount',
      header: 'Số tiền',
      align: 'right',
      render: (c) => (
        <span className="font-bold tabular-nums text-[#0F172A]">
          {c.amount.toLocaleString('vi-VN')} đ
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Trạng thái',
      render: (c) => <L3StatusPill status={c.chargeStatus} />,
    },
  ];

  const adjustmentColumns: DataTableColumn<ChargeAdjustment>[] = [
    {
      key: 'type',
      header: 'Loại điều chỉnh',
      render: (a) => {
        const parentCharge = charges.find((c) => c.chargeId === a.chargeId);
        return (
          <div>
            <StatusPill
              label={ADJUSTMENT_TYPE_LABELS[a.adjustmentType] ?? a.adjustmentType}
              tone="warning"
            />
            <p className="text-xs text-[#64748B] mt-1">
              {parentCharge
                ? `${parentCharge.counterpartyName} · ${getPersonLabel(parentCharge.personId)}`
                : a.chargeId}
            </p>
          </div>
        );
      },
    },
    {
      key: 'reason',
      header: 'Lý do',
      render: (a) => <span className="text-xs text-[#475569]">{a.reason}</span>,
    },
    {
      key: 'amt',
      header: 'Số tiền',
      align: 'right',
      render: (a) => (
        <span className="font-bold tabular-nums text-[#C92A3E]">
          {a.adjustmentAmount.toLocaleString('vi-VN')} đ
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Trạng thái',
      render: (a) => <L3StatusPill status={a.status} />,
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Công nợ & Hóa đơn"
        subtitle="Theo dõi khoản phải thu khách hàng, phải trả đối tác, khoản tạm giữ và điều chỉnh hoàn phí."
        actions={
          canOperateCommercial ? (
            <Button
              size="sm"
              icon={<Plus className="w-4 h-4" />}
              onClick={() => {
                setNewObjectType('PLACEMENT');
                setNewObjectRefId(visiblePlacements[0]?.placementId ?? 'PLC-01');
                setNewPersonId('');
                setModalOpen(true);
              }}
              disabled={submitting}
            >
              Tạo khoản phí mới
            </Button>
          ) : (
            <StatusPill label="Chỉ xem" tone="neutral" />
          )
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Phải thu khách hàng"
          value={receivableTotal.toLocaleString('vi-VN')}
          unit="đ"
          icon={<ArrowDownLeft className="w-4 h-4" />}
          variant="hero"
        />
        <KpiCard
          label="Phải trả đối tác"
          value={payableTotal.toLocaleString('vi-VN')}
          unit="đ"
          icon={<ArrowUpRight className="w-4 h-4" />}
          variant="neutral"
        />
        <KpiCard
          label="Đang tạm giữ"
          value={onHoldCount}
          unit="khoản"
          icon={<PauseCircle className="w-4 h-4" />}
          variant="warning"
        />
        <KpiCard
          label="Phiếu điều chỉnh phí"
          value={visibleAdjustments.length}
          unit="phiếu"
          icon={<GitCompare className="w-4 h-4" />}
          variant="neutral"
        />
      </div>

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Tìm theo tên khách hàng, đối tác hoặc người lao động..."
      >
        <div className="w-full sm:w-48">
          <SelectInput
            value={directionFilter}
            onChange={(e) => setDirectionFilter(e.target.value)}
            options={[
              { value: 'ALL', label: 'Tất cả loại công nợ' },
              { value: 'RECEIVABLE_CUSTOMER', label: 'Phải thu khách hàng' },
              { value: 'PAYABLE_PARTNER', label: 'Phải trả đối tác' },
            ]}
          />
        </div>
        <div className="w-full sm:w-48">
          <SelectInput
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { value: 'ALL', label: 'Tất cả trạng thái' },
              { value: 'DRAFT', label: 'Bản nháp' },
              { value: 'ON_HOLD', label: 'Đang tạm giữ' },
              { value: 'DOCUMENT_REVIEW', label: 'Kiểm tra chứng từ' },
              { value: 'APPROVED', label: 'Đã phê duyệt' },
              { value: 'INVOICED', label: 'Đã xuất hóa đơn' },
              { value: 'PAYMENT_ORDERED', label: 'Đã lập lệnh chi' },
              { value: 'SETTLED', label: 'Đã thanh toán' },
              { value: 'CANCELLED', label: 'Đã hủy / Thay thế' },
            ]}
          />
        </div>
      </FilterBar>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-5">
          <DataTable
            columns={columns}
            data={visibleCharges}
            rowKey={(c) => c.chargeId}
            selectedKey={selected?.chargeId}
            onSelectRow={(c) => setSelectedId(c.chargeId)}
            sourceFooter="Hệ thống tự động chặn tạo trùng khoản phí cho cùng người lao động và mốc tính."
          />

          {visibleAdjustments.length > 0 && (
            <Card>
              <CardHeader
                title="Điều chỉnh & Hoàn phí"
                subtitle="Các khoản hoàn phí bảo hành, cấn trừ hoặc điều chỉnh sau hóa đơn"
                right={<FileSpreadsheet className="w-4 h-4 text-[#1D5CE5]" />}
              />
              <CardBody className="p-0">
                <DataTable
                  columns={adjustmentColumns}
                  data={visibleAdjustments}
                  rowKey={(a) => a.adjustmentId}
                />
              </CardBody>
            </Card>
          )}
        </div>

        <div className="lg:col-span-5 space-y-4">
          {selected && (
            <Card>
              <CardHeader
                title={selected.counterpartyName}
                subtitle={getPersonLabel(selected.personId)}
                right={<L3StatusPill status={selected.chargeStatus} />}
              />
              <CardBody className="space-y-4">
                <HighlightMetricBar
                  label={
                    selected.direction === 'RECEIVABLE_CUSTOMER'
                      ? 'Phải thu khách hàng'
                      : 'Phải trả đối tác'
                  }
                  sublabel={`${FEE_TYPE_LABELS[selected.feeType] ?? selected.feeType} · ${
                    MILESTONE_LABELS[selected.milestone] ?? selected.milestone
                  }`}
                  value={`${selected.amount.toLocaleString('vi-VN')} đ`}
                />

                {selected.chargeStatus === 'ON_HOLD' && (
                  <Callout tone="warning" title="Khoản phí đang tạm giữ">
                    <span className="inline-flex items-center gap-1.5">
                      <ShieldAlert className="w-4 h-4 shrink-0" />
                      {selected.holdReason ??
                        'Đang chờ xử lý tranh chấp nguồn ứng viên trước khi thanh toán.'}
                    </span>
                  </Callout>
                )}

                {selected.supersededByChargeId && (
                  <Callout tone="info" title="Khoản phí đã được thay thế">
                    Khoản phí này đã được thay thế bằng khoản phí mới ở mốc cao hơn.
                  </Callout>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <ReadOnlyField
                    label="Nguồn phát sinh"
                    value={OBJECT_TYPE_LABELS[selected.objectType] ?? selected.objectType}
                  />
                  <ReadOnlyField
                    label="Cụm vận hành"
                    value={hubs.find((h) => h.hubId === selected.hubId)?.name ?? selected.hubId}
                  />
                  <ReadOnlyField
                    label="Người lập"
                    value={resolveUserName(selected.createdBy)}
                  />
                  <ReadOnlyField
                    label="Ngày lập"
                    value={formatVnDate(selected.createdAt)}
                  />
                </div>

                {selectedDocs.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-[#475569]">Chứng từ đã phát hành</p>
                    {selectedDocs.map((d) => (
                      <div
                        key={d.documentId}
                        className="rounded-lg border border-[#E4EAF2] px-3 py-2 text-xs flex justify-between items-center"
                      >
                        <span>
                          <strong>{DOCUMENT_TYPE_LABELS[d.documentType] ?? d.documentType}</strong> ·{' '}
                          {d.documentNumber}
                        </span>
                        <L3StatusPill status={d.documentStatus} />
                      </div>
                    ))}
                  </div>
                )}

                {selectedAdjustments.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-[#475569]">Điều chỉnh liên quan</p>
                    {selectedAdjustments.map((adj) => (
                      <div
                        key={adj.adjustmentId}
                        className="rounded-lg border border-[#FECDD3] bg-[#FEECEE]/40 px-3 py-2 text-xs flex justify-between items-center gap-2"
                      >
                        <span>
                          <strong>
                            {ADJUSTMENT_TYPE_LABELS[adj.adjustmentType] ?? adj.adjustmentType}
                          </strong>
                          : {adj.reason}
                        </span>
                        <span className="font-bold text-[#C92A3E] tabular-nums shrink-0">
                          {adj.adjustmentAmount.toLocaleString('vi-VN')} đ
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="pt-2 border-t border-[#E4EAF2] space-y-2.5">
                  <p className="text-xs font-semibold text-[#475569]">Cập nhật trạng thái</p>
                  {!canUpdateStatus ? (
                    <LockedButton
                      label="Cập nhật chứng từ"
                      reason={
                        currentRole.readOnly
                          ? 'Tài khoản này chỉ có quyền xem.'
                          : 'Chỉ Kinh doanh, Tài chính hoặc Trưởng dự án được cập nhật trạng thái phí.'
                      }
                    />
                  ) : selected.chargeStatus === 'ON_HOLD' ? (
                    <LockedButton
                      label="Xuất hóa đơn / Lập lệnh chi"
                      reason="Khoản phí đang tạm giữ do tranh chấp nguồn. Cần phân xử xong trước khi tiếp tục."
                    />
                  ) : (
                    <div className="space-y-2">
                      <TextInput
                        label="Số hóa đơn / Lệnh chi (không bắt buộc)"
                        value={docNumber}
                        onChange={(e) => setDocNumber(e.target.value)}
                        placeholder={
                          selected.direction === 'RECEIVABLE_CUSTOMER'
                            ? 'VD: HD-2027-001'
                            : 'VD: UNC-2027-001'
                        }
                      />
                      <div className="flex flex-wrap gap-2">
                        {(selected.chargeStatus === 'DRAFT' ||
                          selected.chargeStatus === 'DOCUMENT_REVIEW') && (
                          <Button
                            size="sm"
                            disabled={submitting}
                            onClick={() => handleStatusChange(selected.chargeId, 'APPROVED')}
                          >
                            Duyệt khoản phí
                          </Button>
                        )}
                        {selected.direction === 'RECEIVABLE_CUSTOMER' ? (
                          <Button
                            size="sm"
                            variant="primary"
                            icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                            disabled={
                              submitting ||
                              selected.chargeStatus === 'INVOICED' ||
                              selected.chargeStatus === 'SETTLED' ||
                              selected.chargeStatus === 'CANCELLED'
                            }
                            onClick={() => handleStatusChange(selected.chargeId, 'INVOICED')}
                          >
                            Xuất hóa đơn
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="primary"
                            icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                            disabled={
                              submitting ||
                              selected.chargeStatus === 'PAYMENT_ORDERED' ||
                              selected.chargeStatus === 'SETTLED' ||
                              selected.chargeStatus === 'CANCELLED'
                            }
                            onClick={() => handleStatusChange(selected.chargeId, 'PAYMENT_ORDERED')}
                          >
                            Lập lệnh chi
                          </Button>
                        )}
                        {selected.chargeStatus !== 'SETTLED' &&
                          selected.chargeStatus !== 'CANCELLED' && (
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={submitting}
                              onClick={() => handleStatusChange(selected.chargeId, 'SETTLED')}
                            >
                              Đã thanh toán
                            </Button>
                          )}
                      </div>
                    </div>
                  )}
                </div>
              </CardBody>
            </Card>
          )}
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Tạo khoản phí mới"
        subtitle="Hệ thống tự động kiểm tra chống trùng khoản phí cùng mốc và tự động cấn trừ nếu áp dụng quy tắc thay thế."
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Hủy
            </Button>
            <Button onClick={handleCreateCharge} disabled={submitting}>
              {submitting ? 'Đang tạo...' : 'Tạo khoản phí'}
            </Button>
          </>
        }
      >
        <div className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <SelectInput
              label="Loại công nợ"
              value={newDir}
              onChange={(e) => {
                const dir = e.target.value as ChargeDirection;
                setNewDir(dir);
                setNewCounterpartyId('');
              }}
              options={[
                { value: 'RECEIVABLE_CUSTOMER', label: 'Phải thu khách hàng' },
                { value: 'PAYABLE_PARTNER', label: 'Phải trả đối tác' },
              ]}
            />
            <SelectInput
              label={newDir === 'RECEIVABLE_CUSTOMER' ? 'Khách hàng' : 'Đối tác nguồn'}
              value={newCounterpartyId}
              onChange={(e) => setNewCounterpartyId(e.target.value)}
              options={
                newDir === 'RECEIVABLE_CUSTOMER'
                  ? [
                      {
                        value: '',
                        label:
                          newObjectType === 'PLACEMENT'
                            ? 'Tự lấy theo hồ sơ đi làm'
                            : 'Chọn khách hàng mặc định',
                      },
                      ...customers.map((c) => ({ value: c.customerId, label: c.name })),
                    ]
                  : [
                      { value: '', label: 'Chọn đối tác mặc định' },
                      ...partners.map((p) => ({ value: p.partnerId, label: p.name })),
                    ]
              }
            />
            <SelectInput
              label="Nguồn phát sinh"
              value={newObjectType}
              onChange={(e) => {
                const nextType = e.target.value as 'PLACEMENT' | 'PERSON_REFERRAL' | 'REFERRAL';
                setNewObjectType(nextType);
                if (nextType === 'PLACEMENT') {
                  setNewObjectRefId(visiblePlacements[0]?.placementId ?? 'PLC-01');
                  setNewPersonId('');
                } else if (placements.some((p) => p.placementId === newObjectRefId)) {
                  setNewObjectRefId(referrals[0]?.referralId ?? '');
                  setNewPersonId('');
                }
              }}
              options={[
                { value: 'PLACEMENT', label: 'Hồ sơ đi làm' },
                { value: 'REFERRAL', label: 'Giới thiệu nguồn' },
                { value: 'PERSON_REFERRAL', label: 'Giới thiệu ứng viên' },
              ]}
            />
            {newObjectType === 'PLACEMENT' && visiblePlacements.length > 0 ? (
              <SelectInput
                label="Hồ sơ đi làm"
                value={newObjectRefId}
                onChange={(e) => setNewObjectRefId(e.target.value)}
                options={visiblePlacements.map((pl) => ({
                  value: pl.placementId,
                  label: `${getPersonLabel(pl.personId)} (${
                    customers.find((c) => c.customerId === pl.customerId)?.name ?? pl.customerId
                  })`,
                }))}
              />
            ) : (
              <TextInput
                label="Mã hồ sơ giới thiệu"
                value={newObjectRefId}
                onChange={(e) => setNewObjectRefId(e.target.value)}
                placeholder="VD: REF-01"
              />
            )}
            {newObjectType !== 'PLACEMENT' && (
              <SelectInput
                label="Người lao động (tùy chọn)"
                value={newPersonId}
                onChange={(e) => setNewPersonId(e.target.value)}
                options={[
                  { value: '', label: 'Tự lấy theo hồ sơ giới thiệu' },
                  ...visiblePersons.map((p) => ({
                    value: p.personId,
                    label: p.fullName,
                  })),
                ]}
              />
            )}
            <SelectInput
              label="Loại phí"
              value={newFeeType}
              onChange={(e) => setNewFeeType(e.target.value as Charge['feeType'])}
              options={[
                { value: 'START_FEE', label: 'Phí nhận việc' },
                { value: 'BONUS_D30_K03A', label: 'Thưởng gắn bó 30 ngày' },
                { value: 'BONUS_D60_K03A', label: 'Thưởng gắn bó 60 ngày' },
                { value: 'BONUS_D90_K03A', label: 'Thưởng gắn bó 90 ngày' },
                { value: 'PARTNER_SOURCE_FEE', label: 'Phí nguồn đối tác' },
              ]}
            />
            <SelectInput
              label="Mốc tính phí"
              value={newMilestone}
              onChange={(e) => setNewMilestone(e.target.value as 'D1' | 'D30' | 'D60' | 'D90')}
              options={[
                { value: 'D1', label: 'Ngày nhận việc' },
                { value: 'D30', label: 'Mốc 30 ngày' },
                { value: 'D60', label: 'Mốc 60 ngày' },
                { value: 'D90', label: 'Mốc 90 ngày' },
              ]}
            />
            <SelectInput
              label="Quy tắc phí áp dụng (tùy chọn)"
              value={newFeeRuleId}
              onChange={(e) => setNewFeeRuleId(e.target.value)}
              options={[
                { value: '', label: 'Không chọn' },
                ...feeRules.map((fr) => ({
                  value: fr.feeRuleId,
                  label: `${FEE_TYPE_LABELS[fr.feeType] ?? fr.feeType} — ${fr.feeValue.toLocaleString(
                    'vi-VN'
                  )} đ`,
                })),
              ]}
            />
            {newDir === 'PAYABLE_PARTNER' && (
              <SelectInput
                label="Điều khoản đối tác (tùy chọn)"
                value={newPartnerTermId}
                onChange={(e) => setNewPartnerTermId(e.target.value)}
                options={[
                  { value: '', label: 'Không chọn' },
                  ...partnerTerms.map((pt) => ({
                    value: pt.partnerTermId,
                    label: `${getPartnerName(pt.partnerId)} — ${pt.feeRate.toLocaleString('vi-VN')} đ`,
                  })),
                ]}
              />
            )}
            <TextInput
              label="Số tiền (đ)"
              type="number"
              value={newAmount}
              onChange={(e) => setNewAmount(e.target.value)}
            />
          </div>
        </div>
      </Modal>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default ChargesPage;
