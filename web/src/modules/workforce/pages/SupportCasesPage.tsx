import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  LifeBuoy,
  Clock,
  Receipt,
  CheckCircle2,
  Plus,
  MessageSquare,
  RotateCcw,
  Lock,
  UserCheck,
} from 'lucide-react';
import { useNevantaStore } from '../../../store/useNevantaStore';
import { resolveUserName } from '../../../utils/displayNames';
import { PageHeader } from '../../../components/layout';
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
  L3StatusPill,
  StatusPill,
  Callout,
  Button,
  LockedButton,
  ReadOnlyField,
  Modal,
  VerticalStepper,
  ToastBanner,
  type ToastMessage,
  type DataTableColumn,
  type StepItem,
} from '../../../components/ui';
import type { SupportCase } from '../../../types/domain';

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
    caseEvents,
    evidences,
    persons,
    placements,
    nevantaUsers,
    hubs,
    isHubVisible,
    manageSupportCase,
    approveSupportServicePurchase,
  } = useNevantaStore();

  const [search, setSearch] = useState('');
  const [hubFilter, setHubFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedCaseId, setSelectedCaseId] = useState<string>(supportCases[0]?.caseId ?? '');

  // Create Case Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newPersonId, setNewPersonId] = useState(persons[0]?.personId ?? '');
  const [newCategory, setNewCategory] = useState<SupportCase['category']>('WELFARE_SUPPORT');
  const [newPriority, setNewPriority] = useState<'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'>('MEDIUM');
  const [newSummary, setNewSummary] = useState('');
  const [newEvidenceTitle, setNewEvidenceTitle] = useState('Biên bản ghi nhận hỗ trợ NLĐ (SUPPORT_ONLY)');
  const [newAmount, setNewAmount] = useState('1500000');

  // Case Actions state
  const [actionNote, setActionNote] = useState('');
  const [assigneeId, setAssigneeId] = useState('usr-ops-huu');
  const [reopenOpen, setReopenOpen] = useState(false);
  const [reopenReason, setReopenReason] = useState('');
  const [approvalDraft, setApprovalDraft] = useState<{
    caseId: string;
    amount: string;
    incurredDate: string;
    evidenceId: string;
  } | null>(null);
  const [lockedApproval, setLockedApproval] = useState<{ caseId: string; incurredDate: string; message: string } | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const visiblePersons = useMemo(
    () => persons.filter((p) => isHubVisible(p.hubId) && !p.isAnonymized),
    [persons, isHubVisible]
  );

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
  const approval = approvalDraft && approvalDraft.caseId === selected?.caseId ? approvalDraft : null;
  const approveAmountInput = approval?.amount ?? '';
  const incurredDate = approval?.incurredDate ?? '';
  const evidenceId = approval?.evidenceId ?? '';
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' });
  const lockedMessage =
    lockedApproval && lockedApproval.caseId === selected?.caseId && lockedApproval.incurredDate === incurredDate
      ? lockedApproval.message
      : null;
  const approvalEvidence = selected
    ? evidences.filter((evidence) =>
        evidence.personId === selected.personId &&
        (evidence.objectRefId === selected.caseId || evidence.evidenceId === selected.evidenceId) &&
        ['SUPPORT_ONLY', 'RESTRICTED'].includes(evidence.allowedUse) &&
        !['EXPIRED', 'REVOKED'].includes(evidence.status)
      )
    : [];

  const selectedEvents = useMemo(
    () => (selected ? caseEvents.filter((ev) => ev.caseId === selected.caseId) : []),
    [caseEvents, selected]
  );

  const getPersonName = (personId: string) => {
    const p = persons.find((x) => x.personId === personId);
    return p ? p.fullName : personId;
  };

  const getHubName = (hubId: string) => hubs.find((h) => h.hubId === hubId)?.name ?? hubId;

  const canManageCase =
    !currentRole.readOnly && ['ACT-05', 'ACT-03', 'ACT-12'].includes(currentRole.roleId);
  const isAct04Isolated = currentRole.roleId === 'ACT-04';

  const handleCreateCase = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetPerson = newPersonId || visiblePersons[0]?.personId || '';
    if (!targetPerson || !newSummary.trim()) {
      setToast({ ok: false, text: 'Vui lòng chọn người lao động và nhập tóm tắt vụ việc.' });
      return;
    }
    const personObj = persons.find((p) => p.personId === targetPerson);
    const placementObj = placements.find((pl) => pl.personId === targetPerson);
    setSubmitting(true);
    try {
      const res = await manageSupportCase('CREATE', {
        person_id: targetPerson,
        placement_id: placementObj?.placementId ?? null,
        hub_id: personObj?.hubId ?? 'HUB-DHP',
        category: newCategory,
        priority: newPriority,
        severity: newPriority,
        summary: newSummary.trim(),
        evidence_title: newEvidenceTitle.trim() || null,
        service_purchase_amount: Number(newAmount) || 0,
        on_behalf_of: personObj?.fullName ?? targetPerson,
        intake_channel: 'onsite_direct',
      });
      setToast({ ok: res.ok, text: res.message });
      if (res.ok) {
        if (res.data?.caseId) setSelectedCaseId(res.data.caseId);
        setCreateOpen(false);
        setNewSummary('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCaseAction = async (
    action: 'ASSIGN' | 'COMMENT' | 'CLOSE' | 'REOPEN',
    extraPayload: Record<string, unknown> = {}
  ) => {
    if (!selected) return;
    if (action === 'REOPEN' && !String(extraPayload.reason ?? '').trim()) {
      setToast({ ok: false, text: 'Bắt buộc nhập lý do khi mở lại vụ việc hỗ trợ (UC-18).' });
      return;
    }
    if (action === 'COMMENT' && !actionNote.trim()) {
      setToast({ ok: false, text: 'Vui lòng nhập nội dung ghi chú.' });
      return;
    }
    setSubmitting(true);
    try {
      const res = await manageSupportCase(action, {
        case_id: selected.caseId,
        note: actionNote.trim(),
        ...extraPayload,
      });
      setToast({ ok: res.ok, text: res.message });
      if (res.ok) {
        setActionNote('');
        if (action === 'REOPEN') {
          setReopenOpen(false);
          setReopenReason('');
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const updateApproval = (caseId: string, field: 'amount' | 'incurredDate' | 'evidenceId', value: string) => {
    setApprovalDraft((draft) => ({
      ...(draft?.caseId === caseId ? draft : { caseId, amount: '', incurredDate: '', evidenceId: '' }),
      [field]: value,
    }));
  };

  const handleApproveService = async (caseId: string) => {
    if (!incurredDate || incurredDate > today || !approvalEvidence.some((item) => item.evidenceId === evidenceId)) {
      setToast({ ok: false, text: 'Vui lòng nhập ngày phát sinh hợp lệ và chọn chứng từ của vụ việc.' });
      return;
    }
    const customAmt = Number(approveAmountInput);
    setSubmitting(true);
    try {
      const res = await approveSupportServicePurchase({
        caseId,
        incurredDate,
        evidenceId,
        amount: Number.isFinite(customAmt) && customAmt > 0 ? customAmt : undefined,
      });
      if (res.errorCode === 'PERIOD_LOCKED') {
        setLockedApproval({ caseId, incurredDate, message: res.message });
      } else {
        setToast({ ok: res.ok, text: res.message });
      }
      if (res.ok) setApprovalDraft(null);
    } finally {
      setSubmitting(false);
    }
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
      render: (sc) => (
        <span className="text-xs text-[#475569]">{CATEGORY_LABELS[sc.category] ?? sc.category}</span>
      ),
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
        subtitle: `${CATEGORY_LABELS[selected.category] ?? selected.category} · ${getHubName(selected.hubId)}`,
        timestamp: formatVnDate(selected.createdAt),
        state: 'done',
      },
      {
        id: 'assigned',
        title: `Phân công xử lý (${resolveUserName(selected.assignedTo)})`,
        subtitle: selected.evidenceId
          ? `Chứng từ SUPPORT_ONLY (${selected.evidenceId}) — cách ly khỏi ACT-04 & Job Fit`
          : 'Đang trao đổi với người lao động và nhà máy',
        state: 'done',
      },
      {
        id: 'purchase',
        title: 'Đề nghị chi dịch vụ hỗ trợ (UC-30)',
        subtitle: selected.servicePurchaseAmount
          ? selected.servicePurchaseStatus === 'APPROVED'
            ? `Đã duyệt ${selected.servicePurchaseAmount.toLocaleString('vi-VN')} đ · Phiếu ${selected.serviceApprovalVoucher}`
            : `Chờ duyệt khoản chi ${selected.servicePurchaseAmount.toLocaleString('vi-VN')} đ`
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
        title: selected.caseStatus === 'REOPENED' ? 'Đã mở lại vụ việc' : 'Đóng yêu cầu hỗ trợ',
        subtitle:
          selected.caseStatus === 'CLOSED'
            ? 'Đã hoàn tất phản hồi và đóng hồ sơ.'
            : 'Đang theo dõi xử lý.',
        state: selected.caseStatus === 'CLOSED' ? 'done' : 'pending',
      },
    ];
  }, [selected, hubs]);

  const effectiveAmount =
    Number(approveAmountInput) > 0
      ? Number(approveAmountInput)
      : selected?.servicePurchaseAmount ?? 0;
  const overThreshold = effectiveAmount > 5000000;
  const canApproveSelected =
    Boolean(selected) &&
    effectiveAmount > 0 &&
    selected?.servicePurchaseStatus !== 'APPROVED' &&
    !currentRole.readOnly &&
    (overThreshold
      ? currentRole.roleId === 'ACT-12'
      : currentRole.roleId === 'ACT-03' || currentRole.roleId === 'ACT-12');

  return (
    <div className="space-y-5">
      <PageHeader
        title="Hỗ trợ người lao động (Support Cases)"
        subtitle="Tiếp nhận, phân công, đóng/mở lại vụ việc hỗ trợ và phê duyệt chi phí dịch vụ (A08-1: ACT-03 tự duyệt <= 5M với phiếu PBC-*, > 5M cần ACT-12)."
        badge={{ label: 'Cách ly SUPPORT_ONLY · Hạn mức 5M', tone: 'info' }}
        actions={
          canManageCase ? (
            <Button
              icon={<Plus className="w-4 h-4" />}
              onClick={() => {
                setNewPersonId(visiblePersons[0]?.personId ?? '');
                setCreateOpen(true);
              }}
              disabled={submitting}
            >
              Mở vụ việc hỗ trợ
            </Button>
          ) : (
            <StatusPill
              label={currentRole.readOnly ? 'Chế độ chỉ xem' : 'Cách ly khỏi Tuyển dụng (ACT-04)'}
              tone={isAct04Isolated ? 'danger' : 'neutral'}
            />
          )
        }
      />

      {isAct04Isolated && (
        <Callout tone="danger" title="Cách ly dữ liệu SUPPORT_ONLY (HC-04 / SEC-07)">
          Vai trò Tuyển dụng (ACT-04) bị chặn truy cập danh sách vụ việc hỗ trợ và chứng từ{' '}
          <code className="font-mono">SUPPORT_ONLY</code> trừ khi được Trưởng dự án (ACT-12) cấp ngoại lệ SEC-07 đang còn hiệu lực.
        </Callout>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Tổng yêu cầu hỗ trợ"
          value={visibleCases.length}
          unit="vụ việc"
          icon={<LifeBuoy className="w-4 h-4" />}
          variant="hero"
        />
        <KpiCard
          label="Đang xử lý / Mở lại"
          value={
            visibleCases.filter((c) =>
              ['NEW', 'OPEN', 'IN_PROGRESS', 'ASSIGNED', 'REOPENED'].includes(c.caseStatus)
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
              { value: 'ASSIGNED', label: 'Đã phân công' },
              { value: 'IN_PROGRESS', label: 'Đang xử lý' },
              { value: 'REOPENED', label: 'Mở lại' },
              { value: 'CLOSED', label: 'Đã đóng' },
            ]}
          />
        </div>
      </FilterBar>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-4">
          <DataTable
            columns={columns}
            data={visibleCases}
            rowKey={(sc) => sc.caseId}
            selectedKey={selected?.caseId}
            onSelectRow={(sc) => setSelectedCaseId(sc.caseId)}
            sourceFooter="Hồ sơ hỗ trợ người lao động (SUPPORT_ONLY)"
          />

          {selected && selectedEvents.length > 0 && (
            <Card>
              <CardHeader
                title={`Nhật ký xử lý vụ việc — ${selected.code}`}
                subtitle="Mọi hành động mở, phân công, ghi chú, đóng/mở lại và duyệt chi"
              />
              <CardBody className="space-y-2">
                {selectedEvents.map((ev) => (
                  <div
                    key={ev.caseEventId}
                    className="rounded-lg border border-[#E4EAF2] px-3 py-2 text-xs flex items-start justify-between gap-2"
                  >
                    <div>
                      <p className="font-semibold text-[#0F172A]">
                        {ev.eventType} {ev.newStatus ? `→ ${ev.newStatus}` : ''}
                      </p>
                      <p className="text-[#475569] mt-0.5">{ev.eventNote}</p>
                      <p className="text-[11px] text-[#64748B] mt-0.5">
                        Thực hiện: {resolveUserName(ev.actorId)} · {formatVnDate(ev.occurredAt)}
                      </p>
                    </div>
                  </div>
                ))}
              </CardBody>
            </Card>
          )}
        </div>

        <div className="lg:col-span-5 space-y-4">
          {selected && (
            <>
              <Card>
                <CardHeader
                  title={getPersonName(selected.personId)}
                  subtitle={`Mã vụ việc: ${selected.code} (${selected.caseId})`}
                  right={<L3StatusPill status={selected.caseStatus} />}
                />
                <CardBody className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <ReadOnlyField
                      label="Phân loại"
                      value={CATEGORY_LABELS[selected.category] ?? selected.category}
                    />
                    <ReadOnlyField
                      label="Người phụ trách"
                      value={resolveUserName(selected.assignedTo)}
                    />
                  </div>
                  <ReadOnlyField label="Tóm tắt vụ việc" value={selected.summary} />

                  <Callout tone="danger" title="Bảo mật hồ sơ hỗ trợ (HC-04)">
                    <p>
                      Chứng từ <strong>SUPPORT_ONLY</strong> ({selected.evidenceId ?? 'Chưa đính kèm'}) bị chặn hoàn toàn khỏi ACT-04 và View Whitelist Job Fit.
                    </p>
                  </Callout>

                  <VerticalStepper steps={caseSteps} />

                  {canManageCase && (
                    <div className="pt-3 border-t border-[#E4EAF2] space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <SelectInput
                          label="Phân công cho"
                          value={assigneeId}
                          onChange={(e) => setAssigneeId(e.target.value)}
                          options={
                            nevantaUsers.length > 0
                              ? nevantaUsers
                                  .filter((u) => u.accountType === 'HUMAN')
                                  .map((u) => ({ value: u.userId, label: u.fullName }))
                              : [
                                  { value: 'usr-ops-huu', label: 'Anh Hữu (ACT-03)' },
                                  { value: 'usr-ons-01', label: 'Nhân sự hiện trường (ACT-05)' },
                                ]
                          }
                        />
                        <div className="flex items-end">
                          <Button
                            size="sm"
                            variant="secondary"
                            className="w-full"
                            icon={<UserCheck className="w-3.5 h-3.5" />}
                            onClick={() => handleCaseAction('ASSIGN', { assigned_to: assigneeId })}
                            disabled={submitting}
                          >
                            Phân công xử lý
                          </Button>
                        </div>
                      </div>

                      <TextareaInput
                        label="Ghi chú xử lý / bình luận"
                        value={actionNote}
                        onChange={(e) => setActionNote(e.target.value)}
                        placeholder="Nhập nội dung trao đổi hoặc kết quả xử lý..."
                      />

                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          icon={<MessageSquare className="w-3.5 h-3.5" />}
                          onClick={() => handleCaseAction('COMMENT')}
                          disabled={submitting}
                        >
                          Thêm ghi chú
                        </Button>

                        {selected.caseStatus !== 'CLOSED' ? (
                          <Button
                            size="sm"
                            variant="primary"
                            icon={<Lock className="w-3.5 h-3.5" />}
                            onClick={() => handleCaseAction('CLOSE')}
                            disabled={submitting}
                          >
                            Đóng vụ việc
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="secondary"
                            icon={<RotateCcw className="w-3.5 h-3.5" />}
                            onClick={() => setReopenOpen(true)}
                            disabled={submitting}
                          >
                            Mở lại vụ việc (Bắt buộc lý do)
                          </Button>
                        )}
                      </div>
                    </div>
                  )}
                </CardBody>
              </Card>

              <Card>
                <CardHeader
                  title="Duyệt chi dịch vụ hỗ trợ (UC-30)"
                  subtitle={
                    overThreshold
                      ? 'Khoản chi > 5.000.000 đ — bắt buộc Trưởng dự án (ACT-12) phê duyệt'
                      : 'Trong hạn mức ≤ 5.000.000 đ — ACT-03 tự duyệt & xuất phiếu PBC-*'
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
                        : 'Hạch toán vào cost_records (borne_by = NEVANTA) khi duyệt'
                    }
                    value={`${(selected.servicePurchaseAmount ?? 0).toLocaleString('vi-VN')} VNĐ`}
                  />

                  {selected.servicePurchaseStatus === 'APPROVED' ? (
                    <StatusPill
                      label={`Đã duyệt & hạch toán NEVANTA · ${selected.serviceApprovalVoucher}`}
                      tone="success"
                    />
                  ) : (
                    <>
                      <TextInput
                        label="Số tiền duyệt chi (VNĐ — để trống nếu giữ theo đề nghị)"
                        type="number"
                        value={approveAmountInput}
                        onChange={(e) => updateApproval(selected.caseId, 'amount', e.target.value)}
                        placeholder={String(selected.servicePurchaseAmount ?? 1500000)}
                      />
                      {canApproveSelected && (
                        <>
                          <TextInput
                            label="Ngày thực tế phát sinh"
                            aria-label="Ngày thực tế phát sinh"
                            type="date"
                            required
                            max={today}
                            value={incurredDate}
                            onChange={(e) => updateApproval(selected.caseId, 'incurredDate', e.target.value)}
                          />
                          <SelectInput
                            label="Chứng từ chi phí hỗ trợ"
                            aria-label="Chứng từ chi phí hỗ trợ"
                            required
                            value={evidenceId}
                            options={[
                              { value: '', label: 'Chọn chứng từ của vụ việc' },
                              ...approvalEvidence.map((evidence) => ({ value: evidence.evidenceId, label: evidence.title })),
                            ]}
                            onChange={(e) => updateApproval(selected.caseId, 'evidenceId', e.target.value)}
                          />
                          {lockedMessage && (
                            <Callout tone="warning">
                              {lockedMessage}{' '}
                              <Link to="/commercial/period-lock" className="font-semibold underline">
                                Mở luồng điều chỉnh bản chốt kỳ
                              </Link>
                            </Callout>
                          )}
                        </>
                      )}
                      {canApproveSelected ? (
                        <Button
                          className="w-full"
                          icon={<Receipt className="w-4 h-4" />}
                          onClick={() => handleApproveService(selected.caseId)}
                          disabled={submitting || !incurredDate || incurredDate > today ||
                            !approvalEvidence.some((item) => item.evidenceId === evidenceId) || Boolean(lockedMessage)}
                        >
                          {submitting ? 'Đang duyệt chi...' : 'Duyệt chi & Xuất phiếu PBC-*'}
                        </Button>
                      ) : (
                        <LockedButton
                          label="Duyệt chi hỗ trợ"
                          reason={
                            currentRole.readOnly
                              ? 'Tài khoản hiện tại chỉ có quyền xem.'
                              : effectiveAmount <= 0
                              ? 'Vui lòng nhập số tiền cần chi > 0.'
                              : overThreshold
                              ? 'Khoản chi > 5.000.000 đ bắt buộc Trưởng dự án (ACT-12) phê duyệt.'
                              : 'Chỉ Đầu mối vận hành (ACT-03) hoặc Trưởng dự án (ACT-12) được duyệt khoản chi này.'
                          }
                        />
                      )}
                    </>
                  )}
                </CardBody>
              </Card>
            </>
          )}
        </div>
      </div>

      {/* Create Support Case Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Mở vụ việc hỗ trợ mới (UC-18)"
        subtitle="Chứng từ đính kèm tự động gắn nhãn SUPPORT_ONLY để cách ly khỏi ACT-04 & Job Fit."
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Hủy
            </Button>
            <Button onClick={handleCreateCase} disabled={submitting}>
              {submitting ? 'Đang tạo...' : 'Tạo vụ việc hỗ trợ'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateCase} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <SelectInput
              label="Người lao động"
              required
              value={newPersonId || visiblePersons[0]?.personId || ''}
              onChange={(e) => setNewPersonId(e.target.value)}
              options={visiblePersons.map((p) => ({
                value: p.personId,
                label: `${p.code} — ${p.fullName}`,
              }))}
            />
            <SelectInput
              label="Phân loại hỗ trợ"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value as SupportCase['category'])}
              options={[
                { value: 'WELFARE_SUPPORT', label: 'Hỗ trợ phúc lợi / Khẩn cấp' },
                { value: 'ACCOMMODATION', label: 'Nhà trọ / Lưu trú' },
                { value: 'SALARY_QUERY', label: 'Thắc mắc lương / Thưởng' },
                { value: 'WORKPLACE_CONFLICT', label: 'Xung đột nơi làm việc' },
              ]}
            />
            <SelectInput
              label="Mức độ ưu tiên"
              value={newPriority}
              onChange={(e) =>
                setNewPriority(e.target.value as 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL')
              }
              options={[
                { value: 'LOW', label: 'Thấp' },
                { value: 'MEDIUM', label: 'Trung bình' },
                { value: 'HIGH', label: 'Cao' },
                { value: 'CRITICAL', label: 'Khẩn cấp' },
              ]}
            />
            <TextInput
              label="Đề nghị chi hỗ trợ (VNĐ, nếu có)"
              type="number"
              value={newAmount}
              onChange={(e) => setNewAmount(e.target.value)}
            />
          </div>
          <TextInput
            label="Tiêu đề chứng từ SUPPORT_ONLY"
            value={newEvidenceTitle}
            onChange={(e) => setNewEvidenceTitle(e.target.value)}
          />
          <TextareaInput
            label="Nội dung tóm tắt vụ việc"
            required
            value={newSummary}
            onChange={(e) => setNewSummary(e.target.value)}
            placeholder="Mô tả chi tiết tình trạng của người lao động..."
          />
        </form>
      </Modal>

      {/* Reopen Modal */}
      <Modal
        open={reopenOpen}
        onClose={() => setReopenOpen(false)}
        title="Mở lại vụ việc hỗ trợ"
        subtitle="Bắt buộc nhập lý do mở lại vụ việc để lưu lịch sử đối soát (UC-18)."
        footer={
          <>
            <Button variant="secondary" onClick={() => setReopenOpen(false)}>
              Hủy
            </Button>
            <Button
              onClick={() => handleCaseAction('REOPEN', { reason: reopenReason.trim() })}
              disabled={submitting}
            >
              {submitting ? 'Đang mở lại...' : 'Xác nhận mở lại'}
            </Button>
          </>
        }
      >
        <TextareaInput
          label="Lý do mở lại vụ việc (bắt buộc)"
          required
          value={reopenReason}
          onChange={(e) => setReopenReason(e.target.value)}
          placeholder="Ví dụ: Người lao động phản hồi chưa nhận được hỗ trợ lưu trú..."
        />
      </Modal>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default SupportCasesPage;
