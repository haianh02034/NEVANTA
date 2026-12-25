import React, { useMemo, useState } from 'react';
import {
  Cloud,
  AlertOctagon,
  AlertTriangle,
  RefreshCw,
  CheckCircle2,
  FolderSync,
  Upload,
  Radio,
  Bell,
  DatabaseZap,
  RotateCcw,
  ChevronDown,
} from 'lucide-react';
import { useNevantaStore } from '../../../store/useNevantaStore';
import { PageHeader } from '../../../components/layout';
import {
  KpiCard,
  Card,
  CardHeader,
  CardBody,
  DataTable,
  UnderlineTabs,
  L3StatusPill,
  StatusPill,
  Callout,
  Button,
  LockedButton,
  ReadOnlyField,
  TextInput,
  TextareaInput,
  SelectInput,
  VerticalStepper,
  ToastBanner,
  type ToastMessage,
  type DataTableColumn,
  type StepItem,
} from '../../../components/ui';
import type {
  EventInboxItem,
  EventOutboxItem,
  ExceptionQueueItem,
  IntegrationBatch,
  IntegrationBatchLine,
  NotificationItem,
  WorkspaceDocument,
} from '../../../types/domain';

const formatVnDateTime = (iso?: string) => {
  if (!iso) return '—';
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}:\d{2}))?/);
  return m ? `${m[3]}/${m[2]}/${m[1]}${m[4] ? ` ${m[4]}` : ''}` : iso;
};

const formatDriveFolder = (drivePath: string): string => {
  if (drivePath.includes('/KH-01/D1/')) return 'VinaTech Đông HP / Hồ sơ nhận việc';
  if (drivePath.includes('/VMS/Disputes/')) return 'Tranh chấp nguồn';
  if (drivePath.includes('/KH-01/')) return 'VinaTech Đông HP / Tài liệu đối tác';
  if (drivePath.includes('/VMS/')) return 'Hệ thống quản lý nguồn';
  return drivePath || 'Google Drive';
};

const CHANNEL_LABELS: Record<string, string> = {
  'INT-01': 'Cổng tuyển dụng trực tuyến',
  'INT-02': 'Đồng bộ Google Drive',
  'INT-03': 'Nhập danh sách theo lô',
  MIGRATION: 'Chuyển đổi dữ liệu',
};

const EXCEPTION_SOURCE_LABELS: Record<string, string> = {
  WORKSPACE_SYNC: 'Đồng bộ Google Drive',
  K03_RECONCILIATION: 'Đối chiếu mốc làm việc',
  BATCH_IMPORT: 'Nhập danh sách',
  EVENT_CONFLICT: 'Xung đột đồng bộ',
  SELF_REPORT: 'Ứng viên tự khai',
};

const SEVERITY_LABELS: Record<string, string> = {
  CRITICAL: 'Rất cao',
  HIGH: 'Cao',
  MEDIUM: 'Trung bình',
  LOW: 'Thấp',
};

