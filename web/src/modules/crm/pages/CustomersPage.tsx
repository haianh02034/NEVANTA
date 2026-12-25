import React, { useState, useMemo } from 'react';
import {
  Building2,
  MapPin,
  Users,
  Briefcase,
  PauseCircle,
  PlayCircle,
  XCircle,
  Plus,
  Pencil,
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
  Button,
  LockedButton,
  Modal,
  HighlightMetricBar,
  ToastBanner,
  type ToastMessage,
} from '../../../components/ui';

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
    jobCatalog,
    isHubVisible,
    toggleRequisitionStatus,
    upsertCrmEntity,
  } = useNevantaStore();

  const [search, setSearch] = useState('');
  const [hubFilter, setHubFilter] = useState('ALL');
  const [selectedId, setSelectedId] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  // Modal states (UC-01, UC-02)
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [custId, setCustId] = useState('');
  const [custCode, setCustCode] = useState('');
  const [custName, setCustName] = useState('');
  const [custIndustry, setCustIndustry] = useState('Sản xuất Điện tử');
  const [custHubId, setCustHubId] = useState('HUB-DHP');
  const [custTaxCode, setCustTaxCode] = useState('');
  const [custPrimaryContact, setCustPrimaryContact] = useState('');
  const [custVerificationSource, setCustVerificationSource] = useState('INTERNAL_KYB');
  const [custStatus, setCustStatus] = useState<'ACTIVE' | 'PAUSED' | 'CLOSED' | 'INACTIVE'>('ACTIVE');

  const [siteModalOpen, setSiteModalOpen] = useState(false);
  const [siteId, setSiteId] = useState('');
  const [siteCode, setSiteCode] = useState('');
  const [siteName, setSiteName] = useState('');
  const [siteAddress, setSiteAddress] = useState('');
  const [siteStatus, setSiteStatus] = useState('ACTIVE');

  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [contactId, setContactId] = useState('');
  const [contactSiteId, setContactSiteId] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactTitle, setContactTitle] = useState('Trưởng phòng Nhân sự Nhà máy');
  const [contactPhone, setContactPhone] = useState('0903***456');
  const [contactEmail, setContactEmail] = useState('');
  const [contactCanD1, setContactCanD1] = useState(true);
  const [contactCanDx, setContactCanDx] = useState(true);
  const [contactPrimary, setContactPrimary] = useState(false);
  const [contactActive, setContactActive] = useState(true);

  const [campaignModalOpen, setCampaignModalOpen] = useState(false);
  const [campId, setCampId] = useState('');
  const [campCode, setCampCode] = useState('');
  const [campName, setCampName] = useState('');
  const [campTarget, setCampTarget] = useState('50');
  const [campStart, setCampStart] = useState('2027-04-01');
  const [campEnd, setCampEnd] = useState('2027-06-30');
  const [campStatus, setCampStatus] = useState<'ACTIVE' | 'PAUSED' | 'CLOSED'>('ACTIVE');

  const [reqModalOpen, setReqModalOpen] = useState(false);
  const [reqId, setReqId] = useState('');
  const [reqCode, setReqCode] = useState('');
  const [reqTitle, setReqTitle] = useState('');
  const [reqSiteId, setReqSiteId] = useState('');
  const [reqCampId, setReqCampId] = useState('');
  const [reqJobId, setReqJobId] = useState('');
  const [reqHeadcount, setReqHeadcount] = useState('30');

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

  const allowedHubs = useMemo(
    () =>
      currentRole.hubScope.includes('ALL')
        ? hubs
        : hubs.filter((h) => currentRole.hubScope.includes(h.hubId)),
    [hubs, currentRole.hubScope]
  );

  const handleToggleReq = async (reqIdToToggle: string, status: 'OPEN' | 'PAUSED' | 'CLOSED') => {
    setBusy(true);
    try {
      const res = await toggleRequisitionStatus(reqIdToToggle, status);
      setToast({ ok: res.ok, text: res.message });
    } finally {
      setBusy(false);
    }
  };

  const openCreateCustomer = () => {
    setCustId('');
    setCustCode('');
    setCustName('');
    setCustIndustry('Sản xuất Điện tử');
    setCustHubId(allowedHubs[0]?.hubId ?? hubs[0]?.hubId ?? 'HUB-DHP');
    setCustTaxCode('');
    setCustPrimaryContact('');
    setCustVerificationSource('INTERNAL_KYB');
    setCustStatus('ACTIVE');
    setCustomerModalOpen(true);
  };

  const openEditCustomer = () => {
    if (!selected) return;
    setCustId(selected.customerId);
    setCustCode(selected.code);
    setCustName(selected.name);
    setCustIndustry(selected.industry);
    setCustHubId(selected.hubId);
    setCustTaxCode(selected.taxCode);
    setCustPrimaryContact(selected.primaryContact ?? '');
    setCustVerificationSource(selected.verificationSource ?? 'INTERNAL_KYB');
    setCustStatus(selected.status);
    setCustomerModalOpen(true);
  };

  const handleSaveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!custName.trim()) {
      setToast({ ok: false, text: 'Vui lòng nhập tên doanh nghiệp khách hàng.' });
      return;
    }
    setBusy(true);
    try {
      const res = await upsertCrmEntity('customer', {
        ...(custId ? { customer_id: custId } : {}),
        ...(custCode.trim() ? { code: custCode.trim() } : {}),
        name: custName.trim(),
        industry: custIndustry.trim() || 'Sản xuất',
        hub_id: custHubId,
        tax_code: custTaxCode.trim(),
        primary_contact: custPrimaryContact.trim(),
        verification_source: custVerificationSource.trim() || 'INTERNAL_KYB',
        status: custStatus,
      });
      setToast({ ok: res.ok, text: res.message });
      if (res.ok) {
        if (res.data?.entityId) setSelectedId(res.data.entityId);
        setCustomerModalOpen(false);
      }
    } finally {
      setBusy(false);
    }
  };

  const openCreateSite = () => {
    if (!selected) return;
    setSiteId('');
    setSiteCode('');
    setSiteName('');
    setSiteAddress('');
    setSiteStatus('ACTIVE');
    setSiteModalOpen(true);
  };

  const openEditSite = (site: (typeof selectedSites)[number]) => {
    setSiteId(site.siteId);
    setSiteCode(site.code);
    setSiteName(site.name);
    setSiteAddress(site.address);
    setSiteStatus(site.status ?? 'ACTIVE');
    setSiteModalOpen(true);
  };

  const handleSaveSite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !siteName.trim()) return;
    setBusy(true);
    try {
      const res = await upsertCrmEntity('site', {
        ...(siteId ? { site_id: siteId } : {}),
        customer_id: selected.customerId,
        hub_id: selected.hubId,
        ...(siteCode.trim() ? { code: siteCode.trim() } : {}),
        name: siteName.trim(),
        address: siteAddress.trim(),
        status: siteStatus,
      });
      setToast({ ok: res.ok, text: res.message });
      if (res.ok) setSiteModalOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const openCreateContact = () => {
    if (!selected) return;
    setContactId('');
    setContactSiteId(selectedSites[0]?.siteId ?? '');
    setContactName('');
    setContactTitle('Đầu mối Nhân sự Nhà máy');
    setContactPhone('0903***456');
    setContactEmail('');
    setContactCanD1(true);
    setContactCanDx(true);
    setContactPrimary(false);
    setContactActive(true);
    setContactModalOpen(true);
  };

  const openEditContact = (cc: (typeof selectedContacts)[number]) => {
    setContactId(cc.contactId);
    setContactSiteId(cc.siteId ?? selectedSites[0]?.siteId ?? '');
    setContactName(cc.fullName);
    setContactTitle(cc.title);
    setContactPhone(cc.phone);
    setContactEmail(cc.email);
    setContactCanD1(cc.canConfirmD1);
    setContactCanDx(cc.canConfirmDx);
    setContactPrimary(Boolean(cc.isPrimary));
    setContactActive(cc.active);
    setContactModalOpen(true);
  };

  const handleSaveContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !contactName.trim()) return;
    setBusy(true);
    try {
      const res = await upsertCrmEntity('customer_contact', {
        ...(contactId ? { contact_id: contactId } : {}),
        customer_id: selected.customerId,
        ...(contactSiteId ? { site_id: contactSiteId } : {}),
        full_name: contactName.trim(),
        role_title: contactTitle.trim(),
        phone_masked: contactPhone.trim(),
        email: contactEmail.trim(),
        is_primary: contactPrimary,
        can_confirm_d1: contactCanD1,
        can_confirm_dx: contactCanDx,
        active: contactActive,
      });
      setToast({ ok: res.ok, text: res.message });
      if (res.ok) setContactModalOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const openCreateCampaign = () => {
    if (!selected) return;
    setCampId('');
    setCampCode('');
    setCampName('');
    setCampTarget('50');
    setCampStart('2027-04-01');
    setCampEnd('2027-06-30');
    setCampStatus('ACTIVE');
    setCampaignModalOpen(true);
  };

  const openEditCampaign = (cp: (typeof selectedCampaigns)[number]) => {
    setCampId(cp.campaignId);
    setCampCode(cp.code ?? '');
    setCampName(cp.name);
    setCampTarget(String(cp.targetHeadcount));
    setCampStart(cp.startDate || '2027-04-01');
    setCampEnd(cp.endDate || '2027-06-30');
    setCampStatus(cp.status);
    setCampaignModalOpen(true);
  };

  const handleSaveCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !campName.trim()) return;
    setBusy(true);
    try {
      const res = await upsertCrmEntity('campaign', {
        ...(campId ? { campaign_id: campId } : {}),
        customer_id: selected.customerId,
        hub_id: selected.hubId,
        ...(campCode.trim() ? { code: campCode.trim() } : {}),
        name: campName.trim(),
        target_headcount: Number(campTarget) || 50,
        start_date: campStart,
        end_date: campEnd,
        status: campStatus,
      });
      setToast({ ok: res.ok, text: res.message });
      if (res.ok) setCampaignModalOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const openCreateReq = () => {
    if (!selected) return;
    setReqId('');
    setReqCode('');
    setReqTitle('');
    setReqSiteId(selectedSites[0]?.siteId ?? '');
    setReqCampId(selectedCampaigns[0]?.campaignId ?? '');
    setReqJobId(jobCatalog[0]?.jobId ?? '');
    setReqHeadcount('30');
    setReqModalOpen(true);
  };

  const handleSaveReq = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !reqTitle.trim()) return;
    if (!reqSiteId || !reqCampId) {
      setToast({
        ok: false,
        text: 'Cần có ít nhất 1 Nhà máy và 1 Chiến dịch thuộc khách hàng trước khi mở Đơn tuyển.',
      });
      return;
    }
    setBusy(true);
    try {
      const res = await upsertCrmEntity('requisition', {
        ...(reqId ? { requisition_id: reqId } : {}),
        ...(reqCode.trim() ? { code: reqCode.trim() } : {}),
        customer_id: selected.customerId,
        site_id: reqSiteId,
        campaign_id: reqCampId,
        hub_id: selected.hubId,
        ...(reqJobId ? { job_catalog_id: reqJobId } : {}),
        title: reqTitle.trim(),
        target_headcount: Number(reqHeadcount) || 20,
        status: 'OPEN',
      });
      setToast({ ok: res.ok, text: res.message });
      if (res.ok) setReqModalOpen(false);
    } finally {
      setBusy(false);
    }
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
        actions={
          !currentRole.readOnly ? (
            <Button
              variant="primary"
              disabled={busy}
              icon={<Plus className="w-4 h-4" />}
              onClick={openCreateCustomer}
            >
              Thêm khách hàng
            </Button>
          ) : undefined
        }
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
            sourceFooter="Danh sách doanh nghiệp khách hàng (phạm vi Hub)"
            columns={[
              {
                key: 'customer',
                header: 'Khách hàng',
                render: (c) => (
                  <div>
                    <p className="font-semibold text-[#0F172A]">{c.name}</p>
                    <p className="text-xs text-[#64748B] tabular-nums">
                      {c.code} · MST {c.taxCode || '—'}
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
                subtitle={`${selected.code} · ${hubMap[selected.hubId] ?? selected.hubId} · MST ${selected.taxCode || '—'}`}
                right={
                  <div className="flex items-center gap-2">
                    <L3StatusPill status={selected.status} />
                    {!currentRole.readOnly && (
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={busy}
                        icon={<Pencil className="w-3.5 h-3.5" />}
                        onClick={openEditCustomer}
                      >
                        Sửa
                      </Button>
                    )}
                  </div>
                }
              />
              <CardBody className="space-y-4">
                <HighlightMetricBar
                  label="Tổng chỉ tiêu chiến dịch đang chạy"
                  value={`${selectedCampaigns.reduce((acc, c) => acc + c.targetHeadcount, 0)} nhân sự`}
                  sublabel={`${selectedSites.length} nhà máy · ${selectedReqs.length} đơn tuyển`}
                />

                {/* Sites */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-[#475569]">
                      Nhà máy / Địa điểm làm việc
                    </h4>
                    {!currentRole.readOnly && (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        icon={<Plus className="w-3.5 h-3.5" />}
                        onClick={openCreateSite}
                      >
                        Thêm nhà máy
                      </Button>
                    )}
                  </div>
                  <div className="space-y-2">
                    {selectedSites.length === 0 ? (
                      <p className="text-xs text-[#64748B]">Chưa có nhà máy nào.</p>
                    ) : (
                      selectedSites.map((site) => (
                        <div
                          key={site.siteId}
                          className="rounded-lg border border-[#E4EAF2] bg-[#F8FAFC] p-3 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#0F172A]">{site.name}</span>
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-[#1D5CE5]">{site.code}</span>
                              {!currentRole.readOnly && (
                                <button
                                  type="button"
                                  onClick={() => openEditSite(site)}
                                  className="text-[#64748B] hover:text-[#1D5CE5] p-0.5"
                                  title="Chỉnh sửa nhà máy"
                                >
                                  <Pencil className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </div>
                          <p className="text-[#64748B] mt-1">{site.address || 'Chưa cập nhật địa chỉ'}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Authorized Customer Contacts */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-[#475569]">
                      Đầu mối khách hàng ủy quyền
                    </h4>
                    {!currentRole.readOnly && (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        icon={<Plus className="w-3.5 h-3.5" />}
                        onClick={openCreateContact}
                      >
                        Thêm đầu mối
                      </Button>
                    )}
                  </div>
                  <div className="space-y-2">
                    {selectedContacts.length === 0 ? (
                      <p className="text-xs text-[#64748B]">Chưa có đầu mối liên hệ nào.</p>
                    ) : (
                      selectedContacts.map((cc) => (
                        <div
                          key={cc.contactId}
                          className="rounded-lg border border-[#E4EAF2] p-3 text-xs space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <p className="font-semibold text-[#0F172A]">{cc.fullName}</p>
                              <p className="text-[#64748B]">{cc.title}</p>
                            </div>
                            <div className="flex items-center gap-1.5">
                              {cc.canConfirmD1 ? (
                                <StatusPill label="Xác nhận D1" tone="success" />
                              ) : (
                                <StatusPill label="Chỉ liên hệ" tone="neutral" />
                              )}
                              {!currentRole.readOnly && (
                                <button
                                  type="button"
                                  onClick={() => openEditContact(cc)}
                                  className="text-[#64748B] hover:text-[#1D5CE5] p-0.5"
                                  title="Chỉnh sửa đầu mối"
                                >
                                  <Pencil className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </div>
                          <p className="text-[#475569] tabular-nums">
                            {cc.email || '—'} · {cc.phone || '—'} ·{' '}
                            <span className={cc.active ? 'text-[#15803D]' : 'text-[#C92A3E]'}>
                              {cc.active ? 'Đang hiệu lực' : 'Ngưng hiệu lực'}
                            </span>
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Campaigns */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-[#475569]">
                      Chiến dịch tuyển dụng
                    </h4>
                    {!currentRole.readOnly && (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        icon={<Plus className="w-3.5 h-3.5" />}
                        onClick={openCreateCampaign}
                      >
                        Thêm chiến dịch
                      </Button>
                    )}
                  </div>
                  <div className="space-y-2">
                    {selectedCampaigns.length === 0 ? (
                      <p className="text-xs text-[#64748B]">Chưa có chiến dịch tuyển dụng.</p>
                    ) : (
                      selectedCampaigns.map((cp) => (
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
                          <div className="flex items-center gap-1.5">
                            <L3StatusPill status={cp.status} />
                            {!currentRole.readOnly && (
                              <button
                                type="button"
                                onClick={() => openEditCampaign(cp)}
                                className="text-[#64748B] hover:text-[#1D5CE5] p-0.5"
                                title="Chỉnh sửa chiến dịch"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                            )}
                          </div>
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
            right={
              !currentRole.readOnly ? (
                <Button
                  size="sm"
                  variant="primary"
                  disabled={busy}
                  icon={<Plus className="w-3.5 h-3.5" />}
                  onClick={openCreateReq}
                >
                  Tạo đơn tuyển mới
                </Button>
              ) : undefined
            }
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
                      <p className="text-xs text-[#64748B]">
                        JD hiện hành: {r.activeJdVersionId || 'Chưa gán'}
                      </p>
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
                            disabled={busy}
                            icon={<PlayCircle className="w-3.5 h-3.5" />}
                            onClick={() => void handleToggleReq(r.requisitionId, 'OPEN')}
                          >
                            Mở lại
                          </Button>
                        )}
                        {r.status === 'OPEN' && (
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={busy}
                            icon={<PauseCircle className="w-3.5 h-3.5" />}
                            onClick={() => void handleToggleReq(r.requisitionId, 'PAUSED')}
                          >
                            Tạm dừng
                          </Button>
                        )}
                        {r.status !== 'CLOSED' && (
                          <Button
                            size="sm"
                            variant="danger"
                            disabled={busy}
                            icon={<XCircle className="w-3.5 h-3.5" />}
                            onClick={() => void handleToggleReq(r.requisitionId, 'CLOSED')}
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

      {/* Modal: Customer Create/Edit */}
      <Modal
        open={customerModalOpen}
        onClose={() => setCustomerModalOpen(false)}
        title={custId ? `Cập nhật khách hàng (${custId})` : 'Thêm doanh nghiệp khách hàng mới'}
        subtitle="Lưu trực tiếp lên Supabase qua rpc_upsert_crm_entity (UC-01)."
        footer={
          <>
            <Button variant="secondary" disabled={busy} onClick={() => setCustomerModalOpen(false)}>
              Hủy
            </Button>
            <Button variant="primary" disabled={busy} onClick={(e) => void handleSaveCustomer(e)}>
              {busy ? 'Đang lưu...' : 'Lưu khách hàng'}
            </Button>
          </>
        }
      >
        <form onSubmit={(e) => void handleSaveCustomer(e)} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <TextInput
              label="Mã khách hàng"
              value={custCode}
              onChange={(e) => setCustCode(e.target.value)}
              placeholder="KH-03 (để trống tự sinh)"
            />
            <SelectInput
              label="Khu vực (Hub)"
              required
              value={custHubId}
              onChange={(e) => setCustHubId(e.target.value)}
              options={allowedHubs.map((h) => ({ value: h.hubId, label: h.name }))}
            />
          </div>
          <TextInput
            label="Tên doanh nghiệp"
            required
            value={custName}
            onChange={(e) => setCustName(e.target.value)}
            placeholder="Công ty TNHH Điện tử ABC Việt Nam"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <TextInput
              label="Ngành nghề"
              value={custIndustry}
              onChange={(e) => setCustIndustry(e.target.value)}
            />
            <TextInput
              label="Mã số thuế"
              value={custTaxCode}
              onChange={(e) => setCustTaxCode(e.target.value)}
              placeholder="0201988123"
            />
            <TextInput
              label="Nguồn xác minh KYB"
              required
              value={custVerificationSource}
              onChange={(e) => setCustVerificationSource(e.target.value)}
            />
            <SelectInput
              label="Trạng thái"
              value={custStatus}
              onChange={(e) => setCustStatus(e.target.value as typeof custStatus)}
              options={[
                { value: 'ACTIVE', label: 'Đang hoạt động' },
                { value: 'PAUSED', label: 'Tạm dừng' },
                { value: 'CLOSED', label: 'Đã đóng' },
                { value: 'INACTIVE', label: 'Ngừng hoạt động' },
              ]}
            />
          </div>
          <TextInput
            label="Đầu mối chính"
            value={custPrimaryContact}
            onChange={(e) => setCustPrimaryContact(e.target.value)}
            placeholder="Nguyễn Văn B - Trưởng phòng Nhân sự"
          />
        </form>
      </Modal>

      {/* Modal: Site Create/Edit */}
      <Modal
        open={siteModalOpen}
        onClose={() => setSiteModalOpen(false)}
        title={siteId ? `Cập nhật nhà máy (${siteId})` : `Thêm nhà máy — ${selected?.name ?? ''}`}
        footer={
          <>
            <Button variant="secondary" disabled={busy} onClick={() => setSiteModalOpen(false)}>
              Hủy
            </Button>
            <Button variant="primary" disabled={busy} onClick={(e) => void handleSaveSite(e)}>
              {busy ? 'Đang lưu...' : 'Lưu nhà máy'}
            </Button>
          </>
        }
      >
        <form onSubmit={(e) => void handleSaveSite(e)} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <TextInput
              label="Mã nhà máy"
              value={siteCode}
              onChange={(e) => setSiteCode(e.target.value)}
              placeholder="SITE-VSIP-02"
            />
            <SelectInput
              label="Trạng thái"
              value={siteStatus}
              onChange={(e) => setSiteStatus(e.target.value)}
              options={[
                { value: 'ACTIVE', label: 'Hoạt động' },
                { value: 'INACTIVE', label: 'Ngưng hoạt động' },
              ]}
            />
          </div>
          <TextInput
            label="Tên nhà máy / Địa điểm"
            required
            value={siteName}
            onChange={(e) => setSiteName(e.target.value)}
            placeholder="Nhà máy Số 2 — KCN VSIP Hải Phòng"
          />
          <TextInput
            label="Địa chỉ chi tiết"
            value={siteAddress}
            onChange={(e) => setSiteAddress(e.target.value)}
            placeholder="Lô CN4, KCN VSIP, Thủy Nguyên, Hải Phòng"
          />
        </form>
      </Modal>

      {/* Modal: Customer Contact Create/Edit */}
      <Modal
        open={contactModalOpen}
        onClose={() => setContactModalOpen(false)}
        title={contactId ? `Cập nhật đầu mối (${contactId})` : `Thêm đầu mối khách hàng — ${selected?.name ?? ''}`}
        subtitle="Đầu mối có quyền Xác nhận D1 sẽ được dùng khi lập đề nghị ngày đi làm (A01-5)."
        footer={
          <>
            <Button variant="secondary" disabled={busy} onClick={() => setContactModalOpen(false)}>
              Hủy
            </Button>
            <Button variant="primary" disabled={busy} onClick={(e) => void handleSaveContact(e)}>
              {busy ? 'Đang lưu...' : 'Lưu đầu mối'}
            </Button>
          </>
        }
      >
        <form onSubmit={(e) => void handleSaveContact(e)} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <TextInput
              label="Họ và tên"
              required
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              placeholder="Trần Thị Minh"
            />
            <TextInput
              label="Chức danh"
              value={contactTitle}
              onChange={(e) => setContactTitle(e.target.value)}
            />
            <TextInput
              label="Số điện thoại (che)"
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
            />
            <TextInput
              label="Email"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              placeholder="minh.tt@factory.vn"
            />
          </div>
          {selectedSites.length > 0 && (
            <SelectInput
              label="Nhà máy phụ trách"
              value={contactSiteId}
              onChange={(e) => setContactSiteId(e.target.value)}
              options={[
                { value: '', label: 'Toàn bộ nhà máy thuộc khách hàng' },
                ...selectedSites.map((s) => ({ value: s.siteId, label: s.name })),
              ]}
            />
          )}
          <div className="grid grid-cols-2 gap-2.5 pt-1 text-xs text-[#334155]">
            <label className="flex items-center gap-2 p-2.5 rounded-lg border border-[#E4EAF2] cursor-pointer">
              <input
                type="checkbox"
                checked={contactCanD1}
                onChange={(e) => setContactCanD1(e.target.checked)}
              />
              <span>Quyền xác nhận D1 (can_confirm_d1)</span>
            </label>
            <label className="flex items-center gap-2 p-2.5 rounded-lg border border-[#E4EAF2] cursor-pointer">
              <input
                type="checkbox"
                checked={contactCanDx}
                onChange={(e) => setContactCanDx(e.target.checked)}
              />
              <span>Quyền xác nhận Dx (can_confirm_dx)</span>
            </label>
            <label className="flex items-center gap-2 p-2.5 rounded-lg border border-[#E4EAF2] cursor-pointer">
              <input
                type="checkbox"
                checked={contactPrimary}
                onChange={(e) => setContactPrimary(e.target.checked)}
              />
              <span>Đầu mối chính (is_primary)</span>
            </label>
            <label className="flex items-center gap-2 p-2.5 rounded-lg border border-[#E4EAF2] cursor-pointer">
              <input
                type="checkbox"
                checked={contactActive}
                onChange={(e) => setContactActive(e.target.checked)}
              />
              <span>Đang hiệu lực (active)</span>
            </label>
          </div>
        </form>
      </Modal>

      {/* Modal: Campaign Create/Edit */}
      <Modal
        open={campaignModalOpen}
        onClose={() => setCampaignModalOpen(false)}
        title={campId ? `Cập nhật chiến dịch (${campId})` : `Thêm chiến dịch — ${selected?.name ?? ''}`}
        footer={
          <>
            <Button variant="secondary" disabled={busy} onClick={() => setCampaignModalOpen(false)}>
              Hủy
            </Button>
            <Button variant="primary" disabled={busy} onClick={(e) => void handleSaveCampaign(e)}>
              {busy ? 'Đang lưu...' : 'Lưu chiến dịch'}
            </Button>
          </>
        }
      >
        <form onSubmit={(e) => void handleSaveCampaign(e)} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <TextInput
              label="Mã chiến dịch"
              value={campCode}
              onChange={(e) => setCampCode(e.target.value)}
              placeholder="CMP-2027-Q2"
            />
            <SelectInput
              label="Trạng thái"
              value={campStatus}
              onChange={(e) => setCampStatus(e.target.value as typeof campStatus)}
              options={[
                { value: 'ACTIVE', label: 'Đang chạy' },
                { value: 'PAUSED', label: 'Tạm dừng' },
                { value: 'CLOSED', label: 'Đã đóng' },
              ]}
            />
          </div>
          <TextInput
            label="Tên chiến dịch"
            required
            value={campName}
            onChange={(e) => setCampName(e.target.value)}
            placeholder="Chiến dịch Mở rộng Line SMT Q2/2027"
          />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <TextInput
              label="Chỉ tiêu nhân sự"
              type="number"
              required
              value={campTarget}
              onChange={(e) => setCampTarget(e.target.value)}
            />
            <TextInput
              label="Ngày bắt đầu"
              type="date"
              value={campStart}
              onChange={(e) => setCampStart(e.target.value)}
            />
            <TextInput
              label="Ngày kết thúc"
              type="date"
              value={campEnd}
              onChange={(e) => setCampEnd(e.target.value)}
            />
          </div>
        </form>
      </Modal>

      {/* Modal: Requisition Create */}
      <Modal
        open={reqModalOpen}
        onClose={() => setReqModalOpen(false)}
        title={`Tạo đơn tuyển mới — ${selected?.name ?? ''}`}
        subtitle="Đơn tuyển mới gắn với Nhà máy, Chiến dịch và Danh mục nghề chuẩn (UC-02)."
        footer={
          <>
            <Button variant="secondary" disabled={busy} onClick={() => setReqModalOpen(false)}>
              Hủy
            </Button>
            <Button variant="primary" disabled={busy} onClick={(e) => void handleSaveReq(e)}>
              {busy ? 'Đang tạo...' : 'Tạo đơn tuyển'}
            </Button>
          </>
        }
      >
        <form onSubmit={(e) => void handleSaveReq(e)} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <TextInput
              label="Mã đơn tuyển"
              value={reqCode}
              onChange={(e) => setReqCode(e.target.value)}
              placeholder="REQ-03 (để trống tự sinh)"
            />
            <TextInput
              label="Chỉ tiêu tuyển"
              type="number"
              required
              value={reqHeadcount}
              onChange={(e) => setReqHeadcount(e.target.value)}
            />
          </div>
          <TextInput
            label="Tiêu đề vị trí tuyển dụng"
            required
            value={reqTitle}
            onChange={(e) => setReqTitle(e.target.value)}
            placeholder="Công nhân Lắp ráp Điện tử — Ca 12h"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <SelectInput
              label="Nhà máy làm việc"
              required
              value={reqSiteId}
              onChange={(e) => setReqSiteId(e.target.value)}
              options={
                selectedSites.length > 0
                  ? selectedSites.map((s) => ({ value: s.siteId, label: s.name }))
                  : [{ value: '', label: 'Chưa có nhà máy' }]
              }
            />
            <SelectInput
              label="Chiến dịch"
              required
              value={reqCampId}
              onChange={(e) => setReqCampId(e.target.value)}
              options={
                selectedCampaigns.length > 0
                  ? selectedCampaigns.map((c) => ({ value: c.campaignId, label: c.name }))
                  : [{ value: '', label: 'Chưa có chiến dịch' }]
              }
            />
          </div>
          {jobCatalog.length > 0 && (
            <SelectInput
              label="Nghề nghiệp chuẩn (Job Catalog)"
              value={reqJobId}
              onChange={(e) => setReqJobId(e.target.value)}
              options={jobCatalog.map((j) => ({
                value: j.jobId,
                label: `${j.jobCode} — ${j.jobName}`,
              }))}
            />
          )}
        </form>
      </Modal>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default CustomersPage;
