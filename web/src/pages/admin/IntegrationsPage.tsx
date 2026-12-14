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
} from 'lucide-react';
import { useNevantaStore } from '../../store/useNevantaStore';
import { PageHeader } from '../../components/layout';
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
} from '../../components/ui';
import type {
  EventInboxItem,
  EventOutboxItem,
  ExceptionQueueItem,
  IntegrationBatch,
  IntegrationBatchLine,
  NotificationItem,
  WorkspaceDocument,
} from '../../types/domain';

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
  return drivePath || 'Google Drive Workspace';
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
    'workspace' | 'batches' | 'events' | 'exceptions' | 'scheduler_migration'
  >('workspace');

  const [selectedDocId, setSelectedDocId] = useState<string>(
    workspaceDocs[0]?.workspaceDocumentId ?? ''
  );
  const [selectedExId, setSelectedExId] = useState<string>(exceptions[0]?.exceptionId ?? '');
  const [resolutionNote, setResolutionNote] = useState('Đã kiểm tra và xử lý xong ngoại lệ.');

  // INT-03 Batch Import state
  const [batchId, setBatchId] = useState(`BAT-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-01`);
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

  // INT-05 Event Inbox test state
  const [evtSource, setEvtSource] = useState('PARTNER_VMS_EXT');
  const [evtId, setEvtId] = useState('EVT-TEST-001');
  const [evtType, setEvtType] = useState('CANDIDATE_REFERRED');
  const [evtHash, setEvtHash] = useState('hash-v1');
  const [evtPayloadText, setEvtPayloadText] = useState('{"person":"UV-01","req":"REQ-01"}');

  // UC-31 Scheduler & UC-32 Migration
  const [scanDate, setScanDate] = useState(new Date().toISOString().slice(0, 10));
  const [migBatchId, setMigBatchId] = useState('MIG-2027-01');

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
      if (!Array.isArray(raw)) throw new Error('JSON phải là mảng dòng');
      parsed = raw as Record<string, unknown>[];
    } catch {
      setToast({ ok: false, text: 'Dữ liệu dòng JSON không hợp lệ.' });
      return;
    }
    setSubmitting(true);
    try {
      const res = await ingestBatch(batchId.trim() || 'BAT-NEW', batchCode, parsed);
      setToast({ ok: res.ok, text: res.message });
      if (res.ok && res.data) {
        setSelectedBatchId(res.data.batchId);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRetryFailedBatch = async (batch: IntegrationBatch) => {
    const fixedRows = integrationBatchLines
      .filter((l) => l.batchId === batch.batchId)
      .map((l) => ({
        ...l.payload,
        source_row_key: l.sourceRowKey,
        full_name:
          String(l.payload.full_name ?? '').trim() || `Ứng viên sửa lỗi ${l.sourceRowKey}`,
        phone:
          String(l.payload.phone ?? '').trim().length >= 8
            ? l.payload.phone
            : '0909888777',
        force_conflict: false,
        status: 'OK',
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
      setToast({ ok: false, text: 'Payload JSON không hợp lệ.' });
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
          <p className="text-xs text-[#64748B] font-mono">
            {d.workspaceDocumentId} · {d.objectType} ({d.objectId})
          </p>
        </div>
      ),
    },
    {
      key: 'path',
      header: 'Thư mục lưu trữ',
      render: (d) => <span className="text-xs text-[#475569]">{formatDriveFolder(d.drivePath)}</span>,
    },
    {
      key: 'synced',
      header: 'Đồng bộ cuối',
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
      header: 'Mã lô & Kênh',
      render: (b) => (
        <div>
          <p className="font-mono text-xs font-semibold text-[#0F172A]">{b.batchId}</p>
          <p className="text-xs text-[#64748B]">
            {b.integrationCode} · {b.batchType}
          </p>
        </div>
      ),
    },
    {
      key: 'counts',
      header: 'Tổng / Thành công / Lỗi',
      render: (b) => (
        <span className="text-xs font-mono tabular-nums">
          {b.totalRecords} = <strong className="text-[#15803D]">{b.successRecords} OK</strong> +{' '}
          <strong className="text-[#C92A3E]">{b.failedRecords} Lỗi</strong>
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
      render: (l) => <span className="font-mono text-xs">#{l.lineNo} ({l.sourceRowKey})</span>,
    },
    {
      key: 'status',
      header: 'Trạng thái',
      render: (l) => <L3StatusPill status={l.lineStatus} />,
    },
    {
      key: 'err',
      header: 'Chi tiết lỗi',
      render: (l) => (
        <span className="text-xs text-[#475569]">
          {l.errorCode ? `${l.errorCode}: ${l.errorMessage}` : 'Hợp lệ'}
        </span>
      ),
    },
  ];

  const inboxColumns: DataTableColumn<EventInboxItem>[] = [
    {
      key: 'evt',
      header: 'Sự kiện Inbox (INT-05)',
      render: (e) => (
        <div>
          <p className="font-mono text-xs font-semibold text-[#0F172A]">
            {e.sourceSystem}:{e.eventId}
          </p>
          <p className="text-xs text-[#64748B]">
            {e.eventType} · hash: {e.payloadHash}
          </p>
        </div>
      ),
    },
    {
      key: 'retry',
      header: 'Retry',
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
      header: 'Sự kiện Outbox (INT-04 / INT-01)',
      render: (e) => (
        <div>
          <p className="font-mono text-xs font-semibold text-[#0F172A]">
            {e.targetSystem} · {e.eventType}
          </p>
          <p className="text-xs text-[#64748B] font-mono">{e.outboxId} · {formatVnDateTime(e.createdAt)}</p>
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
      header: 'Lỗi cần xử lý',
      render: (e) => (
        <div>
          <p className="font-semibold text-[#0F172A]">
            {e.exceptionId} · {e.source}
          </p>
          <p className="text-xs text-[#64748B] truncate max-w-[200px] sm:max-w-md">{e.message}</p>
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
          label={e.severity === 'HIGH' || e.severity === 'CRITICAL' ? 'Cao' : 'Trung bình'}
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
      header: 'Thông báo quá hạn / Leo thang (Không chứa PII)',
      render: (n) => (
        <div>
          <p className="font-semibold text-[#0F172A]">{n.title}</p>
          <p className="text-xs text-[#475569]">{n.body}</p>
        </div>
      ),
    },
    {
      key: 'cat',
      header: 'Phân loại',
      render: (n) => (
        <StatusPill
          label={n.isEscalation ? `Leo thang (${n.category})` : n.category}
          tone={n.isEscalation ? 'danger' : 'info'}
        />
      ),
    },
    {
      key: 'time',
      header: 'Thời điểm',
      render: (n) => <span className="text-xs tabular-nums text-[#64748B]">{formatVnDateTime(n.createdAt)}</span>,
    },
  ];

  const syncSteps: StepItem[] = [
    {
      id: 'int01',
      title: 'INT-01: Tiếp nhận hồ sơ trực tuyến',
      subtitle: 'Idempotency key chống gửi trùng hồ sơ công khai.',
      timestamp: 'Sẵn sàng',
      state: 'done',
    },
    {
      id: 'int02',
      title: 'INT-02: Đồng bộ tài liệu Google Workspace',
      subtitle:
        lostPermCount > 0
          ? `Có ${lostPermCount} tệp mất quyền — đã đẩy sang Hàng chờ ngoại lệ.`
          : 'Tất cả tài liệu đã đồng bộ bình thường.',
      timestamp: 'Hoạt động',
      state: lostPermCount > 0 ? 'current' : 'done',
    },
    {
      id: 'int03',
      title: 'INT-03: Nhập lô hàng loạt & Retry từng dòng',
      subtitle: 'Tách riêng dòng lỗi sang exception_queue, bỏ qua dòng SUCCESS khi retry.',
      timestamp: `${integrationBatches.length} lô`,
      state: 'done',
    },
    {
      id: 'int0405',
      title: 'INT-04 Outbox & INT-05 Inbox (Idempotent / Conflict)',
      subtitle: 'Chống trùng event_id + phát hiện sai khác payload_hash.',
      timestamp: `${eventOutbox.length} out / ${eventInbox.length} in`,
      state: 'done',
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Tích hợp INT-01..INT-05, Hàng chờ ngoại lệ & Cổng chuyển dữ liệu"
        subtitle="Đồng bộ Google Workspace (UC-25), nhập lô INT-03 (UC-26), Event Inbox/Outbox INT-04/INT-05, quét hạn SLA (UC-31) và cổng chuyển dữ liệu thật (UC-32)."
        badge={{ label: 'Internal Mode (PostgreSQL)', tone: 'info' }}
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
          label="Ngoại lệ đang mở"
          value={openExceptions}
          unit="mục"
          icon={<AlertTriangle className="w-4 h-4" />}
          variant={openExceptions > 0 ? 'warning' : 'neutral'}
        />
        <KpiCard
          label="Cổng Pháp chế I18 (UC-32)"
          value={i18LegalApproved ? 'ĐÃ DUYỆT' : 'CHƯA DUYỆT'}
          icon={<DatabaseZap className="w-4 h-4" />}
          variant={i18LegalApproved ? 'neutral' : 'warning'}
        />
      </div>

      <Card>
        <div className="px-5 pt-3">
          <UnderlineTabs
            tabs={[
              { id: 'workspace', label: 'Workspace (INT-02)', count: workspaceDocs.length },
              { id: 'batches', label: 'Nhập lô (INT-03)', count: integrationBatches.length },
              { id: 'events', label: 'Event Bus (INT-04/05)', count: eventInbox.length + eventOutbox.length },
              { id: 'exceptions', label: 'Hàng chờ ngoại lệ', count: openExceptions },
              { id: 'scheduler_migration', label: 'Quét SLA & Migration (UC-31/32)', count: notifications.length },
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
                  sourceFooter="Hệ thống chỉ lưu metadata & liên kết Google Drive (UC-25)"
                />
              </div>

              <div className="lg:col-span-5 space-y-4">
                {selectedDoc && (
                  <Card>
                    <CardHeader
                      title={`Chi tiết tài liệu — ${selectedDoc.workspaceDocumentId}`}
                      subtitle={selectedDoc.title}
                      right={<L3StatusPill status={selectedDoc.syncStatus} />}
                    />
                    <CardBody className="space-y-3.5">
                      {selectedDoc.syncStatus === 'PERMISSION_LOST' && (
                        <Callout tone="danger" title="Tài liệu bị mất quyền xem">
                          Đã tạo bản ghi trong Hàng chờ ngoại lệ &amp; gửi thông báo cho IT Admin (ACT-14).
                        </Callout>
                      )}
                      <ReadOnlyField
                        label="Thư mục Google Drive"
                        value={formatDriveFolder(selectedDoc.drivePath)}
                      />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <ReadOnlyField label="Gắn với hồ sơ" value={selectedDoc.objectId} mono />
                        <ReadOnlyField
                          label="Đồng bộ gần nhất"
                          value={formatVnDateTime(selectedDoc.lastSyncedAt)}
                          mono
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
                            Kiểm tra &amp; Đồng bộ lại (SYNCED)
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() =>
                              handleSyncDoc(selectedDoc.workspaceDocumentId, 'PERMISSION_LOST')
                            }
                            disabled={submitting}
                          >
                            Giả lập mất quyền (PERMISSION_LOST)
                          </Button>
                        </div>
                      ) : (
                        <LockedButton
                          label="Đồng bộ Workspace"
                          reason="Chỉ IT Admin (ACT-14), ACT-03 hoặc ACT-12 được đồng bộ Workspace."
                        />
                      )}
                    </CardBody>
                  </Card>
                )}

                <Card>
                  <CardHeader
                    title="Tình trạng các kết nối INT-01..INT-05"
                    subtitle="Kiểm tra tự động theo lịch định kỳ"
                    right={<FolderSync className="w-4 h-4 text-[#1D5CE5]" />}
                  />
                  <CardBody>
                    <VerticalStepper steps={syncSteps} />
                  </CardBody>
                </Card>
              </div>
            </div>
          )}

          {tab === 'batches' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <Card className="lg:col-span-5">
                  <CardHeader
                    title="Nhập danh sách theo lô (INT-03 / UC-26)"
                    subtitle="Dòng lỗi được tách sang exception_queue; Retry bỏ qua dòng đã SUCCESS"
                    right={<Upload className="w-4 h-4 text-[#1D5CE5]" />}
                  />
                  <CardBody className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <TextInput
                        label="Mã lô (batch_id)"
                        value={batchId}
                        onChange={(e) => setBatchId(e.target.value)}
                      />
                      <SelectInput
                        label="Kênh tích hợp"
                        value={batchCode}
                        onChange={(e) =>
                          setBatchCode(e.target.value as IntegrationBatch['integrationCode'])
                        }
                        options={[
                          { value: 'INT-03', label: 'INT-03 (Partner/Customer Batch)' },
                          { value: 'INT-01', label: 'INT-01' },
                          { value: 'INT-02', label: 'INT-02' },
                          { value: 'MIGRATION', label: 'MIGRATION' },
                        ]}
                      />
                    </div>
                    <TextareaInput
                      label="Dữ liệu dòng JSON (mảng đối tượng)"
                      rows={7}
                      value={batchRowsJson}
                      onChange={(e) => setBatchRowsJson(e.target.value)}
                      className="font-mono text-xs"
                    />
                    {canIngest ? (
                      <Button className="w-full" onClick={handleIngestBatch} disabled={submitting}>
                        {submitting ? 'Đang xử lý lô...' : 'Chạy nhập lô INT-03'}
                      </Button>
                    ) : (
                      <LockedButton
                        label="Chạy nhập lô INT-03"
                        reason="Chỉ Điều phối, Tuyển dụng, IT Admin hoặc ACT-12 được nhập lô."
                      />
                    )}
                  </CardBody>
                </Card>

                <div className="lg:col-span-7 space-y-4">
                  <DataTable
                    columns={batchColumns}
                    data={integrationBatches}
                    rowKey={(b) => b.batchId}
                    selectedKey={activeBatch?.batchId}
                    onSelectRow={(b) => setSelectedBatchId(b.batchId)}
                    sourceFooter="Bảng integration_batches — Đảm bảo tổng = thành công + lỗi"
                  />

                  {activeBatch && (
                    <Card>
                      <CardHeader
                        title={`Chi tiết dòng lô ${activeBatch.batchId}`}
                        subtitle={`Tổng ${activeBatch.totalRecords} · Thành công ${activeBatch.successRecords} · Lỗi ${activeBatch.failedRecords}`}
                        right={
                          activeBatch.failedRecords > 0 && canIngest ? (
                            <Button
                              size="sm"
                              variant="secondary"
                              icon={<RotateCcw className="w-3.5 h-3.5" />}
                              onClick={() => handleRetryFailedBatch(activeBatch)}
                              disabled={submitting}
                            >
                              Thử lại dòng lỗi (Retry an toàn)
                            </Button>
                          ) : undefined
                        }
                      />
                      <CardBody className="p-0">
                        <DataTable
                          columns={batchLineColumns}
                          data={activeBatchLines}
                          rowKey={(l) => l.batchLineId}
                          sourceFooter="Bảng integration_batch_lines"
                        />
                      </CardBody>
                    </Card>
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === 'events' && (
            <div className="space-y-5">
              <Card>
                <CardHeader
                  title="Kiểm thử Event Inbox Idempotency & Conflict (INT-05)"
                  subtitle="Trùng event_id + cùng payload_hash -> Bỏ qua an toàn (replayed=true); khác payload_hash -> CONFLICT & đẩy Hàng chờ ngoại lệ"
                  right={<Radio className="w-4 h-4 text-[#1D5CE5]" />}
                />
                <CardBody>
                  <form onSubmit={handleIngestEvent} className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                      <TextInput
                        label="Hệ thống nguồn"
                        value={evtSource}
                        onChange={(e) => setEvtSource(e.target.value)}
                      />
                      <TextInput
                        label="Mã sự kiện (event_id)"
                        value={evtId}
                        onChange={(e) => setEvtId(e.target.value)}
                      />
                      <TextInput
                        label="Loại sự kiện"
                        value={evtType}
                        onChange={(e) => setEvtType(e.target.value)}
                      />
                      <TextInput
                        label="Payload Hash"
                        value={evtHash}
                        onChange={(e) => setEvtHash(e.target.value)}
                      />
                    </div>
                    <TextInput
                      label="Payload JSON"
                      value={evtPayloadText}
                      onChange={(e) => setEvtPayloadText(e.target.value)}
                      className="font-mono text-xs"
                    />
                    {canIngest ? (
                      <Button type="submit" disabled={submitting}>
                        {submitting ? 'Đang gửi...' : 'Gửi sự kiện vào Event Inbox (INT-05)'}
                      </Button>
                    ) : (
                      <LockedButton
                        label="Gửi sự kiện Event Inbox"
                        reason="Không có quyền nạp sự kiện INT-05."
                      />
                    )}
                  </form>
                </CardBody>
              </Card>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
                <DataTable
                  columns={inboxColumns}
                  data={eventInbox}
                  rowKey={(e) => e.inboxId}
                  sourceFooter="event_inbox (INT-05) — Chống trùng & Phát hiện xung đột hash"
                />
                <DataTable
                  columns={outboxColumns}
                  data={eventOutbox}
                  rowKey={(e) => e.outboxId}
                  sourceFooter="event_outbox (INT-04 / INT-01 / I18 Backup Purge)"
                />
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
                  sourceFooter="Tự động gom lỗi từ nhập danh sách, đồng bộ Workspace, Event conflict và đối chiếu K03."
                />
              </div>

              <div className="lg:col-span-5">
                {selectedEx && (
                  <Card>
                    <CardHeader
                      title={`Chi tiết lỗi — ${selectedEx.exceptionId}`}
                      subtitle={`Nguồn: ${selectedEx.source} · Hồ sơ ${selectedEx.objectId}`}
                      right={<L3StatusPill status={selectedEx.status} />}
                    />
                    <CardBody className="space-y-4">
                      <Callout
                        tone={selectedEx.severity === 'HIGH' ? 'danger' : 'warning'}
                        title={`Mức độ ưu tiên: ${selectedEx.severity}`}
                      >
                        {selectedEx.message}
                      </Callout>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <ReadOnlyField label="Mã hồ sơ" value={selectedEx.objectId} mono />
                        <ReadOnlyField
                          label="Thời điểm phát sinh"
                          value={formatVnDateTime(selectedEx.createdAt)}
                          mono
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
                            label="Ghi chú xử lý ngoại lệ"
                            value={resolutionNote}
                            onChange={(e) => setResolutionNote(e.target.value)}
                          />
                          <Button
                            className="w-full"
                            icon={<CheckCircle2 className="w-4 h-4" />}
                            onClick={() => handleResolveException(selectedEx.exceptionId)}
                            disabled={submitting}
                          >
                            {submitting ? 'Đang đóng...' : 'Đánh dấu đã xử lý (RESOLVED)'}
                          </Button>
                        </div>
                      ) : (
                        <LockedButton
                          label="Đánh dấu đã xử lý"
                          reason="Tài khoản này không có quyền xử lý ngoại lệ."
                        />
                      )}
                    </CardBody>
                  </Card>
                )}
              </div>
            </div>
          )}

          {tab === 'scheduler_migration' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
                <Card>
                  <CardHeader
                    title="Quét hạn SLA & Chứng từ tự động (UC-31 / ACT-15)"
                    subtitle="Đánh dấu chứng cứ/tài sản hết hạn và sinh thông báo leo thang (không chứa PII)"
                    right={<Bell className="w-4 h-4 text-[#1D5CE5]" />}
                  />
                  <CardBody className="space-y-3">
                    <TextInput
                      label="Ngày quét giả lập (as_of_date)"
                      type="date"
                      value={scanDate}
                      onChange={(e) => setScanDate(e.target.value)}
                    />
                    {canSyncWorkspace ? (
                      <Button className="w-full" onClick={handleRunScheduler} disabled={submitting}>
                        {submitting ? 'Đang quét...' : 'Chạy tác vụ quét hạn Scheduler (UC-31)'}
                      </Button>
                    ) : (
                      <LockedButton
                        label="Chạy tác vụ quét hạn"
                        reason="Chỉ IT Admin (ACT-14), ACT-03 hoặc ACT-12 được chạy quét hạn."
                      />
                    )}
                  </CardBody>
                </Card>

                <Card>
                  <CardHeader
                    title="Cổng kiểm soát Chuyển dữ liệu thật (UC-32)"
                    subtitle="Chặn chuyển dữ liệu thật khi Pháp chế (ACT-11) chưa bật phê duyệt I18"
                    right={
                      <StatusPill
                        label={i18LegalApproved ? 'I18 ĐÃ DUYỆT' : 'I18 CHƯA DUYỆT'}
                        tone={i18LegalApproved ? 'success' : 'danger'}
                      />
                    }
                  />
                  <CardBody className="space-y-3">
                    <div className="flex items-center justify-between rounded-lg border border-[#E4EAF2] bg-[#F8FAFC] p-3 text-xs">
                      <span>Trạng thái phê duyệt I18 của Pháp chế (ACT-11)</span>
                      {!currentRole.readOnly && (
                        <Button size="sm" variant="secondary" onClick={handleToggleI18} disabled={submitting}>
                          {i18LegalApproved ? 'Thu hồi duyệt I18' : 'Bật phê duyệt I18'}
                        </Button>
                      )}
                    </div>
                    <TextInput
                      label="Mã lô chuyển dữ liệu (batch_id)"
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
                          1. Kiểm tra cổng (CHECK)
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => handleMigrationAction('RUN_TRIAL')}
                          disabled={submitting}
                        >
                          2. Chạy thử (TRIAL)
                        </Button>
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => handleMigrationAction('EXECUTE')}
                          disabled={submitting}
                        >
                          3. Chuyển thật (EXECUTE)
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => handleMigrationAction('ROLLBACK')}
                          disabled={submitting}
                        >
                          4. Quay lui (ROLLBACK)
                        </Button>
                      </div>
                    ) : (
                      <LockedButton
                        label="Thao tác cổng chuyển dữ liệu"
                        reason="Chỉ IT Admin, Pháp chế, ACT-03 hoặc ACT-12 được thao tác cổng UC-32."
                      />
                    )}
                  </CardBody>
                </Card>
              </div>

              <DataTable
                columns={notifColumns}
                data={notifications}
                rowKey={(n) => n.notificationId}
                sourceFooter="Bảng notifications — Thông báo SLA & Cảnh báo không chứa PII"
              />
            </div>
          )}
        </CardBody>
      </Card>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default IntegrationsPage;
