import React, { useMemo, useState } from 'react';
import { FileText, CalendarRange, ShieldCheck } from 'lucide-react';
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
  L3StatusPill,
  StatusPill,
  Callout,
  ReadOnlyField,
  type DataTableColumn,
} from '../../components/ui';
import type { ContractAppendix } from '../../types/domain';

const formatVnDate = (iso?: string) => {
  if (!iso) return '—';
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
};

const ContractsPage: React.FC = () => {
  const { appendices, customers, hubs } = useNevantaStore();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedId, setSelectedId] = useState<string>(appendices[0]?.appendixId ?? '');

  const filtered = useMemo(() => {
    return appendices
      .filter((a) => statusFilter === 'ALL' || a.status === statusFilter)
      .filter((a) => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        const c = customers.find((x) => x.customerId === a.customerId);
        return (
          a.code.toLowerCase().includes(q) ||
          a.serviceLine.toLowerCase().includes(q) ||
          (c?.name.toLowerCase().includes(q) ?? false)
        );
      });
  }, [appendices, statusFilter, search, customers]);

  const selected = filtered.find((a) => a.appendixId === selectedId) ?? filtered[0] ?? null;

  const getCustomer = (customerId: string) => customers.find((c) => c.customerId === customerId);
  const getHubName = (hubId?: string) => hubs.find((h) => h.hubId === hubId)?.name ?? hubId ?? '—';

  const avgStartFee = filtered.length
    ? Math.round(filtered.reduce((s, a) => s + a.startFee, 0) / filtered.length)
    : 0;
  const avgWarranty = filtered.length
    ? Math.round(filtered.reduce((s, a) => s + a.warrantyDays, 0) / filtered.length)
    : 0;

  const columns: DataTableColumn<ContractAppendix>[] = [
    {
      key: 'code',
      header: 'Khách hàng / Phụ lục',
      render: (a) => {
        const c = getCustomer(a.customerId);
        return (
          <div>
            <p className="font-semibold text-[#0F172A]">
              {c?.name ?? a.customerId}
            </p>
            <p className="text-xs text-[#64748B]">
              {a.code} · {a.serviceLine}
            </p>
          </div>
        );
      },
    },
    {
      key: 'fees',
      header: 'Đơn giá phí',
      align: 'right',
      render: (a) => (
        <div className="tabular-nums">
          <p className="font-semibold text-[#0F172A]">{a.startFee.toLocaleString('vi-VN')} đ</p>
          <p className="text-xs text-[#64748B]">
            Mốc 30 ngày: +{a.bonusD30Fee.toLocaleString('vi-VN')} đ
          </p>
        </div>
      ),
    },
    {
      key: 'window',
      header: 'Thời hạn hiệu lực',
      render: (a) => (
        <span className="text-xs tabular-nums text-[#475569] whitespace-nowrap">
          {formatVnDate(a.effectiveFrom)} – {formatVnDate(a.effectiveTo)}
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
        title="Phụ lục Hợp đồng & Biểu phí"
        subtitle="Quản lý phụ lục khách hàng, phí nhận việc, thưởng mốc 30 ngày và thời hạn bảo hành."
        badge={{ label: 'Không chồng lấn hiệu lực', tone: 'info' }}
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KpiCard
          label="Phụ lục đang hiệu lực"
          value={appendices.filter((a) => a.status === 'ACTIVE').length}
          unit="phụ lục"
          icon={<FileText className="w-4 h-4" />}
          variant="hero"
        />
        <KpiCard
          label="Phí nhận việc trung bình"
          value={avgStartFee.toLocaleString('vi-VN')}
          unit="VNĐ"
          icon={<CalendarRange className="w-4 h-4" />}
          variant="neutral"
        />
        <KpiCard
          label="Bảo hành trung bình"
          value={avgWarranty}
          unit="ngày"
          icon={<ShieldCheck className="w-4 h-4" />}
          variant="neutral"
        />
      </div>

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Tìm theo tên khách hàng, mã phụ lục, dịch vụ..."
      >
        <div className="w-full sm:w-48">
          <SelectInput
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { value: 'ALL', label: 'Tất cả trạng thái' },
              { value: 'ACTIVE', label: 'Đang hoạt động' },
              { value: 'DRAFT', label: 'Bản nháp' },
              { value: 'EXPIRED', label: 'Hết hiệu lực' },
            ]}
          />
        </div>
      </FilterBar>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7">
          <DataTable
            columns={columns}
            data={filtered}
            rowKey={(a) => a.appendixId}
            selectedKey={selected?.appendixId}
            onSelectRow={(a) => setSelectedId(a.appendixId)}
            sourceFooter="Các phụ lục của cùng một khách hàng không được chồng lấn thời gian hiệu lực"
          />
        </div>

        <div className="lg:col-span-5 space-y-4">
          {selected && (
            <Card>
              <CardHeader
                title={getCustomer(selected.customerId)?.name ?? selected.customerId}
                subtitle={`Phụ lục ${selected.code} · ${selected.serviceLine}`}
                right={<L3StatusPill status={selected.status} />}
              />
              <CardBody className="space-y-4">
                <HighlightMetricBar
                  label="Tổng phí chuẩn (Nhận việc + Mốc 30 ngày)"
                  sublabel={`Bảo hành ${selected.warrantyDays} ngày · Duyệt bởi ${resolveUserName(selected.approvedBy)}`}
                  value={`${(selected.startFee + selected.bonusD30Fee).toLocaleString('vi-VN')} VNĐ`}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <ReadOnlyField label="Dòng dịch vụ" value={selected.serviceLine} />
                  <ReadOnlyField
                    label="Cụm vận hành"
                    value={getHubName(getCustomer(selected.customerId)?.hubId)}
                  />
                  <ReadOnlyField
                    label="Hiệu lực từ"
                    value={formatVnDate(selected.effectiveFrom)}
                  />
                  <ReadOnlyField
                    label="Hiệu lực đến"
                    value={formatVnDate(selected.effectiveTo)}
                  />
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#475569] uppercase tracking-wide">
                    Biểu phí áp dụng
                  </p>
                  <div className="rounded-lg border border-[#E4EAF2] divide-y divide-[#E4EAF2] text-[13px]">
                    <div className="px-3.5 py-2.5 flex items-center justify-between">
                      <div>
                        <p className="font-semibold text-[#0F172A]">Phí nhận việc</p>
                        <p className="text-xs text-[#64748B]">Tính sau khi xác nhận người lao động đi làm</p>
                      </div>
                      <span className="font-bold text-[#1D5CE5] tabular-nums">
                        {selected.startFee.toLocaleString('vi-VN')} đ
                      </span>
                    </div>
                    <div className="px-3.5 py-2.5 flex items-center justify-between">
                      <div>
                        <p className="font-semibold text-[#0F172A]">Thưởng mốc 30 ngày</p>
                        <p className="text-xs text-[#64748B]">Tính khi xác nhận đi làm đủ 30 ngày đạt yêu cầu</p>
                      </div>
                      <span className="font-bold text-[#15803D] tabular-nums">
                        {selected.bonusD30Fee.toLocaleString('vi-VN')} đ
                      </span>
                    </div>
                  </div>
                </div>

                <Callout tone="success" title="Thời hạn hiệu lực hợp lệ">
                  <p>
                    Khoảng thời gian từ <strong>{formatVnDate(selected.effectiveFrom)}</strong> đến{' '}
                    <strong>{formatVnDate(selected.effectiveTo)}</strong> không trùng lặp với phụ lục nào khác của{' '}
                    {getCustomer(selected.customerId)?.name ?? selected.customerId}.
                  </p>
                </Callout>

                <div className="flex items-center justify-between pt-2 border-t border-[#E4EAF2] text-xs text-[#64748B]">
                  <span>Phê duyệt bởi: {resolveUserName(selected.approvedBy)}</span>
                  <StatusPill label="Đã khóa biểu phí" tone="info" />
                </div>
              </CardBody>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};

export default ContractsPage;
