import React, { useState, useMemo } from 'react';
import { Handshake, Share2, Users, Star } from 'lucide-react';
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
  HighlightMetricBar,
  ReadOnlyField,
} from '../../components/ui';

const formatDateVn = (iso?: string): string => {
  if (!iso) return '—';
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
};

export const PartnersPage: React.FC = () => {
  const { partners, allocations, referrals, requisitions, persons, hubs, isHubVisible } =
    useNevantaStore();

  const [search, setSearch] = useState('');
  const [hubFilter, setHubFilter] = useState('ALL');
  const [selectedPartnerId, setSelectedPartnerId] = useState<string>(partners[0]?.partnerId ?? '');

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

  const formatVnd = (n: number) => `${n.toLocaleString('vi-VN')} VNĐ`;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Đối tác cung ứng"
        subtitle="Quản lý danh sách đối tác cung ứng, mức phí nhận việc, chỉ tiêu phân bổ và ứng viên giới thiệu."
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
          label="Đơn đang phân bổ"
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

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Tìm theo tên hoặc mã đối tác..."
      >
        <SelectInput
          value={hubFilter}
          onChange={(e) => setHubFilter(e.target.value)}
          className="w-full sm:w-48"
          options={[
            { value: 'ALL', label: 'Tất cả Hub' },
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
            sourceFooter="Danh sách đối tác cung ứng lao động"
            columns={[
              {
                key: 'partner',
                header: 'Đối tác',
                render: (p) => (
                  <div>
                    <p className="font-semibold text-[#0F172A]">{p.name}</p>
                    <p className="text-xs text-[#64748B]">
                      {p.code} · Điều khoản {p.termVersion}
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
                  <span className="font-semibold text-[#1D5CE5] tabular-nums">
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
                subtitle={`Mã ${selectedPartner.code} · Điều khoản ${selectedPartner.termVersion} · Đánh giá ${selectedPartner.qualityRating}/5.0`}
                right={<L3StatusPill status={selectedPartner.status} />}
              />
              <CardBody className="space-y-4">
                <HighlightMetricBar
                  label="Mức phí nhận việc theo thỏa thuận"
                  value={formatVnd(selectedPartner.d1FeeAmount)}
                  sublabel={`Năng lực cam kết: ${selectedPartner.monthlyCapacity} lao động/tháng`}
                />

                <ReadOnlyField
                  label="Khu vực hoạt động"
                  value={selectedPartner.hubIds.map((id) => hubMap[id] ?? id).join(' · ')}
                />

                {/* Allocations */}
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-[#475569] mb-2">
                    Chỉ tiêu đơn tuyển được giao
                  </h4>
                  <div className="space-y-2">
                    {partnerAllocations.length === 0 ? (
                      <p className="text-xs text-[#64748B]">Chưa có chỉ tiêu phân bổ trong khu vực này.</p>
                    ) : (
                      partnerAllocations.map((al) => (
                        <div
                          key={al.allocationId}
                          className="rounded-lg border border-[#E4EAF2] bg-[#F8FAFC] p-3 flex items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <p className="font-semibold text-[#0F172A]">
                              {reqMap[al.requisitionId]?.title ?? reqMap[al.requisitionId]?.code ?? al.requisitionId}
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
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-[#475569] mb-2">
                    Ứng viên đã giới thiệu
                  </h4>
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
                              Ngày giới thiệu: {formatDateVn(ref.referredAt)} · Chứng từ: {ref.evidenceId}
                            </p>
                          </div>
                          <L3StatusPill status={ref.attributionStatus} />
                        </div>
                      ))
                    )}
                  </div>
                </div>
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
    </div>
  );
};

export default PartnersPage;
