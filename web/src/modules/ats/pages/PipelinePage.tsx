import React, { useState, useMemo } from 'react';
import {
  ArrowRightLeft,
  Sparkles,
  CheckCircle2,
  XCircle,
  ShieldAlert,
  CalendarClock,
} from 'lucide-react';
import { useNevantaStore } from '../../../store/useNevantaStore';
import { PageHeader } from '../../../components/layout';
import { resolveUserName } from '../../../utils/displayNames';
import type { ApplicationStatus } from '../../../types/domain';
import {
  Card,
  CardHeader,
  CardBody,
  FilterBar,
  SelectInput,
  TextInput,
  DataTable,
  L3StatusPill,
  StatusPill,
  VerticalStepper,
  Callout,
  Button,
  LockedButton,
  Modal,
  TextareaInput,
  HighlightMetricBar,
  ToastBanner,
  type ToastMessage,
  type StepItem,
} from '../../../components/ui';

const TERMINAL_STATUSES: ApplicationStatus[] = [
  'REJECTED',
  'WITHDRAWN',
  'OFFER_EXPIRED',
  'NO_SHOW',
  'MERGED',
];

const NEXT_TRANSITIONS: Partial<Record<ApplicationStatus, ApplicationStatus[]>> = {
  PENDING_VERIFICATION: ['RECEIVED', 'REJECTED'],
  RECEIVED: ['SCREENING', 'REJECTED'],
  SCREENING: ['INTERVIEWING', 'REJECTED'],
  INTERVIEWING: ['OFFERED', 'NO_SHOW', 'REJECTED'],
  NO_SHOW: ['INTERVIEWING', 'REJECTED'],
  OFFERED: ['OFFER_ACCEPTED', 'OFFER_EXPIRED', 'WITHDRAWN', 'REJECTED'],
  OFFER_ACCEPTED: ['WITHDRAWN'],
};

const STATUS_LABEL_VI: Record<ApplicationStatus, string> = {
  PENDING_VERIFICATION: 'Chờ xác minh',
  RECEIVED: 'Đã tiếp nhận',
  SCREENING: 'Đang sàng lọc',
  INTERVIEWING: 'Hẹn phỏng vấn',
  OFFERED: 'Gửi thư mời (Offer)',
  OFFER_ACCEPTED: 'Đồng ý nhận việc',
  D1_CONFIRMED: 'Đã xác nhận đi làm',
  NO_SHOW: 'Vắng mặt (NO_SHOW)',
  REJECTED: 'Không đạt',
  WITHDRAWN: 'Ứng viên rút hồ sơ',
  OFFER_EXPIRED: 'Hết hạn thư mời',
  MERGED: 'Đã gộp hồ sơ',
};

const SOURCE_CHANNEL_LABELS: Record<string, string> = {
  WEB_DIRECT: 'Nộp qua Website',
  INTERNAL_RECRUITER: 'Tuyển dụng nội bộ',
  PARTNER_VMS: 'Đối tác cung ứng',
};

const formatDateVn = (iso?: string): string => {
  if (!iso) return '—';
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
};