const IntegrationsPage: React.FC = () => {
  const {
    currentRole,
    i18LegalApproved,
    setI18LegalApproved,
    workspaceDocs,
    exceptions,
    integrationBatches,
    integrationBatchLines,
    eventInbox,
    eventOutbox,
    notifications,
    hubs,
    isHubVisible,
    syncWorkspaceDoc,
    ingestBatch,
    ingestEvent,
    runSchedulerScan,
    resolveException,
    verifyMigrationGate,
  } = useNevantaStore();

  const [tab, setTab] = useState<
    'workspace' | 'exceptions' | 'batches' | 'scheduler_migration' | 'events'
  >('workspace');

  const [selectedDocId, setSelectedDocId] = useState<string>(
    workspaceDocs[0]?.workspaceDocumentId ?? ''
  );
  const [selectedExId, setSelectedExId] = useState<string>(exceptions[0]?.exceptionId ?? '');
  const [resolutionNote, setResolutionNote] = useState('Đã kiểm tra và xử lý xong.');

  // Batch Import state
  const [batchId, setBatchId] = useState(
    `LO-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-01`
  );
  const [batchCode, setBatchCode] = useState<IntegrationBatch['integrationCode']>('INT-03');
  const [batchRowsJson, setBatchRowsJson] = useState(
    JSON.stringify(
      [
        { source_row_key: 'R-01', full_name: 'Nguyễn Văn An', phone: '0901000111', hub_id: 'HUB-DHP' },
        { source_row_key: 'R-02', full_name: 'Trần Thị Bình', phone: '0902000222', hub_id: 'HUB-DHP' },
        { source_row_key: 'R-03', full_name: '', phone: '0903', hub_id: 'HUB-DHP', error_message: 'Thiếu họ tên & sai định dạng SĐT' },
      ],
      null,
      2
    )
  );
  const [selectedBatchId, setSelectedBatchId] = useState<string>(
    integrationBatches[0]?.batchId ?? ''
  );

  // Event Inbox test state
  const [evtSource, setEvtSource] = useState('DOI_TAC_NGUON');
  const [evtId, setEvtId] = useState('SK-001');
  const [evtType, setEvtType] = useState('CANDIDATE_REFERRED');
  const [evtHash, setEvtHash] = useState('hash-v1');
  const [evtPayloadText, setEvtPayloadText] = useState('{"person":"UV-01","req":"REQ-01"}');

  // Scheduler & Migration
  const [scanDate, setScanDate] = useState(new Date().toISOString().slice(0, 10));
  const [migBatchId, setMigBatchId] = useState('CHUYEN-DL-2027-01');

  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const visibleExceptions = useMemo(
    () => exceptions.filter((e) => isHubVisible(e.hubId)),
    [exceptions, isHubVisible]
  );

  const selectedDoc =
    workspaceDocs.find((d) => d.workspaceDocumentId === selectedDocId) ?? workspaceDocs[0] ?? null;
  const selectedEx =
    visibleExceptions.find((e) => e.exceptionId === selectedExId) ?? visibleExceptions[0] ?? null;
  const activeBatch =
    integrationBatches.find((b) => b.batchId === selectedBatchId) ?? integrationBatches[0] ?? null;
  const activeBatchLines = useMemo(
    () =>
      activeBatch
        ? integrationBatchLines.filter((l) => l.batchId === activeBatch.batchId)
        : [],
    [integrationBatchLines, activeBatch]
  );

  const syncedCount = workspaceDocs.filter((d) => d.syncStatus === 'SYNCED').length;
  const lostPermCount = workspaceDocs.filter((d) => d.syncStatus === 'PERMISSION_LOST').length;
  const openExceptions = visibleExceptions.filter((e) => e.status === 'OPEN').length;

  const canSyncWorkspace =
    !currentRole.readOnly &&
    ['ACT-14', 'ACT-12', 'ACT-03', 'ACT-15'].includes(currentRole.roleId);
  const canIngest =
    !currentRole.readOnly &&
    ['ACT-02', 'ACT-04', 'ACT-14', 'ACT-12', 'ACT-15', 'ACT-16'].includes(currentRole.roleId);
  const canResolveEx =
    !currentRole.readOnly &&
    ['ACT-02', 'ACT-03', 'ACT-04', 'ACT-12', 'ACT-14'].includes(currentRole.roleId);
  const canRunMigration =
    !currentRole.readOnly &&
    ['ACT-14', 'ACT-12', 'ACT-11', 'ACT-03'].includes(currentRole.roleId);

  const handleSyncDoc = async (
    docId: string,
    status: WorkspaceDocument['syncStatus']
  ) => {
    setSubmitting(true);
    try {
      const res = await syncWorkspaceDoc(docId, status);
      setToast({ ok: res.ok, text: res.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleIngestBatch = async () => {
    let parsed: Record<string, unknown>[];
    try {
      const raw = JSON.parse(batchRowsJson);
      if (!Array.isArray(raw)) throw new Error('Dữ liệu phải là danh sách dòng');
      parsed = raw as Record<string, unknown>[];
    } catch {
      setToast({ ok: false, text: 'Dữ liệu nhập không đúng định dạng.' });
      return;
    }
    setSubmitting(true);
    try {
      const res = await ingestBatch(batchId.trim() || 'LO-MOI', batchCode, parsed);
      setToast({ ok: res.ok, text: res.message });
      if (res.ok && res.data) {
        setSelectedBatchId(res.data.batchId);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRetryFailedBatch = async (batch: IntegrationBatch) => {
    const targetLines = integrationBatchLines.filter((l) => l.batchId === batch.batchId);
    const invalidLine = targetLines.find(
      (l) => !String(l.payload.full_name ?? '').trim() || String(l.payload.phone ?? '').trim().length < 8
    );
    if (invalidLine) {
      setToast({
        ok: false,
        text: `Dòng ${invalidLine.sourceRowKey} thiếu họ tên (full_name) hoặc số điện thoại (phone < 8 ký tự). Vui lòng sửa dữ liệu trước khi nhập lại.`,
      });
      return;
    }

    const fixedRows = targetLines
      .map((l) => ({
        ...l.payload,
        source_row_key: l.sourceRowKey,
      }));
    setSubmitting(true);
    try {
      const res = await ingestBatch(batch.batchId, batch.integrationCode, fixedRows);
      setToast({ ok: res.ok, text: res.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleIngestEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    let parsedPayload: Record<string, unknown>;
    try {
      parsedPayload = JSON.parse(evtPayloadText) as Record<string, unknown>;
    } catch {
      setToast({ ok: false, text: 'Nội dung dữ liệu không đúng định dạng.' });
      return;
    }
    setSubmitting(true);
    try {
      const res = await ingestEvent({
        sourceSystem: evtSource.trim(),
        eventId: evtId.trim(),
        eventType: evtType.trim(),
        payload: parsedPayload,
        payloadHash: evtHash.trim(),
      });
      setToast({ ok: res.ok, text: res.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleResolveException = async (exceptionId: string) => {
    setSubmitting(true);
    try {
      const res = await resolveException(exceptionId, resolutionNote.trim() || 'Đã xử lý');
      setToast({ ok: res.ok, text: res.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRunScheduler = async () => {
    setSubmitting(true);
    try {
      const res = await runSchedulerScan(scanDate);
      setToast({ ok: res.ok, text: res.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleI18 = async () => {
    setSubmitting(true);
    try {
      const res = await setI18LegalApproved(!i18LegalApproved);
      setToast({ ok: res.ok, text: res.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleMigrationAction = async (
    action: 'CHECK' | 'RUN_TRIAL' | 'EXECUTE' | 'ROLLBACK'
  ) => {
    setSubmitting(true);
    try {
      const res = await verifyMigrationGate(action, { batch_id: migBatchId.trim() });
      setToast({ ok: res.ok, text: res.message });
    } finally {
      setSubmitting(false);
    }
  };

  const docColumns: DataTableColumn<WorkspaceDocument>[] = [
    {
      key: 'doc',
      header: 'Tên tài liệu',
      render: (d) => (
        <div>
          <p className="font-semibold text-[#0F172A]">{d.title}</p>
          <p className="text-xs text-[#64748B]">{formatDriveFolder(d.drivePath)}</p>
        </div>
      ),
    },
    {
      key: 'synced',
      header: 'Đồng bộ gần nhất',
      render: (d) => (
        <span className="text-xs tabular-nums text-[#64748B] whitespace-nowrap">
          {formatVnDateTime(d.lastSyncedAt)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Trạng thái',
      render: (d) => <L3StatusPill status={d.syncStatus} />,
    },
  ];

  const batchColumns: DataTableColumn<IntegrationBatch>[] = [
    {
      key: 'id',
      header: 'Đợt nhập & Kênh',
      render: (b) => (
        <div>
          <p className="text-xs font-semibold text-[#0F172A]">{b.batchId}</p>
          <p className="text-xs text-[#64748B]">
            {CHANNEL_LABELS[b.integrationCode] ?? b.integrationCode}
          </p>
        </div>
      ),
    },
    {
      key: 'counts',
      header: 'Kết quả xử lý',
      render: (b) => (
        <span className="text-xs tabular-nums">
          {b.totalRecords} dòng · <strong className="text-[#15803D]">{b.successRecords} đạt</strong> ·{' '}
          <strong className="text-[#C92A3E]">{b.failedRecords} lỗi</strong>
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Trạng thái',
      render: (b) => <L3StatusPill status={b.batchStatus} />,
    },
  ];

  const batchLineColumns: DataTableColumn<IntegrationBatchLine>[] = [
    {
      key: 'line',
      header: 'Dòng',
      render: (l) => <span className="text-xs font-medium">Dòng #{l.lineNo}</span>,
    },
    {
      key: 'status',
      header: 'Trạng thái',
      render: (l) => <L3StatusPill status={l.lineStatus} />,
    },
    {
      key: 'err',
      header: 'Ghi chú',
      render: (l) => (
        <span className="text-xs text-[#475569]">
          {l.errorMessage ? l.errorMessage : 'Hợp lệ'}
        </span>
      ),
    },
  ];

  const inboxColumns: DataTableColumn<EventInboxItem>[] = [
    {
      key: 'evt',
      header: 'Sự kiện nhận vào',
      render: (e) => (
        <div>
          <p className="text-xs font-semibold text-[#0F172A]">{e.eventType}</p>
          <p className="text-xs text-[#64748B]">
            Nguồn: {e.sourceSystem} · Mã: {e.eventId}
          </p>
        </div>
      ),
    },
    {
      key: 'retry',
      header: 'Thử lại',
      align: 'center',
      render: (e) => <span className="tabular-nums text-xs">{e.retryCount}</span>,
    },
    {
      key: 'status',
      header: 'Trạng thái',
      render: (e) => <L3StatusPill status={e.processingStatus} />,
    },
  ];

  const outboxColumns: DataTableColumn<EventOutboxItem>[] = [
    {
      key: 'evt',
      header: 'Sự kiện gửi đi',
      render: (e) => (
        <div>
          <p className="text-xs font-semibold text-[#0F172A]">{e.eventType}</p>
          <p className="text-xs text-[#64748B]">
            Đích: {e.targetSystem} · {formatVnDateTime(e.createdAt)}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Trạng thái',
      render: (e) => <L3StatusPill status={e.publishStatus} />,
    },
  ];

  const exColumns: DataTableColumn<ExceptionQueueItem>[] = [
    {
      key: 'ex',
      header: 'Nội dung cần xử lý',
      render: (e) => (
        <div>
          <p className="font-semibold text-[#0F172A]">
            {EXCEPTION_SOURCE_LABELS[e.source] ?? e.source}
          </p>
          <p className="text-xs text-[#64748B] truncate max-w-[220px] sm:max-w-md">{e.message}</p>
        </div>
      ),
    },
    {
      key: 'hub',
      header: 'Khu vực',
      render: (e) => (
        <span className="text-[#475569]">
          {hubs.find((h) => h.hubId === e.hubId)?.name ?? e.hubId}
        </span>
      ),
    },
    {
      key: 'severity',
      header: 'Mức độ',
      render: (e) => (
        <StatusPill
          label={SEVERITY_LABELS[e.severity] ?? e.severity}
          tone={e.severity === 'HIGH' || e.severity === 'CRITICAL' ? 'danger' : 'warning'}
        />
      ),
    },
    {
      key: 'status',
      header: 'Trạng thái',
      render: (e) => <L3StatusPill status={e.status} />,
    },
  ];

  const notifColumns: DataTableColumn<NotificationItem>[] = [
    {
      key: 'title',
      header: 'Thông báo nhắc hạn',
      render: (n) => (
        <div>
          <p className="font-semibold text-[#0F172A]">{n.title}</p>
          <p className="text-xs text-[#475569]">{n.body}</p>
        </div>
      ),
    },
    {
      key: 'cat',
      header: 'Mức độ',
      render: (n) => (
        <StatusPill
          label={n.isEscalation ? 'Cảnh báo quá hạn' : 'Nhắc việc'}
          tone={n.isEscalation ? 'danger' : 'info'}
        />
      ),
    },
    {
      key: 'time',
      header: 'Thời điểm',
      render: (n) => (
        <span className="text-xs tabular-nums text-[#64748B] whitespace-nowrap">
          {formatVnDateTime(n.createdAt)}
        </span>
      ),
    },
  ];

  const syncSteps: StepItem[] = [
    {
      id: 'int01',
      title: 'Cổng tuyển dụng trực tuyến',
      subtitle: 'Tự động chống nộp trùng hồ sơ ứng viên.',
      timestamp: 'Hoạt động',
      state: 'done',
    },
    {
      id: 'int02',
      title: 'Đồng bộ tài liệu Google Drive',
      subtitle:
        lostPermCount > 0
          ? `Có ${lostPermCount} tệp mất quyền xem — đã chuyển sang mục Lỗi cần xử lý.`
          : 'Tất cả tài liệu đã đồng bộ bình thường.',
      timestamp: lostPermCount > 0 ? 'Cần kiểm tra' : 'Hoạt động',
      state: lostPermCount > 0 ? 'current' : 'done',
    },
    {
      id: 'int03',
      title: 'Nhập danh sách theo lô',
      subtitle: 'Tự động tách dòng lỗi để sửa và chạy lại an toàn.',
      timestamp: `${integrationBatches.length} đợt`,
      state: 'done',
    },
    {
      id: 'int0405',
      title: 'Đồng bộ sự kiện hệ thống',
      subtitle: 'Tự động chống trùng và phát hiện sai lệch dữ liệu.',
      timestamp: `${eventInbox.length + eventOutbox.length} sự kiện`,
      state: 'done',
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Đồng bộ & Xử lý lỗi"
        subtitle="Theo dõi tài liệu Google Drive, xử lý lỗi vận hành, nhập danh sách và chạy quét nhắc hạn."
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Tài liệu đã đồng bộ"
          value={`${syncedCount}/${workspaceDocs.length}`}
          icon={<Cloud className="w-4 h-4" />}
          variant="hero"
        />
        <KpiCard
          label="Tệp mất quyền xem"
          value={lostPermCount}
          unit="tệp"
          icon={<AlertOctagon className="w-4 h-4" />}
          variant={lostPermCount > 0 ? 'danger' : 'neutral'}
        />
        <KpiCard
          label="Lỗi cần xử lý"
          value={openExceptions}
          unit="mục"
          icon={<AlertTriangle className="w-4 h-4" />}
          variant={openExceptions > 0 ? 'warning' : 'neutral'}
        />
        <KpiCard
          label="Duyệt bảo mật dữ liệu"
          value={i18LegalApproved ? 'Đã duyệt' : 'Chưa duyệt'}
          icon={<DatabaseZap className="w-4 h-4" />}
          variant={i18LegalApproved ? 'neutral' : 'warning'}
        />
      </div>

      <Card>
        <div className="px-5 pt-3">
          <UnderlineTabs
            tabs={[
              { id: 'workspace', label: 'Tài liệu Drive', count: workspaceDocs.length },
              { id: 'exceptions', label: 'Lỗi cần xử lý', count: openExceptions },
              { id: 'batches', label: 'Nhập danh sách', count: integrationBatches.length },
              { id: 'scheduler_migration', label: 'Nhắc hạn & Chuyển dữ liệu', count: notifications.length },
              { id: 'events', label: 'Sự kiện đồng bộ', count: eventInbox.length + eventOutbox.length },
            ]}
            activeId={tab}
            onChange={(id) => setTab(id as typeof tab)}
          />
        </div>

        <CardBody>
          {tab === 'workspace' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-7">
                <DataTable
                  columns={docColumns}
                  data={workspaceDocs}
                  rowKey={(d) => d.workspaceDocumentId}
                  selectedKey={selectedDoc?.workspaceDocumentId}
                  onSelectRow={(d) => setSelectedDocId(d.workspaceDocumentId)}
                  sourceFooter="Hệ thống lưu liên kết tài liệu trên Google Drive để dễ tra cứu."
                />
              </div>

              <div className="lg:col-span-5 space-y-4">
                {selectedDoc && (
                  <Card>
                    <CardHeader
                      title={selectedDoc.title}
                      subtitle={formatDriveFolder(selectedDoc.drivePath)}
                      right={<L3StatusPill status={selectedDoc.syncStatus} />}
                    />
                    <CardBody className="space-y-3.5">
                      {selectedDoc.syncStatus === 'PERMISSION_LOST' && (
                        <Callout tone="danger" title="Tài liệu bị mất quyền xem">
                          Hệ thống đã chuyển sang mục Lỗi cần xử lý và báo Quản trị hệ thống kiểm tra quyền chia sẻ Drive.
                        </Callout>
                      )}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <ReadOnlyField
                          label="Đồng bộ gần nhất"
                          value={formatVnDateTime(selectedDoc.lastSyncedAt)}
                        />
                        <ReadOnlyField
                          label="Mã tài liệu"
                          value={selectedDoc.workspaceDocumentId}
                        />
                      </div>

                      {canSyncWorkspace ? (
                        <div className="flex flex-wrap gap-2 pt-2 border-t border-[#E4EAF2]">
                          <Button
                            size="sm"
                            icon={<RefreshCw className="w-3.5 h-3.5" />}
                            onClick={() => handleSyncDoc(selectedDoc.workspaceDocumentId, 'SYNCED')}
                            disabled={submitting}
                          >
                            Đồng bộ lại
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() =>
                              handleSyncDoc(selectedDoc.workspaceDocumentId, 'PERMISSION_LOST')
                            }
                            disabled={submitting}
                          >
                            Báo mất quyền xem
                          </Button>
                        </div>
                      ) : (
                        <LockedButton
                          label="Đồng bộ tài liệu"
                          reason="Chỉ Quản trị hệ thống, Đầu mối vận hành hoặc Trưởng dự án được đồng bộ."
                        />
                      )}
                    </CardBody>
                  </Card>
                )}

                <Card>
                  <CardHeader
                    title="Tình trạng kết nối hệ thống"
                    subtitle="Kiểm tra tự động định kỳ"
                    right={<FolderSync className="w-4 h-4 text-[#1D5CE5]" />}
                  />
                  <CardBody>
                    <VerticalStepper steps={syncSteps} />
                  </CardBody>
                </Card>
              </div>
            </div>
          )}

          {tab === 'exceptions' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-7">
                <DataTable
                  columns={exColumns}
                  data={visibleExceptions}
                  rowKey={(e) => e.exceptionId}
                  selectedKey={selectedEx?.exceptionId}
                  onSelectRow={(e) => setSelectedExId(e.exceptionId)}
                  sourceFooter="Tự động gom các lỗi từ nhập danh sách, đồng bộ Drive và đối chiếu mốc làm việc."
                />
              </div>

              <div className="lg:col-span-5">
                {selectedEx && (
                  <Card>
                    <CardHeader
                      title={EXCEPTION_SOURCE_LABELS[selectedEx.source] ?? selectedEx.source}
                      subtitle={`Phát sinh lúc ${formatVnDateTime(selectedEx.createdAt)}`}
                      right={<L3StatusPill status={selectedEx.status} />}
                    />
                    <CardBody className="space-y-4">
                      <Callout
                        tone={selectedEx.severity === 'HIGH' || selectedEx.severity === 'CRITICAL' ? 'danger' : 'warning'}
                        title={`Mức độ ưu tiên: ${SEVERITY_LABELS[selectedEx.severity] ?? selectedEx.severity}`}
                      >
                        {selectedEx.message}
                      </Callout>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <ReadOnlyField
                          label="Khu vực"
                          value={hubs.find((h) => h.hubId === selectedEx.hubId)?.name ?? selectedEx.hubId}
                        />
                        <ReadOnlyField
                          label="Hồ sơ liên quan"
                          value={selectedEx.objectId}
                        />
                      </div>

                      {selectedEx.status === 'RESOLVED' ? (
                        <div className="space-y-2">
                          <StatusPill label="Đã xử lý xong" tone="success" />
                          {selectedEx.resolutionNote && (
                            <ReadOnlyField label="Ghi chú xử lý" value={selectedEx.resolutionNote} />
                          )}
                        </div>
                      ) : canResolveEx ? (
                        <div className="space-y-3">
                          <TextareaInput
                            label="Ghi chú xử lý"
                            value={resolutionNote}
                            onChange={(e) => setResolutionNote(e.target.value)}
                          />
                          <Button
                            className="w-full"
                            icon={<CheckCircle2 className="w-4 h-4" />}
                            onClick={() => handleResolveException(selectedEx.exceptionId)}
                            disabled={submitting}
                          >
                            {submitting ? 'Đang lưu...' : 'Đánh dấu đã xử lý'}
                          </Button>
                        </div>
                      ) : (
                        <LockedButton
                          label="Đánh dấu đã xử lý"
                          reason="Tài khoản này không có quyền xử lý lỗi."
                        />
                      )}
                    </CardBody>
                  </Card>
                )}
              </div>
            </div>
          )}

          {tab === 'batches' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-7 space-y-4">
                <DataTable
                  columns={batchColumns}
                  data={integrationBatches}
                  rowKey={(b) => b.batchId}
                  selectedKey={activeBatch?.batchId}
                  onSelectRow={(b) => setSelectedBatchId(b.batchId)}
                  sourceFooter="Chọn một đợt nhập để xem chi tiết từng dòng và chạy lại các dòng lỗi."
                />

                {activeBatch && (
                  <Card>
                    <CardHeader
                      title={`Chi tiết đợt nhập ${activeBatch.batchId}`}
                      subtitle={`Tổng ${activeBatch.totalRecords} dòng · Đạt ${activeBatch.successRecords} · Lỗi ${activeBatch.failedRecords}`}
                      right={
                        activeBatch.failedRecords > 0 && canIngest ? (
                          <Button
                            size="sm"
                            variant="secondary"
                            icon={<RotateCcw className="w-3.5 h-3.5" />}
                            onClick={() => handleRetryFailedBatch(activeBatch)}
                            disabled={submitting}
                          >
                            Chạy lại các dòng lỗi
                          </Button>
                        ) : undefined
                      }
                    />
                    <CardBody className="p-0">
                      <DataTable
                        columns={batchLineColumns}
                        data={activeBatchLines}
                        rowKey={(l) => l.batchLineId}
                      />
                    </CardBody>
                  </Card>
                )}
              </div>

              <Card className="lg:col-span-5">
                <CardHeader
                  title="Tạo đợt nhập danh sách mới"
                  subtitle="Các dòng lỗi sẽ tự tách riêng để sửa và chạy lại"
                  right={<Upload className="w-4 h-4 text-[#1D5CE5]" />}
                />
                  <div className="mb-3">
                    <label className="block text-xs font-medium text-[#475569] mb-1">
                      Chọn file CSV để tự điền dữ liệu
                    </label>
                    <input
                      type="file"
                      accept=".csv,text/csv"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = (event) => {
                          const text = event.target?.result as string;
                          if (!text) return;
                          const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
                          if (lines.length === 0) {
                            setToast({ ok: false, text: 'File CSV rỗng.' });
                            return;
                          }
                          const headers = lines[0].split(',').map((h) => h.trim().replace(/^["']|["']$/g, ''));
                          const parsedRows = lines.slice(1).map((line, idx) => {
                            const values = line.split(',').map((v) => v.trim().replace(/^["']|["']$/g, ''));
                            const rowObj: Record<string, string> = {
                              source_row_key: `R-${String(idx + 1).padStart(2, '0')}`,
                            };
                            headers.forEach((header, hIdx) => {
                              rowObj[header || `col_${hIdx}`] = values[hIdx] ?? '';
                            });
                            return rowObj;
                          });
                          setBatchRowsJson(JSON.stringify(parsedRows, null, 2));
                          setToast({ ok: true, text: `Đã nạp thành công ${parsedRows.length} dòng từ file CSV.` });
                        };
                        reader.readAsText(file, 'UTF-8');
                      }}
                      className="block w-full text-xs text-[#475569] file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#1D5CE5] file:text-white hover:file:bg-[#1647B2] cursor-pointer"
                    />
                  </div>
                <CardBody className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <TextInput
                      label="Tên / Mã đợt nhập"
                      value={batchId}
                      onChange={(e) => setBatchId(e.target.value)}
                    />
                    <SelectInput
                      label="Nguồn dữ liệu"
                      value={batchCode}
                      onChange={(e) =>
                        setBatchCode(e.target.value as IntegrationBatch['integrationCode'])
                      }
                      options={[
                        { value: 'INT-03', label: 'Danh sách đối tác / khách hàng' },
                        { value: 'INT-01', label: 'Cổng tuyển dụng trực tuyến' },
                        { value: 'INT-02', label: 'Tài liệu Google Drive' },
                        { value: 'MIGRATION', label: 'Chuyển đổi dữ liệu' },
                      ]}
                    />
                  </div>
                  <details className="rounded-lg border border-[#E4EAF2] bg-[#F8FAFC] p-3">
                    <summary className="text-xs font-medium text-[#475569] cursor-pointer list-none flex items-center justify-between">
                      <span>Chỉnh sửa dữ liệu mẫu (dành cho kỹ thuật)</span>
                      <ChevronDown className="w-3.5 h-3.5" />
                    </summary>
                    <div className="mt-2.5">
                      <TextareaInput
                        rows={6}
                        value={batchRowsJson}
                        onChange={(e) => setBatchRowsJson(e.target.value)}
                        className="font-mono text-xs bg-white"
                      />
                    </div>
                  </details>
                  {canIngest ? (
                    <Button className="w-full" onClick={handleIngestBatch} disabled={submitting}>
                      {submitting ? 'Đang nhập...' : 'Chạy nhập danh sách'}
                    </Button>
                  ) : (
                    <LockedButton
                      label="Chạy nhập danh sách"
                      reason="Chỉ Điều phối, Tuyển dụng, Quản trị hệ thống hoặc Trưởng dự án được nhập danh sách."
                    />
                  )}
                </CardBody>
              </Card>
            </div>
          )}

          {tab === 'scheduler_migration' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
                <Card>
                  <CardHeader
                    title="Quét hạn chứng từ & nhắc việc"
                    subtitle="Tự động kiểm tra hồ sơ sắp hết hạn và gửi thông báo nhắc việc"
                    right={<Bell className="w-4 h-4 text-[#1D5CE5]" />}
                  />
                  <CardBody className="space-y-3">
                    <TextInput
                      label="Ngày kiểm tra"
                      type="date"
                      value={scanDate}
                      onChange={(e) => setScanDate(e.target.value)}
                    />
                    {canSyncWorkspace ? (
                      <Button className="w-full" onClick={handleRunScheduler} disabled={submitting}>
                        {submitting ? 'Đang quét...' : 'Chạy kiểm tra nhắc hạn'}
                      </Button>
                    ) : (
                      <LockedButton
                        label="Chạy kiểm tra nhắc hạn"
                        reason="Chỉ Quản trị hệ thống, Đầu mối vận hành hoặc Trưởng dự án được chạy kiểm tra."
                      />
                    )}
                  </CardBody>
                </Card>

                <Card>
                  <CardHeader
                    title="Kiểm soát chuyển dữ liệu chính thức"
                    subtitle="Yêu cầu Pháp chế phê duyệt bảo mật dữ liệu trước khi chuyển thật"
                    right={
                      <StatusPill
                        label={i18LegalApproved ? 'Đã duyệt bảo mật' : 'Chưa duyệt bảo mật'}
                        tone={i18LegalApproved ? 'success' : 'danger'}
                      />
                    }
                  />
                  <CardBody className="space-y-3">
                    <div className="flex items-center justify-between rounded-lg border border-[#E4EAF2] bg-[#F8FAFC] p-3 text-xs">
                      <span>Phê duyệt bảo mật của Pháp chế</span>
                      {!currentRole.readOnly && (
                        <Button size="sm" variant="secondary" onClick={handleToggleI18} disabled={submitting}>
                          {i18LegalApproved ? 'Tạm thu hồi' : 'Bật phê duyệt'}
                        </Button>
                      )}
                    </div>
                    <TextInput
                      label="Mã đợt chuyển dữ liệu"
                      value={migBatchId}
                      onChange={(e) => setMigBatchId(e.target.value)}
                    />
                    {canRunMigration ? (
                      <div className="grid grid-cols-2 gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => handleMigrationAction('CHECK')}
                          disabled={submitting}
                        >
                          1. Kiểm tra điều kiện
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => handleMigrationAction('RUN_TRIAL')}
                          disabled={submitting}
                        >
                          2. Chạy thử nghiệm
                        </Button>
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => handleMigrationAction('EXECUTE')}
                          disabled={submitting}
                        >
                          3. Chuyển chính thức
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => handleMigrationAction('ROLLBACK')}
                          disabled={submitting}
                        >
                          4. Hoàn tác
                        </Button>
                      </div>
                    ) : (
                      <LockedButton
                        label="Thao tác chuyển dữ liệu"
                        reason="Chỉ Quản trị hệ thống, Pháp chế, Đầu mối vận hành hoặc Trưởng dự án được thao tác."
                      />
                    )}
                  </CardBody>
                </Card>
              </div>

              <DataTable
                columns={notifColumns}
                data={notifications}
                rowKey={(n) => n.notificationId}
                sourceFooter="Thông báo nhắc việc và cảnh báo quá hạn không hiển thị số điện thoại hoặc CCCD."
              />
            </div>
          )}

          {tab === 'events' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
                <DataTable
                  columns={inboxColumns}
                  data={eventInbox}
                  rowKey={(e) => e.inboxId}
                  sourceFooter="Sự kiện nhận từ đối tác — tự động chống trùng lặp."
                />
                <DataTable
                  columns={outboxColumns}
                  data={eventOutbox}
                  rowKey={(e) => e.outboxId}
                  sourceFooter="Sự kiện hệ thống gửi đi sau khi chốt sổ hoặc cập nhật hồ sơ."
                />
              </div>

              <Card>
                <details className="group">
                  <summary className="px-5 py-3.5 cursor-pointer list-none flex items-center justify-between gap-2 select-none">
                    <div className="flex items-center gap-2">
                      <Radio className="w-4 h-4 text-[#1D5CE5]" />
                      <div>
                        <p className="text-sm font-semibold text-[#0F172A]">
                          Kiểm thử gửi sự kiện đồng bộ (dành cho kỹ thuật)
                        </p>
                        <p className="text-xs text-[#64748B]">
                          Mô phỏng nhận sự kiện từ hệ thống bên ngoài để kiểm tra chống trùng
                        </p>
                      </div>
                    </div>
                    <ChevronDown className="w-4 h-4 text-[#64748B] transition-transform group-open:rotate-180" />
                  </summary>
                  <div className="px-5 pb-4 pt-2 border-t border-[#E4EAF2]">
                    <form onSubmit={handleIngestEvent} className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                        <TextInput
                          label="Hệ thống nguồn"
                          value={evtSource}
                          onChange={(e) => setEvtSource(e.target.value)}
                        />
                        <TextInput
                          label="Mã sự kiện"
                          value={evtId}
                          onChange={(e) => setEvtId(e.target.value)}
                        />
                        <TextInput
                          label="Loại sự kiện"
                          value={evtType}
                          onChange={(e) => setEvtType(e.target.value)}
                        />
                        <TextInput
                          label="Mã kiểm tra nội dung"
                          value={evtHash}
                          onChange={(e) => setEvtHash(e.target.value)}
                        />
                      </div>
                      <TextInput
                        label="Dữ liệu đính kèm"
                        value={evtPayloadText}
                        onChange={(e) => setEvtPayloadText(e.target.value)}
                        className="font-mono text-xs"
                      />
                      {canIngest ? (
                        <Button type="submit" size="sm" disabled={submitting}>
                          {submitting ? 'Đang gửi...' : 'Gửi sự kiện kiểm thử'}
                        </Button>
                      ) : (
                        <LockedButton
                          label="Gửi sự kiện kiểm thử"
                          reason="Tài khoản này không có quyền gửi sự kiện."
                        />
                      )}
                    </form>
                  </div>
                </details>
              </Card>
            </div>
          )}
        </CardBody>
      </Card>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default IntegrationsPage;
