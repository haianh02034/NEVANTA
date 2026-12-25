import React, { useMemo, useState } from 'react';
import {
  Lock,
  Plus,
  GitBranch,
  Eye,
  ShieldCheck,
  FileSearch,
  ChevronDown,
} from 'lucide-react';
import { useNevantaStore } from '../../../store/useNevantaStore';
import { PageHeader } from '../../../components/layout';
import { resolveUserName } from '../../../utils/displayNames';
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
} from '../../../components/ui';
import type { PeriodSnapshot, SnapshotType } from '../../../types/domain';

const TRACK_LABELS: Record<SnapshotType, string> = {
  QUARTERLY_KPI: 'Chốt chỉ số theo quý',
  CUSTOMER_BILLING: 'Đối soát khách hàng',
  COMMERCIAL: 'Tài chính thương mại',
};

const SNAPSHOT_STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Bản nháp',
  PENDING_LOCK: 'Chờ khóa sổ',
  LOCKED: 'Đã chốt sổ',
  SUPERSEDED: 'Đã thay thế',
};

const formatSnapshotName = (s: PeriodSnapshot) => {
  const base =
    s.snapshotType === 'QUARTERLY_KPI'
      ? 'Bản chốt chỉ số'
      : s.snapshotType === 'CUSTOMER_BILLING'
      ? 'Bản chốt khách hàng'
      : 'Bản chốt tài chính';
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
    snapshotAdjustments,
    customers,
    evidences,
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
  const [periodCode, setPeriodCode] = useState('');
  const [asOfDate, setAsOfDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [draftCustomerId, setDraftCustomerId] = useState('');

  // Adjustment Snapshot Modal (for LOCKED records)
  const [adjOpen, setAdjOpen] = useState(false);
  const [adjMetricCode, setAdjMetricCode] = useState('');
  const [adjReason, setAdjReason] = useState('');
  const [adjValueLabel, setAdjValueLabel] = useState('');
  const [adjNumericValue, setAdjNumericValue] = useState('0');

  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const trackSnapshots = useMemo(
    () => snapshots.filter((s) => s.snapshotType === track),
    [snapshots, track]
  );

  const selected =
    trackSnapshots.find((s) => s.snapshotId === selectedId) ?? trackSnapshots[0] ?? null;

  const selectedAdjustments = useMemo(
    () =>
      selected
        ? snapshotAdjustments.filter((sa) => sa.snapshotId === selected.snapshotId)
        : [],
    [snapshotAdjustments, selected]
  );

  const canCreateDraft =
    !currentRole.readOnly &&
    ['ACT-10', 'ACT-03', 'ACT-17', 'ACT-01', 'ACT-12'].includes(currentRole.roleId);
  const isAct12 = !currentRole.readOnly && currentRole.roleId === 'ACT-12';
  const isAuditor = currentRole.roleId === 'ACT-13';

  const handleCreateDraft = async () => {
    if (!periodCode.trim() || !asOfDate) {
      setToast({ ok: false, text: 'Vui lòng nhập đầy đủ kỳ chốt sổ và ngày chốt số liệu.' });
      return;
    }
    setSubmitting(true);
    try {
      const res = await createPeriodSnapshot(
        periodCode.trim(),
        asOfDate,
        track,
        draftCustomerId || undefined
      );
      setToast({ ok: res.ok, text: res.message });
      if (res.ok && res.data) {
        setSelectedId(res.data.snapshotId);
        setDraftOpen(false);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleLock = async (snapshotId: string) => {
    setSubmitting(true);
    try {
      const res = await lockPeriodSnapshot(snapshotId);
      setToast({ ok: res.ok, text: res.message });
    } finally {
      setSubmitting(false);
    }
  };

  const openAdjustmentModal = (snap: PeriodSnapshot) => {
    const firstLine = snap.lines[0];
    setAdjMetricCode(firstLine?.metricCode ?? '');
    setAdjValueLabel(firstLine?.valueLabel ?? '');
    setAdjNumericValue(String(firstLine?.numericValue ?? 0));
    setAdjReason('');
    setAdjOpen(true);
  };

  const handleCreateAdjustment = async () => {
    if (!selected) return;
    if (!adjReason.trim()) {
      setToast({ ok: false, text: 'Vui lòng nhập lý do điều chỉnh sau chốt sổ.' });
      return;
    }
    setSubmitting(true);
    try {
      const res = await createSnapshotAdjustment(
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
    } finally {
      setSubmitting(false);
    }
  };

  const getCustomerName = (cid?: string) => {
    if (!cid) return 'Toàn hệ thống';
    return customers.find((c) => c.customerId === cid)?.name ?? cid;
  };

  const columns: DataTableColumn<PeriodSnapshot>[] = [
    {
      key: 'id',
      header: 'Bản chốt sổ',
      render: (s) => (
        <div>
          <p className="font-semibold text-[#0F172A]">{formatSnapshotName(s)}</p>
          <p className="text-xs text-[#64748B] tabular-nums">
            Chốt đến {formatVnDate(s.asOfDate)} · {getCustomerName(s.customerId)}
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
          <StatusPill label="Bản gốc" tone="info" />
        ),
    },
    {
      key: 'lines',
      header: 'Chỉ tiêu',
      align: 'center',
      render: (s) => <span className="font-semibold tabular-nums">{s.lines.length}</span>,
    },
    {
      key: 'status',
      header: 'Trạng thái',
      render: (s) => <L3StatusPill status={s.snapshotStatus} />,
    },
  ];

  // 5-step verification chain for auditors & transparency
  const auditTraceSteps: StepItem[] = useMemo(() => {
    if (!selected) return [];
    const sourceIds = new Set(selected.lines.flatMap((l) => l.sourceIds));
    const relatedEvidences = evidences.filter(
      (ev) =>
        (ev.objectRefId ? sourceIds.has(ev.objectRefId) : false) ||
        sourceIds.has(ev.evidenceId)
    );
    const relatedEvidenceIds = new Set(relatedEvidences.map((ev) => ev.evidenceId));
    const relatedWorkspaceDocIds = new Set(
      relatedEvidences
        .map((ev) => ev.workspaceDocumentId)
        .filter((id): id is string => Boolean(id))
    );
    const relatedDocs = workspaceDocs.filter(
      (doc) =>
        doc.objectId === selected.snapshotId ||
        (selected.parentSnapshotId ? doc.objectId === selected.parentSnapshotId : false) ||
        sourceIds.has(doc.objectId) ||
        relatedEvidenceIds.has(doc.objectId) ||
        relatedWorkspaceDocIds.has(doc.workspaceDocumentId)
    );
    const relatedAudit =
      auditLogs.find((a) => a.objectId === selected.snapshotId) ??
      (selected.parentSnapshotId
        ? auditLogs.find((a) => a.objectId === selected.parentSnapshotId)
        : undefined);
    const totalSources = selected.lines.reduce((sum, l) => sum + l.sourceIds.length, 0);
    return [
      {
        id: 'snap',
        title: `1. ${formatSnapshotName(selected)}`,
        subtitle: `Kỳ ${selected.periodCode} · Số liệu đã được niêm phong chống sửa đổi.`,
        timestamp: formatVnDate(selected.lockedAt?.slice(0, 10) ?? selected.asOfDate),
        state: 'done',
      },
      {
        id: 'decision',
        title: `2. Phê duyệt chốt sổ (${selected.lockedBy ? resolveUserName(selected.lockedBy) : 'Chờ Trưởng dự án duyệt'})`,
        subtitle: selected.parentSnapshotId
          ? `Bản điều chỉnh sau chốt sổ: ${selected.adjustmentReason}`
          : `Người lập: ${resolveUserName(selected.requestedBy)}`,
        state: selected.snapshotStatus === 'LOCKED' ? 'done' : 'current',
      },
      {
        id: 'rules',
        title: '3. Số liệu & chứng từ nguồn',
        subtitle: `Tổng hợp từ ${selected.lines.length} chỉ tiêu và ${totalSources} hồ sơ nguồn liên quan.`,
        state: 'done',
      },
      {
        id: 'workspace',
        title: '4. Tài liệu lưu trên Google Drive',
        subtitle:
          relatedDocs.length > 0
            ? `${relatedDocs[0].title}${relatedDocs.length > 1 ? ` (+${relatedDocs.length - 1} tệp)` : ''}`
            : 'Chưa có tài liệu Drive đính kèm trực tiếp cho kỳ này',
        state: relatedDocs.length > 0 ? 'done' : 'pending',
      },
      {
        id: 'audit',
        title: '5. Nhật ký hoạt động hệ thống',
        subtitle: relatedAudit
          ? `Đã ghi nhận bản ghi #${relatedAudit.seq} trong nhật ký hoạt động`
          : 'Chưa có bản ghi nhật ký khóa sổ',
        state: relatedAudit ? 'done' : 'pending',
      },
    ];
  }, [selected, evidences, auditLogs, workspaceDocs]);

  const isSameMakerForLock =
    Boolean(selected) &&
    selected?.requestedBy === currentRole.userId &&
    selected?.snapshotStatus === 'DRAFT';

  return (
    <div className="space-y-5">
      <PageHeader
        title="Chốt sổ định kỳ"
        subtitle="Chốt số liệu cuối kỳ theo quý và đối soát khách hàng. Bản đã chốt không thể sửa trực tiếp mà sẽ tạo bản điều chỉnh riêng."
        actions={
          canCreateDraft ? (
            <Button
              size="sm"
              icon={<Plus className="w-4 h-4" />}
              onClick={() => setDraftOpen(true)}
              disabled={submitting}
            >
              Lập bản chốt nháp
            </Button>
          ) : (
            <StatusPill
              label={isAuditor ? 'Chế độ chỉ xem' : 'Không có quyền lập chốt sổ'}
              tone="info"
            />
          )
        }
      />

      {isAuditor && (
        <Callout tone="info" title="Chế độ chỉ xem (Kiểm tra độc lập)">
          <span className="inline-flex items-center gap-1.5">
            <Eye className="w-4 h-4 shrink-0" />
            Bạn có thể xem toàn bộ số liệu chốt kỳ, chứng từ nguồn và chuỗi đối soát 5 bước. Mọi thao tác chỉnh sửa đều được khóa an toàn.
          </span>
        </Callout>
      )}

      <Card>
        <div className="px-5 pt-3">
          <UnderlineTabs
            tabs={[
              {
                id: 'QUARTERLY_KPI',
                label: 'Chỉ số theo quý',
                count: snapshots.filter((s) => s.snapshotType === 'QUARTERLY_KPI').length,
              },
              {
                id: 'CUSTOMER_BILLING',
                label: 'Đối soát khách hàng',
                count: snapshots.filter((s) => s.snapshotType === 'CUSTOMER_BILLING').length,
              },
              {
                id: 'COMMERCIAL',
                label: 'Tài chính thương mại',
                count: snapshots.filter((s) => s.snapshotType === 'COMMERCIAL').length,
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
                sourceFooter="Bản đã chốt sổ được lưu cố định; nếu cần sửa số liệu, hãy lập bản điều chỉnh mới."
              />
            </div>

            <div className="lg:col-span-5 space-y-4">
              {selected && (
                <>
                  <Card>
                    <CardHeader
                      title={formatSnapshotName(selected)}
                      subtitle={`Kỳ ${selected.periodCode} · Chốt đến ${formatVnDate(selected.asOfDate)}`}
                      right={<L3StatusPill status={selected.snapshotStatus} />}
                    />
                    <CardBody className="space-y-4">
                      <HighlightMetricBar
                        label={TRACK_LABELS[selected.snapshotType]}
                        sublabel={`Phạm vi: ${getCustomerName(selected.customerId)}`}
                        value={SNAPSHOT_STATUS_LABELS[selected.snapshotStatus] ?? selected.snapshotStatus}
                      />

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <ReadOnlyField
                          label="Người lập"
                          value={resolveUserName(selected.requestedBy)}
                        />
                        <ReadOnlyField
                          label="Người chốt sổ"
                          value={
                            selected.lockedBy
                              ? resolveUserName(selected.lockedBy)
                              : 'Chưa chốt (Bản nháp)'
                          }
                        />
                      </div>

                      {selected.adjustmentReason && (
                        <Callout tone="warning" title="Lý do điều chỉnh sau chốt sổ">
                          {selected.adjustmentReason}
                        </Callout>
                      )}

                      <div className="space-y-2">
                        <p className="text-xs font-semibold text-[#475569] uppercase tracking-wide">
                          Chi tiết chỉ tiêu
                        </p>
                        <div className="rounded-lg border border-[#E4EAF2] divide-y divide-[#E4EAF2]">
                          {selected.lines.map((line) => (
                            <div key={line.lineId} className="p-3 flex items-center justify-between gap-3">
                              <div className="min-w-0">
                                <p className="text-[13px] font-semibold text-[#0F172A]">
                                  {line.dimension}
                                </p>
                                <p className="text-xs text-[#64748B]">
                                  Tổng hợp từ {line.sourceIds.length} hồ sơ nguồn
                                </p>
                              </div>
                              <span className="text-[13px] font-bold text-[#1D5CE5] tabular-nums shrink-0">
                                {line.valueLabel}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {selectedAdjustments.length > 0 && (
                        <div className="space-y-1.5">
                          <p className="text-xs font-semibold text-[#475569]">Lịch sử điều chỉnh</p>
                          {selectedAdjustments.map((sa) => (
                            <div
                              key={sa.snapshotAdjustmentId}
                              className="rounded-lg border border-[#F4D58D] bg-[#FEF6E4]/40 px-3 py-2 text-xs"
                            >
                              {sa.adjustmentReason} (Giá trị mới: {sa.adjustmentAmount})
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="pt-2 border-t border-[#E4EAF2] space-y-2">
                        {selected.snapshotStatus === 'DRAFT' ? (
                          isAct12 ? (
                            isSameMakerForLock ? (
                              <LockedButton
                                label="Không thể tự chốt bản do mình lập"
                                reason="Cần người khác lập bản nháp để Trưởng dự án kiểm tra chéo và chốt sổ."
                              />
                            ) : (
                              <Button
                                className="w-full"
                                icon={<Lock className="w-4 h-4" />}
                                onClick={() => handleLock(selected.snapshotId)}
                                disabled={submitting}
                              >
                                {submitting ? 'Đang chốt sổ...' : 'Xác nhận chốt sổ kỳ này'}
                              </Button>
                            )
                          ) : (
                            <LockedButton
                              label="Xác nhận chốt sổ"
                              reason={
                                currentRole.readOnly
                                  ? 'Tài khoản này chỉ có quyền xem.'
                                  : 'Chỉ Trưởng dự án được xác nhận chốt sổ chính thức.'
                              }
                            />
                          )
                        ) : isAct12 ? (
                          <Button
                            variant="secondary"
                            className="w-full"
                            icon={<GitBranch className="w-4 h-4" />}
                            onClick={() => openAdjustmentModal(selected)}
                            disabled={submitting}
                          >
                            Lập bản điều chỉnh mới
                          </Button>
                        ) : (
                          <LockedButton
                            label="Lập bản điều chỉnh mới"
                            reason={
                              currentRole.readOnly
                                ? 'Tài khoản này chỉ có quyền xem và tra cứu chuỗi đối soát bên dưới.'
                                : 'Bản đã chốt sổ không thể sửa — chỉ Trưởng dự án được lập bản điều chỉnh mới.'
                            }
                          />
                        )}
                      </div>
                    </CardBody>
                  </Card>

                  {/* 5-step Verification Chain (open by default for Auditor, collapsible for others) */}
                  <Card>
                    <details open={isAuditor} className="group">
                      <summary className="px-5 py-3.5 cursor-pointer list-none flex items-center justify-between gap-2 select-none">
                        <div className="flex items-center gap-2">
                          <FileSearch className="w-4 h-4 text-[#1D5CE5]" />
                          <div>
                            <p className="text-sm font-semibold text-[#0F172A]">
                              Chuỗi đối soát &amp; truy vết 5 bước
                            </p>
                            <p className="text-xs text-[#64748B]">
                              Xem nguồn gốc số liệu, tài liệu Drive và nhật ký phê duyệt
                            </p>
                          </div>
                        </div>
                        <ChevronDown className="w-4 h-4 text-[#64748B] transition-transform group-open:rotate-180" />
                      </summary>
                      <div className="px-5 pb-4 pt-2 border-t border-[#E4EAF2]">
                        <VerticalStepper steps={auditTraceSteps} />
                        <div className="mt-4 pt-3 border-t border-[#E4EAF2] flex items-center justify-between text-xs text-[#15803D] font-medium">
                          <span className="inline-flex items-center gap-1.5">
                            <ShieldCheck className="w-4 h-4" />
                            Hồ sơ đối soát đầy đủ, sẵn sàng kiểm tra
                          </span>
                          <span className="text-[11px] text-[#94A3B8] font-mono">
                            {selected.snapshotId}
                          </span>
                        </div>
                      </div>
                    </details>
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
        subtitle="Tạo bản nháp để Trưởng dự án kiểm tra và xác nhận chốt sổ."
        footer={
          <>
            <Button variant="secondary" onClick={() => setDraftOpen(false)}>
              Hủy
            </Button>
            <Button onClick={handleCreateDraft} disabled={submitting}>
              {submitting ? 'Đang tạo...' : 'Tạo bản chốt nháp'}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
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
          <SelectInput
            label="Khách hàng (tùy chọn)"
            value={draftCustomerId}
            onChange={(e) => setDraftCustomerId(e.target.value)}
            options={[
              { value: '', label: 'Toàn hệ thống (Tất cả khách hàng)' },
              ...customers.map((c) => ({ value: c.customerId, label: c.name })),
            ]}
          />
        </div>
      </Modal>

      {/* Adjustment Snapshot Modal */}
      <Modal
        open={adjOpen}
        onClose={() => setAdjOpen(false)}
        title="Lập bản điều chỉnh sau chốt sổ"
        subtitle="Bản chốt gốc được giữ nguyên; hệ thống sẽ lưu bản điều chỉnh mới kèm lý do."
        footer={
          <>
            <Button variant="secondary" onClick={() => setAdjOpen(false)}>
              Hủy
            </Button>
            <Button onClick={handleCreateAdjustment} disabled={submitting}>
              {submitting ? 'Đang lưu...' : 'Tạo bản điều chỉnh'}
            </Button>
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
              label="Lý do điều chỉnh (bắt buộc)"
              required
              value={adjReason}
              onChange={(e) => setAdjReason(e.target.value)}
              placeholder="Ví dụ: Cập nhật bổ sung xác nhận đi làm sau khi đối chiếu..."
            />
          </div>
        )}
      </Modal>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default PeriodLockPage;
