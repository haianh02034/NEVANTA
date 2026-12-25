import React, { useMemo, useState } from 'react';
import {
  FileText,
  CalendarRange,
  ShieldCheck,
  Plus,
  CheckCircle2,
  Layers,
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
  UnderlineTabs,
  L3StatusPill,
  StatusPill,
  Button,
  LockedButton,
  ReadOnlyField,
  Modal,
  ToastBanner,
  type ToastMessage,
  type DataTableColumn,
} from '../../../components/ui';
import type { ContractAppendix, ContractPolicy, FeeRule } from '../../../types/domain';

const formatVnDate = (iso?: string) => {
  if (!iso) return '—';
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
};

const FEE_TYPE_LABELS: Record<string, string> = {
  START_FEE: 'Phí nhận việc',
  START: 'Phí nhận việc',
  BONUS_D30_K03A: 'Thưởng gắn bó 30 ngày',
  BONUS_D60_K03A: 'Thưởng gắn bó 60 ngày',
  BONUS_D90_K03A: 'Thưởng gắn bó 90 ngày',
  PARTNER_SOURCE_FEE: 'Phí nguồn đối tác',
};

const MILESTONE_LABELS: Record<string, string> = {
  START: 'Nhận việc',
  D1: 'Ngày đi làm đầu tiên',
  D30: 'Mốc 30 ngày',
  D60: 'Mốc 60 ngày',
  D90: 'Mốc 90 ngày',
};

const METRIC_LABELS: Record<string, string> = {
  START: 'Đi làm ngày đầu',
  K03A: 'Làm việc tại khách hàng',
  K03B: 'Việc làm bên ngoài',
};

const STACKING_LABELS: Record<string, string> = {
  ADDITIVE: 'Cộng dồn',
  REPLACE: 'Thay thế mốc 30 ngày',
};

const SERVICE_LINE_LABELS: Record<string, string> = {
  RPO: 'Tuyển dụng theo dự án',
  STAFFING: 'Cung ứng lao động',
};

const POLICY_TYPE_LABELS: Record<string, string> = {
  STANDARD_RPO: 'Khung phí chuẩn',
  ENTERPRISE_RPO: 'Khung phí doanh nghiệp',
};

