import React, { useState, useMemo } from 'react';
import { ArrowRightLeft, Sparkles, CheckCircle2, XCircle, ShieldAlert } from 'lucide-react';
import { useNevantaStore } from '../../store/useNevantaStore';
import { PageHeader } from '../../components/layout';
import { resolveUserName } from '../../utils/displayNames';
import type { ApplicationStatus } from '../../types/domain';
import {
  Card,
  CardHeader,
  CardBody,
  FilterBar,
  SelectInput,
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
} from '../../components/ui';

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
  OFFERED: ['OFFER_ACCEPTED', 'OFFER_EXPIRED', 'WITHDRAWN'],
  OFFER_ACCEPTED: ['WITHDRAWN'],
};

const STATUS_LABEL_VI: Record<ApplicationStatus, string> = {
  PENDING_VERIFICATION: 'Chờ xác minh',
  RECEIVED: 'Đã tiếp nhận',
  SCREENING: 'Đang sàng lọc',
  INTERVIEWING: 'Đang phỏng vấn',
  OFFERED: 'Đã gửi thư mời',
  OFFER_ACCEPTED: 'Đồng ý nhận việc',
  D1_CONFIRMED: 'Đã xác nhận đi làm',
  NO_SHOW: 'Vắng mặt',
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
  const [selectedAppId, setSelectedAppId] = useState<string>(applications[0]?.applicationId ?? '');
  const [migrateOpen, setMigrateOpen] = useState(false);
  const [targetJdId, setTargetJdId] = useState('');
  const [migrateReason, setMigrateReason] = useState(
    'Chuyển ứng viên sang JD v2 có phụ cấp ca đêm mới theo nguyện vọng.'
  );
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

  const isTerminal = selectedApp ? TERMINAL_STATUSES.includes(selectedApp.applicationStatus) : false;
  const allowedNext = selectedApp ? NEXT_TRANSITIONS[selectedApp.applicationStatus] ?? [] : [];

  const handleTransition = (toStatus: ApplicationStatus) => {
    if (!selectedApp) return;
    const res = advanceApplicationStatus(selectedApp.applicationId, toStatus);
    setToast({ ok: res.ok, text: res.message });
  };

  const handleMigrateJd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedApp || !targetJdId) return;
    const res = migrateApplicationJd(selectedApp.applicationId, targetJdId, migrateReason);
    if (res.ok) {
      // Trigger Job Fit whitelist re-evaluation per UC-08
      runJobFitWhitelist(selectedApp.applicationId);
      setMigrateOpen(false);
    }
    setToast({ ok: res.ok, text: res.message });
  };

  const historySteps: StepItem[] = useMemo(() => {
    if (!selectedApp) return [];
    return selectedApp.history.map((h, i) => ({
      id: h.historyId,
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
        title="Theo dõi Quy trình Tuyển dụng"
        subtitle="Cập nhật từng bước sàng lọc, phỏng vấn, mời nhận việc và chuyển đổi vị trí cho ứng viên."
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
            { value: 'OFFERED', label: 'Đã gửi thư mời' },
            { value: 'OFFER_ACCEPTED', label: 'Đồng ý nhận việc' },
            { value: 'D1_CONFIRMED', label: 'Đã xác nhận đi làm' },
            { value: 'NO_SHOW', label: 'Vắng mặt' },
            { value: 'REJECTED', label: 'Không đạt' },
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
                      {reqMap[a.requisitionId]?.title ?? reqMap[a.requisitionId]?.code ?? a.requisitionId}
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
                    <span className="font-bold text-[#1D5CE5] tabular-nums">{a.jobFitScore}/100</span>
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

                {isTerminal && (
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
                          variant={
                            st === 'REJECTED' || st === 'NO_SHOW' || st === 'WITHDRAWN'
                              ? 'danger'
                              : 'primary'
                          }
                          icon={
                            st === 'REJECTED' || st === 'NO_SHOW' ? (
                              <XCircle className="w-3.5 h-3.5" />
                            ) : (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            )
                          }
                          onClick={() => handleTransition(st)}
                        >
                          {STATUS_LABEL_VI[st] ?? st}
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
                        disabled={isTerminal || selectedApp.applicationStatus === 'D1_CONFIRMED'}
                        icon={<ArrowRightLeft className="w-3.5 h-3.5" />}
                        onClick={() => {
                          setTargetJdId(confirmedJds[0]?.jdVersionId ?? '');
                          setMigrateOpen(true);
                        }}
                      >
                        Chuyển sang JD khác
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        icon={<Sparkles className="w-3.5 h-3.5" />}
                        onClick={() => {
                          const res = runJobFitWhitelist(selectedApp.applicationId);
                          setToast({ ok: res.ok, text: res.message });
                        }}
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
                      Lịch sử xử lý hồ sơ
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

      {/* Modal: JD Migration */}
      <Modal
        open={migrateOpen}
        onClose={() => setMigrateOpen(false)}
        title={`Chuyển đổi vị trí (JD) — ${selectedPerson?.fullName ?? selectedApp?.applicationId}`}
        subtitle="Lịch sử ở vị trí cũ được giữ nguyên và hệ thống sẽ tự động chấm lại độ phù hợp."
        footer={
          <>
            <Button variant="secondary" onClick={() => setMigrateOpen(false)}>
              Hủy
            </Button>
            <Button variant="primary" onClick={handleMigrateJd}>
              Xác nhận chuyển JD
            </Button>
          </>
        }
      >
        <form onSubmit={handleMigrateJd} className="space-y-3.5">
          <SelectInput
            label="Chọn phiên bản JD đã xác nhận"
            required
            value={targetJdId}
            onChange={(e) => setTargetJdId(e.target.value)}
            options={confirmedJds.map((j) => ({
              value: j.jdVersionId,
              label: `${j.titleVi} — v${j.versionNumber} (${j.salaryRange})`,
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
