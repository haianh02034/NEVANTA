import React, { useState, useMemo } from 'react';
import { Building2, MapPin, Users, Briefcase, PauseCircle, PlayCircle, XCircle } from 'lucide-react';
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
  Button,
  LockedButton,
  HighlightMetricBar,
  ToastBanner,
  type ToastMessage,
} from '../../components/ui';

const formatDateVn = (iso?: string): string => {
  if (!iso) return '—';
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
};

export const CustomersPage: React.FC = () => {
  const {
    currentRole,
    hubs,
    customers,
    customerContacts,
    sites,
    campaigns,
    requisitions,
    isHubVisible,
    toggleRequisitionStatus,
  } = useNevantaStore();

  const [search, setSearch] = useState('');
  const [hubFilter, setHubFilter] = useState('ALL');
  const [selectedId, setSelectedId] = useState<string>(customers[0]?.customerId ?? '');
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const visibleCustomers = useMemo(() => {
    return customers.filter((c) => {
      if (!isHubVisible(c.hubId)) return false;
      const q = search.trim().toLowerCase();
      const matchSearch =
        !q ||
        c.code.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.industry.toLowerCase().includes(q);
      const matchHub = hubFilter === 'ALL' || c.hubId === hubFilter;
      return matchSearch && matchHub;
    });
  }, [customers, isHubVisible, search, hubFilter]);

  const selected =
    visibleCustomers.find((c) => c.customerId === selectedId) ?? visibleCustomers[0] ?? null;

  const selectedSites = useMemo(
    () => (selected ? sites.filter((s) => s.customerId === selected.customerId) : []),
    [sites, selected]
  );
  const selectedContacts = useMemo(
    () => (selected ? customerContacts.filter((cc) => cc.customerId === selected.customerId) : []),
    [customerContacts, selected]
  );
  const selectedCampaigns = useMemo(
    () => (selected ? campaigns.filter((cp) => cp.customerId === selected.customerId) : []),
    [campaigns, selected]
  );
  const selectedReqs = useMemo(
    () => (selected ? requisitions.filter((r) => r.customerId === selected.customerId) : []),
    [requisitions, selected]
  );

  const hubMap = useMemo(() => Object.fromEntries(hubs.map((h) => [h.hubId, h.name])), [hubs]);

  const handleToggleReq = (reqId: string, status: 'OPEN' | 'PAUSED' | 'CLOSED') => {
    const res = toggleRequisitionStatus(reqId, status);
    setToast({ ok: res.ok, text: res.message });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Khách hàng & Đơn tuyển"
        subtitle="Quản lý doanh nghiệp khách hàng, nhà máy, người xác nhận nhận việc và đơn tuyển đang mở."
        badge={{
          label: currentRole.hubScope.includes('ALL')
            ? 'Phạm vi: Toàn hệ thống'
            : `Phạm vi: ${currentRole.hubScope.map((id) => hubMap[id] ?? id).join(', ')}`,
          tone: 'info',
        }}
      />

      {/* 4-Col KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          variant="hero"
          label="Khách hàng hoạt động"
          value={visibleCustomers.filter((c) => c.status === 'ACTIVE').length}
          unit="doanh nghiệp"
          icon={<Building2 className="w-4 h-4" />}
        />
        <KpiCard
          label="Nhà máy / Địa điểm"
          value={sites.filter((s) => isHubVisible(s.hubId)).length}
          unit="địa điểm"
          icon={<MapPin className="w-4 h-4" />}
        />
        <KpiCard
          label="Người xác nhận nhận việc"
          value={customerContacts.filter((cc) => cc.canConfirmD1 && cc.active).length}
          unit="người ủy quyền"
          icon={<Users className="w-4 h-4" />}
        />
        <KpiCard
          label="Đơn tuyển đang mở"
          value={requisitions.filter((r) => isHubVisible(r.hubId) && r.status === 'OPEN').length}
          unit="đơn tuyển"
          icon={<Briefcase className="w-4 h-4" />}
        />
      </div>

      {/* Filter Bar */}
      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Tìm tên công ty, mã khách hàng, ngành nghề..."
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
            data={visibleCustomers}
            rowKey={(c) => c.customerId}
            selectedKey={selected?.customerId}
            onSelectRow={(c) => setSelectedId(c.customerId)}
            sourceFooter="Danh sách doanh nghiệp khách hàng"
            columns={[
              {
                key: 'customer',
                header: 'Khách hàng',
                render: (c) => (
                  <div>
                    <p className="font-semibold text-[#0F172A]">{c.name}</p>
                    <p className="text-xs text-[#64748B] tabular-nums">
                      {c.code} · MST {c.taxCode}
                    </p>
                  </div>
                ),
              },
              {
                key: 'industry',
                header: 'Ngành & Khu vực',
                render: (c) => (
                  <div>
                    <p className="text-[#0F172A]">{c.industry}</p>
                    <p className="text-xs text-[#64748B]">{hubMap[c.hubId] ?? c.hubId}</p>
                  </div>
                ),
              },
              {
                key: 'status',
                header: 'Trạng thái',
                render: (c) => <L3StatusPill status={c.status} />,
              },
            ]}
          />
        </div>

        {/* Right 5-col Inspector */}
        <div className="lg:col-span-5 min-w-0 space-y-4">
          {selected ? (
            <Card>
              <CardHeader
                title={selected.name}
                subtitle={`${selected.code} · ${hubMap[selected.hubId] ?? selected.hubId} · MST ${selected.taxCode}`}
                right={<L3StatusPill status={selected.status} />}
              />
              <CardBody className="space-y-4">
                <HighlightMetricBar
                  label="Tổng chỉ tiêu chiến dịch đang chạy"
                  value={`${selectedCampaigns.reduce((acc, c) => acc + c.targetHeadcount, 0)} nhân sự`}
                  sublabel={`${selectedSites.length} nhà máy · ${selectedReqs.length} đơn tuyển`}
                />

                {/* Sites */}
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-[#475569] mb-2">
                    Nhà máy / Địa điểm làm việc
                  </h4>
                  <div className="space-y-2">
                    {selectedSites.map((site) => (
                      <div
                        key={site.siteId}
                        className="rounded-lg border border-[#E4EAF2] bg-[#F8FAFC] p-3 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-[#0F172A]">{site.name}</span>
                          <span className="font-mono text-[#1D5CE5]">{site.code}</span>
                        </div>
                        <p className="text-[#64748B] mt-1">{site.address}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Authorized Customer Contacts */}
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-[#475569] mb-2">
                    Đầu mối khách hàng ủy quyền
                  </h4>
                  <div className="space-y-2">
                    {selectedContacts.map((cc) => (
                      <div
                        key={cc.contactId}
                        className="rounded-lg border border-[#E4EAF2] p-3 text-xs space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="font-semibold text-[#0F172A]">{cc.fullName}</p>
                            <p className="text-[#64748B]">{cc.title}</p>
                          </div>
                          <StatusPill label="Xác nhận nhận việc" tone="success" />
                        </div>
                        <p className="text-[#475569] tabular-nums">
                          {cc.email} · {cc.phone}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Campaigns */}
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-[#475569] mb-2">
                    Chiến dịch tuyển dụng
                  </h4>
                  <div className="space-y-2">
                    {selectedCampaigns.map((cp) => (
                      <div
                        key={cp.campaignId}
                        className="rounded-lg border border-[#E4EAF2] p-3 flex items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-[#0F172A]">{cp.name}</p>
                          <p className="text-[#64748B] tabular-nums mt-0.5">
                            {formatDateVn(cp.startDate)} → {formatDateVn(cp.endDate)} · Chỉ tiêu {cp.targetHeadcount}
                          </p>
                        </div>
                        <L3StatusPill status={cp.status} />
                      </div>
                    ))}
                  </div>
                </div>
              </CardBody>
            </Card>
          ) : (
            <Card>
              <CardBody className="text-center py-10 text-xs text-[#64748B]">
                Chọn khách hàng để xem chi tiết.
              </CardBody>
            </Card>
          )}
        </div>
      </div>

      {/* Bottom Table: Active Requisitions for Selected Customer */}
      {selected && (
        <Card>
          <CardHeader
            title={`Đơn tuyển của ${selected.name}`}
            subtitle="Khi tạm dừng hoặc đóng đơn, tin đăng trên Website và phân bổ đối tác sẽ tự động đóng theo."
          />
          <CardBody className="p-0">
            <DataTable
              data={selectedReqs}
              rowKey={(r) => r.requisitionId}
              sourceFooter={`Danh sách đơn tuyển của ${selected.name}`}
              columns={[
                {
                  key: 'code',
                  header: 'Mã đơn tuyển',
                  render: (r) => (
                    <div>
                      <p className="font-semibold text-[#0F172A] tabular-nums">{r.code}</p>
                      <p className="text-xs text-[#64748B]">Bản mô tả hiện hành: {r.activeJdVersionId}</p>
                    </div>
                  ),
                },
                {
                  key: 'title',
                  header: 'Vị trí tuyển dụng',
                  render: (r) => <span className="font-medium text-[#0F172A]">{r.title}</span>,
                },
                {
                  key: 'progress',
                  header: 'Tiến độ tuyển',
                  align: 'right',
                  render: (r) => (
                    <span className="font-semibold tabular-nums">
                      {r.filledCount} / {r.headcount}
                    </span>
                  ),
                },
                {
                  key: 'status',
                  header: 'Trạng thái',
                  render: (r) => <L3StatusPill status={r.status} />,
                },
                {
                  key: 'actions',
                  header: 'Thao tác',
                  align: 'right',
                  render: (r) =>
                    currentRole.readOnly ? (
                      <span className="text-xs text-[#94A3B8]">Chỉ xem</span>
                    ) : (
                      <div className="inline-flex items-center gap-1.5">
                        {r.status !== 'OPEN' && (
                          <Button
                            size="sm"
                            variant="secondary"
                            icon={<PlayCircle className="w-3.5 h-3.5" />}
                            onClick={() => handleToggleReq(r.requisitionId, 'OPEN')}
                          >
                            Mở lại
                          </Button>
                        )}
                        {r.status === 'OPEN' && (
                          <Button
                            size="sm"
                            variant="secondary"
                            icon={<PauseCircle className="w-3.5 h-3.5" />}
                            onClick={() => handleToggleReq(r.requisitionId, 'PAUSED')}
                          >
                            Tạm dừng
                          </Button>
                        )}
                        {r.status !== 'CLOSED' && (
                          <Button
                            size="sm"
                            variant="danger"
                            icon={<XCircle className="w-3.5 h-3.5" />}
                            onClick={() => handleToggleReq(r.requisitionId, 'CLOSED')}
                          >
                            Đóng đơn
                          </Button>
                        )}
                      </div>
                    ),
                },
              ]}
            />
          </CardBody>
        </Card>
      )}

      {currentRole.readOnly && (
        <LockedButton
          label="Chỉnh sửa dữ liệu bị khóa"
          reason="Tài khoản hiện tại chỉ có quyền xem."
        />
      )}

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default CustomersPage;