export const PipelinePage: React.FC = () => {
  const {
    currentRole,
    applications,
    interviewAppointments,
    persons,
    requisitions,
    jdVersions,
    hubs,
    isHubVisible,
    advanceApplicationStatus,
    migrateApplicationJd,
    runJobFitWhitelist,
  } = useNevantaStore();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedAppId, setSelectedAppId] = useState<string>('');
  const [busy, setBusy] = useState(false);

  // Transition modal for Interview / Offer / Note
  const [transitionTarget, setTransitionTarget] = useState<ApplicationStatus | null>(null);
  const [transitionNote, setTransitionNote] = useState('');
  const [interviewLocation, setInterviewLocation] = useState('Nhà máy / Hub');
  const [interviewAt, setInterviewAt] = useState('');
  const [rescheduledFromId, setRescheduledFromId] = useState('');
  const [offerSalary, setOfferSalary] = useState('');

  // JD Migration Modal (UC-08)
  const [migrateOpen, setMigrateOpen] = useState(false);
  const [targetJdId, setTargetJdId] = useState('');
  const [migrateReason, setMigrateReason] = useState('');
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const personMap = useMemo(() => Object.fromEntries(persons.map((p) => [p.personId, p])), [persons]);
  const reqMap = useMemo(
    () => Object.fromEntries(requisitions.map((r) => [r.requisitionId, r])),
    [requisitions]
  );
  const hubMap = useMemo(() => Object.fromEntries(hubs.map((h) => [h.hubId, h.name])), [hubs]);

  const visibleApps = useMemo(() => {
    return applications.filter((a) => {
      if (!isHubVisible(a.hubId)) return false;
      const person = personMap[a.personId];
      const q = search.trim().toLowerCase();
      const matchSearch =
        !q ||
        a.applicationId.toLowerCase().includes(q) ||
        (person?.fullName.toLowerCase().includes(q) ?? false) ||
        (person?.code.toLowerCase().includes(q) ?? false);
      const matchStatus = statusFilter === 'ALL' || a.applicationStatus === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [applications, isHubVisible, personMap, search, statusFilter]);

  const selectedApp =
    visibleApps.find((a) => a.applicationId === selectedAppId) ?? visibleApps[0] ?? null;

  const selectedPerson = selectedApp ? personMap[selectedApp.personId] : undefined;
  const selectedReq = selectedApp ? reqMap[selectedApp.requisitionId] : undefined;

  const confirmedJds = useMemo(
    () => jdVersions.filter((j) => j.lifecycleStatus === 'CONFIRMED'),
    [jdVersions]
  );

  const selectedAppAppointments = useMemo(() => {
    if (!selectedApp) return [];
    return interviewAppointments
      .filter((apt) => apt.applicationId === selectedApp.applicationId)
      .sort((a, b) => {
        if (b.appointmentNo !== a.appointmentNo) return b.appointmentNo - a.appointmentNo;
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [interviewAppointments, selectedApp]);

  const isTerminal = selectedApp ? TERMINAL_STATUSES.includes(selectedApp.applicationStatus) : false;
  const allowedNext = selectedApp ? NEXT_TRANSITIONS[selectedApp.applicationStatus] ?? [] : [];

  const openTransitionModal = (toStatus: ApplicationStatus) => {
    if (!selectedApp) return;
    if (toStatus === 'INTERVIEWING' || toStatus === 'OFFERED') {
      setTransitionTarget(toStatus);
      setTransitionNote(
        selectedApp.applicationStatus === 'NO_SHOW' && toStatus === 'INTERVIEWING'
          ? 'Đặt lại lịch phỏng vấn sau khi ứng viên vắng mặt (NO_SHOW).'
          : ''
      );
      if (selectedApp.applicationStatus === 'NO_SHOW' && toStatus === 'INTERVIEWING') {
        const priorNoShow = selectedAppAppointments.find(
          (apt) => apt.attendanceStatus === 'NO_SHOW'
        );
        const latestApt = priorNoShow ?? selectedAppAppointments[0];
        setRescheduledFromId(latestApt?.appointmentId ?? '');
      } else {
        setRescheduledFromId('');
      }
      return;
    }
    void executeTransition(toStatus);
  };

  const executeTransition = async (
    toStatus: ApplicationStatus,
    note = '',
    payload: Record<string, unknown> = {}
  ) => {
    if (!selectedApp) return;
    setBusy(true);
    try {
      const res = await advanceApplicationStatus(selectedApp.applicationId, toStatus, note, payload);
      setToast({ ok: res.ok, text: res.message });
      if (res.ok) setTransitionTarget(null);
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmTransitionModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transitionTarget) return;
    if (transitionTarget === 'INTERVIEWING') {
      const parsedInterviewAt = new Date(interviewAt);
      if (!interviewAt.trim() || !Number.isFinite(parsedInterviewAt.getTime())) {
        setToast({ ok: false, text: 'Vui lòng nhập ngày giờ phỏng vấn hợp lệ.' });
        return;
      }
      await executeTransition('INTERVIEWING', transitionNote, {
        location: interviewLocation,
        scheduled_at: parsedInterviewAt.toISOString(),
        interview_date: interviewAt.slice(0, 10),
        ...(rescheduledFromId.trim() ? { rescheduled_from_id: rescheduledFromId.trim() } : {}),
      });
    } else if (transitionTarget === 'OFFERED') {
      const parsedSalary = Number(offerSalary);
      if (!offerSalary.trim() || !Number.isFinite(parsedSalary) || parsedSalary <= 0) {
        setToast({ ok: false, text: 'Vui lòng nhập mức lương đề nghị hợp lệ (> 0).' });
        return;
      }
      await executeTransition('OFFERED', transitionNote, {
        offer_salary: parsedSalary,
      });
    }
  };

  const handleMigrateJd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedApp || !targetJdId) return;
    if (targetJdId === selectedApp.jdVersionId) {
      setToast({ ok: false, text: 'Phiên bản JD mới trùng với phiên bản JD hiện tại của hồ sơ. Vui lòng chọn phiên bản khác.' });
      return;
    }
    if (!migrateReason.trim()) {
      setToast({ ok: false, text: 'Vui lòng nhập lý do chuyển phiên bản JD.' });
      return;
    }
    setBusy(true);
    try {
      const res = await migrateApplicationJd(selectedApp.applicationId, targetJdId, migrateReason);
      if (res.ok) {
        await runJobFitWhitelist(selectedApp.applicationId);
        setMigrateOpen(false);
      }
      setToast({ ok: res.ok, text: res.message });
    } finally {
      setBusy(false);
    }
  };

  const handleRunJobFit = async () => {
    if (!selectedApp) return;
    setBusy(true);
    try {
      const res = await runJobFitWhitelist(selectedApp.applicationId);
      setToast({ ok: res.ok, text: res.message });
    } finally {
      setBusy(false);
    }
  };

  const historySteps: StepItem[] = useMemo(() => {
    if (!selectedApp) return [];
    return selectedApp.history.map((h, i) => ({
      id: h.historyId || `step-${i}`,
      title: `${STATUS_LABEL_VI[h.fromStatus as ApplicationStatus] ?? (String(h.fromStatus) === 'NEW' ? 'Mới tiếp nhận' : h.fromStatus)} → ${
        STATUS_LABEL_VI[h.toStatus as ApplicationStatus] ?? (String(h.toStatus) === 'NEW' ? 'Mới tiếp nhận' : h.toStatus)
      }`,
      subtitle: `JD: ${h.jdVersionId} · ${resolveUserName(h.changedBy)}${h.note ? ` — ${h.note}` : ''}`,
      timestamp: formatDateVn(h.changedAt),
      state: i === selectedApp.history.length - 1 ? 'current' : 'done',
    }));
  }, [selectedApp]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Theo dõi Quy trình Tuyển dụng (UC-07 / UC-08)"
        subtitle="Cập nhật sàng lọc, hẹn phỏng vấn / đặt lại lịch sau vắng mặt, gửi Offer và chuyển đổi phiên bản JD bảo toàn lịch sử."
        badge={{ label: `${visibleApps.length} hồ sơ đang theo dõi`, tone: 'info' }}
      />

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Tìm tên ứng viên, mã ứng viên hoặc mã hồ sơ..."
      >
        <SelectInput
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="w-full sm:w-56"
          options={[
            { value: 'ALL', label: 'Tất cả trạng thái' },
            { value: 'PENDING_VERIFICATION', label: 'Chờ xác minh' },
            { value: 'RECEIVED', label: 'Đã tiếp nhận' },
            { value: 'SCREENING', label: 'Đang sàng lọc' },
            { value: 'INTERVIEWING', label: 'Đang phỏng vấn' },
            { value: 'NO_SHOW', label: 'Vắng mặt (NO_SHOW)' },
            { value: 'OFFERED', label: 'Đã gửi thư mời' },
            { value: 'OFFER_ACCEPTED', label: 'Đồng ý nhận việc' },
            { value: 'D1_CONFIRMED', label: 'Đã xác nhận đi làm' },
            { value: 'REJECTED', label: 'Không đạt' },
            { value: 'WITHDRAWN', label: 'Rút hồ sơ' },
            { value: 'OFFER_EXPIRED', label: 'Hết hạn thư mời' },
          ]}
        />
      </FilterBar>

      {/* 7:5 Master-Detail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 min-w-0">
          <DataTable
            data={visibleApps}
            rowKey={(a) => a.applicationId}
            selectedKey={selectedApp?.applicationId}
            onSelectRow={(a) => setSelectedAppId(a.applicationId)}
            sourceFooter="Danh sách hồ sơ ứng tuyển đang xử lý"
            columns={[
              {
                key: 'app',
                header: 'Ứng viên',
                render: (a) => {
                  const p = personMap[a.personId];
                  return (
                    <div>
                      <p className="font-semibold text-[#0F172A]">
                        {p?.fullName ?? a.personId}{' '}
                        {p?.code && (
                          <span className="text-xs font-mono text-[#1D5CE5]">({p.code})</span>
                        )}
                      </p>
                      <p className="text-xs text-[#64748B] tabular-nums">
                        {hubMap[a.hubId] ?? a.hubId} · {a.applicationId}
                      </p>
                    </div>
                  );
                },
              },
              {
                key: 'jd',
                header: 'Vị trí & JD',
                render: (a) => (
                  <div>
                    <p className="font-medium text-[#0F172A]">
                      {reqMap[a.requisitionId]?.title ??
                        reqMap[a.requisitionId]?.code ??
                        a.requisitionId}
                    </p>
                    <p className="text-xs font-mono text-[#64748B]">{a.jdVersionId}</p>
                  </div>
                ),
              },
              {
                key: 'fit',
                header: 'Độ phù hợp',
                align: 'right',
                render: (a) =>
                  a.jobFitScore !== undefined ? (
                    <span className="font-bold text-[#1D5CE5] tabular-nums">
                      {a.jobFitScore}/100
                    </span>
                  ) : (
                    <span className="text-xs text-[#94A3B8]">Chưa chấm</span>
                  ),
              },
              {
                key: 'status',
                header: 'Trạng thái',
                render: (a) => <L3StatusPill status={a.applicationStatus} />,
              },
            ]}
          />
        </div>

        {/* Right 5-col Inspector */}
        <div className="lg:col-span-5 min-w-0 space-y-4">
          {selectedApp ? (
            <Card>
              <CardHeader
                title={selectedPerson?.fullName ?? selectedApp.personId}
                subtitle={`${selectedPerson?.code ? `${selectedPerson.code} · ` : ''}${selectedReq?.title ?? selectedApp.requisitionId}`}
                right={<L3StatusPill status={selectedApp.applicationStatus} />}
              />
              <CardBody className="space-y-4">
                <HighlightMetricBar
                  label="Mô tả công việc đang áp dụng"
                  value={selectedApp.jdVersionId}
                  sublabel={`Nguồn ứng viên: ${SOURCE_CHANNEL_LABELS[selectedApp.sourceChannel] ?? selectedApp.sourceChannel}${selectedApp.partnerId ? ` (${selectedApp.partnerId})` : ''}`}
                />

                {selectedApp.applicationStatus === 'NO_SHOW' && (
                  <Callout tone="warning" title="Ứng viên vắng mặt phỏng vấn (NO_SHOW)">
                    Ứng viên vắng mặt và bị chặn chuyển thẳng sang D1. Có thể chọn{' '}
                    <strong>Hẹn phỏng vấn</strong> bên dưới để đặt lịch hẹn mới (
                    <code>rescheduled_from_id</code>).
                  </Callout>
                )}

                {isTerminal && selectedApp.applicationStatus !== 'NO_SHOW' && (
                  <Callout tone="danger" title="Hồ sơ đã đóng — Không thể xác nhận đi làm">
                    <div className="flex items-start gap-1.5 text-xs">
                      <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>
                        Hồ sơ đang ở trạng thái{' '}
                        <strong>
                          {STATUS_LABEL_VI[selectedApp.applicationStatus] ??
                            selectedApp.applicationStatus}
                        </strong>{' '}
                        nên không thể lập đề nghị xác nhận ngày đầu đi làm.
                      </span>
                    </div>
                  </Callout>
                )}

                {/* Quick status transitions */}
                {!currentRole.readOnly && allowedNext.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#475569]">
                      Chuyển bước tiếp theo
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {allowedNext.map((st) => (
                        <Button
                          key={st}
                          size="sm"
                          disabled={busy}
                          variant={
                            st === 'REJECTED' ||
                            st === 'NO_SHOW' ||
                            st === 'WITHDRAWN' ||
                            st === 'OFFER_EXPIRED'
                              ? 'danger'
                              : 'primary'
                          }
                          icon={
                            st === 'REJECTED' ||
                            st === 'NO_SHOW' ||
                            st === 'WITHDRAWN' ||
                            st === 'OFFER_EXPIRED' ? (
                              <XCircle className="w-3.5 h-3.5" />
                            ) : st === 'INTERVIEWING' ? (
                              <CalendarClock className="w-3.5 h-3.5" />
                            ) : (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            )
                          }
                          onClick={() => openTransitionModal(st)}
                        >
                          {selectedApp.applicationStatus === 'NO_SHOW' && st === 'INTERVIEWING'
                            ? 'Hẹn lại phỏng vấn'
                            : STATUS_LABEL_VI[st] ?? st}
                        </Button>
                      ))}
                    </div>
                  </div>
                )}

                {/* JD Migration & Job Fit Trigger */}
                <div className="pt-3 border-t border-[#E4EAF2] space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#475569]">
                    Đổi vị trí (JD) & Chấm độ phù hợp
                  </p>
                  {currentRole.readOnly ? (
                    <LockedButton
                      label="Đổi vị trí bị khóa"
                      reason="Tài khoản hiện tại chỉ có quyền xem."
                    />
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={
                          busy || isTerminal || selectedApp.applicationStatus === 'D1_CONFIRMED'
                        }
                        icon={<ArrowRightLeft className="w-3.5 h-3.5" />}
                        onClick={() => {
                          setTargetJdId(confirmedJds[0]?.jdVersionId ?? '');
                          setMigrateOpen(true);
                        }}
                      >
                        Chuyển sang JD khác (UC-08)
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={busy}
                        icon={<Sparkles className="w-3.5 h-3.5" />}
                        onClick={() => void handleRunJobFit()}
                      >
                        Chấm điểm phù hợp
                      </Button>
                    </div>
                  )}
                </div>

                {/* History Stepper */}
                <div className="pt-3 border-t border-[#E4EAF2]">
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#475569]">
                      Lịch sử xử lý hồ sơ (bảo toàn JD cũ)
                    </p>
                    <StatusPill label={`${selectedApp.history.length} bước`} tone="neutral" />
                  </div>
                  <VerticalStepper steps={historySteps} />
                </div>
              </CardBody>
            </Card>
          ) : (
            <Card>
              <CardBody className="text-center py-10 text-xs text-[#64748B]">
                Chọn hồ sơ ứng tuyển để xem chi tiết.
              </CardBody>
            </Card>
          )}
        </div>
      </div>

      {/* Modal: Interview / Offer Transition */}
      <Modal
        open={Boolean(transitionTarget)}
        onClose={() => setTransitionTarget(null)}
        title={
          transitionTarget === 'INTERVIEWING'
            ? 'Đặt lịch phỏng vấn ứng viên'
            : 'Phát hành thư mời nhận việc (Offer)'
        }
        footer={
          <>
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => setTransitionTarget(null)}
            >
              Hủy
            </Button>
            <Button
              variant="primary"
              disabled={busy}
              onClick={(e) => void handleConfirmTransitionModal(e)}
            >
              {busy ? 'Đang lưu...' : 'Xác nhận chuyển bước'}
            </Button>
          </>
        }
      >
        <form onSubmit={(e) => void handleConfirmTransitionModal(e)} className="space-y-3">
          {transitionTarget === 'INTERVIEWING' && (
            <>
              <TextInput
                label="Thời gian phỏng vấn"
                type="datetime-local"
                required
                value={interviewAt}
                onChange={(e) => setInterviewAt(e.target.value)}
              />
              <TextInput
                label="Địa điểm phỏng vấn"
                required
                value={interviewLocation}
                onChange={(e) => setInterviewLocation(e.target.value)}
              />
              {selectedAppAppointments.length > 0 ? (
                <SelectInput
                  label="Lịch hẹn trước (rescheduled_from_id)"
                  value={rescheduledFromId}
                  onChange={(e) => setRescheduledFromId(e.target.value)}
                  className="font-mono text-xs"
                  options={[
                    { value: '', label: 'Không liên kết lịch hẹn trước (để trống)' },
                    ...selectedAppAppointments.map((apt) => ({
                      value: apt.appointmentId,
                      label: `${apt.appointmentId} · Lần ${apt.appointmentNo} (${apt.attendanceStatus}) · ${formatDateVn(apt.scheduledAt)}`,
                    })),
                  ]}
                />
              ) : selectedApp?.applicationStatus === 'NO_SHOW' ? (
                <p className="text-xs text-[#64748B] rounded-lg bg-[#F8FAFC] border border-[#E4EAF2] px-3 py-2">
                  Chưa có bản ghi lịch hẹn phỏng vấn trước đó trong hệ thống — lịch hẹn mới sẽ
                  không gắn <code className="font-mono">rescheduled_from_id</code>.
                </p>
              ) : null}
            </>
          )}
          {transitionTarget === 'OFFERED' && (
            <TextInput
              label="Mức lương đề xuất (VNĐ/tháng)"
              type="number"
              required
              value={offerSalary}
              onChange={(e) => setOfferSalary(e.target.value)}
            />
          )}
          <TextareaInput
            label="Ghi chú chuyển trạng thái"
            value={transitionNote}
            onChange={(e) => setTransitionNote(e.target.value)}
          />
        </form>
      </Modal>

      {/* Modal: JD Migration */}
      <Modal
        open={migrateOpen}
        onClose={() => setMigrateOpen(false)}
        title={`Chuyển đổi vị trí (JD) — ${selectedPerson?.fullName ?? selectedApp?.applicationId}`}
        subtitle="Lịch sử ở phiên bản JD cũ được giữ nguyên và hệ thống sẽ tự động chấm lại độ phù hợp (UC-08)."
        footer={
          <>
            <Button variant="secondary" disabled={busy} onClick={() => setMigrateOpen(false)}>
              Hủy
            </Button>
            <Button variant="primary" disabled={busy} onClick={(e) => void handleMigrateJd(e)}>
              {busy ? 'Đang chuyển...' : 'Xác nhận chuyển JD'}
            </Button>
          </>
        }
      >
        <form onSubmit={(e) => void handleMigrateJd(e)} className="space-y-3.5">
          <SelectInput
            label="Chọn phiên bản JD đã xác nhận"
            required
            value={targetJdId}
            onChange={(e) => setTargetJdId(e.target.value)}
            options={confirmedJds.map((j) => ({
              value: j.jdVersionId,
              label: `${j.jdVersionId} — ${j.titleVi} v${j.versionNumber} (${j.salaryRange})`,
            }))}
          />
          <TextareaInput
            label="Lý do chuyển đổi"
            required
            value={migrateReason}
            onChange={(e) => setMigrateReason(e.target.value)}
          />
        </form>
      </Modal>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default PipelinePage;
