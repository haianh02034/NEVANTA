import React, { useMemo, useState } from 'react';
import {
  Cloud,
  AlertOctagon,
  AlertTriangle,
  RefreshCw,
  CheckCircle2,
  FolderSync,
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
  VerticalStepper,
  ToastBanner,
  type ToastMessage,
  type DataTableColumn,
  type StepItem,
} from '../../components/ui';
import type { ExceptionQueueItem, WorkspaceDocument } from '../../types/domain';

const formatVnDateTime = (iso?: string) => {
  if (!iso) return '—';
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}:\d{2}))?/);
  return m ? `${m[3]}/${m[2]}/${m[1]}${m[4] ? ` ${m[4]}` : ''}` : iso;
};

const formatDriveFolder = (drivePath: string): string => {
  if (drivePath.includes('/KH-01/D1/')) return 'Thư mục: VinaTech Đông HP / Hồ sơ nhận việc';
  if (drivePath.includes('/VMS/Disputes/')) return 'Thư mục: Tranh chấp nguồn';
  if (drivePath.includes('/KH-01/')) return 'Thư mục: VinaTech Đông HP / Tài liệu đối tác';
  if (drivePath.includes('/VMS/')) return 'Thư mục: Hệ thống quản lý nguồn';
  return 'Thư mục: Tài liệu đồng bộ Google Drive';
};

const formatDocCategory = (d: WorkspaceDocument): string => {
  if (d.drivePath.includes('/VMS/Disputes/') || d.objectId.startsWith('DSP-')) {
    return 'Hồ sơ tranh chấp nguồn';
  }
  if (d.drivePath.includes('/D1/') || d.objectId.startsWith('D1P-')) {
    return 'Hồ sơ nhận việc';
  }
  return 'Tài liệu đối tác';
};

