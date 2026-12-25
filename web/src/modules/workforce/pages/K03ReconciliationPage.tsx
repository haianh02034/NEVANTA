import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  Scale,
  Clock,
  FileCheck,
  UserCheck,
  Building,
  History,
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
  TextareaInput,
  TextInput,
  DataTable,
  L3StatusPill,
  StatusPill,
  Callout,
  Button,
  LockedButton,
  ToastBanner,
  type ToastMessage,
  type DataTableColumn,
} from '../../../components/ui';
import type { Checkpoint, MetricStatus, OnBehalfOfMeta } from '../../../types/domain';

const formatVnDate = (iso?: string) => {
  if (!iso) return '—';
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
};

const MILESTONE_LABELS: Record<string, string> = {
  D7: 'Mốc 7 ngày',
  D30: 'Mốc 30 ngày',
  D60: 'Mốc 60 ngày',
  D90: 'Mốc 90 ngày',
};

const formatMilestone = (m: string) => MILESTONE_LABELS[m] ?? m;

const INTAKE_CHANNEL_LABELS: Record<OnBehalfOfMeta['intakeChannel'], string> = {
  zalo: 'Zalo xác nhận',
  email: 'Email chính thức',
  phone: 'Điện thoại xác nhận',
  paper_timesheet: 'Bảng chấm công giấy',
  onsite_direct: 'Gặp trực tiếp tại nhà máy',
  web_portal: 'Cổng tuyển dụng trực tuyến',
};

