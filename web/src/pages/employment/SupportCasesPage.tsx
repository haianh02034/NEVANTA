import React, { useMemo, useState } from 'react';
import {
  LifeBuoy,
  Clock,
  Receipt,
  CheckCircle2,
} from 'lucide-react';
import { useNevantaStore } from '../../store/useNevantaStore';
import { resolveUserName } from '../../utils/displayNames';
import { PageHeader } from '../../components/layout';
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
  Button,
  LockedButton,
  ReadOnlyField,
  VerticalStepper,
  ToastBanner,
  type ToastMessage,
  type DataTableColumn,
  type StepItem,
} from '../../components/ui';
import type { SupportCase } from '../../types/domain';

const CATEGORY_LABELS: Record<SupportCase['category'], string> = {
  ACCOMMODATION: 'Nhà trọ / Lưu trú',
  SALARY_QUERY: 'Thắc mắc lương / Thưởng',
  WORKPLACE_CONFLICT: 'Xung đột nơi làm việc',
  WELFARE_SUPPORT: 'Hỗ trợ phúc lợi / Khẩn cấp',
};

const formatVnDate = (iso?: string) => {
  if (!iso) return '—';
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
};

const SupportCasesPage: React.FC = () => {
  const {
    currentRole,
    supportCases,
    persons,
    hubs,
    isHubVisible,
    approveSupportServicePurchase,
  } = useNevantaStore();

  const [search, setSearch] = useState('');
  const [hubFilter, setHubFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedCaseId, setSelectedCaseId] = useState<string>(supportCases[0]?.caseId ?? '');
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const visibleCases = useMemo(() => {
    return supportCases
      .filter((sc) => isHubVisible(sc.hubId))
      .filter((sc) => hubFilter === 'ALL' || sc.hubId === hubFilter)
      .filter((sc) => statusFilter === 'ALL' || sc.caseStatus === statusFilter)
      .filter((sc) => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        const p = persons.find((x) => x.personId === sc.personId);
        return (
          sc.code.toLowerCase().includes(q) ||
          sc.summary.toLowerCase().includes(q) ||
          (p?.fullName.toLowerCase().includes(q) ?? false)
        );
      });
  }, [supportCases, isHubVisible, hubFilter, statusFilter, search, persons]);

  const selected =
    visibleCases.find((sc) => sc.caseId === selectedCaseId) ?? visibleCases[0] ?? null;

  const getPersonName = (personId: string) => {
    const p = persons.find((x) => x.personId === personId);
    return p ? p.fullName : personId;
  };

  const getHubName = (hubId: string) => hubs.find((h) => h.hubId === hubId)?.name ?? hubId;

  const handleApproveService = (caseId: string) => {
    const res = approveSupportServicePurchase(caseId);
    setToast({ ok: res.ok, text: res.message });
  };

  const columns: DataTableColumn<SupportCase>[] = [
    {
      key: 'case',
      header: 'Người lao động',
      render: (sc) => (
        <div>
          <p className="font-semibold text-[#0F172A]">{getPersonName(sc.personId)}</p>
          <p className="text-xs text-[#64748B] truncate max-w-xs">
            {sc.code} · {sc.summary}
          </p>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Phân loại',
      render: (sc) => <span className="text-xs text-[#475569]">{CATEGORY_LABELS[sc.category]}</span>,
    },
    {
      key: 'service',
      header: 'Chi phí dịch vụ',
      align: 'right',
      render: (sc) =>
        sc.servicePurchaseAmount ? (
          <div>
            <p className="font-semibold tabular-nums text-[#0F172A]">
              {sc.servicePurchaseAmount.toLocaleString('vi-VN')} đ
            </p>
            {sc.servicePurchaseStatus && (
              <L3StatusPill status={sc.servicePurchaseStatus} className="mt-1" />
            )}
          </div>
        ) : (
          <span className="text-xs text-[#94A3B8]">Không phát sinh</span>
        ),
    },
    {
      key: 'status',
      header: 'Trạng thái',
      render: (sc) => <L3StatusPill status={sc.caseStatus} />,
    },
  ];

  const caseSteps: StepItem[] = useMemo(() => {
    if (!selected) return [];
    return [
      {
        id: 'created',
        title: 'Tiếp nhận yêu cầu hỗ trợ',
        subtitle: `${CATEGORY_LABELS[selected.category]} · ${getHubName(selected.hubId)}`,
        timestamp: formatVnDate(selected.createdAt),
        state: 'done',
      },
      {
        id: 'assigned',
        title: `Phân công xử lý (${resolveUserName(selected.assignedTo)})`,
        subtitle: selected.evidenceId
          ? 'Đã đính kèm chứng từ hỗ trợ (lưu riêng, không ảnh hưởng đánh giá tuyển dụng)'
          : 'Đang trao đổi với người lao động và nhà máy',
        state: 'done',
      },
      {
        id: 'purchase',
        title: 'Đề nghị chi dịch vụ hỗ trợ',
        subtitle: selected.servicePurchaseAmount
          ? selected.servicePurchaseStatus === 'APPROVED'
            ? `Đã duyệt ${selected.servicePurchaseAmount.toLocaleString('vi-VN')} đ · Phiếu ${selected.serviceApprovalVoucher}`
            : `Đang chờ duyệt khoản chi ${selected.servicePurchaseAmount.toLocaleString('vi-VN')} đ`
          : 'Không phát sinh chi phí dịch vụ ngoài',
        state:
          selected.servicePurchaseStatus === 'APPROVED'
            ? 'done'
            : selected.servicePurchaseAmount
            ? 'current'
            : 'pending',
      },
      {
        id: 'closed',
        title: 'Đóng yêu cầu hỗ trợ',
        subtitle: 'Hoàn tất phản hồi với người lao động và lưu hồ sơ.',
        state: selected.caseStatus === 'CLOSED' ? 'done' : 'pending',
      },
    ];
  }, [selected]);

  const overThreshold = (selected?.servicePurchaseAmount ?? 0) > 5000000;
  const canApproveSelected =
    Boolean(selected?.servicePurchaseAmount) &&
    selected?.servicePurchaseStatus !== 'APPROVED' &&
    !currentRole.readOnly &&
    (overThreshold
      ? currentRole.roleId === 'ACT-12'
      : currentRole.roleId === 'ACT-03' || currentRole.roleId === 'ACT-12');

  return (
    <div className="space-y-5">
      <PageHeader
        title="Hỗ trợ người lao động"
        subtitle="Tiếp nhận yêu cầu hỗ trợ sau nhận việc và duyệt các khoản chi dịch vụ liên quan."
        badge={{ label: 'Hạn mức tự duyệt: 5.000.000 đ', tone: 'info' }}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Tổng yêu cầu hỗ trợ"
          value={visibleCases.length}
          unit="vụ việc"
          icon={<LifeBuoy className="w-4 h-4" />}
          variant="hero"
        />
        <KpiCard
          label="Đang xử lý"
          value={
            visibleCases.filter(
              (c) => c.caseStatus === 'NEW' || c.caseStatus === 'IN_PROGRESS' || c.caseStatus === 'ASSIGNED'
            ).length
          }
          unit="vụ việc"
          icon={<Clock className="w-4 h-4" />}
          variant="neutral"
        />
        <KpiCard
          label="Chờ duyệt chi dịch vụ"
          value={
            visibleCases.filter(
              (c) =>
                c.servicePurchaseStatus === 'PENDING_ACT03' ||
                c.servicePurchaseStatus === 'PENDING_ACT12'
            ).length
          }
          unit="đề nghị"
          icon={<Receipt className="w-4 h-4" />}
          variant="warning"
        />
        <KpiCard
          label="Đã đóng / Đã duyệt chi"
          value={
            visibleCases.filter(
              (c) => c.caseStatus === 'CLOSED' || c.servicePurchaseStatus === 'APPROVED'
            ).length
          }
          unit="vụ việc"
          icon={<CheckCircle2 className="w-4 h-4" />}
          variant="neutral"
        />
      </div>

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Tìm theo tên người lao động, mã vụ việc, nội dung..."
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
        <div className="w-full sm:w-48">
          <SelectInput
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { value: 'ALL', label: 'Tất cả trạng thái' },
              { value: 'NEW', label: 'Mới tiếp nhận' },
              { value: 'IN_PROGRESS', label: 'Đang xử lý' },
              { value: 'PENDING_FEEDBACK', label: 'Chờ phản hồi' },
              { value: 'CLOSED', label: 'Đã đóng' },
            ]}
          />
        </div>
      </FilterBar>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7">
          <DataTable
            columns={columns}
            data={visibleCases}
            rowKey={(sc) => sc.caseId}
            selectedKey={selected?.caseId}
            onSelectRow={(sc) => setSelectedCaseId(sc.caseId)}
            sourceFooter="Hồ sơ hỗ trợ người lao động sau nhận việc"
          />
        </div>

        <div className="lg:col-span-5 space-y-4">
          {selected && (
            <>
              <Card>
                <CardHeader
                  title={getPersonName(selected.personId)}
                  subtitle={`Mã vụ việc: ${selected.code}`}
                  right={<L3StatusPill status={selected.caseStatus} />}
                />
                <CardBody className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <ReadOnlyField label="Phân loại" value={CATEGORY_LABELS[selected.category]} />
                    <ReadOnlyField label="Người phụ trách" value={resolveUserName(selected.assignedTo)} />
                  </div>
                  <ReadOnlyField label="Tóm tắt vụ việc" value={selected.summary} />

                  <Callout tone="danger" title="Bảo mật hồ sơ hỗ trợ">
                    <p>
                      Thông tin và chứng từ trong vụ việc hỗ trợ được lưu riêng, không dùng để đánh giá tuyển dụng về sau.
                    </p>
                  </Callout>

                  <VerticalStepper steps={caseSteps} />
                </CardBody>
              </Card>

              {selected.servicePurchaseAmount && (
                <Card>
                  <CardHeader
                    title="Duyệt chi dịch vụ hỗ trợ"
                    subtitle={
                      overThreshold
                        ? 'Khoản chi trên 5.000.000 đ — cần Trưởng dự án phê duyệt'
                        : 'Trong hạn mức ≤ 5.000.000 đ — Quản lý vận hành duyệt và xuất phiếu báo cáo'
                    }
                    right={
                      selected.servicePurchaseStatus && (
                        <L3StatusPill status={selected.servicePurchaseStatus} />
                      )
                    }
                  />
                  <CardBody className="space-y-3.5">
                    <HighlightMetricBar
                      label="Số tiền đề nghị chi"
                      sublabel={
                        selected.serviceApprovalVoucher
                          ? `Phiếu báo cáo: ${selected.serviceApprovalVoucher}`
                          : 'Tự động ghi nhận chi phí khi duyệt'
                      }
                      value={`${selected.servicePurchaseAmount.toLocaleString('vi-VN')} VNĐ`}
                    />

                    {selected.servicePurchaseStatus === 'APPROVED' ? (
                      <StatusPill
                        label={`Đã duyệt & ghi nhận chi phí · ${selected.serviceApprovalVoucher}`}
                        tone="success"
                      />
                    ) : canApproveSelected ? (
                      <Button
                        className="w-full"
                        icon={<Receipt className="w-4 h-4" />}
                        onClick={() => handleApproveService(selected.caseId)}
                      >
                        Duyệt chi & Xuất phiếu báo cáo
                      </Button>
                    ) : (
                      <LockedButton
                        label="Duyệt chi hỗ trợ"
                        reason={
                          currentRole.readOnly
                            ? 'Tài khoản hiện tại chỉ có quyền xem.'
                            : overThreshold
                            ? 'Khoản chi trên 5.000.000 đ cần Trưởng dự án phê duyệt.'
                            : 'Chỉ Quản lý vận hành hoặc Trưởng dự án được duyệt khoản chi này.'
                        }
                      />
                    )}
                  </CardBody>
                </Card>
              )}
            </>
          )}
        </div>
      </div>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default SupportCasesPage;
