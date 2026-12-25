import React, { useMemo, useState } from 'react';
import {
  Users,
  CalendarClock,
  Hourglass,
  ArrowRightLeft,
  CheckCircle2,
  Building2,
  CalendarPlus,
  Activity,
} from 'lucide-react';
import { useNevantaStore } from '../../../store/useNevantaStore';
import { PageHeader } from '../../../components/layout';
import { resolveUserName } from '../../../utils/displayNames';
import {
  KpiCard,
  Card,
  CardHeader,
  CardBody,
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
import type { EmploymentEvent, MetricStatus, Placement } from '../../../types/domain';

const METRIC_STATUS_LABELS: Record<MetricStatus, string> = {
  NOT_MATURE: 'Chưa đến hạn',
  PENDING_VERIFICATION: 'Chờ xác minh',
  DISCREPANCY: 'Hai phía chưa khớp',
  ACHIEVED: 'Đạt',
  NOT_ACHIEVED: 'Không đạt',
  NOT_APPLICABLE: 'Không áp dụng',
};

const PLACEMENT_STATUS_BADGE: Record<
  Placement['status'],
  { label: string; tone: 'success' | 'info' | 'warning' | 'danger' | 'neutral' }
> = {
  ACTIVE: { label: 'Đang làm việc', tone: 'success' },
  ON_LEAVE: { label: 'Nghỉ phép xác nhận', tone: 'warning' },
  TRANSFERRED: { label: 'Đã chuyển xưởng', tone: 'info' },
  TRANSFERRED_INTERNAL: { label: 'Chuyển nhà máy nội bộ', tone: 'info' },
  ENDED: { label: 'Đã kết thúc', tone: 'neutral' },
  LEFT_BEFORE_WARRANTY: { label: 'Nghỉ trong bảo hành', tone: 'danger' },
  LEFT_AFTER_WARRANTY: { label: 'Nghỉ sau bảo hành', tone: 'warning' },
};

const EVENT_TYPE_LABELS: Record<EmploymentEvent['eventType'], string> = {
  CONFIRMED_LEAVE: 'Nghỉ phép xác nhận (không dời mốc Dx)',
  RESIGNED: 'Tự nghỉ việc (kiểm tra hoàn phí bảo hành)',
  TERMINATED: 'Chấm dứt hợp đồng (kiểm tra hoàn phí bảo hành)',
  EXTERNAL_EMPLOYMENT: 'Có việc mới bên ngoài (K03B)',
  INTERNAL_TRANSFER: 'Điều chuyển nội bộ',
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
  const {
    currentRole,
    cohorts,
    placements,
    placementTransitions,
    employmentEvents,
    checkpoints,
    persons,
    customers,
    sites,
    requisitions,
    evidences,
    hubs,
    isHubVisible,
    generateDxSchedule,
    recordEmploymentEvent,
    transferPlacement,
  } = useNevantaStore();

  const [search, setSearch] = useState('');
  const [hubFilter, setHubFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedPlacementId, setSelectedPlacementId] = useState<string>(
    placements[0]?.placementId ?? ''
  );

  // Employment Event Modal
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [eventType, setEventType] = useState<EmploymentEvent['eventType']>('CONFIRMED_LEAVE');
  const [eventDate, setEventDate] = useState('2027-03-10');
  const [eventEvidenceId, setEventEvidenceId] = useState('');
  const [eventNote, setEventNote] = useState('');

  // Internal Transfer Modal
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [targetSiteId, setTargetSiteId] = useState('');
  const [targetReqId, setTargetReqId] = useState('');
  const [transferReason, setTransferReason] = useState('Điều chuyển xưởng cùng khách hàng theo A05-3');

  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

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
  const getCohort = (id: string) => cohorts.find((c) => c.cohortId === id);

  const selectedEvents = useMemo(
    () =>
      selectedPlacement
        ? employmentEvents.filter((ev) => ev.placementId === selectedPlacement.placementId)
        : [],
    [employmentEvents, selectedPlacement]
  );

  const selectedTransitions = useMemo(
    () =>
      selectedPlacement
        ? placementTransitions.filter(
            (t) =>
              t.oldPlacementId === selectedPlacement.placementId ||
              t.newPlacementId === selectedPlacement.placementId
          )
        : [],
    [placementTransitions, selectedPlacement]
  );

  const activeCohortsCount = new Set(visiblePlacements.map((p) => p.cohortId)).size;
  const visibleCheckpoints = checkpoints.filter((c) => isHubVisible(c.hubId));
  const notMatureCount = visibleCheckpoints.filter((c) => c.k03aStatus === 'NOT_MATURE').length;
  const transferredCount = visiblePlacements.filter(
    (p) => p.status === 'TRANSFERRED_INTERNAL' || p.status === 'TRANSFERRED'
  ).length;

  const canGenerateDx =
    !currentRole.readOnly && ['ACT-02', 'ACT-03', 'ACT-12', 'ACT-15'].includes(currentRole.roleId);
  const canRecordEvent =
    !currentRole.readOnly && ['ACT-05', 'ACT-02', 'ACT-03', 'ACT-12'].includes(currentRole.roleId);
  const canTransfer = !currentRole.readOnly && currentRole.roleId === 'ACT-12';

  const handleGenerateDx = async () => {
    if (!selectedPlacement) return;
    setSubmitting(true);
    try {
      const res = await generateDxSchedule(selectedPlacement.placementId);
      setToast({ ok: res.ok, text: res.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecordEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlacement) return;
    setSubmitting(true);
    try {
      const res = await recordEmploymentEvent({
        placementId: selectedPlacement.placementId,
        eventType,
        effectiveDate: eventDate,
        evidenceId: eventEvidenceId || undefined,
        note: eventNote.trim(),
      });
      setToast({ ok: res.ok, text: res.message });
      if (res.ok) {
        setEventModalOpen(false);
        setEventNote('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const openTransferModal = () => {
    if (!selectedPlacement) return;
    const otherSite =
      sites.find(
        (s) => s.customerId === selectedPlacement.customerId && s.siteId !== selectedPlacement.siteId
      ) ?? sites.find((s) => s.siteId !== selectedPlacement.siteId);
    setTargetSiteId(otherSite?.siteId ?? sites[0]?.siteId ?? '');
    setTargetReqId('');
    setTransferModalOpen(true);
  };

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlacement || !targetSiteId) return;
    setSubmitting(true);
    try {
      const res = await transferPlacement({
        oldPlacementId: selectedPlacement.placementId,
        newSiteId: targetSiteId,
        newRequisitionId: targetReqId || undefined,
        reason: transferReason.trim(),
      });
      setToast({ ok: res.ok, text: res.message });
      if (res.ok) {
        if (res.data?.newPlacementId) {
          setSelectedPlacementId(res.data.newPlacementId);
        }
        setTransferModalOpen(false);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const chosenSite = sites.find((s) => s.siteId === targetSiteId);
  const previewSameCustomer =
    selectedPlacement && chosenSite
      ? selectedPlacement.customerId === chosenSite.customerId
      : true;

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
              {p?.code ? `${p.code} · ` : ''}
              {pl.placementId} · Nhóm {getCohort(pl.cohortId)?.cohortName ?? pl.cohortId}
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
      header: 'Ngày nhận việc (D1)',
      render: (pl) => (
        <div>
          <p className="font-mono text-xs font-semibold text-[#0F172A] tabular-nums">
            {formatVnDate(pl.originD1Date)}
          </p>
          <p className="text-[11px] text-[#64748B] tabular-nums">
            D30: {formatVnDate(addDays(pl.originD1Date, 29))}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Trạng thái',
      render: (pl) => {
        const m = PLACEMENT_STATUS_BADGE[pl.status] ?? {
          label: pl.status,
          tone: 'neutral' as const,
        };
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
        (c) =>
          (c.placementId === selectedPlacement.placementId ||
            (selectedPlacement.cohortMemberId &&
              c.cohortMemberId === selectedPlacement.cohortMemberId)) &&
          c.milestone === m.code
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
        title: `Mốc ${m.code} (${m.offset + 1} ngày)`,
        subtitle: cp
          ? `K03A: ${METRIC_STATUS_LABELS[cp.k03aStatus]} · ${cp.conclusionNote ?? 'Đang theo dõi'}`
          : 'Chưa sinh lịch mốc Dx',
        timestamp: formatVnDate(cp?.dueDate ?? dueDate),
        state,
      };
    });
  }, [selectedPlacement, checkpoints]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Nhóm nhận việc & Lịch theo dõi Dx"
        subtitle="Quản lý các mốc D7/D30/D60/D90 (Dx = D1 + x - 1), biến động nghỉ việc/bảo hành và điều chuyển nhà máy nội bộ (A05-3)."
        badge={{ label: 'Bảo toàn K03A khi chuyển cùng KH', tone: 'info' }}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Nhóm nhận việc (Cohorts)"
          value={activeCohortsCount}
          unit="nhóm"
          icon={<Users className="w-4 h-4" />}
          variant="hero"
        />
        <KpiCard
          label="Tổng mốc theo dõi Dx"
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
        searchPlaceholder="Tìm theo họ tên, mã ứng viên, mã nhóm, khách hàng..."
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
              { value: 'ON_LEAVE', label: 'Nghỉ phép xác nhận' },
              { value: 'TRANSFERRED_INTERNAL', label: 'Chuyển nhà máy nội bộ' },
              { value: 'LEFT_BEFORE_WARRANTY', label: 'Nghỉ trong bảo hành' },
              { value: 'LEFT_AFTER_WARRANTY', label: 'Nghỉ sau bảo hành' },
            ]}
          />
        </div>
      </FilterBar>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-4">
          <DataTable
            columns={columns}
            data={visiblePlacements}
            rowKey={(pl) => pl.placementId}
            selectedKey={selectedPlacement?.placementId}
            onSelectRow={(pl) => setSelectedPlacementId(pl.placementId)}
            sourceFooter="Danh sách lần việc (Placements) theo phạm vi Hub"
          />

          {selectedPlacement && (
            <Card>
              <CardHeader
                title={`Lịch sử biến động & điều chuyển — ${selectedPlacement.placementId}`}
                subtitle="Sự kiện nghỉ phép, nghỉ việc bảo hành và điều chuyển nhà máy"
                right={<Activity className="w-4 h-4 text-[#1D5CE5]" />}
              />
              <CardBody className="space-y-3">
                {selectedTransitions.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-[#475569]">Điều chuyển nhà máy</p>
                    {selectedTransitions.map((t) => (
                      <div
                        key={t.transitionId}
                        className="rounded-lg border border-[#D6E4FF] bg-[#EEF4FF]/60 px-3 py-2 text-xs text-[#0F172A] flex justify-between gap-2"
                      >
                        <span>
                          <strong>{t.oldPlacementId}</strong> → <strong>{t.newPlacementId}</strong>: {t.transitionReason}
                        </span>
                        <span className="text-[#64748B] shrink-0">{formatVnDate(t.transitionedAt)}</span>
                      </div>
                    ))}
                  </div>
                )}

                {selectedEvents.length === 0 ? (
                  <p className="text-xs text-[#64748B]">Chưa có sự kiện biến động việc làm nào.</p>
                ) : (
                  <div className="space-y-2">
                    {selectedEvents.map((ev) => (
                      <div
                        key={ev.eventId}
                        className="rounded-lg border border-[#E4EAF2] bg-white px-3 py-2.5 text-xs flex items-start justify-between gap-2"
                      >
                        <div>
                          <p className="font-semibold text-[#0F172A]">
                            {EVENT_TYPE_LABELS[ev.eventType] ?? ev.eventType}
                          </p>
                          <p className="text-[#475569] mt-0.5">
                            Hiệu lực: <strong>{formatVnDate(ev.effectiveAt)}</strong> · Ghi nhận bởi{' '}
                            {resolveUserName(ev.recordedBy)}
                          </p>
                          {ev.note && <p className="text-[#64748B] italic mt-0.5">{ev.note}</p>}
                        </div>
                        <L3StatusPill status={ev.eventStatus} />
                      </div>
                    ))}
                  </div>
                )}
              </CardBody>
            </Card>
          )}
        </div>

        <div className="lg:col-span-5 space-y-4">
          {selectedPlacement && (
            <>
              <Card>
                <CardHeader
                  title={`Lịch theo dõi — ${getPerson(selectedPlacement.personId)?.fullName ?? selectedPlacement.personId}`}
                  subtitle={`${getPerson(selectedPlacement.personId)?.code ? `${getPerson(selectedPlacement.personId)?.code} · ` : ''}${getCustomer(selectedPlacement.customerId)?.name ?? selectedPlacement.customerId}`}
                  right={
                    <L3StatusPill status={selectedPlacement.status} />
                  }
                />
                <CardBody className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <ReadOnlyField
                      label="Ngày đầu đi làm gốc (D1)"
                      value={formatVnDate(selectedPlacement.originD1Date)}
                      mono
                    />
                    <ReadOnlyField
                      label="Hub phụ trách"
                      value={getHub(selectedPlacement.hubId)?.name ?? selectedPlacement.hubId}
                    />
                    <ReadOnlyField
                      label="Mã thành viên Cohort"
                      value={selectedPlacement.cohortMemberId ?? '—'}
                      mono
                    />
                    <ReadOnlyField
                      label="Placement trước (nếu chuyển)"
                      value={selectedPlacement.oldPlacementId ?? 'Bản gốc'}
                      mono
                    />
                  </div>

                  <VerticalStepper steps={milestoneSteps} />

                  <div className="pt-2 border-t border-[#E4EAF2] space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {canGenerateDx ? (
                        <Button
                          variant="secondary"
                          size="sm"
                          icon={<CalendarPlus className="w-3.5 h-3.5" />}
                          onClick={handleGenerateDx}
                          disabled={submitting}
                        >
                          Sinh lịch Dx (D7–D90)
                        </Button>
                      ) : (
                        <LockedButton
                          label="Sinh lịch Dx"
                          reason="Chỉ Điều phối Hub, ACT-03 hoặc ACT-12 được sinh lịch Dx."
                        />
                      )}

                      {canRecordEvent ? (
                        <Button
                          variant="secondary"
                          size="sm"
                          icon={<Activity className="w-3.5 h-3.5" />}
                          onClick={() => {
                            setEventDate(selectedPlacement.originD1Date);
                            setEventModalOpen(true);
                          }}
                          disabled={submitting}
                        >
                          Ghi nhận biến động
                        </Button>
                      ) : (
                        <LockedButton
                          label="Ghi nhận biến động"
                          reason="Chỉ Onsite, Điều phối, ACT-03 hoặc ACT-12 được ghi nhận sự kiện."
                        />
                      )}
                    </div>

                    {canTransfer ? (
                      <Button
                        className="w-full"
                        size="sm"
                        icon={<ArrowRightLeft className="w-3.5 h-3.5" />}
                        onClick={openTransferModal}
                        disabled={submitting || selectedPlacement.status === 'TRANSFERRED_INTERNAL'}
                      >
                        Điều chuyển nhà máy nội bộ (A05-3)
                      </Button>
                    ) : (
                      <LockedButton
                        label="Điều chuyển nhà máy nội bộ (ACT-12)"
                        reason={
                          currentRole.readOnly
                            ? 'Tài khoản này ở chế độ Chỉ xem.'
                            : 'Chuyển xưởng nội bộ bắt buộc Trưởng dự án (ACT-12) phê duyệt.'
                        }
                      />
                    )}
                  </div>
                </CardBody>
              </Card>

              <Card>
                <CardHeader
                  title="Quy tắc bảo toàn K03A (A05-3)"
                  subtitle="Chuyển nhà máy cùng khách hàng vẫn giữ nguyên K03A & D1 gốc"
                  right={<Building2 className="w-4 h-4 text-[#1D5CE5]" />}
                />
                <CardBody className="space-y-3">
                  {selectedPlacement.status === 'TRANSFERRED_INTERNAL' ||
                  selectedPlacement.oldPlacementId ? (
                    <Callout tone="success" title="Đã áp dụng điều chuyển nội bộ">
                      Người lao động được giữ nguyên mã thành viên nhóm ({selectedPlacement.cohortMemberId}), ngày D1 gốc ({formatVnDate(selectedPlacement.originD1Date)}) và không bị nhân đôi mốc Dx.
                    </Callout>
                  ) : selectedPlacement.externalEmployerConfirmed ? (
                    <Callout tone="warning" title="Đã nghỉ tại khách hàng gốc — Có việc mới bên ngoài">
                      Ngày nghỉ: <strong>{formatVnDate(selectedPlacement.leftDate)}</strong>. Đã xác nhận việc làm mới từ <strong>{formatVnDate(selectedPlacement.externalStartDate)}</strong> — K03A không đạt, xem xét K03B theo bằng chứng.
                    </Callout>
                  ) : (
                    <Callout tone="info" title="Đang làm việc ổn định">
                      Nhà máy hiện tại: <strong>{getSite(selectedPlacement.siteId)?.name ?? selectedPlacement.siteId}</strong>. Nếu điều chuyển sang nhà máy khác của cùng khách hàng, K03A được bảo toàn; nếu sang khách hàng khác, không giữ K03A.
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

      {/* Employment Event Modal */}
      <Modal
        open={eventModalOpen}
        onClose={() => setEventModalOpen(false)}
        title="Ghi nhận sự kiện việc làm (UC-16)"
        subtitle="Nghỉ phép xác nhận không dời mốc Dx; nghỉ việc trong hạn bảo hành sẽ tự động tạo đề nghị hoàn phí."
        footer={
          <>
            <Button variant="secondary" onClick={() => setEventModalOpen(false)}>
              Hủy
            </Button>
            <Button onClick={handleRecordEvent} disabled={submitting}>
              {submitting ? 'Đang lưu...' : 'Lưu sự kiện'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleRecordEvent} className="space-y-3">
          <SelectInput
            label="Loại sự kiện"
            value={eventType}
            onChange={(e) => setEventType(e.target.value as EmploymentEvent['eventType'])}
            options={[
              { value: 'CONFIRMED_LEAVE', label: 'Nghỉ phép xác nhận (CONFIRMED_LEAVE)' },
              { value: 'RESIGNED', label: 'Nghỉ việc (RESIGNED — kiểm tra bảo hành)' },
              { value: 'TERMINATED', label: 'Chấm dứt hợp đồng (TERMINATED — kiểm tra bảo hành)' },
              { value: 'EXTERNAL_EMPLOYMENT', label: 'Có việc mới bên ngoài (EXTERNAL_EMPLOYMENT)' },
            ]}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <TextInput
              label="Ngày hiệu lực"
              type="date"
              required
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
            />
            <SelectInput
              label="Chứng từ đính kèm (tùy chọn)"
              value={eventEvidenceId}
              onChange={(e) => setEventEvidenceId(e.target.value)}
              options={[
                { value: '', label: 'Không chọn' },
                ...evidences
                  .filter((e) => !selectedPlacement || e.personId === selectedPlacement.personId)
                  .map((e) => ({ value: e.evidenceId, label: `${e.evidenceId} — ${e.title}` })),
              ]}
            />
          </div>
          <TextareaInput
            label="Ghi chú"
            value={eventNote}
            onChange={(e) => setEventNote(e.target.value)}
            placeholder="Nhập diễn giải chi tiết sự kiện việc làm..."
          />
        </form>
      </Modal>

      {/* Transfer Placement Modal */}
      <Modal
        open={transferModalOpen}
        onClose={() => setTransferModalOpen(false)}
        title="Điều chuyển nhà máy nội bộ (A05-3)"
        subtitle="Chuyển sang nhà máy mới và giữ nguyên mã thành viên Cohort & lịch Dx."
        footer={
          <>
            <Button variant="secondary" onClick={() => setTransferModalOpen(false)}>
              Hủy
            </Button>
            <Button onClick={handleTransfer} disabled={submitting}>
              {submitting ? 'Đang điều chuyển...' : 'Xác nhận điều chuyển (ACT-12)'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleTransfer} className="space-y-3">
          <SelectInput
            label="Nhà máy đích"
            required
            value={targetSiteId}
            onChange={(e) => setTargetSiteId(e.target.value)}
            options={sites.map((s) => {
              const cust = getCustomer(s.customerId);
              return {
                value: s.siteId,
                label: `${s.name} (${cust?.name ?? s.customerId})`,
              };
            })}
          />
          <Callout
            tone={previewSameCustomer ? 'success' : 'warning'}
            title={
              previewSameCustomer
                ? 'Cùng khách hàng — Bảo toàn K03A & D1 gốc (A05-3)'
                : 'Khác khách hàng — Mất điều kiện K03A của khách cũ'
            }
          >
            {previewSameCustomer
              ? 'Nhà máy đích thuộc cùng khách hàng gốc: giữ nguyên cohort_member_id, origin_d1_date và tiếp tục tính K03A = ACHIEVED.'
              : 'Nhà máy đích thuộc khách hàng khác: chuyển sang tính K03B, không tiếp tục tính thưởng K03A cho khách hàng cũ.'}
          </Callout>
          <SelectInput
            label="Đơn tuyển mới (tùy chọn)"
            value={targetReqId}
            onChange={(e) => setTargetReqId(e.target.value)}
            options={[
              { value: '', label: 'Giữ nguyên đơn tuyển hiện tại' },
              ...requisitions.map((r) => ({ value: r.requisitionId, label: `${r.code} — ${r.title}` })),
            ]}
          />
          <TextareaInput
            label="Lý do điều chuyển"
            required
            value={transferReason}
            onChange={(e) => setTransferReason(e.target.value)}
          />
        </form>
      </Modal>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default CohortsDxPage;
