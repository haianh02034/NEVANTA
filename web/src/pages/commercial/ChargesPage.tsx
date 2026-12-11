import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  PauseCircle,
  Wallet,
  Plus,
  ShieldAlert,
  KeyRound,
  CheckCircle2,
} from 'lucide-react';
import { useNevantaStore } from '../../store/useNevantaStore';
import { PageHeader } from '../../components/layout';
import { resolveUserName } from '../../utils/displayNames';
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
} from '../../components/ui';
import type { Charge, ChargeDirection } from '../../types/domain';

const FEE_TYPE_LABELS: Record<string, string> = {
  START_FEE: 'Phí nhận việc',
  BONUS_D30_K03A: 'Thưởng mốc 30 ngày',
  PARTNER_SOURCE_FEE: 'Phí nguồn đối tác',
};

const MILESTONE_LABELS: Record<string, string> = {
  D1: 'Nhận việc',
  D30: 'Mốc 30 ngày',
  D60: 'Mốc 60 ngày',
  D90: 'Mốc 90 ngày',
};

const OBJECT_TYPE_LABELS: Record<string, string> = {
  PLACEMENT: 'Hồ sơ đi làm',
  REFERRAL: 'Giới thiệu nguồn',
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
    persons,
    customers,
    partners,
    placements,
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
  const [newObjectType, setNewObjectType] = useState<'PLACEMENT' | 'REFERRAL'>('PLACEMENT');
  const [newObjectRefId, setNewObjectRefId] = useState(placements[0]?.placementId ?? 'PLC-01');
  const [newFeeType, setNewFeeType] = useState<'START_FEE' | 'BONUS_D30_K03A' | 'PARTNER_SOURCE_FEE'>('START_FEE');
  const [newMilestone, setNewMilestone] = useState<'D1' | 'D30' | 'D60' | 'D90'>('D1');
  const [newAmount, setNewAmount] = useState('1800000');

  const [toast, setToast] = useState<ToastMessage | null>(null);

  const visibleCharges = useMemo(() => {
    return charges
      .filter((c) => isHubVisible(c.hubId))
      .filter((c) => directionFilter === 'ALL' || c.direction === directionFilter)
      .filter((c) => statusFilter === 'ALL' || c.chargeStatus === statusFilter)
      .filter((c) => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        return (
          c.chargeId.toLowerCase().includes(q) ||
          c.counterpartyName.toLowerCase().includes(q) ||
          c.entitlementKey.toLowerCase().includes(q)
        );
      });
  }, [charges, isHubVisible, directionFilter, statusFilter, search]);

  const selected = visibleCharges.find((c) => c.chargeId === selectedId) ?? visibleCharges[0] ?? null;

  const receivableTotal = visibleCharges
    .filter((c) => c.direction === 'RECEIVABLE_CUSTOMER' && c.chargeStatus !== 'CANCELLED')
    .reduce((s, c) => s + c.amount, 0);
  const payableTotal = visibleCharges
    .filter((c) => c.direction === 'PAYABLE_PARTNER' && c.chargeStatus !== 'CANCELLED')
    .reduce((s, c) => s + c.amount, 0);
  const onHoldCount = visibleCharges.filter((c) => c.chargeStatus === 'ON_HOLD').length;

  const getPersonLabel = (personId: string) => {
    const p = persons.find((x) => x.personId === personId);
    return p ? p.fullName : personId;
  };

  const handleCreateCharge = () => {
    const pl = placements.find((p) => p.placementId === newObjectRefId) ?? placements[0];
    const counterparty =
      newDir === 'RECEIVABLE_CUSTOMER'
        ? customers.find((c) => c.customerId === (pl?.customerId ?? 'KH-01'))
        : partners[0];
    const res = createCharge({
      direction: newDir,
      counterpartyId:
        newDir === 'RECEIVABLE_CUSTOMER'
          ? (counterparty as typeof customers[number])?.customerId ?? 'KH-01'
          : (counterparty as typeof partners[number])?.partnerId ?? 'DT-A',
      counterpartyName: counterparty?.name ?? 'Đối tác / Khách hàng',
      hubId: pl?.hubId ?? 'HUB-DHP',
      personId: pl?.personId ?? 'PER-01',
      placementId: pl?.placementId,
      objectType: newObjectType,
      objectRefId: newObjectRefId.trim(),
      feeType: newFeeType,
      milestone: newMilestone,
      amount: Number(newAmount) || 0,
    });
    setToast({ ok: res.ok, text: res.message });
    if (res.ok && res.data) {
      setSelectedId(res.data.chargeId);
      setModalOpen(false);
    }
  };

  const handleStatusChange = (chargeId: string, nextStatus: Charge['chargeStatus']) => {
    const res = updateChargeStatus(chargeId, nextStatus);
    setToast({ ok: res.ok, text: res.message });
  };

  const columns: DataTableColumn<Charge>[] = [
    {
      key: 'id',
      header: 'Đối tác / Người lao động',
      render: (c) => (
        <div>
          <p className="font-semibold text-[#0F172A]">{c.counterpartyName}</p>
          <p className="text-xs text-[#64748B]">
            {getPersonLabel(c.personId)} · {c.chargeId}
          </p>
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

  const previewKey = `${newObjectType}:${newObjectRefId}:${newFeeType}:${newMilestone}`;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Khoản phí, Hóa đơn & Tạm giữ"
        subtitle="Theo dõi khoản phải thu khách hàng, phải trả đối tác và tự động chặn tạo trùng khoản phí."
        badge={{ label: 'Chống trùng tự động', tone: 'info' }}
        actions={
          currentRole.readOnly ? (
            <StatusPill label="Chế độ chỉ đọc" tone="neutral" />
          ) : (
            <Button icon={<Plus className="w-4 h-4" />} onClick={() => setModalOpen(true)}>
              Tạo khoản phí mới
            </Button>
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
          label="Chênh lệch ròng dự kiến"
          value={(receivableTotal - payableTotal).toLocaleString('vi-VN')}
          unit="đ"
          icon={<Wallet className="w-4 h-4" />}
          variant="neutral"
        />
      </div>

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Tìm tên khách hàng, đối tác, mã khoản phí..."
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
              { value: 'APPROVED', label: 'Đã phê duyệt' },
              { value: 'INVOICED', label: 'Đã xuất hóa đơn' },
              { value: 'PAYMENT_ORDERED', label: 'Đã lập lệnh chi' },
              { value: 'SETTLED', label: 'Đã thanh toán' },
            ]}
          />
        </div>
      </FilterBar>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7">
          <DataTable
            columns={columns}
            data={visibleCharges}
            rowKey={(c) => c.chargeId}
            selectedKey={selected?.chargeId}
            onSelectRow={(c) => setSelectedId(c.chargeId)}
            sourceFooter="Hệ thống tự động chặn tạo trùng khoản phí theo hồ sơ, loại phí và mốc tính phí"
          />
        </div>

        <div className="lg:col-span-5 space-y-4">
          {selected && (
            <Card>
              <CardHeader
                title={selected.counterpartyName}
                subtitle={`${getPersonLabel(selected.personId)} · Mã ${selected.chargeId}`}
                right={<L3StatusPill status={selected.chargeStatus} />}
              />
              <CardBody className="space-y-4">
                <HighlightMetricBar
                  label={
                    selected.direction === 'RECEIVABLE_CUSTOMER'
                      ? 'Phải thu khách hàng'
                      : 'Phải trả đối tác'
                  }
                  sublabel={`${FEE_TYPE_LABELS[selected.feeType] ?? selected.feeType} · ${MILESTONE_LABELS[selected.milestone] ?? selected.milestone}`}
                  value={`${selected.amount.toLocaleString('vi-VN')} VNĐ`}
                />

                {selected.chargeStatus === 'ON_HOLD' && (
                  <Callout tone="warning" title="Khoản phí đang tạm giữ">
                    <span className="inline-flex items-center gap-1.5">
                      <ShieldAlert className="w-4 h-4 shrink-0" />
                      {selected.holdReason ?? 'Đang chờ xử lý tranh chấp nguồn ứng viên trước khi thanh toán.'}
                    </span>
                  </Callout>
                )}

                <div className="rounded-lg bg-[#F8FAFC] border border-[#E4EAF2] p-3 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0F172A]">
                    <KeyRound className="w-3.5 h-3.5 text-[#1D5CE5]" />
                    Mã chống trùng khoản phí
                  </div>
                  <p className="text-xs text-[#1D5CE5]">
                    Đã kiểm tra chống trùng tự động
                  </p>
                  <div className="grid grid-cols-2 gap-2 pt-1 text-[11px] text-[#64748B]">
                    <span>
                      Nguồn: <strong>{OBJECT_TYPE_LABELS[selected.objectType] ?? selected.objectType}</strong>
                    </span>
                    <span>
                      Mã hồ sơ: <strong>{selected.objectRefId}</strong>
                    </span>
                    <span>
                      Loại phí: <strong>{FEE_TYPE_LABELS[selected.feeType] ?? selected.feeType}</strong>
                    </span>
                    <span>
                      Mốc tính: <strong>{MILESTONE_LABELS[selected.milestone] ?? selected.milestone}</strong>
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <ReadOnlyField
                    label="Cụm vận hành"
                    value={hubs.find((h) => h.hubId === selected.hubId)?.name ?? selected.hubId}
                  />
                  <ReadOnlyField
                    label="Người lập & ngày lập"
                    value={`${resolveUserName(selected.createdBy)} · ${formatVnDate(selected.createdAt)}`}
                  />
                </div>

                <div className="pt-2 border-t border-[#E4EAF2] space-y-2">
                  <p className="text-xs font-semibold text-[#475569]">
                    Cập nhật trạng thái chứng từ
                  </p>
                  {currentRole.readOnly ? (
                    <LockedButton
                      label="Thao tác chứng từ"
                      reason="Tài khoản Kiểm tra độc lập chỉ có quyền xem."
                    />
                  ) : selected.chargeStatus === 'ON_HOLD' ? (
                    <LockedButton
                      label="Xuất hóa đơn / Lập lệnh chi"
                      reason="Khoản phí đang tạm giữ do tranh chấp nguồn. Cần giải quyết xong trước khi tiếp tục."
                    />
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {selected.chargeStatus === 'DRAFT' && (
                        <Button
                          size="sm"
                          onClick={() => handleStatusChange(selected.chargeId, 'APPROVED')}
                        >
                          Duyệt chứng từ
                        </Button>
                      )}
                      {selected.direction === 'RECEIVABLE_CUSTOMER' ? (
                        <Button
                          size="sm"
                          variant="primary"
                          icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                          disabled={selected.chargeStatus === 'INVOICED' || selected.chargeStatus === 'SETTLED'}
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
                            selected.chargeStatus === 'PAYMENT_ORDERED' ||
                            selected.chargeStatus === 'SETTLED'
                          }
                          onClick={() => handleStatusChange(selected.chargeId, 'PAYMENT_ORDERED')}
                        >
                          Lập lệnh chi
                        </Button>
                      )}
                      {selected.chargeStatus !== 'SETTLED' && selected.chargeStatus !== 'CANCELLED' && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => handleStatusChange(selected.chargeId, 'SETTLED')}
                        >
                          Đánh dấu đã thanh toán
                        </Button>
                      )}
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
        subtitle="Nếu đề nghị thu phí cho hồ sơ và mốc này đã tồn tại, hệ thống sẽ tự động chặn trùng."
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Hủy
            </Button>
            <Button onClick={handleCreateCharge}>Tạo khoản phí</Button>
          </>
        }
      >
        <div className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <SelectInput
              label="Loại công nợ"
              value={newDir}
              onChange={(e) => setNewDir(e.target.value as ChargeDirection)}
              options={[
                { value: 'RECEIVABLE_CUSTOMER', label: 'Phải thu khách hàng' },
                { value: 'PAYABLE_PARTNER', label: 'Phải trả đối tác' },
              ]}
            />
            <SelectInput
              label="Nguồn phát sinh"
              value={newObjectType}
              onChange={(e) => setNewObjectType(e.target.value as 'PLACEMENT' | 'REFERRAL')}
              options={[
                { value: 'PLACEMENT', label: 'Hồ sơ đi làm' },
                { value: 'REFERRAL', label: 'Giới thiệu nguồn' },
              ]}
            />
            <TextInput
              label="Mã hồ sơ liên quan"
              value={newObjectRefId}
              onChange={(e) => setNewObjectRefId(e.target.value)}
              placeholder="PLC-01"
            />
            <SelectInput
              label="Loại phí"
              value={newFeeType}
              onChange={(e) =>
                setNewFeeType(
                  e.target.value as 'START_FEE' | 'BONUS_D30_K03A' | 'PARTNER_SOURCE_FEE'
                )
              }
              options={[
                { value: 'START_FEE', label: 'Phí nhận việc' },
                { value: 'BONUS_D30_K03A', label: 'Thưởng mốc 30 ngày' },
                { value: 'PARTNER_SOURCE_FEE', label: 'Phí nguồn đối tác' },
              ]}
            />
            <SelectInput
              label="Mốc tính phí"
              value={newMilestone}
              onChange={(e) => setNewMilestone(e.target.value as 'D1' | 'D30' | 'D60' | 'D90')}
              options={[
                { value: 'D1', label: 'Nhận việc' },
                { value: 'D30', label: 'Mốc 30 ngày' },
                { value: 'D60', label: 'Mốc 60 ngày' },
                { value: 'D90', label: 'Mốc 90 ngày' },
              ]}
            />
            <TextInput
              label="Số tiền (VNĐ)"
              type="number"
              value={newAmount}
              onChange={(e) => setNewAmount(e.target.value)}
            />
          </div>

          <ReadOnlyField label="Mã chống trùng tự động" value={previewKey} mono />
        </div>
      </Modal>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default ChargesPage;