const IntegrationsPage: React.FC = () => {
  const { currentRole, workspaceDocs, exceptions, hubs, isHubVisible, resolveException } =
    useNevantaStore();

  const [tab, setTab] = useState<'workspace' | 'exceptions'>('workspace');
  const [selectedDocId, setSelectedDocId] = useState<string>(
    workspaceDocs[0]?.workspaceDocumentId ?? ''
  );
  const [selectedExId, setSelectedExId] = useState<string>(exceptions[0]?.exceptionId ?? '');
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const visibleExceptions = useMemo(
    () => exceptions.filter((e) => isHubVisible(e.hubId)),
    [exceptions, isHubVisible]
  );

  const selectedDoc =
    workspaceDocs.find((d) => d.workspaceDocumentId === selectedDocId) ?? workspaceDocs[0] ?? null;
  const selectedEx =
    visibleExceptions.find((e) => e.exceptionId === selectedExId) ?? visibleExceptions[0] ?? null;

  const syncedCount = workspaceDocs.filter((d) => d.syncStatus === 'SYNCED').length;
  const lostPermCount = workspaceDocs.filter((d) => d.syncStatus === 'PERMISSION_LOST').length;
  const openExceptions = visibleExceptions.filter((e) => e.status === 'OPEN').length;

  const handleResolveException = (exceptionId: string) => {
    const res = resolveException(exceptionId);
    setToast({ ok: res.ok, text: res.message });
  };

  const docColumns: DataTableColumn<WorkspaceDocument>[] = [
    {
      key: 'doc',
      header: 'Tên tài liệu',
      render: (d) => (
        <div>
          <p className="font-semibold text-[#0F172A]">{d.title}</p>
          <p className="text-xs text-[#64748B]">{formatDocCategory(d)}</p>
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
      render: (d) => <span className="text-xs tabular-nums text-[#64748B] whitespace-nowrap">{formatVnDateTime(d.lastSyncedAt)}</span>,
    },
    {
      key: 'status',
      header: 'Trạng thái',
      render: (d) => <L3StatusPill status={d.syncStatus} />,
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
          label={e.severity === 'HIGH' ? 'Cao' : 'Trung bình'}
          tone={e.severity === 'HIGH' ? 'danger' : 'warning'}
        />
      ),
    },
    {
      key: 'status',
      header: 'Trạng thái',
      render: (e) => <L3StatusPill status={e.status} />,
    },
  ];

  const syncSteps: StepItem[] = [
    {
      id: 'int01',
      title: 'Tiếp nhận hồ sơ trực tuyến',
      subtitle: 'Hoạt động ổn định, tự động chống gửi trùng hồ sơ.',
      timestamp: 'Đang chạy',
      state: 'done',
    },
    {
      id: 'int02',
      title: 'Đồng bộ tài liệu Google Drive',
      subtitle:
        lostPermCount > 0
          ? `Có ${lostPermCount} tệp bị mất quyền xem, cần cấp lại quyền trên Drive.`
          : 'Tất cả tài liệu đã đồng bộ bình thường.',
      timestamp: '31/03 23:50',
      state: lostPermCount > 0 ? 'current' : 'done',
    },
    {
      id: 'int03',
      title: 'Nhập danh sách theo lô',
      subtitle: 'Tự động tách dòng bị lỗi sang danh sách cần xử lý, không ảnh hưởng dòng hợp lệ.',
      timestamp: 'Sẵn sàng',
      state: 'done',
    },
    {
      id: 'int04',
      title: 'Đối soát dữ liệu định kỳ',
      subtitle: 'Tự động đồng bộ và kiểm tra trùng lặp theo lịch.',
      timestamp: 'Sẵn sàng',
      state: 'done',
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Đồng bộ tài liệu & Lỗi"
        subtitle="Theo dõi kết nối tài liệu Google Drive và xử lý các lỗi phát sinh khi nhập dữ liệu."
        badge={{ label: 'Kết nối ổn định', tone: 'info' }}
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
          label="Kết nối hoạt động"
          value="5/5"
          unit="kênh"
          icon={<RefreshCw className="w-4 h-4" />}
          variant="neutral"
        />
      </div>

      <Card>
        <div className="px-5 pt-3">
          <UnderlineTabs
            tabs={[
              {
                id: 'workspace',
                label: 'Đồng bộ tài liệu',
                count: workspaceDocs.length,
              },
              {
                id: 'exceptions',
                label: 'Lỗi cần xử lý',
                count: visibleExceptions.length,
              },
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
                  sourceFooter="Hệ thống chỉ lưu đường dẫn tài liệu, không sao chép tệp gốc."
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
                          Hệ thống không thể mở tệp này. Nhờ người quản lý thư mục chia sẻ lại quyền xem trên Google Drive.
                        </Callout>
                      )}
                      <ReadOnlyField label="Thư mục Google Drive" value={formatDriveFolder(selectedDoc.drivePath)} />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <ReadOnlyField
                          label="Gắn với hồ sơ"
                          value={selectedDoc.objectId}
                          mono
                        />
                        <ReadOnlyField label="Đồng bộ gần nhất" value={formatVnDateTime(selectedDoc.lastSyncedAt)} mono />
                      </div>
                    </CardBody>
                  </Card>
                )}

                <Card>
                  <CardHeader
                    title="Tình trạng các kết nối"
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

          {tab === 'exceptions' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-7">
                <DataTable
                  columns={exColumns}
                  data={visibleExceptions}
                  rowKey={(e) => e.exceptionId}
                  selectedKey={selectedEx?.exceptionId}
                  onSelectRow={(e) => setSelectedExId(e.exceptionId)}
                  sourceFooter="Tự động gom lỗi từ nhập danh sách, đồng bộ tài liệu và đối chiếu."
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
                        title={`Mức độ ưu tiên: ${selectedEx.severity === 'HIGH' ? 'Cao' : 'Trung bình'}`}
                      >
                        {selectedEx.message}
                      </Callout>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <ReadOnlyField label="Mã hồ sơ" value={selectedEx.objectId} mono />
                        <ReadOnlyField label="Thời điểm phát sinh" value={formatVnDateTime(selectedEx.createdAt)} mono />
                      </div>

                      {selectedEx.status === 'RESOLVED' ? (
                        <StatusPill label="Đã xử lý xong" tone="success" />
                      ) : currentRole.readOnly ? (
                        <LockedButton
                          label="Đánh dấu đã xử lý"
                          reason="Tài khoản này ở chế độ Chỉ xem."
                        />
                      ) : (
                        <Button
                          className="w-full"
                          icon={<CheckCircle2 className="w-4 h-4" />}
                          onClick={() => handleResolveException(selectedEx.exceptionId)}
                        >
                          Đánh dấu đã xử lý
                        </Button>
                      )}
                    </CardBody>
                  </Card>
                )}
              </div>
            </div>
          )}
        </CardBody>
      </Card>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default IntegrationsPage;
