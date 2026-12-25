import React, { useMemo, useState } from 'react';
import {
  Wallet,
  HeartHandshake,
  Wrench,
  PieChart,
  Receipt,
  Plus,
  Split,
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
  TextareaInput,
  DataTable,
  StatusPill,
  Button,
  LockedButton,
  ReadOnlyField,
  Modal,
  ToastBanner,
  type ToastMessage,
  type DataTableColumn,
} from '../../../components/ui';
import type { CostAllocation, CostRecord } from '../../../types/domain';

const COST_CATEGORY_LABELS: Record<string, string> = {
  ONSITE_OPS: 'Vận hành trực tiếp',
  WORKER_SUPPORT: 'Hỗ trợ người lao động',
  MARKETING: 'Truyền thông & tạo nguồn',
  PARTNER_BONUS: 'Thưởng đối tác',
};

const BORNE_BY_LABELS: Record<string, string> = {
  NEVANTA: 'NEVANTA chịu',
  CUSTOMER: 'Khách hàng chịu',
};

const DENOM_LABELS: Record<string, string> = {
  START: 'Theo lượt đi làm',
  RETENTION: 'Theo người gắn bó',
};

const formatVnDate = (iso?: string) => {
  if (!iso) return '—';
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
};

const CostsPage: React.FC = () => {
  const {
    currentRole,
    costs,
    costAllocations,
    charges,
    evidences,
    hubs,
    customers,
    campaigns,
    requisitions,
    placements,
    persons,
    isHubVisible,
    recordCost,
    allocateCosts,
  } = useNevantaStore();

  const [search, setSearch] = useState('');
  const [hubFilter, setHubFilter] = useState('ALL');
  const [catFilter, setCatFilter] = useState('ALL');
  const [selectedId, setSelectedId] = useState<string>(costs[0]?.costId ?? '');

  // Record Cost Modal
  const [costModalOpen, setCostModalOpen] = useState(false);
  const [newHubId, setNewHubId] = useState(hubs[0]?.hubId ?? 'HUB-DHP');
  const [newCustomerId, setNewCustomerId] = useState('');
  const [newCategory, setNewCategory] = useState('ONSITE_OPS');
  const [newAmount, setNewAmount] = useState('2500000');
  const [newBorneBy, setNewBorneBy] = useState<'NEVANTA' | 'CUSTOMER'>('NEVANTA');
  const [newEvidenceId, setNewEvidenceId] = useState(evidences[0]?.evidenceId ?? '');
  const [newPeriodCode, setNewPeriodCode] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newCampaignId, setNewCampaignId] = useState('');
  const [newRequisitionId, setNewRequisitionId] = useState('');

  const [allocPeriodCode, setAllocPeriodCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const visibleCosts = useMemo(() => {
    return costs
      .filter((c) => isHubVisible(c.hubId))
      .filter((c) => hubFilter === 'ALL' || c.hubId === hubFilter)
      .filter((c) => catFilter === 'ALL' || c.category === catFilter)
      .filter((c) => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        return (
          c.description.toLowerCase().includes(q) ||
          c.voucherCode.toLowerCase().includes(q) ||
          c.costId.toLowerCase().includes(q)
        );
      });
  }, [costs, isHubVisible, hubFilter, catFilter, search]);

  const selected = visibleCosts.find((c) => c.costId === selectedId) ?? visibleCosts[0] ?? null;

  const selectedAllocations = useMemo(
    () => (selected ? costAllocations.filter((a) => a.costId === selected.costId) : []),
    [costAllocations, selected]
  );

  const startAllocations = selectedAllocations.filter((a) => a.denominatorType === 'START');
  const retentionAllocations = selectedAllocations.filter((a) => a.denominatorType === 'RETENTION');

  const getPlacementLabel = (placementId?: string) => {
    if (!placementId) return 'Phân bổ chung';
    const pl = placements.find((p) => p.placementId === placementId);
    if (!pl) return placementId;
    const person = persons.find((x) => x.personId === pl.personId);
    const cust = customers.find((c) => c.customerId === pl.customerId);
    if (person && cust) return `${person.fullName} · ${cust.name}`;
    return person?.fullName ?? placementId;
  };

  const totalCost = visibleCosts.reduce((s, c) => s + c.amount, 0);
  const supportCost = visibleCosts
    .filter((c) => c.category === 'WORKER_SUPPORT')
    .reduce((s, c) => s + c.amount, 0);
  const onsiteCost = visibleCosts
    .filter((c) => c.category === 'ONSITE_OPS')
    .reduce((s, c) => s + c.amount, 0);
  const totalRevenue = charges
    .filter(
      (c) =>
        isHubVisible(c.hubId) &&
        c.direction === 'RECEIVABLE_CUSTOMER' &&
        c.chargeStatus !== 'CANCELLED'
    )
    .reduce((s, c) => s + c.amount, 0);
  const costRatio = totalRevenue > 0 ? Math.round((totalCost / totalRevenue) * 100) : 0;

  const hubComparison = useMemo(() => {
    return hubs
      .filter((h) => isHubVisible(h.hubId))
      .map((h) => {
        const rev = charges
          .filter(
            (c) =>
              c.hubId === h.hubId &&
              c.direction === 'RECEIVABLE_CUSTOMER' &&
              c.chargeStatus !== 'CANCELLED'
          )
          .reduce((s, c) => s + c.amount, 0);
        const cst = costs.filter((c) => c.hubId === h.hubId).reduce((s, c) => s + c.amount, 0);
        return { hub: h, rev, cst };
      });
  }, [hubs, charges, costs, isHubVisible]);

  const maxHubVal = Math.max(1, ...hubComparison.flatMap((x) => [x.rev, x.cst]));

  const canRecordCost =
    !currentRole.readOnly &&
    ['ACT-01', 'ACT-03', 'ACT-10', 'ACT-12'].includes(currentRole.roleId);
  const canAllocateCost =
    !currentRole.readOnly &&
    ['ACT-01', 'ACT-10', 'ACT-12', 'ACT-15'].includes(currentRole.roleId);

  const handleRecordCost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDescription.trim()) {
      setToast({ ok: false, text: 'Vui lòng nhập diễn giải chi phí.' });
      return;
    }
    const periodCode = newPeriodCode.trim();
    if (!periodCode) {
      setToast({ ok: false, text: 'Vui lòng nhập mã kỳ chi phí.' });
      return;
    }
    setSubmitting(true);
    try {
      const res = await recordCost({
        hubId: newHubId || hubs[0]?.hubId || 'HUB-DHP',
        customerId: newCustomerId || undefined,
        category: newCategory,
        description: newDescription.trim(),
        amount: Number(newAmount) || 0,
        borneBy: newBorneBy,
        evidenceId: newEvidenceId.trim(),
        periodCode,
        campaignId: newCampaignId || undefined,
        requisitionId: newRequisitionId || undefined,
      });
      setToast({ ok: res.ok, text: res.message });
      if (res.ok) {
        if (res.data?.costId) setSelectedId(res.data.costId);
        setCostModalOpen(false);
        setNewDescription('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleAllocateCost = async (costId: string) => {
    const periodCode = allocPeriodCode.trim();
    if (!periodCode) {
      setToast({ ok: false, text: 'Vui lòng nhập mã kỳ phân bổ.' });
      return;
    }
    setSubmitting(true);
    try {
      const res = await allocateCosts(costId, periodCode);
      setToast({ ok: res.ok, text: res.message });
    } finally {
      setSubmitting(false);
    }
  };

  const columns: DataTableColumn<CostRecord>[] = [
    {
      key: 'cost',
      header: 'Nội dung chi phí',
      render: (c) => (
        <div>
          <p className="font-semibold text-[#0F172A]">{c.description}</p>
          <p className="text-xs text-[#64748B] tabular-nums">
            Phiếu {c.voucherCode} · {formatVnDate(c.recordedAt)}
          </p>
        </div>
      ),
    },
    {
      key: 'cat',
      header: 'Nhóm & Bên chịu',
      render: (c) => (
        <div className="flex items-center gap-1.5 flex-wrap">
          <StatusPill
            label={COST_CATEGORY_LABELS[c.category] ?? c.category}
            tone={c.category === 'WORKER_SUPPORT' ? 'info' : 'neutral'}
          />
          <StatusPill
            label={BORNE_BY_LABELS[c.borneBy] ?? c.borneBy}
            tone={c.borneBy === 'CUSTOMER' ? 'warning' : 'neutral'}
          />
        </div>
      ),
    },
    {
      key: 'hub',
      header: 'Cụm vận hành',
      render: (c) => (
        <span className="text-[#475569]">
          {hubs.find((h) => h.hubId === c.hubId)?.name ?? c.hubId}
        </span>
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
  ];

  const allocColumns: DataTableColumn<CostAllocation>[] = [
    {
      key: 'id',
      header: 'Hồ sơ & Kỳ',
      render: (a) => (
        <div>
          <p className="font-medium text-[#0F172A] text-xs">{getPlacementLabel(a.placementId)}</p>
          <p className="text-xs text-[#64748B]">Kỳ {a.periodCode}</p>
        </div>
      ),
    },
    {
      key: 'denomType',
      header: 'Cách phân bổ',
      render: (a) => (
        <StatusPill
          label={`${DENOM_LABELS[a.denominatorType] ?? a.denominatorType} (${a.denominatorValue})`}
          tone={a.denominatorType === 'START' ? 'info' : 'success'}
        />
      ),
    },
    {
      key: 'amt',
      header: 'Mức phân bổ',
      align: 'right',
      render: (a) => (
        <span className="font-bold tabular-nums text-[#1D5CE5]">
          {a.allocatedAmount.toLocaleString('vi-VN')} đ
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Chi phí & Phân bổ"
        subtitle="Ghi nhận chi phí vận hành, hỗ trợ người lao động và phân bổ theo cụm vận hành."
        actions={
          canRecordCost ? (
            <Button
              size="sm"
              icon={<Plus className="w-4 h-4" />}
              onClick={() => {
                setNewHubId(hubs.find((h) => isHubVisible(h.hubId))?.hubId ?? hubs[0]?.hubId ?? 'HUB-DHP');
                setNewEvidenceId(evidences[0]?.evidenceId ?? '');
                setCostModalOpen(true);
              }}
              disabled={submitting}
            >
              Ghi nhận chi phí
            </Button>
          ) : (
            <StatusPill label="Chỉ xem" tone="neutral" />
          )
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Tổng chi phí"
          value={totalCost.toLocaleString('vi-VN')}
          unit="đ"
          icon={<Wallet className="w-4 h-4" />}
          variant="hero"
        />
        <KpiCard
          label="Chi hỗ trợ người lao động"
          value={supportCost.toLocaleString('vi-VN')}
          unit="đ"
          icon={<HeartHandshake className="w-4 h-4" />}
          variant="neutral"
        />
        <KpiCard
          label="Chi vận hành trực tiếp"
          value={onsiteCost.toLocaleString('vi-VN')}
          unit="đ"
          icon={<Wrench className="w-4 h-4" />}
          variant="neutral"
        />
        <KpiCard
          label="Tỷ lệ chi phí / phải thu"
          value={`${costRatio}%`}
          icon={<PieChart className="w-4 h-4" />}
          variant={costRatio > 60 ? 'warning' : 'neutral'}
        />
      </div>

      {/* Grouped Bar Comparison: Costs vs Revenue by Hub */}
      <Card>
        <CardHeader
          title="So sánh Phải thu & Chi phí theo cụm"
          subtitle="Đối chiếu doanh thu phải thu khách hàng và chi phí tại từng cụm vận hành"
          right={
            <div className="flex items-center gap-4 text-xs text-[#475569]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#1D5CE5]" />
                Phải thu
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#7DA8F8]" />
                Chi phí
              </span>
            </div>
          }
        />
        <CardBody>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {hubComparison.map(({ hub, rev, cst }) => (
              <div key={hub.hubId} className="rounded-lg border border-[#E4EAF2] p-4 space-y-3">
                <p className="text-[13px] font-semibold text-[#0F172A]">{hub.name}</p>
                <div className="space-y-2">
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-[#475569]">Phải thu khách hàng</span>
                      <span className="font-semibold tabular-nums text-[#1D5CE5]">
                        {rev.toLocaleString('vi-VN')} đ
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-[#F1F5F9] overflow-hidden">
                      <div
                        className="h-full bg-[#1D5CE5] rounded-full"
                        style={{ width: `${Math.max(4, (rev / maxHubVal) * 100)}%` }}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-[#475569]">Chi phí phân bổ</span>
                      <span className="font-semibold tabular-nums text-[#0F172A]">
                        {cst.toLocaleString('vi-VN')} đ
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-[#F1F5F9] overflow-hidden">
                      <div
                        className="h-full bg-[#7DA8F8] rounded-full"
                        style={{ width: `${Math.max(4, (cst / maxHubVal) * 100)}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardBody>
      </Card>

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Tìm theo nội dung chi hoặc số phiếu..."
      >
        <div className="w-full sm:w-44">
          <SelectInput
            value={hubFilter}
            onChange={(e) => setHubFilter(e.target.value)}
            options={[
              { value: 'ALL', label: 'Tất cả cụm vận hành' },
              ...hubs.map((h) => ({ value: h.hubId, label: h.name })),
            ]}
          />
        </div>
        <div className="w-full sm:w-52">
          <SelectInput
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            options={[
              { value: 'ALL', label: 'Tất cả nhóm chi phí' },
              { value: 'ONSITE_OPS', label: 'Vận hành trực tiếp' },
              { value: 'WORKER_SUPPORT', label: 'Hỗ trợ người lao động' },
              { value: 'MARKETING', label: 'Truyền thông & tạo nguồn' },
              { value: 'PARTNER_BONUS', label: 'Thưởng đối tác' },
            ]}
          />
        </div>
      </FilterBar>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-5">
          <DataTable
            columns={columns}
            data={visibleCosts}
            rowKey={(c) => c.costId}
            selectedKey={selected?.costId}
            onSelectRow={(c) => setSelectedId(c.costId)}
            sourceFooter="Mọi khoản chi đều cần chứng từ đính kèm và xác định rõ bên chịu chi phí."
          />

          {selected && (
            <Card>
              <CardHeader
                title="Chi tiết phân bổ chi phí"
                subtitle="Chia theo số lượt đi làm và số người gắn bó trong kỳ"
                right={<Split className="w-4 h-4 text-[#1D5CE5]" />}
              />
              <CardBody className="space-y-3">
                {selectedAllocations.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="rounded-lg border border-[#D6E4FF] bg-[#EEF4FF]/50 p-3 text-xs">
                      <p className="font-semibold text-[#1646B8]">Theo lượt đi làm</p>
                      <p className="text-lg font-bold text-[#1D5CE5] tabular-nums mt-0.5">
                        {startAllocations[0]?.denominatorValue ?? 0} lượt
                      </p>
                    </div>
                    <div className="rounded-lg border border-[#BBF7D0] bg-[#E8F7EE]/60 p-3 text-xs">
                      <p className="font-semibold text-[#15803D]">Theo người gắn bó</p>
                      <p className="text-lg font-bold text-[#15803D] tabular-nums mt-0.5">
                        {retentionAllocations[0]?.denominatorValue ?? 0} người
                      </p>
                    </div>
                  </div>
                )}

                <DataTable
                  columns={allocColumns}
                  data={selectedAllocations}
                  rowKey={(a) => a.costAllocationId}
                />
              </CardBody>
            </Card>
          )}
        </div>

        <div className="lg:col-span-5">
          {selected && (
            <Card>
              <CardHeader
                title="Chi tiết khoản chi"
                subtitle={`Phiếu ${selected.voucherCode} · ${formatVnDate(selected.recordedAt)}`}
                right={<Receipt className="w-4 h-4 text-[#1D5CE5]" />}
              />
              <CardBody className="space-y-4">
                <HighlightMetricBar
                  label={COST_CATEGORY_LABELS[selected.category] ?? selected.category}
                  sublabel={`${BORNE_BY_LABELS[selected.borneBy] ?? selected.borneBy} · Kỳ ${
                    selected.periodCode ?? 'chưa xác định'
                  }`}
                  value={`${selected.amount.toLocaleString('vi-VN')} đ`}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <ReadOnlyField
                    label="Cụm vận hành"
                    value={hubs.find((h) => h.hubId === selected.hubId)?.name ?? selected.hubId}
                  />
                  <ReadOnlyField
                    label="Khách hàng"
                    value={
                      selected.customerId
                        ? customers.find((x) => x.customerId === selected.customerId)?.name ??
                          selected.customerId
                        : 'Chi phí chung theo cụm'
                    }
                  />
                  <ReadOnlyField label="Người duyệt" value={resolveUserName(selected.approvedBy)} />
                  <ReadOnlyField
                    label="Chứng từ đính kèm"
                    value={selected.evidenceId ? 'Đã có chứng từ' : 'Chưa đính kèm'}
                  />
                  <ReadOnlyField label="Số phiếu chi" value={selected.voucherCode} />
                  <ReadOnlyField
                    label="Bên chịu chi phí"
                    value={BORNE_BY_LABELS[selected.borneBy] ?? selected.borneBy}
                  />
                </div>

                <ReadOnlyField label="Diễn giải" value={selected.description} />

                <div className="pt-2 border-t border-[#E4EAF2] space-y-2.5">
                  <TextInput
                    label="Kỳ phân bổ"
                    value={allocPeriodCode}
                    onChange={(e) => setAllocPeriodCode(e.target.value)}
                    placeholder="Q1/2027"
                  />
                  {canAllocateCost ? (
                    <Button
                      className="w-full"
                      icon={<Split className="w-4 h-4" />}
                      onClick={() => handleAllocateCost(selected.costId)}
                      disabled={submitting}
                    >
                      {submitting ? 'Đang phân bổ...' : 'Tính phân bổ chi phí'}
                    </Button>
                  ) : (
                    <LockedButton
                      label="Tính phân bổ chi phí"
                      reason="Chỉ Kinh doanh, Tài chính hoặc Trưởng dự án được chạy phân bổ."
                    />
                  )}
                </div>
              </CardBody>
            </Card>
          )}
        </div>
      </div>

      {/* Record Cost Modal */}
      <Modal
        open={costModalOpen}
        onClose={() => setCostModalOpen(false)}
        title="Ghi nhận chi phí mới"
        subtitle="Điền thông tin khoản chi, bên chịu chi phí và chọn chứng từ đính kèm."
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCostModalOpen(false)}>
              Hủy
            </Button>
            <Button onClick={handleRecordCost} disabled={submitting}>
              {submitting ? 'Đang lưu...' : 'Lưu chi phí'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleRecordCost} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <SelectInput
              label="Cụm vận hành"
              required
              value={newHubId}
              onChange={(e) => setNewHubId(e.target.value)}
              options={hubs
                .filter((h) => isHubVisible(h.hubId))
                .map((h) => ({ value: h.hubId, label: h.name }))}
            />
            <SelectInput
              label="Khách hàng (tùy chọn)"
              value={newCustomerId}
              onChange={(e) => setNewCustomerId(e.target.value)}
              options={[
                { value: '', label: 'Chi phí chung theo cụm' },
                ...customers.map((c) => ({ value: c.customerId, label: c.name })),
              ]}
            />
            <SelectInput
              label="Nhóm chi phí"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              options={[
                { value: 'ONSITE_OPS', label: 'Vận hành trực tiếp' },
                { value: 'WORKER_SUPPORT', label: 'Hỗ trợ người lao động' },
                { value: 'MARKETING', label: 'Truyền thông & tạo nguồn' },
                { value: 'PARTNER_BONUS', label: 'Thưởng đối tác' },
              ]}
            />
            <SelectInput
              label="Bên chịu chi phí"
              required
              value={newBorneBy}
              onChange={(e) => setNewBorneBy(e.target.value as 'NEVANTA' | 'CUSTOMER')}
              options={[
                { value: 'NEVANTA', label: 'NEVANTA chịu' },
                { value: 'CUSTOMER', label: 'Khách hàng chịu' },
              ]}
            />
            <TextInput
              label="Số tiền (đ)"
              type="number"
              required
              value={newAmount}
              onChange={(e) => setNewAmount(e.target.value)}
            />
            <TextInput
              label="Kỳ hạch toán"
              value={newPeriodCode}
              onChange={(e) => setNewPeriodCode(e.target.value)}
              placeholder="Q1/2027"
            />
            {evidences.length > 0 ? (
              <SelectInput
                label="Chứng từ đính kèm"
                required
                value={newEvidenceId}
                onChange={(e) => setNewEvidenceId(e.target.value)}
                options={evidences.map((ev) => ({
                  value: ev.evidenceId,
                  label: ev.title || ev.evidenceId,
                }))}
              />
            ) : (
              <TextInput
                label="Mã chứng từ đính kèm"
                required
                value={newEvidenceId}
                onChange={(e) => setNewEvidenceId(e.target.value)}
                placeholder="Nhập mã chứng từ"
              />
            )}
            <SelectInput
              label="Chiến dịch (tùy chọn)"
              value={newCampaignId}
              onChange={(e) => setNewCampaignId(e.target.value)}
              options={[
                { value: '', label: 'Không gắn chiến dịch' },
                ...campaigns.map((c) => ({ value: c.campaignId, label: c.name })),
              ]}
            />
            <SelectInput
              label="Đơn tuyển (tùy chọn)"
              value={newRequisitionId}
              onChange={(e) => setNewRequisitionId(e.target.value)}
              options={[
                { value: '', label: 'Không gắn đơn tuyển' },
                ...requisitions.map((r) => ({ value: r.requisitionId, label: r.title })),
              ]}
            />
          </div>
          <TextareaInput
            label="Diễn giải chi phí"
            required
            value={newDescription}
            onChange={(e) => setNewDescription(e.target.value)}
            placeholder="Ví dụ: Chi phí đưa đón công nhân nhận việc đợt 2..."
          />
        </form>
      </Modal>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default CostsPage;
