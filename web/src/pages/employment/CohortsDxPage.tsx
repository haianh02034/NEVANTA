import React, { useMemo, useState } from 'react';
import {
  Users,
  CalendarClock,
  Hourglass,
  ArrowRightLeft,
  CheckCircle2,
  Building2,
} from 'lucide-react';
import { useNevantaStore } from '../../store/useNevantaStore';
import { PageHeader } from '../../components/layout';
import {
  KpiCard,
  Card,
  CardHeader,
  CardBody,
  FilterBar,
  SelectInput,
  DataTable,
  L3StatusPill,
  StatusPill,
  Callout,
  ReadOnlyField,
  VerticalStepper,
  type DataTableColumn,
  type StepItem,
} from '../../components/ui';
import type { MetricStatus, Placement } from '../../types/domain';

const METRIC_STATUS_LABELS: Record<MetricStatus, string> = {
  NOT_MATURE: 'Chưa đến hạn',
  PENDING_VERIFICATION: 'Chờ xác minh',
  DISCREPANCY: 'Hai phía chưa khớp',
  ACHIEVED: 'Đạt',
  NOT_ACHIEVED: 'Không đạt',
  NOT_APPLICABLE: 'Không áp dụng',
};

function addDays(isoDate: string, days: number): string {
  const d = new Date(isoDate + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function formatVnDate(iso?: string): string {
  if (!iso) return '—';
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
}

const CohortsDxPage: React.FC = () => {
  const { placements, checkpoints, persons, customers, sites, hubs, isHubVisible } =
    useNevantaStore();

  const [search, setSearch] = useState('');
  const [hubFilter, setHubFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedPlacementId, setSelectedPlacementId] = useState<string>(
    placements[0]?.placementId ?? ''
  );

  const visiblePlacements = useMemo(() => {
    return placements
      .filter((pl) => isHubVisible(pl.hubId))
      .filter((pl) => hubFilter === 'ALL' || pl.hubId === hubFilter)
      .filter((pl) => statusFilter === 'ALL' || pl.status === statusFilter)
      .filter((pl) => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        const p = persons.find((x) => x.personId === pl.personId);
        const c = customers.find((x) => x.customerId === pl.customerId);
        return (
          pl.placementId.toLowerCase().includes(q) ||
          pl.cohortId.toLowerCase().includes(q) ||
          (p?.fullName.toLowerCase().includes(q) ?? false) ||
          (p?.code.toLowerCase().includes(q) ?? false) ||
          (c?.name.toLowerCase().includes(q) ?? false)
        );
      });
  }, [placements, isHubVisible, hubFilter, statusFilter, search, persons, customers]);

  const selectedPlacement =
    visiblePlacements.find((pl) => pl.placementId === selectedPlacementId) ??
    visiblePlacements[0] ??
    null;

  const getPerson = (id: string) => persons.find((p) => p.personId === id);
  const getCustomer = (id: string) => customers.find((c) => c.customerId === id);
  const getSite = (id: string) => sites.find((s) => s.siteId === id);
  const getHub = (id: string) => hubs.find((h) => h.hubId === id);

  const activeCohortsCount = new Set(visiblePlacements.map((p) => p.cohortId)).size;
  const visibleCheckpoints = checkpoints.filter((c) => isHubVisible(c.hubId));
  const notMatureCount = visibleCheckpoints.filter((c) => c.k03aStatus === 'NOT_MATURE').length;
  const transferredCount = visiblePlacements.filter(
    (p) => p.status === 'TRANSFERRED_INTERNAL'
  ).length;

  const columns: DataTableColumn<Placement>[] = [
    {
      key: 'worker',
      header: 'Người lao động',
      render: (pl) => {
        const p = getPerson(pl.personId);
        return (
          <div>
            <p className="font-semibold text-[#0F172A]">{p?.fullName ?? pl.personId}</p>
            <p className="text-xs text-[#64748B]">
              {p?.code ? `${p.code} · ` : ''}Nhóm {pl.cohortId}
            </p>
          </div>
        );
      },
    },
    {
      key: 'customer',
      header: 'Khách hàng & Nhà máy',
      render: (pl) => {
        const c = getCustomer(pl.customerId);
        const s = getSite(pl.siteId);
        return (
          <div>
            <p className="font-medium text-[#0F172A]">{c?.name ?? pl.customerId}</p>
            <p className="text-xs text-[#64748B]">{s?.name ?? pl.siteId}</p>
          </div>
        );
      },
    },
    {
      key: 'd1',
      header: 'Ngày nhận việc',
      render: (pl) => (
        <div>
          <p className="font-mono text-xs font-semibold text-[#0F172A] tabular-nums">
            {formatVnDate(pl.originD1Date)}
          </p>
          <p className="text-[11px] text-[#64748B] tabular-nums">
            Mốc 30 ngày: {formatVnDate(addDays(pl.originD1Date, 29))}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Trạng thái',
      render: (pl) => {
        const map: Record<Placement['status'], { label: string; tone: 'success' | 'info' | 'warning' | 'danger' }> = {
          ACTIVE: { label: 'Đang làm việc', tone: 'success' },
          TRANSFERRED_INTERNAL: { label: 'Chuyển nhà máy nội bộ', tone: 'info' },
          LEFT_BEFORE_WARRANTY: { label: 'Nghỉ trước bảo hành', tone: 'danger' },
          LEFT_AFTER_WARRANTY: { label: 'Nghỉ sau bảo hành', tone: 'warning' },
        };
        const m = map[pl.status];
        return <StatusPill label={m.label} tone={m.tone} />;
      },
    },
  ];

  const milestoneSteps: StepItem[] = useMemo(() => {
    if (!selectedPlacement) return [];
    const milestones: { code: 'D7' | 'D30' | 'D60' | 'D90'; offset: number }[] = [
      { code: 'D7', offset: 6 },
      { code: 'D30', offset: 29 },
      { code: 'D60', offset: 59 },
      { code: 'D90', offset: 89 },
    ];
    return milestones.map((m) => {
      const dueDate = addDays(selectedPlacement.originD1Date, m.offset);
      const cp = checkpoints.find(
        (c) => c.placementId === selectedPlacement.placementId && c.milestone === m.code
      );
      const state: StepItem['state'] = cp
        ? cp.checkpointStatus === 'CONCLUDED'
          ? 'done'
          : cp.checkpointStatus === 'DUE' || cp.checkpointStatus === 'OBSERVED'
          ? 'current'
          : 'pending'
        : 'pending';
      return {
        id: m.code,
        title: `Mốc ${m.offset + 1} ngày`,
        subtitle: cp
          ? `Xác nhận đi làm: ${METRIC_STATUS_LABELS[cp.k03aStatus]} · ${cp.conclusionNote ?? 'Đang theo dõi'}`
          : 'Chưa đến kỳ đối chiếu',
        timestamp: formatVnDate(dueDate),
        state,
      };
    });
  }, [selectedPlacement, checkpoints]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Theo dõi sau tuyển"
        subtitle="Theo dõi ngày nhận việc, các mốc kiểm tra 7–90 ngày và điều chuyển nhà máy của người lao động."
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Nhóm nhận việc"
          value={activeCohortsCount}
          unit="nhóm"
          icon={<Users className="w-4 h-4" />}
          variant="hero"
        />
        <KpiCard
          label="Tổng mốc theo dõi"
          value={visibleCheckpoints.length}
          unit="mốc"
          icon={<CalendarClock className="w-4 h-4" />}
          variant="neutral"
        />
        <KpiCard
          label="Chưa đến hạn kiểm tra"
          value={notMatureCount}
          unit="mốc"
          icon={<Hourglass className="w-4 h-4" />}
          variant="warning"
        />
        <KpiCard
          label="Chuyển nhà máy nội bộ"
          value={transferredCount}
          unit="người"
          icon={<ArrowRightLeft className="w-4 h-4" />}
          variant="neutral"
        />
      </div>

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Tìm theo họ tên, mã ứng viên, khách hàng..."
      >
        <div className="w-full sm:w-44">
          <SelectInput
            value={hubFilter}
            onChange={(e) => setHubFilter(e.target.value)}
            options={[
              { value: 'ALL', label: 'Tất cả Hub' },
              ...hubs.map((h) => ({ value: h.hubId, label: h.name })),
            ]}
          />
        </div>
        <div className="w-full sm:w-52">
          <SelectInput
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { value: 'ALL', label: 'Tất cả trạng thái' },
              { value: 'ACTIVE', label: 'Đang làm việc' },
              { value: 'TRANSFERRED_INTERNAL', label: 'Chuyển nhà máy nội bộ' },
              { value: 'LEFT_BEFORE_WARRANTY', label: 'Nghỉ trước bảo hành' },
              { value: 'LEFT_AFTER_WARRANTY', label: 'Nghỉ sau bảo hành' },
            ]}
          />
        </div>
      </FilterBar>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7">
          <DataTable
            columns={columns}
            data={visiblePlacements}
            rowKey={(pl) => pl.placementId}
            selectedKey={selectedPlacement?.placementId}
            onSelectRow={(pl) => setSelectedPlacementId(pl.placementId)}
            sourceFooter="Danh sách người lao động đã xác nhận nhận việc"
          />
        </div>

        <div className="lg:col-span-5 space-y-4">
          {selectedPlacement && (
            <>
              <Card>
                <CardHeader
                  title={`Lịch theo dõi — ${getPerson(selectedPlacement.personId)?.fullName ?? selectedPlacement.personId}`}
                  subtitle={`${getPerson(selectedPlacement.personId)?.code ? `${getPerson(selectedPlacement.personId)?.code} · ` : ''}${getCustomer(selectedPlacement.customerId)?.name ?? selectedPlacement.customerId}`}
                  right={<L3StatusPill status={selectedPlacement.status === 'ACTIVE' ? 'ACTIVE' : 'CONFIRMED'} />}
                />
                <CardBody className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <ReadOnlyField
                      label="Ngày đầu đi làm"
                      value={formatVnDate(selectedPlacement.originD1Date)}
                      mono
                    />
                    <ReadOnlyField
                      label="Hub phụ trách"
                      value={getHub(selectedPlacement.hubId)?.name ?? selectedPlacement.hubId}
                    />
                  </div>

                  <VerticalStepper steps={milestoneSteps} />
                </CardBody>
              </Card>

              <Card>
                <CardHeader
                  title="Biến động nhà máy"
                  subtitle="Chuyển nhà máy cùng khách hàng vẫn giữ nguyên kết quả xác nhận đi làm"
                  right={<Building2 className="w-4 h-4 text-[#1D5CE5]" />}
                />
                <CardBody className="space-y-3">
                  {selectedPlacement.status === 'TRANSFERRED_INTERNAL' ? (
                    <Callout tone="success" title="Giữ nguyên kết quả xác nhận đi làm">
                      Người lao động chuyển sang nhà máy khác trong cùng hệ thống <strong>{getCustomer(selectedPlacement.customerId)?.name}</strong>. Ngày nhận việc gốc ({formatVnDate(selectedPlacement.originD1Date)}) và kết quả xác nhận đi làm vẫn được giữ nguyên.
                    </Callout>
                  ) : selectedPlacement.externalEmployerConfirmed ? (
                    <Callout tone="warning" title="Đã nghỉ tại khách hàng gốc — Có việc mới bên ngoài">
                      Ngày nghỉ: <strong>{formatVnDate(selectedPlacement.leftDate)}</strong>. Đã xác nhận việc làm mới từ <strong>{formatVnDate(selectedPlacement.externalStartDate)}</strong> — không đạt mốc tại nhà máy gốc, chuyển sang xem xét việc làm mới theo bằng chứng.
                    </Callout>
                  ) : (
                    <Callout tone="info" title="Đang làm việc ổn định">
                      Nhà máy hiện tại: <strong>{getSite(selectedPlacement.siteId)?.name}</strong>. Nếu điều chuyển sang nhà máy khác của cùng khách hàng, kết quả xác nhận đi làm vẫn được giữ nguyên.
                    </Callout>
                  )}

                  <div className="rounded-lg bg-[#F8FAFC] border border-[#E4EAF2] p-3 flex items-center justify-between gap-2 text-xs text-[#475569]">
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#15803D]" />
                      Khách hàng: {getCustomer(selectedPlacement.customerId)?.name ?? selectedPlacement.customerId}
                    </span>
                    <span className="font-medium text-[#0F172A]">
                      {getSite(selectedPlacement.siteId)?.name ?? selectedPlacement.siteId}
                    </span>
                  </div>
                </CardBody>
              </Card>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default CohortsDxPage;