const ContractsPage: React.FC = () => {
  const {
    currentRole,
    contractPolicies,
    appendices,
    feeRules,
    customers,
    hubs,
    isHubVisible,
    manageFeeRule,
  } = useNevantaStore();

  const [tab, setTab] = useState<'appendices' | 'feerules' | 'policies'>('appendices');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedId, setSelectedId] = useState<string>(appendices[0]?.appendixId ?? '');
  const [selectedRuleId, setSelectedRuleId] = useState<string>(feeRules[0]?.feeRuleId ?? '');

  // Modals
  const [policyModalOpen, setPolicyModalOpen] = useState(false);
  const [apxModalOpen, setApxModalOpen] = useState(false);
  const [ruleModalOpen, setRuleModalOpen] = useState(false);

  // Policy form
  const [polCustomerId, setPolCustomerId] = useState(customers[0]?.customerId ?? 'KH-01');
  const [polServiceLine, setPolServiceLine] = useState('RPO');
  const [polType, setPolType] = useState('STANDARD_RPO');
  const [polStartFee, setPolStartFee] = useState('2000000');
  const [polBonusD30, setPolBonusD30] = useState('1500000');
  const [polWarranty, setPolWarranty] = useState('15');
  const [polEffFrom, setPolEffFrom] = useState('2027-01-01');
  const [polEffTo, setPolEffTo] = useState('2027-12-31');

  // Appendix form
  const [apxCustomerId, setApxCustomerId] = useState(customers[0]?.customerId ?? 'KH-01');
  const [apxPolicyId, setApxPolicyId] = useState('');
  const [apxCode, setApxCode] = useState('PL-2027-NEW');
  const [apxServiceLine, setApxServiceLine] = useState('RPO');
  const [apxFeeModel, setApxFeeModel] = useState('ADDITIVE');
  const [apxStartFee, setApxStartFee] = useState('2200000');
  const [apxBonusD30, setApxBonusD30] = useState('1500000');
  const [apxWarranty, setApxWarranty] = useState('15');
  const [apxEffFrom, setApxEffFrom] = useState('2027-07-01');
  const [apxEffTo, setApxEffTo] = useState('2027-12-31');

  // Fee Rule form
  const [ruleAppendixId, setRuleAppendixId] = useState(appendices[0]?.appendixId ?? '');
  const [ruleFeeType, setRuleFeeType] = useState('BONUS_D30_K03A');
  const [ruleMilestone, setRuleMilestone] = useState<'START' | 'D1' | 'D30' | 'D60' | 'D90'>('D30');
  const [ruleEligibleMetric, setRuleEligibleMetric] = useState<'START' | 'K03A' | 'K03B'>('K03A');
  const [ruleFeeValue, setRuleFeeValue] = useState('1500000');
  const [ruleStacking, setRuleStacking] = useState<'ADDITIVE' | 'REPLACE'>('ADDITIVE');
  const [ruleWarranty, setRuleWarranty] = useState('15');
  const [ruleEffFrom, setRuleEffFrom] = useState('2027-07-01');
  const [ruleEffTo, setRuleEffTo] = useState('2027-12-31');

  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const visibleCustomers = useMemo(
    () => customers.filter((c) => isHubVisible(c.hubId)),
    [customers, isHubVisible]
  );

  const getCustomer = (customerId: string) => customers.find((c) => c.customerId === customerId);
  const getAppendix = (appendixId: string) => appendices.find((a) => a.appendixId === appendixId);
  const getHubName = (hubId?: string) => hubs.find((h) => h.hubId === hubId)?.name ?? hubId ?? '—';

  const getAppendixDisplay = (appendixId: string) => {
    const apx = getAppendix(appendixId);
    if (!apx) return appendixId;
    const cust = getCustomer(apx.customerId);
    return cust ? `${apx.code} · ${cust.name}` : apx.code;
  };

  const filteredAppendices = useMemo(() => {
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

  const filteredRules = useMemo(() => {
    return feeRules
      .filter((fr) => statusFilter === 'ALL' || fr.status === statusFilter)
      .filter((fr) => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        const label = (FEE_TYPE_LABELS[fr.feeType] ?? fr.feeType).toLowerCase();
        const apxLabel = getAppendixDisplay(fr.appendixId).toLowerCase();
        return label.includes(q) || apxLabel.includes(q) || fr.feeType.toLowerCase().includes(q);
      });
  }, [feeRules, statusFilter, search, appendices, customers]);

  const selected =
    filteredAppendices.find((a) => a.appendixId === selectedId) ?? filteredAppendices[0] ?? null;
  const selectedRule =
    filteredRules.find((r) => r.feeRuleId === selectedRuleId) ?? filteredRules[0] ?? null;

  const avgStartFee = filteredAppendices.length
    ? Math.round(filteredAppendices.reduce((s, a) => s + a.startFee, 0) / filteredAppendices.length)
    : 0;
  const avgWarranty = filteredAppendices.length
    ? Math.round(
        filteredAppendices.reduce((s, a) => s + a.warrantyDays, 0) / filteredAppendices.length
      )
    : 0;

  const canCreate =
    !currentRole.readOnly && ['ACT-01', 'ACT-10', 'ACT-12'].includes(currentRole.roleId);
  const canApprove = !currentRole.readOnly && currentRole.roleId === 'ACT-12';

  const handleCreatePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await manageFeeRule('CREATE_POLICY', {
        customer_id: polCustomerId || visibleCustomers[0]?.customerId || 'KH-01',
        service_line: polServiceLine.trim(),
        policy_type: polType.trim(),
        start_fee_vnd: Number(polStartFee) || 0,
        bonus_d30_vnd: Number(polBonusD30) || 0,
        warranty_days: Number(polWarranty) || 15,
        effective_from: polEffFrom,
        effective_to: polEffTo,
        status: 'ACTIVE',
      });
      setToast({ ok: res.ok, text: res.message });
      if (res.ok) setPolicyModalOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateAppendix = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await manageFeeRule('CREATE_APPENDIX', {
        customer_id: apxCustomerId || visibleCustomers[0]?.customerId || 'KH-01',
        policy_version_id: apxPolicyId || null,
        code: apxCode.trim(),
        service_line: apxServiceLine.trim(),
        fee_model: apxFeeModel,
        start_fee: Number(apxStartFee) || 0,
        bonus_d30_fee: Number(apxBonusD30) || 0,
        warranty_days: Number(apxWarranty) || 15,
        effective_from: apxEffFrom,
        effective_to: apxEffTo,
        status: 'DRAFT',
      });
      setToast({ ok: res.ok, text: res.message });
      if (res.ok) {
        if (res.data?.appendixId) setSelectedId(res.data.appendixId);
        setApxModalOpen(false);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateFeeRule = async (e: React.FormEvent) => {
    e.preventDefault();
    const apxId = ruleAppendixId || appendices[0]?.appendixId || '';
    if (!apxId) {
      setToast({ ok: false, text: 'Cần chọn phụ lục hợp đồng trước khi tạo biểu phí.' });
      return;
    }
    setSubmitting(true);
    try {
      const res = await manageFeeRule('CREATE_FEE_RULE', {
        appendix_id: apxId,
        fee_type: ruleFeeType,
        trigger_milestone: ruleMilestone,
        eligible_metric: ruleEligibleMetric,
        fee_value: Number(ruleFeeValue) || 0,
        stacking_mode: ruleStacking,
        warranty_days: Number(ruleWarranty) || 15,
        status: 'DRAFT',
        effective_from: `${ruleEffFrom}T00:00:00Z`,
        effective_to: ruleEffTo ? `${ruleEffTo}T23:59:59Z` : null,
      });
      setToast({ ok: res.ok, text: res.message });
      if (res.ok) {
        if (res.data?.feeRuleId) setSelectedRuleId(res.data.feeRuleId);
        setRuleModalOpen(false);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleApproveRuleOrAppendix = async (payload: {
    appendix_id?: string;
    fee_rule_id?: string;
  }) => {
    setSubmitting(true);
    try {
      const res = await manageFeeRule('APPROVE', payload);
      setToast({ ok: res.ok, text: res.message });
    } finally {
      setSubmitting(false);
    }
  };

  const openPrimaryCreateModal = () => {
    if (tab === 'policies') {
      setPolCustomerId(visibleCustomers[0]?.customerId ?? 'KH-01');
      setPolicyModalOpen(true);
    } else if (tab === 'feerules') {
      setRuleAppendixId(appendices[0]?.appendixId ?? '');
      setRuleModalOpen(true);
    } else {
      setApxCustomerId(visibleCustomers[0]?.customerId ?? 'KH-01');
      setApxPolicyId(contractPolicies[0]?.policyId ?? '');
      setApxModalOpen(true);
    }
  };

  const primaryActionLabel =
    tab === 'policies'
      ? 'Thêm chính sách'
      : tab === 'feerules'
      ? 'Thêm quy tắc phí'
      : 'Thêm phụ lục';

  const appendixColumns: DataTableColumn<ContractAppendix>[] = [
    {
      key: 'code',
      header: 'Khách hàng & Phụ lục',
      render: (a) => {
        const c = getCustomer(a.customerId);
        return (
          <div>
            <p className="font-semibold text-[#0F172A]">{c?.name ?? a.customerId}</p>
            <p className="text-xs text-[#64748B]">
              Số phụ lục: {a.code} · {SERVICE_LINE_LABELS[a.serviceLine] ?? a.serviceLine}
            </p>
          </div>
        );
      },
    },
    {
      key: 'fees',
      header: 'Đơn giá',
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
      header: 'Hiệu lực',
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

  const ruleColumns: DataTableColumn<FeeRule>[] = [
    {
      key: 'rule',
      header: 'Loại phí & Phụ lục',
      render: (fr) => (
        <div>
          <p className="font-semibold text-[#0F172A]">
            {FEE_TYPE_LABELS[fr.feeType] ?? fr.feeType}
          </p>
          <p className="text-xs text-[#64748B]">{getAppendixDisplay(fr.appendixId)}</p>
        </div>
      ),
    },
    {
      key: 'metric',
      header: 'Mốc & Cách tính',
      render: (fr) => (
        <div className="flex items-center gap-1.5 flex-wrap">
          <StatusPill label={MILESTONE_LABELS[fr.triggerMilestone] ?? fr.triggerMilestone} tone="info" />
          <StatusPill
            label={STACKING_LABELS[fr.stackingMode] ?? fr.stackingMode}
            tone={fr.stackingMode === 'REPLACE' ? 'warning' : 'neutral'}
          />
        </div>
      ),
    },
    {
      key: 'val',
      header: 'Đơn giá',
      align: 'right',
      render: (fr) => (
        <span className="font-bold tabular-nums text-[#0F172A]">
          {fr.feeValue.toLocaleString('vi-VN')} đ
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Trạng thái',
      render: (fr) => <L3StatusPill status={fr.status} />,
    },
  ];

  const policyColumns: DataTableColumn<ContractPolicy>[] = [
    {
      key: 'pol',
      header: 'Khách hàng & Dịch vụ',
      render: (p) => (
        <div>
          <p className="font-semibold text-[#0F172A]">
            {getCustomer(p.customerId)?.name ?? p.customerId}
          </p>
          <p className="text-xs text-[#64748B]">
            {SERVICE_LINE_LABELS[p.serviceLine] ?? p.serviceLine} ·{' '}
            {POLICY_TYPE_LABELS[p.policyType] ?? p.policyType}
          </p>
        </div>
      ),
    },
    {
      key: 'fees',
      header: 'Khung phí chuẩn',
      align: 'right',
      render: (p) => (
        <div className="tabular-nums text-xs">
          <p className="font-semibold text-[#0F172A]">
            Nhận việc: {p.startFeeVnd.toLocaleString('vi-VN')} đ
          </p>
          <p className="text-[#64748B]">
            Mốc 30 ngày: +{p.bonusD30Vnd.toLocaleString('vi-VN')} đ
          </p>
        </div>
      ),
    },
    {
      key: 'window',
      header: 'Hiệu lực',
      render: (p) => (
        <span className="text-xs tabular-nums text-[#475569] whitespace-nowrap">
          {formatVnDate(p.effectiveFrom)} – {formatVnDate(p.effectiveTo)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Trạng thái',
      render: (p) => <L3StatusPill status={p.status} />,
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Hợp đồng & Biểu phí"
        subtitle="Quản lý phụ lục hợp đồng, biểu phí theo mốc và chính sách bảo hành cho từng khách hàng."
        actions={
          canCreate ? (
            <Button
              size="sm"
              icon={<Plus className="w-3.5 h-3.5" />}
              onClick={openPrimaryCreateModal}
            >
              {primaryActionLabel}
            </Button>
          ) : (
            <StatusPill
              label={currentRole.readOnly ? 'Chỉ xem' : 'Chỉ Kinh doanh / Tài chính / Trưởng dự án'}
              tone="neutral"
            />
          )
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Phụ lục đang hiệu lực"
          value={appendices.filter((a) => a.status === 'ACTIVE').length}
          unit="phụ lục"
          icon={<FileText className="w-4 h-4" />}
          variant="hero"
        />
        <KpiCard
          label="Quy tắc tính phí"
          value={feeRules.length}
          unit="quy tắc"
          icon={<Layers className="w-4 h-4" />}
          variant="neutral"
        />
        <KpiCard
          label="Phí nhận việc trung bình"
          value={avgStartFee.toLocaleString('vi-VN')}
          unit="đ"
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

      <Card>
        <div className="px-5 pt-3">
          <UnderlineTabs
            tabs={[
              { id: 'appendices', label: 'Phụ lục hợp đồng', count: appendices.length },
              { id: 'feerules', label: 'Quy tắc tính phí', count: feeRules.length },
              { id: 'policies', label: 'Chính sách khung', count: contractPolicies.length },
            ]}
            activeId={tab}
            onChange={(id) => setTab(id as typeof tab)}
          />
        </div>
        <CardBody className="space-y-4">
          <FilterBar
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="Tìm theo tên khách hàng, số phụ lục, loại phí..."
          >
            <div className="w-full sm:w-48">
              <SelectInput
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                options={[
                  { value: 'ALL', label: 'Tất cả trạng thái' },
                  { value: 'ACTIVE', label: 'Đang hiệu lực' },
                  { value: 'DRAFT', label: 'Bản nháp' },
                  { value: 'EXPIRED', label: 'Hết hiệu lực' },
                ]}
              />
            </div>
          </FilterBar>

          {tab === 'appendices' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-7">
                <DataTable
                  columns={appendixColumns}
                  data={filteredAppendices}
                  rowKey={(a) => a.appendixId}
                  selectedKey={selected?.appendixId}
                  onSelectRow={(a) => setSelectedId(a.appendixId)}
                  sourceFooter="Các phụ lục cùng khách hàng không được trùng khoảng thời gian hiệu lực."
                />
              </div>

              <div className="lg:col-span-5 space-y-4">
                {selected && (
                  <Card>
                    <CardHeader
                      title={getCustomer(selected.customerId)?.name ?? selected.customerId}
                      subtitle={`Phụ lục ${selected.code}`}
                      right={<L3StatusPill status={selected.status} />}
                    />
                    <CardBody className="space-y-4">
                      <HighlightMetricBar
                        label="Tổng phí chuẩn (Nhận việc + Mốc 30 ngày)"
                        sublabel={`Bảo hành ${selected.warrantyDays} ngày · ${
                          STACKING_LABELS[selected.feeModel ?? 'ADDITIVE'] ?? 'Cộng dồn'
                        }`}
                        value={`${(selected.startFee + selected.bonusD30Fee).toLocaleString('vi-VN')} đ`}
                      />

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <ReadOnlyField
                          label="Dịch vụ"
                          value={SERVICE_LINE_LABELS[selected.serviceLine] ?? selected.serviceLine}
                        />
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

                      {selected.status === 'DRAFT' && (
                        <div className="pt-2 border-t border-[#E4EAF2]">
                          {canApprove ? (
                            <Button
                              className="w-full"
                              icon={<CheckCircle2 className="w-4 h-4" />}
                              onClick={() =>
                                handleApproveRuleOrAppendix({ appendix_id: selected.appendixId })
                              }
                              disabled={submitting}
                            >
                              {submitting ? 'Đang duyệt...' : 'Phê duyệt áp dụng phụ lục'}
                            </Button>
                          ) : (
                            <LockedButton
                              label="Phê duyệt phụ lục"
                              reason="Chỉ Trưởng dự án được phê duyệt áp dụng phụ lục."
                            />
                          )}
                        </div>
                      )}

                      <div className="flex items-center justify-between pt-2 border-t border-[#E4EAF2] text-xs text-[#64748B]">
                        <span>Người duyệt: {resolveUserName(selected.approvedBy)}</span>
                        <StatusPill
                          label={selected.status === 'ACTIVE' ? 'Đang áp dụng' : 'Chưa áp dụng'}
                          tone={selected.status === 'ACTIVE' ? 'success' : 'warning'}
                        />
                      </div>
                    </CardBody>
                  </Card>
                )}
              </div>
            </div>
          )}

          {tab === 'feerules' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-7">
                <DataTable
                  columns={ruleColumns}
                  data={filteredRules}
                  rowKey={(r) => r.feeRuleId}
                  selectedKey={selectedRule?.feeRuleId}
                  onSelectRow={(r) => setSelectedRuleId(r.feeRuleId)}
                  sourceFooter="Chỉ tính phí cho lao động làm việc tại khách hàng, không chồng lấn thời gian hiệu lực."
                />
              </div>
              <div className="lg:col-span-5">
                {selectedRule && (
                  <Card>
                    <CardHeader
                      title={FEE_TYPE_LABELS[selectedRule.feeType] ?? selectedRule.feeType}
                      subtitle={getAppendixDisplay(selectedRule.appendixId)}
                      right={<L3StatusPill status={selectedRule.status} />}
                    />
                    <CardBody className="space-y-3.5">
                      <HighlightMetricBar
                        label={MILESTONE_LABELS[selectedRule.triggerMilestone] ?? selectedRule.triggerMilestone}
                        sublabel={`Điều kiện: ${
                          METRIC_LABELS[selectedRule.eligibleMetric] ?? selectedRule.eligibleMetric
                        }`}
                        value={`${selectedRule.feeValue.toLocaleString('vi-VN')} đ`}
                      />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <ReadOnlyField
                          label="Hiệu lực từ"
                          value={formatVnDate(selectedRule.effectiveFrom)}
                        />
                        <ReadOnlyField
                          label="Hiệu lực đến"
                          value={formatVnDate(selectedRule.effectiveTo)}
                        />
                        <ReadOnlyField
                          label="Cách tính cộng dồn"
                          value={STACKING_LABELS[selectedRule.stackingMode] ?? selectedRule.stackingMode}
                        />
                        <ReadOnlyField
                          label="Thời hạn bảo hành"
                          value={`${selectedRule.warrantyDays} ngày`}
                        />
                      </div>

                      {selectedRule.status === 'DRAFT' && (
                        <div className="pt-2 border-t border-[#E4EAF2]">
                          {canApprove ? (
                            <Button
                              className="w-full"
                              icon={<CheckCircle2 className="w-4 h-4" />}
                              onClick={() =>
                                handleApproveRuleOrAppendix({ fee_rule_id: selectedRule.feeRuleId })
                              }
                              disabled={submitting}
                            >
                              {submitting ? 'Đang duyệt...' : 'Phê duyệt áp dụng quy tắc'}
                            </Button>
                          ) : (
                            <LockedButton
                              label="Phê duyệt quy tắc phí"
                              reason="Chỉ Trưởng dự án được phê duyệt áp dụng quy tắc tính phí."
                            />
                          )}
                        </div>
                      )}
                    </CardBody>
                  </Card>
                )}
              </div>
            </div>
          )}

          {tab === 'policies' && (
            <DataTable
              columns={policyColumns}
              data={contractPolicies}
              rowKey={(p) => p.policyId}
              sourceFooter="Khung chính sách phí và bảo hành áp dụng theo từng khách hàng."
            />
          )}
        </CardBody>
      </Card>

      {/* Create Policy Modal */}
      <Modal
        open={policyModalOpen}
        onClose={() => setPolicyModalOpen(false)}
        title="Thêm chính sách khung"
        subtitle="Thiết lập khung phí chuẩn và thời hạn bảo hành cho khách hàng."
        footer={
          <>
            <Button variant="secondary" onClick={() => setPolicyModalOpen(false)}>
              Hủy
            </Button>
            <Button onClick={handleCreatePolicy} disabled={submitting}>
              {submitting ? 'Đang lưu...' : 'Lưu chính sách'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreatePolicy} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <SelectInput
            label="Khách hàng"
            value={polCustomerId}
            onChange={(e) => setPolCustomerId(e.target.value)}
            options={visibleCustomers.map((c) => ({ value: c.customerId, label: c.name }))}
          />
          <SelectInput
            label="Dịch vụ"
            value={polServiceLine}
            onChange={(e) => setPolServiceLine(e.target.value)}
            options={[
              { value: 'RPO', label: 'Tuyển dụng theo dự án' },
              { value: 'STAFFING', label: 'Cung ứng lao động' },
            ]}
          />
          <SelectInput
            label="Loại chính sách"
            value={polType}
            onChange={(e) => setPolType(e.target.value)}
            options={[
              { value: 'STANDARD_RPO', label: 'Khung phí chuẩn' },
              { value: 'ENTERPRISE_RPO', label: 'Khung phí doanh nghiệp' },
            ]}
          />
          <TextInput
            label="Bảo hành (ngày)"
            type="number"
            value={polWarranty}
            onChange={(e) => setPolWarranty(e.target.value)}
          />
          <TextInput
            label="Phí nhận việc (đ)"
            type="number"
            value={polStartFee}
            onChange={(e) => setPolStartFee(e.target.value)}
          />
          <TextInput
            label="Thưởng mốc 30 ngày (đ)"
            type="number"
            value={polBonusD30}
            onChange={(e) => setPolBonusD30(e.target.value)}
          />
          <TextInput
            label="Hiệu lực từ"
            type="date"
            value={polEffFrom}
            onChange={(e) => setPolEffFrom(e.target.value)}
          />
          <TextInput
            label="Hiệu lực đến"
            type="date"
            value={polEffTo}
            onChange={(e) => setPolEffTo(e.target.value)}
          />
        </form>
      </Modal>

      {/* Create Appendix Modal */}
      <Modal
        open={apxModalOpen}
        onClose={() => setApxModalOpen(false)}
        title="Thêm phụ lục hợp đồng"
        subtitle="Thời gian hiệu lực không được trùng với phụ lục đang áp dụng của cùng khách hàng."
        footer={
          <>
            <Button variant="secondary" onClick={() => setApxModalOpen(false)}>
              Hủy
            </Button>
            <Button onClick={handleCreateAppendix} disabled={submitting}>
              {submitting ? 'Đang lưu...' : 'Tạo phụ lục nháp'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateAppendix} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <SelectInput
            label="Khách hàng"
            value={apxCustomerId}
            onChange={(e) => setApxCustomerId(e.target.value)}
            options={visibleCustomers.map((c) => ({ value: c.customerId, label: c.name }))}
          />
          <TextInput
            label="Số phụ lục"
            required
            value={apxCode}
            onChange={(e) => setApxCode(e.target.value)}
          />
          <SelectInput
            label="Cách tính phí"
            value={apxFeeModel}
            onChange={(e) => setApxFeeModel(e.target.value)}
            options={[
              { value: 'ADDITIVE', label: 'Cộng dồn các mốc' },
              { value: 'REPLACE', label: 'Thay thế mốc 30 ngày' },
            ]}
          />
          <SelectInput
            label="Dịch vụ"
            value={apxServiceLine}
            onChange={(e) => setApxServiceLine(e.target.value)}
            options={[
              { value: 'RPO', label: 'Tuyển dụng theo dự án' },
              { value: 'STAFFING', label: 'Cung ứng lao động' },
            ]}
          />
          <TextInput
            label="Phí nhận việc (đ)"
            type="number"
            value={apxStartFee}
            onChange={(e) => setApxStartFee(e.target.value)}
          />
          <TextInput
            label="Thưởng mốc 30 ngày (đ)"
            type="number"
            value={apxBonusD30}
            onChange={(e) => setApxBonusD30(e.target.value)}
          />
          <TextInput
            label="Bảo hành (ngày)"
            type="number"
            value={apxWarranty}
            onChange={(e) => setApxWarranty(e.target.value)}
          />
          <SelectInput
            label="Chính sách khung liên kết"
            value={apxPolicyId}
            onChange={(e) => setApxPolicyId(e.target.value)}
            options={[
              { value: '', label: 'Không chọn' },
              ...contractPolicies.map((p) => ({
                value: p.policyId,
                label: `${getCustomer(p.customerId)?.name ?? p.customerId} (${
                  SERVICE_LINE_LABELS[p.serviceLine] ?? p.serviceLine
                })`,
              })),
            ]}
          />
          <TextInput
            label="Hiệu lực từ"
            type="date"
            value={apxEffFrom}
            onChange={(e) => setApxEffFrom(e.target.value)}
          />
          <TextInput
            label="Hiệu lực đến"
            type="date"
            value={apxEffTo}
            onChange={(e) => setApxEffTo(e.target.value)}
          />
        </form>
      </Modal>

      {/* Create Fee Rule Modal */}
      <Modal
        open={ruleModalOpen}
        onClose={() => setRuleModalOpen(false)}
        title="Thêm quy tắc tính phí"
        subtitle="Thiết lập đơn giá cho từng mốc làm việc thuộc phụ lục hợp đồng."
        footer={
          <>
            <Button variant="secondary" onClick={() => setRuleModalOpen(false)}>
              Hủy
            </Button>
            <Button onClick={handleCreateFeeRule} disabled={submitting}>
              {submitting ? 'Đang lưu...' : 'Lưu quy tắc phí'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateFeeRule} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <SelectInput
              label="Phụ lục hợp đồng"
              value={ruleAppendixId || appendices[0]?.appendixId || ''}
              onChange={(e) => setRuleAppendixId(e.target.value)}
              options={appendices.map((a) => ({
                value: a.appendixId,
                label: getAppendixDisplay(a.appendixId),
              }))}
            />
            <SelectInput
              label="Loại phí"
              value={ruleFeeType}
              onChange={(e) => setRuleFeeType(e.target.value)}
              options={[
                { value: 'START_FEE', label: 'Phí nhận việc' },
                { value: 'BONUS_D30_K03A', label: 'Thưởng gắn bó 30 ngày' },
                { value: 'BONUS_D60_K03A', label: 'Thưởng gắn bó 60 ngày' },
                { value: 'BONUS_D90_K03A', label: 'Thưởng gắn bó 90 ngày' },
              ]}
            />
            <SelectInput
              label="Mốc áp dụng"
              value={ruleMilestone}
              onChange={(e) =>
                setRuleMilestone(e.target.value as 'START' | 'D1' | 'D30' | 'D60' | 'D90')
              }
              options={[
                { value: 'START', label: 'Nhận việc' },
                { value: 'D1', label: 'Ngày đi làm đầu tiên' },
                { value: 'D30', label: 'Mốc 30 ngày' },
                { value: 'D60', label: 'Mốc 60 ngày' },
                { value: 'D90', label: 'Mốc 90 ngày' },
              ]}
            />
            <SelectInput
              label="Điều kiện tính phí"
              value={ruleEligibleMetric}
              onChange={(e) => setRuleEligibleMetric(e.target.value as 'START' | 'K03A' | 'K03B')}
              options={[
                { value: 'START', label: 'Đi làm ngày đầu' },
                { value: 'K03A', label: 'Làm việc tại khách hàng' },
              ]}
            />
            <TextInput
              label="Đơn giá (đ)"
              type="number"
              value={ruleFeeValue}
              onChange={(e) => setRuleFeeValue(e.target.value)}
            />
            <SelectInput
              label="Cách tính cộng dồn"
              value={ruleStacking}
              onChange={(e) => setRuleStacking(e.target.value as 'ADDITIVE' | 'REPLACE')}
              options={[
                { value: 'ADDITIVE', label: 'Cộng dồn' },
                { value: 'REPLACE', label: 'Thay thế mốc 30 ngày' },
              ]}
            />
            <TextInput
              label="Hiệu lực từ"
              type="date"
              value={ruleEffFrom}
              onChange={(e) => setRuleEffFrom(e.target.value)}
            />
            <TextInput
              label="Hiệu lực đến"
              type="date"
              value={ruleEffTo}
              onChange={(e) => setRuleEffTo(e.target.value)}
            />
          </div>
          <div className="w-44">
            <TextInput
              label="Bảo hành (ngày)"
              type="number"
              value={ruleWarranty}
              onChange={(e) => setRuleWarranty(e.target.value)}
            />
          </div>
        </form>
      </Modal>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default ContractsPage;
