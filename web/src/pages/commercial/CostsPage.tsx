import React, { useMemo, useState } from 'react';
import { Wallet, HeartHandshake, Wrench, PieChart, Receipt } from 'lucide-react';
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
  DataTable,
  StatusPill,
  Callout,
  ReadOnlyField,
  type DataTableColumn,
} from '../../components/ui';
import type { CostRecord } from '../../types/domain';

const COST_CATEGORY_LABELS: Record<CostRecord['category'], string> = {
  ONSITE_OPS: 'Vận hành trực tiếp',
  WORKER_SUPPORT: 'Hỗ trợ người lao động',
  MARKETING: 'Truyền thông & tạo nguồn',
  PARTNER_BONUS: 'Thưởng đối tác',
};

const formatVnDate = (iso?: string) => {
  if (!iso) return '—';
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
};

const CostsPage: React.FC = () => {
  const { costs, charges, hubs, customers, isHubVisible } = useNevantaStore();

  const [search, setSearch] = useState('');
  const [hubFilter, setHubFilter] = useState('ALL');
  const [catFilter, setCatFilter] = useState('ALL');
  const [selectedId, setSelectedId] = useState<string>(costs[0]?.costId ?? '');

  const visibleCosts = useMemo(() => {
    return costs
      .filter((c) => isHubVisible(c.hubId))
      .filter((c) => hubFilter === 'ALL' || c.hubId === hubFilter)
      .filter((c) => catFilter === 'ALL' || c.category === catFilter)
      .filter((c) => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        return (
          c.costId.toLowerCase().includes(q) ||
          c.description.toLowerCase().includes(q) ||
          c.voucherCode.toLowerCase().includes(q)
        );
      });
  }, [costs, isHubVisible, hubFilter, catFilter, search]);

  const selected = visibleCosts.find((c) => c.costId === selectedId) ?? visibleCosts[0] ?? null;

  const totalCost = visibleCosts.reduce((s, c) => s + c.amount, 0);
  const supportCost = visibleCosts
    .filter((c) => c.category === 'WORKER_SUPPORT')
    .reduce((s, c) => s + c.amount, 0);
  const onsiteCost = visibleCosts
    .filter((c) => c.category === 'ONSITE_OPS')
    .reduce((s, c) => s + c.amount, 0);
  const totalRevenue = charges
    .filter((c) => isHubVisible(c.hubId) && c.direction === 'RECEIVABLE_CUSTOMER' && c.chargeStatus !== 'CANCELLED')
    .reduce((s, c) => s + c.amount, 0);
  const costRatio = totalRevenue > 0 ? Math.round((totalCost / totalRevenue) * 100) : 0;

  const hubComparison = useMemo(() => {
    return hubs
      .filter((h) => isHubVisible(h.hubId))
      .map((h) => {
        const rev = charges
          .filter((c) => c.hubId === h.hubId && c.direction === 'RECEIVABLE_CUSTOMER' && c.chargeStatus !== 'CANCELLED')
          .reduce((s, c) => s + c.amount, 0);
        const cst = costs.filter((c) => c.hubId === h.hubId).reduce((s, c) => s + c.amount, 0);
        return { hub: h, rev, cst };
      });
  }, [hubs, charges, costs, isHubVisible]);

  const maxHubVal = Math.max(
    1,
    ...hubComparison.flatMap((x) => [x.rev, x.cst])
  );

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
      header: 'Nhóm chi phí',
      render: (c) => (
        <StatusPill
          label={COST_CATEGORY_LABELS[c.category]}
          tone={c.category === 'WORKER_SUPPORT' ? 'info' : 'neutral'}
        />
      ),
    },
    {
      key: 'hub',
      header: 'Cụm phân bổ',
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

  return (
    <div className="space-y-5">
      <PageHeader
        title="Quản lý & Phân bổ Chi phí"
        subtitle="Theo dõi chi phí vận hành, hỗ trợ người lao động kèm phiếu báo cáo và phân bổ theo từng cụm."
        badge={{ label: 'Phân bổ theo cụm', tone: 'info' }}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Tổng chi phí ghi nhận"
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
          subtitle="Đối chiếu doanh thu phải thu khách hàng và chi phí phân bổ tại từng cụm vận hành"
          right={
            <div className="flex items-center gap-4 text-xs text-[#475569]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#1D5CE5]" />
                Phải thu khách hàng
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#7DA8F8]" />
                Chi phí phân bổ
              </span>
            </div>
          }
        />
        <CardBody>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {hubComparison.map(({ hub, rev, cst }) => (
              <div key={hub.hubId} className="rounded-lg border border-[#E4EAF2] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-[13px] font-semibold text-[#0F172A]">{hub.name}</p>
                </div>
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
        searchPlaceholder="Tìm theo nội dung chi, mã phiếu báo cáo..."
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
        <div className="lg:col-span-7">
          <DataTable
            columns={columns}
            data={visibleCosts}
            rowKey={(c) => c.costId}
            selectedKey={selected?.costId}
            onSelectRow={(c) => setSelectedId(c.costId)}
            sourceFooter="Tất cả khoản chi đều đính kèm phiếu báo cáo và phân bổ theo cụm vận hành"
          />
        </div>

        <div className="lg:col-span-5">
          {selected && (
            <Card>
              <CardHeader
                title="Chi tiết chứng từ & phân bổ"
                subtitle={`Phiếu báo cáo ${selected.voucherCode} · ${formatVnDate(selected.recordedAt)}`}
                right={<Receipt className="w-4 h-4 text-[#1D5CE5]" />}
              />
              <CardBody className="space-y-4">
                <HighlightMetricBar
                  label={COST_CATEGORY_LABELS[selected.category]}
                  sublabel={`Ghi nhận ngày ${formatVnDate(selected.recordedAt)}`}
                  value={`${selected.amount.toLocaleString('vi-VN')} VNĐ`}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <ReadOnlyField
                    label="Cụm phân bổ"
                    value={hubs.find((h) => h.hubId === selected.hubId)?.name ?? selected.hubId}
                  />
                  <ReadOnlyField
                    label="Khách hàng liên quan"
                    value={
                      selected.customerId
                        ? customers.find((x) => x.customerId === selected.customerId)?.name ??
                          selected.customerId
                        : 'Phân bổ chung theo cụm'
                    }
                  />
                  <ReadOnlyField label="Người phê duyệt" value={resolveUserName(selected.approvedBy)} />
                  <ReadOnlyField label="Mã phiếu báo cáo" value={selected.voucherCode} mono />
                </div>

                <ReadOnlyField label="Diễn giải chi tiết" value={selected.description} />

                <Callout tone="info" title="Quy định chứng từ & đối soát">
                  Khoản chi trong hạn mức tự duyệt bắt buộc đính kèm mã phiếu báo cáo (<strong>{selected.voucherCode}</strong>) và được lưu lịch sử đầy đủ để Quản lý và Kiểm tra độc lập đối soát.
                </Callout>
              </CardBody>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};

export default CostsPage;