const K03ReconciliationPage: React.FC = () => {
  const {
    currentRole,
    checkpoints,
    checkpointConclusions,
    persons,
    customers,
    customerContacts,
    evidences,
    hubs,
    isHubVisible,
    recordCheckpointObservation,
    concludeCheckpointManual,
  } = useNevantaStore();

  const [search, setSearch] = useState('');
  const [hubFilter, setHubFilter] = useState('ALL');
  const [modeFilter, setModeFilter] = useState('ALL');
  const [selectedId, setSelectedId] = useState<string>(checkpoints[0]?.checkpointId ?? '');

  // Observation form state
  const [observerType, setObserverType] = useState<'CUSTOMER' | 'WORKER'>('CUSTOMER');
  const [workingAtCustomer, setWorkingAtCustomer] = useState('');
  const [workingAnywhere, setWorkingAnywhere] = useState('');
  const [hasVerifiedEvidence, setHasVerifiedEvidence] = useState('');
  const [effectiveDate, setEffectiveDate] = useState('');
  const [onBehalfOf, setOnBehalfOf] = useState('');
  const [intakeChannel, setIntakeChannel] =
    useState<OnBehalfOfMeta['intakeChannel']>('zalo');
  const [evidenceId, setEvidenceId] = useState('');
  const [obsNote, setObsNote] = useState('');

  // Manual exception conclusion state
  const [manualK03a, setManualK03a] = useState<MetricStatus>('ACHIEVED');
  const [manualK03b, setManualK03b] = useState<MetricStatus>('ACHIEVED');
  const [manualNote, setManualNote] = useState('');
  const [isCorrection, setIsCorrection] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const visibleCheckpoints = useMemo(() => {
    return checkpoints
      .filter((c) => isHubVisible(c.hubId))
      .filter((c) => hubFilter === 'ALL' || c.hubId === hubFilter)
      .filter((c) => modeFilter === 'ALL' || c.reconciliationMode === modeFilter)
      .filter((c) => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        const p = persons.find((x) => x.personId === c.personId);
        return (
          c.checkpointId.toLowerCase().includes(q) ||
          c.cohortId.toLowerCase().includes(q) ||
          (p?.fullName.toLowerCase().includes(q) ?? false) ||
          (p?.code.toLowerCase().includes(q) ?? false)
        );
      });
  }, [checkpoints, isHubVisible, hubFilter, modeFilter, search, persons]);

  const selected =
    visibleCheckpoints.find((c) => c.checkpointId === selectedId) ?? visibleCheckpoints[0] ?? null;

  const selectedPersonEvidences = useMemo(
    () => (selected ? evidences.filter((ev) => ev.personId === selected.personId) : []),
    [evidences, selected]
  );

  const effectiveEvidenceId = selectedPersonEvidences.some((ev) => ev.evidenceId === evidenceId)
    ? evidenceId
    : '';

  const selectedConclusions = useMemo(
    () =>
      selected
        ? checkpointConclusions.filter((cc) => cc.checkpointId === selected.checkpointId)
        : [],
    [checkpointConclusions, selected]
  );

  const getPersonName = (personId: string) => {
    const p = persons.find((x) => x.personId === personId);
    return p ? p.fullName : personId;
  };

  const getCustomerName = (customerId: string) =>
    customers.find((c) => c.customerId === customerId)?.name ?? customerId;

  const autoConfirmedCount = visibleCheckpoints.filter(
    (c) => c.reconciliationMode === 'AUTO_CONFIRMED'
  ).length;
  const exceptionCount = visibleCheckpoints.filter(
    (c) => c.reconciliationMode === 'EXCEPTION_QUEUE'
  ).length;
  const pendingCount = visibleCheckpoints.filter(
    (c) => c.k03aStatus === 'NOT_MATURE' || c.k03aStatus === 'PENDING_VERIFICATION'
  ).length;

  const canRecordObs =
    !currentRole.readOnly &&
    ['ACT-01', 'ACT-02', 'ACT-03', 'ACT-05', 'ACT-12'].includes(currentRole.roleId);
  const canConcludeException =
    !currentRole.readOnly && (currentRole.roleId === 'ACT-03' || currentRole.roleId === 'ACT-12');

  const handleRecordObservation = async () => {
    if (!selected) return;
    if (workingAtCustomer !== 'true' && workingAtCustomer !== 'false') {
      setToast({ ok: false, text: 'Vui lòng chọn trạng thái làm việc tại khách hàng.' });
      return;
    }
    if (workingAnywhere !== 'true' && workingAnywhere !== 'false') {
      setToast({ ok: false, text: 'Vui lòng chọn trạng thái làm việc thực tế ở bất kỳ đâu.' });
      return;
    }
    if (hasVerifiedEvidence !== 'true' && hasVerifiedEvidence !== 'false') {
      setToast({ ok: false, text: 'Vui lòng chọn trạng thái xác minh bằng chứng.' });
      return;
    }
    const defaultContact = customerContacts.find(
      (cc) => cc.customerId === selected.customerId && cc.canConfirmDx
    );
    setSubmitting(true);
    try {
      const res = await recordCheckpointObservation(selected.checkpointId, {
        observerType,
        workingAtOriginalCustomer: workingAtCustomer === 'true',
        workingAnywhere: workingAnywhere === 'true',
        hasVerifiedEvidence: hasVerifiedEvidence === 'true',
        employmentEffectiveDate: effectiveDate.trim() || undefined,
        note:
          obsNote.trim() ||
          `Ghi nhận xác nhận từ ${observerType === 'CUSTOMER' ? 'khách hàng' : 'người lao động'} qua ${INTAKE_CHANNEL_LABELS[intakeChannel]}.`,
        onBehalfOfMeta: {
          recordedBy: currentRole.userId,
          onBehalfOf:
            onBehalfOf.trim() ||
            (observerType === 'CUSTOMER'
              ? defaultContact?.fullName ?? 'Đầu mối khách hàng'
              : getPersonName(selected.personId)),
          intakeChannel,
          evidenceId: effectiveEvidenceId.trim() || undefined,
        },
      });
      setToast({ ok: res.ok, text: res.message });
      if (res.ok) {
        setObsNote('');
        setEffectiveDate('');
        setEvidenceId('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleConcludeManual = async () => {
    if (!selected) return;
    if (!manualNote.trim()) {
      setToast({ ok: false, text: 'Vui lòng nhập lý do trước khi chốt kết quả.' });
      return;
    }
    setSubmitting(true);
    try {
      const res = await concludeCheckpointManual(
        selected.checkpointId,
        manualK03a,
        manualK03b,
        manualNote.trim(),
        isCorrection
      );
      setToast({ ok: res.ok, text: res.message });
      if (res.ok) {
        setManualNote('');
        setIsCorrection(false);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const columns: DataTableColumn<Checkpoint>[] = [
    {
      key: 'cp',
      header: 'Người lao động',
      render: (c) => (
        <div>
          <p className="font-semibold text-[#0F172A]">
            {getPersonName(c.personId)}{' '}
            <span className="ml-1 text-xs font-medium text-[#1D5CE5]">
              ({formatMilestone(c.milestone)})
            </span>
          </p>
          <p className="text-xs text-[#64748B] tabular-nums">
            Hạn {formatVnDate(c.dueDate)} · {getCustomerName(c.customerId)}
          </p>
        </div>
      ),
    },
    {
      key: 'k03a',
      header: 'K03A (Tại KH gốc)',
      render: (c) => <L3StatusPill status={c.k03aStatus} />,
    },
    {
      key: 'k03b',
      header: 'K03B (Có việc làm)',
      render: (c) => <L3StatusPill status={c.k03bStatus} />,
    },
    {
      key: 'mode',
      header: 'Đối chiếu hai phía',
      render: (c) => <L3StatusPill status={c.reconciliationMode} />,
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Đối chiếu hai phía (K03A / K03B)"
        subtitle="Thu thập xác nhận đi làm từ Khách hàng & Người lao động; tự khớp khi đủ bằng chứng hoặc đẩy Ngoại lệ (A05-4) để ACT-03/ACT-12 chốt Maker-Checker."
        badge={{ label: 'Đối chiếu 2 phía A05-4', tone: 'info' }}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Tổng mốc đối chiếu"
          value={visibleCheckpoints.length}
          unit="mốc"
          icon={<Scale className="w-4 h-4" />}
          variant="hero"
        />
        <KpiCard
          label="Tự động khớp"
          value={autoConfirmedCount}
          unit="mốc"
          icon={<CheckCircle2 className="w-4 h-4" />}
          variant="neutral"
        />
        <KpiCard
          label="Hàng chờ ngoại lệ"
          value={exceptionCount}
          unit="mốc"
          icon={<AlertTriangle className="w-4 h-4" />}
          variant="warning"
        />
        <KpiCard
          label="Chưa đến hạn / Chờ xác minh"
          value={pendingCount}
          unit="mốc"
          icon={<Clock className="w-4 h-4" />}
          variant="neutral"
        />
      </div>

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Tìm theo tên người lao động, mã ứng viên, mã mốc..."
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
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value)}
            options={[
              { value: 'ALL', label: 'Tất cả kết quả đối chiếu' },
              { value: 'AUTO_CONFIRMED', label: 'Tự động khớp' },
              { value: 'EXCEPTION_QUEUE', label: 'Hàng chờ ngoại lệ' },
              { value: 'PM_APPROVED', label: 'Quản lý đã chốt' },
              { value: 'PENDING', label: 'Đang chờ đủ 2 phía' },
            ]}
          />
        </div>
      </FilterBar>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-4">
          <DataTable
            columns={columns}
            data={visibleCheckpoints}
            rowKey={(c) => c.checkpointId}
            selectedKey={selected?.checkpointId}
            onSelectRow={(c) => {
              setSelectedId(c.checkpointId);
              setEvidenceId('');
            }}
            sourceFooter="Danh sách mốc Dx cần đối chiếu hai phía"
          />

          {selected && selectedConclusions.length > 0 && (
            <Card>
              <CardHeader
                title={`Lịch sử kết luận — ${selected.checkpointId}`}
                subtitle="Kết luận tự động hoặc Maker-Checker của Quản lý"
                right={<History className="w-4 h-4 text-[#1D5CE5]" />}
              />
              <CardBody className="space-y-2">
                {selectedConclusions.map((cc) => (
                  <div
                    key={cc.conclusionId}
                    className="rounded-lg border border-[#E4EAF2] px-3 py-2 text-xs flex items-start justify-between gap-2"
                  >
                    <div>
                      <p className="font-semibold text-[#0F172A]">
                        v{cc.conclusionVersion} · {cc.metricCode} = {cc.conclusionCode}
                      </p>
                      <p className="text-[#475569] mt-0.5">{cc.conclusionReason}</p>
                      <p className="text-[11px] text-[#64748B] mt-0.5">
                        Người ghi: {resolveUserName(cc.enteredBy)} · {formatVnDate(cc.concludedAt)}
                      </p>
                    </div>
                    <L3StatusPill status={cc.conclusionStatus} />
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
                  title={`Đối chiếu — ${getPersonName(selected.personId)}`}
                  subtitle={`${selected.checkpointId} · ${formatMilestone(selected.milestone)} · Hạn ${formatVnDate(selected.dueDate)} · ${getCustomerName(selected.customerId)}`}
                  right={<L3StatusPill status={selected.reconciliationMode} />}
                />
                <CardBody className="space-y-4">
                  {selected.reconciliationMode === 'AUTO_CONFIRMED' && (
                    <Callout tone="success" title="Tự động khớp hai phía (A05-4)">
                      {selected.conclusionNote}
                    </Callout>
                  )}
                  {selected.reconciliationMode === 'EXCEPTION_QUEUE' && (
                    <Callout tone="warning" title="Đã chuyển Hàng chờ ngoại lệ (DISCREPANCY / I17)">
                      {selected.conclusionNote}
                    </Callout>
                  )}
                  {selected.reconciliationMode === 'PM_APPROVED' && (
                    <Callout
                      tone="info"
                      title={`Quản lý đã chốt (${resolveUserName(selected.concludedBy)})`}
                    >
                      {selected.conclusionNote}
                    </Callout>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Customer side */}
                    <div className="rounded-lg border border-[#E4EAF2] bg-[#F8FAFC] p-3 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F172A]">
                          <Building className="w-3.5 h-3.5 text-[#1D5CE5]" />
                          Phía Khách hàng
                        </span>
                        <StatusPill
                          label={selected.customerObservation ? 'Đã ghi' : 'Chưa có'}
                          tone={selected.customerObservation ? 'success' : 'neutral'}
                        />
                      </div>
                      {selected.customerObservation ? (
                        <div className="text-xs text-[#475569] space-y-1 pt-1">
                          <p>
                            Đang làm tại nhà máy gốc:{' '}
                            <strong>
                              {selected.customerObservation.workingAtOriginalCustomer ? 'Có' : 'Không'}
                            </strong>
                          </p>
                          <p>
                            Bằng chứng xác minh:{' '}
                            <strong>
                              {selected.customerObservation.hasVerifiedEvidence ? 'Đủ' : 'Thiếu'}
                            </strong>
                          </p>
                          <p className="text-[11px] text-[#64748B]">
                            Xác nhận từ: {selected.customerObservation.onBehalfOfMeta.onBehalfOf} (
                            {INTAKE_CHANNEL_LABELS[selected.customerObservation.onBehalfOfMeta.intakeChannel] ??
                              selected.customerObservation.onBehalfOfMeta.intakeChannel}
                            )
                          </p>
                          <p className="italic text-[#64748B]">"{selected.customerObservation.note}"</p>
                        </div>
                      ) : (
                        <p className="text-xs text-[#64748B] pt-1">Chưa có phản hồi từ khách hàng.</p>
                      )}
                    </div>

                    {/* Worker side */}
                    <div className="rounded-lg border border-[#E4EAF2] bg-[#F8FAFC] p-3 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F172A]">
                          <UserCheck className="w-3.5 h-3.5 text-[#1D5CE5]" />
                          Phía Người lao động
                        </span>
                        <StatusPill
                          label={selected.workerObservation ? 'Đã ghi' : 'Chưa có'}
                          tone={selected.workerObservation ? 'success' : 'neutral'}
                        />
                      </div>
                      {selected.workerObservation ? (
                        <div className="text-xs text-[#475569] space-y-1 pt-1">
                          <p>
                            Đang làm tại nhà máy gốc:{' '}
                            <strong>
                              {selected.workerObservation.workingAtOriginalCustomer ? 'Có' : 'Không'}
                            </strong>
                          </p>
                          <p>
                            Đang có việc làm:{' '}
                            <strong>{selected.workerObservation.workingAnywhere ? 'Có' : 'Không'}</strong>
                          </p>
                          <p className="text-[11px] text-[#64748B]">
                            Xác nhận từ: {selected.workerObservation.onBehalfOfMeta.onBehalfOf} (
                            {INTAKE_CHANNEL_LABELS[selected.workerObservation.onBehalfOfMeta.intakeChannel] ??
                              selected.workerObservation.onBehalfOfMeta.intakeChannel}
                            )
                          </p>
                          <p className="italic text-[#64748B]">"{selected.workerObservation.note}"</p>
                        </div>
                      ) : (
                        <p className="text-xs text-[#64748B] pt-1">Chưa có phản hồi từ người lao động.</p>
                      )}
                    </div>
                  </div>
                </CardBody>
              </Card>

              {/* Record Observation Form */}
              <Card>
                <CardHeader
                  title="Ghi nhận xác nhận mới"
                  subtitle="Hệ thống tự động đối chiếu ngay khi có đủ thông tin từ 2 phía"
                />
                <CardBody className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <SelectInput
                      label="Bên xác nhận"
                      value={observerType}
                      onChange={(e) => setObserverType(e.target.value as 'CUSTOMER' | 'WORKER')}
                      options={[
                        { value: 'CUSTOMER', label: 'Khách hàng (EMPLOYER)' },
                        { value: 'WORKER', label: 'Người lao động (WORKER)' },
                      ]}
                    />
                    <SelectInput
                      label="Kênh tiếp nhận"
                      value={intakeChannel}
                      onChange={(e) =>
                        setIntakeChannel(e.target.value as OnBehalfOfMeta['intakeChannel'])
                      }
                      options={[
                        { value: 'zalo', label: 'Zalo xác nhận' },
                        { value: 'email', label: 'Email chính thức' },
                        { value: 'phone', label: 'Điện thoại ghi âm' },
                        { value: 'paper_timesheet', label: 'Bảng chấm công giấy' },
                        { value: 'onsite_direct', label: 'Gặp trực tiếp tại nhà máy' },
                      ]}
                    />
                    <SelectInput
                      label="Còn làm tại nhà máy gốc?"
                      value={workingAtCustomer}
                      onChange={(e) => setWorkingAtCustomer(e.target.value)}
                      options={[
                        { value: 'true', label: 'Có — Đang làm tại nhà máy gốc' },
                        { value: 'false', label: 'Không — Đã nghỉ' },
                      ]}
                    />
                    <SelectInput
                      label="Hiện có việc làm không?"
                      value={workingAnywhere}
                      onChange={(e) => setWorkingAnywhere(e.target.value)}
                      options={[
                        { value: 'true', label: 'Có — Đang có việc làm' },
                        { value: 'false', label: 'Không có việc làm' },
                      ]}
                    />
                    <SelectInput
                      label="Bằng chứng xác minh"
                      value={hasVerifiedEvidence}
                      onChange={(e) => setHasVerifiedEvidence(e.target.value)}
                      options={[
                        { value: 'true', label: 'Có bằng chứng xác minh' },
                        { value: 'false', label: 'Chưa có (Chỉ tự khai I17)' },
                      ]}
                    />
                    <TextInput
                      label="Ngày hiệu lực việc làm (<= hạn mốc)"
                      type="date"
                      value={effectiveDate}
                      onChange={(e) => setEffectiveDate(e.target.value)}
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <SelectInput
                      label="Mã bằng chứng lưu trữ"
                      value={effectiveEvidenceId}
                      onChange={(e) => setEvidenceId(e.target.value)}
                      options={[
                        { value: '', label: 'Không đính kèm chứng từ' },
                        ...selectedPersonEvidences.map((ev) => ({
                          value: ev.evidenceId,
                          label: `${ev.evidenceId} — ${ev.title}`,
                        })),
                      ]}
                    />
                    <TextInput
                      label="Người xác nhận (on_behalf_of)"
                      value={onBehalfOf}
                      onChange={(e) => setOnBehalfOf(e.target.value)}
                      placeholder="Tên đầu mối khách hàng hoặc NLĐ..."
                    />
                  </div>
                  <TextareaInput
                    label="Ghi chú"
                    value={obsNote}
                    onChange={(e) => setObsNote(e.target.value)}
                    placeholder="Nhập tóm tắt nội dung xác nhận..."
                  />
                  {canRecordObs ? (
                    <Button
                      className="w-full"
                      icon={<FileCheck className="w-4 h-4" />}
                      onClick={handleRecordObservation}
                      disabled={submitting}
                    >
                      {submitting ? 'Đang ghi nhận...' : 'Lưu xác nhận & Đối chiếu'}
                    </Button>
                  ) : (
                    <LockedButton
                      label="Lưu xác nhận"
                      reason={
                        currentRole.readOnly
                          ? 'Tài khoản hiện tại chỉ có quyền xem.'
                          : 'Vai trò hiện tại không có quyền ghi nhận quan sát mốc Dx.'
                      }
                    />
                  )}
                </CardBody>
              </Card>

              {/* Exception Manual Resolution */}
              <Card>
                <CardHeader
                  title="Chốt kết quả ngoại lệ (Maker-Checker)"
                  subtitle="Dùng khi hồ sơ cần xử lý ngoại lệ hoặc điều chỉnh sau khi đã xuất hóa đơn"
                />
                <CardBody className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <SelectInput
                      label="Kết quả K03A (Tại KH gốc)"
                      value={manualK03a}
                      onChange={(e) => setManualK03a(e.target.value as MetricStatus)}
                      options={[
                        { value: 'ACHIEVED', label: 'Xác nhận đạt (ACHIEVED)' },
                        { value: 'NOT_ACHIEVED', label: 'Không đạt (NOT_ACHIEVED)' },
                        { value: 'DISCREPANCY', label: 'Hai phía chưa khớp' },
                        { value: 'PENDING_VERIFICATION', label: 'Chờ xác minh' },
                        { value: 'NOT_APPLICABLE', label: 'Không áp dụng' },
                      ]}
                    />
                    <SelectInput
                      label="Kết quả K03B (Có việc làm)"
                      value={manualK03b}
                      onChange={(e) => setManualK03b(e.target.value as MetricStatus)}
                      options={[
                        { value: 'ACHIEVED', label: 'Xác nhận đạt (ACHIEVED)' },
                        { value: 'NOT_ACHIEVED', label: 'Không đạt (NOT_ACHIEVED)' },
                        { value: 'PENDING_VERIFICATION', label: 'Chờ xác minh' },
                        { value: 'NOT_APPLICABLE', label: 'Không áp dụng' },
                      ]}
                    />
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs text-[#0F172A] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isCorrection}
                      onChange={(e) => setIsCorrection(e.target.checked)}
                      className="rounded border-[#CBD5E1]"
                    />
                    Điều chỉnh sau khi đã xuất hóa đơn (tự động tạo Charge Adjustment POST_INVOICE_CORRECTION)
                  </label>
                  <TextareaInput
                    label="Lý do chốt kết quả"
                    required
                    value={manualNote}
                    onChange={(e) => setManualNote(e.target.value)}
                    placeholder="Ghi rõ căn cứ kiểm tra và bằng chứng đối chiếu..."
                  />
                  {canConcludeException ? (
                    <Button
                      variant="primary"
                      className="w-full"
                      onClick={handleConcludeManual}
                      disabled={submitting}
                    >
                      {submitting ? 'Đang chốt kết quả...' : 'Chốt kết quả đối chiếu'}
                    </Button>
                  ) : (
                    <LockedButton
                      label="Chốt kết quả đối chiếu"
                      reason={
                        currentRole.readOnly
                          ? 'Tài khoản hiện tại chỉ có quyền xem.'
                          : 'Chỉ Đầu mối vận hành (ACT-03) hoặc Trưởng dự án (ACT-12) được chốt ngoại lệ.'
                      }
                    />
                  )}
                </CardBody>
              </Card>
            </>
          )}
        </div>
      </div>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default K03ReconciliationPage;
