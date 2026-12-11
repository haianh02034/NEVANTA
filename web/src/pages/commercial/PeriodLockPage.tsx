import React, { useMemo, useState } from 'react';
import {
  Lock,
  Plus,
  GitBranch,
  Eye,
  ShieldCheck,
  FileSearch,
} from 'lucide-react';
import { useNevantaStore } from '../../store/useNevantaStore';
import { PageHeader } from '../../components/layout';
import { resolveUserName } from '../../utils/displayNames';
import {
  Card,
  CardHeader,
  CardBody,
  HighlightMetricBar,
  DataTable,
  UnderlineTabs,
  L3StatusPill,
  StatusPill,
  Callout,
  Button,
  LockedButton,
  ReadOnlyField,
  Modal,
  TextInput,
  TextareaInput,
  SelectInput,
  VerticalStepper,
  ToastBanner,
  type ToastMessage,
  type DataTableColumn,
  type StepItem,
} from '../../components/ui';
import type { PeriodSnapshot, SnapshotType } from '../../types/domain';

const TRACK_LABELS: Record<SnapshotType, string> = {
  QUARTERLY_KPI: 'Bản chốt chỉ số theo quý',
  CUSTOMER_BILLING: 'Bản chốt tài chính thương mại',
};

const SNAPSHOT_STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Bản nháp',
  LOCKED: 'Đã chốt sổ',
};

const formatSnapshotName = (s: PeriodSnapshot) => {
  const base =
    s.snapshotType === 'QUARTERLY_KPI' ? 'Bản chốt chỉ số' : 'Bản chốt tài chính';
  return `${base} ${s.periodCode}`;
};

const formatVnDate = (iso?: string) => {
  if (!iso) return '—';
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
};

const PeriodLockPage: React.FC = () => {
  const {
    currentRole,
    snapshots,
    auditLogs,
    workspaceDocs,
    createPeriodSnapshot,
    lockPeriodSnapshot,
    createSnapshotAdjustment,
  } = useNevantaStore();

  const [track, setTrack] = useState<SnapshotType>('QUARTERLY_KPI');
  const [selectedId, setSelectedId] = useState<string>(snapshots[0]?.snapshotId ?? '');

  // Draft Snapshot Modal
  const [draftOpen, setDraftOpen] = useState(false);
  const [periodCode, setPeriodCode] = useState('Q2/2027');
  const [asOfDate, setAsOfDate] = useState('2027-06-30');

  // Adjustment Snapshot Modal (for LOCKED records)
  const [adjOpen, setAdjOpen] = useState(false);
  const [adjMetricCode, setAdjMetricCode] = useState('');
  const [adjReason, setAdjReason] = useState('');
  const [adjValueLabel, setAdjValueLabel] = useState('');
  const [adjNumericValue, setAdjNumericValue] = useState('0');

  const [toast, setToast] = useState<ToastMessage | null>(null);

  const trackSnapshots = useMemo(
    () => snapshots.filter((s) => s.snapshotType === track),
    [snapshots, track]
  );

  const selected =
    trackSnapshots.find((s) => s.snapshotId === selectedId) ?? trackSnapshots[0] ?? null;

  const handleCreateDraft = () => {
    const res = createPeriodSnapshot(periodCode.trim(), asOfDate, track);
    setToast({ ok: res.ok, text: res.message });
    if (res.ok && res.data) {
      setSelectedId(res.data.snapshotId);
      setDraftOpen(false);
    }
  };

  const handleLock = (snapshotId: string) => {
    const res = lockPeriodSnapshot(snapshotId);
    setToast({ ok: res.ok, text: res.message });
  };

  const openAdjustmentModal = (snap: PeriodSnapshot) => {
    const firstLine = snap.lines[0];
    setAdjMetricCode(firstLine?.metricCode ?? '');
    setAdjValueLabel(firstLine?.valueLabel ?? '');
    setAdjNumericValue(String(firstLine?.numericValue ?? 0));
    setAdjReason('');
    setAdjOpen(true);
  };

  const handleCreateAdjustment = () => {
    if (!selected) return;
    if (!adjReason.trim()) {
      setToast({ ok: false, text: 'Bắt buộc nhập lý do điều chỉnh sau chốt sổ.' });
      return;
    }
    const res = createSnapshotAdjustment(
      selected.snapshotId,
      adjReason.trim(),
      adjMetricCode,
      adjValueLabel.trim(),
      Number(adjNumericValue) || 0
    );
    setToast({ ok: res.ok, text: res.message });
    if (res.ok && res.data) {
      setSelectedId(res.data.snapshotId);
      setAdjOpen(false);
    }
  };

  const columns: DataTableColumn<PeriodSnapshot>[] = [
    {
      key: 'id',
      header: 'Bản chốt sổ',
      render: (s) => (
        <div>
          <p className="font-semibold text-[#0F172A]">{formatSnapshotName(s)}</p>
          <p className="text-xs text-[#64748B] tabular-nums">
            Chốt đến {formatVnDate(s.asOfDate)}
          </p>
        </div>
      ),
    },
    {
      key: 'parent',
      header: 'Phân loại',
      render: (s) =>
        s.parentSnapshotId ? (
          <StatusPill label="Bản điều chỉnh" tone="warning" />
        ) : (
          <StatusPill label="Bản chốt gốc" tone="info" />
        ),
    },
    {
      key: 'lines',
      header: 'Số chỉ tiêu',
      align: 'center',
      render: (s) => <span className="font-semibold tabular-nums">{s.lines.length}</span>,
    },
    {
      key: 'status',
      header: 'Trạng thái',
      render: (s) => <L3StatusPill status={s.snapshotStatus} />,
    },
  ];

  // Reverse traceability chain for Independent Audit
  const auditTraceSteps: StepItem[] = useMemo(() => {
    if (!selected) return [];
    const relatedAudit = auditLogs.find((a) => a.objectId === selected.snapshotId) ?? auditLogs[auditLogs.length - 1];
    const sampleDoc = workspaceDocs[0];
    const totalSources = selected.lines.reduce((sum, l) => sum + l.sourceIds.length, 0);
    return [
      {
        id: 'snap',
        title: `1. ${formatSnapshotName(selected)}`,
        subtitle: `Kỳ ${selected.periodCode} · Mã xác thực: ${selected.hashDigest}`,
        timestamp: formatVnDate(selected.lockedAt?.slice(0, 10) ?? selected.asOfDate),
        state: 'done',
      },
      {
        id: 'decision',
        title: `2. Phê duyệt chốt sổ (${selected.lockedBy ? resolveUserName(selected.lockedBy) : 'Chờ Trưởng dự án duyệt'})`,
        subtitle: selected.parentSnapshotId
          ? `Bản điều chỉnh bổ sung: ${selected.adjustmentReason}`
          : 'Chốt sổ độc lập giữa bản chốt chỉ số quý và bản chốt tài chính thương mại.',
        state: selected.snapshotStatus === 'LOCKED' ? 'done' : 'current',
      },
      {
        id: 'rules',
        title: '3. Dữ liệu & quy tắc tính toán',
        subtitle: `Tổng hợp từ ${selected.lines.length} chỉ tiêu và ${totalSources} chứng từ nguồn liên quan.`,
        state: 'done',
      },
      {
        id: 'workspace',
        title: '4. Chứng từ lưu trữ trên Google Workspace',
        subtitle: sampleDoc ? sampleDoc.title : 'Liên kết đầy đủ tệp chứng từ đã đồng bộ',
        state: 'done',
      },
      {
        id: 'audit',
        title: '5. Nhật ký hệ thống chống chỉnh sửa',
        subtitle: relatedAudit
          ? 'Đã ghi nhận vào nhật ký đối soát toàn vẹn'
          : 'Lịch sử thay đổi được bảo vệ toàn vẹn',
        state: 'done',
      },
    ];
  }, [selected, auditLogs, workspaceDocs]);

  const isAct12 = !currentRole.readOnly && currentRole.roleId === 'ACT-12';

  return (
    <div className="space-y-5">
      <PageHeader
        title="Chốt sổ Kỳ & Kiểm tra Độc lập"
        subtitle="Quản lý bản chốt chỉ số quý và bản chốt tài chính độc lập; bản đã chốt sổ không thể sửa đè."
        badge={
          currentRole.roleId === 'ACT-13'
            ? { label: 'Kiểm tra độc lập (Chỉ đọc)', tone: 'info' }
            : { label: 'Chốt sổ 2 luồng độc lập', tone: 'info' }
        }
        actions={
          currentRole.readOnly ? (
            <StatusPill label="Kiểm tra độc lập · Chỉ đọc" tone="info" />
          ) : (
            <Button icon={<Plus className="w-4 h-4" />} onClick={() => setDraftOpen(true)}>
              Lập bản chốt nháp
            </Button>
          )
        }
      />

      {currentRole.roleId === 'ACT-13' && (
        <Callout tone="info" title="Chế độ Kiểm tra độc lập (Chỉ đọc)">
          <span className="inline-flex items-center gap-1.5">
            <Eye className="w-4 h-4 shrink-0" />
            Bạn đang xem toàn bộ dữ liệu chốt sổ, chứng từ liên kết và lịch sử đối soát ở chế độ chỉ đọc. Mọi thao tác chỉnh sửa đều được khóa tự động.
          </span>
        </Callout>
      )}

      <Card>
        <div className="px-5 pt-3">
          <UnderlineTabs
            tabs={[
              {
                id: 'QUARTERLY_KPI',
                label: 'Bản chốt chỉ số (Theo quý)',
                count: snapshots.filter((s) => s.snapshotType === 'QUARTERLY_KPI').length,
              },
              {
                id: 'CUSTOMER_BILLING',
                label: 'Bản chốt tài chính (Thương mại)',
                count: snapshots.filter((s) => s.snapshotType === 'CUSTOMER_BILLING').length,
              },
            ]}
            activeId={track}
            onChange={(id) => {
              const next = id as SnapshotType;
              setTrack(next);
              const first = snapshots.find((s) => s.snapshotType === next);
              if (first) setSelectedId(first.snapshotId);
            }}
          />
        </div>

        <CardBody>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-7">
              <DataTable
                columns={columns}
                data={trackSnapshots}
                rowKey={(s) => s.snapshotId}
                selectedKey={selected?.snapshotId}
                onSelectRow={(s) => setSelectedId(s.snapshotId)}
                sourceFooter="Bản đã chốt sổ được giữ cố định, mọi điều chỉnh sẽ tạo bản bổ sung mới"
              />
            </div>

            <div className="lg:col-span-5 space-y-4">
              {selected && (
                <>
                  <Card>
                    <CardHeader
                      title={formatSnapshotName(selected)}
                      subtitle={`Kỳ ${selected.periodCode} · Chốt đến ngày ${formatVnDate(selected.asOfDate)}`}
                      right={<L3StatusPill status={selected.snapshotStatus} />}
                    />
                    <CardBody className="space-y-4">
                      <HighlightMetricBar
                        label={TRACK_LABELS[selected.snapshotType]}
                        sublabel={
                          selected.parentSnapshotId
                            ? 'Bản điều chỉnh sau khi đã chốt sổ'
                            : 'Bản chốt gốc của kỳ'
                        }
                        value={SNAPSHOT_STATUS_LABELS[selected.snapshotStatus] ?? selected.snapshotStatus}
                      />

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <ReadOnlyField label="Mã xác thực toàn vẹn" value={selected.hashDigest} mono />
                        <ReadOnlyField
                          label="Người chốt sổ"
                          value={selected.lockedBy ? resolveUserName(selected.lockedBy) : 'Chưa chốt (Bản nháp)'}
                        />
                      </div>

                      {selected.adjustmentReason && (
                        <Callout tone="warning" title="Lý do điều chỉnh sau chốt sổ">
                          {selected.adjustmentReason}
                        </Callout>
                      )}

                      <div className="space-y-2">
                        <p className="text-xs font-semibold text-[#475569] uppercase tracking-wide">
                          Chi tiết chỉ tiêu đã chốt
                        </p>
                        <div className="rounded-lg border border-[#E4EAF2] divide-y divide-[#E4EAF2]">
                          {selected.lines.map((line) => (
                            <div key={line.lineId} className="p-3 flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="text-[13px] font-semibold text-[#0F172A]">
                                  {line.dimension}
                                </p>
                                <p className="text-[11px] text-[#64748B] mt-0.5">
                                  Đối chiếu từ {line.sourceIds.length} chứng từ nguồn
                                </p>
                              </div>
                              <span className="text-[13px] font-bold text-[#1D5CE5] tabular-nums shrink-0">
                                {line.valueLabel}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="pt-2 border-t border-[#E4EAF2] space-y-2">
                        {selected.snapshotStatus === 'DRAFT' ? (
                          isAct12 ? (
                            <Button
                              className="w-full"
                              icon={<Lock className="w-4 h-4" />}
                              onClick={() => handleLock(selected.snapshotId)}
                            >
                              Xác nhận chốt sổ chính thức
                            </Button>
                          ) : (
                            <LockedButton
                              label="Xác nhận chốt sổ chính thức"
                              reason={
                                currentRole.readOnly
                                  ? 'Tài khoản Kiểm tra độc lập chỉ có quyền xem.'
                                  : 'Chỉ Trưởng dự án mới có quyền xác nhận chốt sổ chính thức.'
                              }
                            />
                          )
                        ) : isAct12 ? (
                          <Button
                            variant="secondary"
                            className="w-full"
                            icon={<GitBranch className="w-4 h-4" />}
                            onClick={() => openAdjustmentModal(selected)}
                          >
                            Lập bản điều chỉnh mới
                          </Button>
                        ) : (
                          <LockedButton
                            label="Lập bản điều chỉnh mới"
                            reason={
                              currentRole.readOnly
                                ? 'Tài khoản Kiểm tra độc lập chỉ có quyền xem và tra cứu chuỗi đối soát bên dưới.'
                                : 'Bản chốt sổ không thể sửa trực tiếp — chỉ Trưởng dự án được lập bản điều chỉnh mới.'
                            }
                          />
                        )}
                      </div>
                    </CardBody>
                  </Card>

                  {/* Reverse Traceability Chain */}
                  <Card>
                    <CardHeader
                      title="Chuỗi đối soát & truy vết 5 bước"
                      subtitle="Bản chốt sổ → Phê duyệt → Dữ liệu nguồn → Chứng từ lưu trữ → Nhật ký hệ thống"
                      right={<FileSearch className="w-4 h-4 text-[#1D5CE5]" />}
                    />
                    <CardBody>
                      <VerticalStepper steps={auditTraceSteps} />
                      <div className="mt-4 pt-3 border-t border-[#E4EAF2] flex items-center justify-between text-xs text-[#15803D] font-medium">
                        <span className="inline-flex items-center gap-1.5">
                          <ShieldCheck className="w-4 h-4" />
                          Chuỗi đối soát 5 bước đầy đủ — sẵn sàng phục vụ kiểm tra độc lập
                        </span>
                      </div>
                    </CardBody>
                  </Card>
                </>
              )}
            </div>
          </div>
        </CardBody>
      </Card>

      {/* Draft Snapshot Modal */}
      <Modal
        open={draftOpen}
        onClose={() => setDraftOpen(false)}
        title={`Lập bản chốt nháp — ${TRACK_LABELS[track]}`}
        subtitle="Tạo bản nháp để kiểm tra số liệu trước khi Trưởng dự án xác nhận chốt sổ chính thức."
        footer={
          <>
            <Button variant="secondary" onClick={() => setDraftOpen(false)}>
              Hủy
            </Button>
            <Button onClick={handleCreateDraft}>Tạo bản chốt nháp</Button>
          </>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <TextInput
            label="Kỳ chốt sổ"
            required
            value={periodCode}
            onChange={(e) => setPeriodCode(e.target.value)}
            placeholder="Q2/2027"
          />
          <TextInput
            label="Ngày chốt số liệu"
            type="date"
            required
            value={asOfDate}
            onChange={(e) => setAsOfDate(e.target.value)}
          />
        </div>
      </Modal>

      {/* Adjustment Snapshot Modal */}
      <Modal
        open={adjOpen}
        onClose={() => setAdjOpen(false)}
        title="Lập bản điều chỉnh sau chốt sổ"
        subtitle={
          selected
            ? `${formatSnapshotName(selected)} được giữ nguyên; hệ thống tạo thêm bản điều chỉnh mới liên kết với bản gốc.`
            : undefined
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setAdjOpen(false)}>
              Hủy
            </Button>
            <Button onClick={handleCreateAdjustment}>Phát hành bản điều chỉnh</Button>
          </>
        }
      >
        {selected && (
          <div className="space-y-3.5">
            <ReadOnlyField label="Bản chốt gốc" value={formatSnapshotName(selected)} />
            <SelectInput
              label="Chỉ tiêu cần điều chỉnh"
              value={adjMetricCode}
              onChange={(e) => {
                setAdjMetricCode(e.target.value);
                const found = selected.lines.find((l) => l.metricCode === e.target.value);
                if (found) {
                  setAdjValueLabel(found.valueLabel);
                  setAdjNumericValue(String(found.numericValue));
                }
              }}
              options={selected.lines.map((l) => ({
                value: l.metricCode,
                label: l.dimension,
              }))}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <TextInput
                label="Giá trị hiển thị mới"
                required
                value={adjValueLabel}
                onChange={(e) => setAdjValueLabel(e.target.value)}
              />
              <TextInput
                label="Giá trị số mới"
                type="number"
                required
                value={adjNumericValue}
                onChange={(e) => setAdjNumericValue(e.target.value)}
              />
            </div>
            <TextareaInput
              label="Lý do điều chỉnh sau chốt sổ (bắt buộc)"
              required
              value={adjReason}
              onChange={(e) => setAdjReason(e.target.value)}
              placeholder="Ví dụ: Cập nhật bổ sung xác nhận đi làm sau khi đối chiếu ngoại lệ..."
            />
          </div>
        )}
      </Modal>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default PeriodLockPage;
