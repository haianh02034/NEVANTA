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
  CUSTOMER_BILLING: 'Bản chốt đối soát khách hàng',
  COMMERCIAL: 'Bản chốt tài chính thương mại',
};

const SNAPSHOT_STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Bản nháp',
  PENDING_LOCK: 'Chờ khóa kỳ',
  LOCKED: 'Đã chốt sổ (LOCKED)',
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
  const [periodCode, setPeriodCode] = useState('Q2/2027');
  const [asOfDate, setAsOfDate] = useState('2027-06-30');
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
      setToast({ ok: false, text: 'Bắt buộc nhập lý do điều chỉnh sau chốt sổ.' });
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
            {s.snapshotId} · Chốt đến {formatVnDate(s.asOfDate)} · {getCustomerName(s.customerId)}
          </p>
        </div>
      ),
    },
    {
      key: 'parent',
      header: 'Phân loại',
      render: (s) =>
        s.parentSnapshotId ? (
          <StatusPill label={`Điều chỉnh (${s.parentSnapshotId})`} tone="warning" />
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

  // Reverse traceability chain for Independent Audit (UC-29)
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
        title: `1. ${formatSnapshotName(selected)} (${selected.snapshotId})`,
        subtitle: `Kỳ ${selected.periodCode} · Checksum toàn vẹn: ${selected.hashDigest}`,
        timestamp: formatVnDate(selected.lockedAt?.slice(0, 10) ?? selected.asOfDate),
        state: 'done',
      },
      {
        id: 'decision',
        title: `2. Phê duyệt chốt sổ Maker-Checker (${selected.lockedBy ? resolveUserName(selected.lockedBy) : 'Chờ Trưởng dự án ACT-12 duyệt'})`,
        subtitle: selected.parentSnapshotId
          ? `Bản điều chỉnh từ ${selected.parentSnapshotId}: ${selected.adjustmentReason}`
          : `Người lập: ${resolveUserName(selected.requestedBy)} · Độc lập giữa KPI quý & Thương mại (A04-5).`,
        state: selected.snapshotStatus === 'LOCKED' ? 'done' : 'current',
      },
      {
        id: 'rules',
        title: `3. Dữ liệu & quy tắc (${selected.ruleVersionId ?? 'RV-V1'})`,
        subtitle: `Tổng hợp từ ${selected.lines.length} chỉ tiêu và ${totalSources} chứng từ nguồn liên quan.`,
        state: 'done',
      },
      {
        id: 'workspace',
        title: '4. Chứng từ lưu trữ trên Google Workspace',
        subtitle:
          relatedDocs.length > 0
            ? `${relatedDocs[0].workspaceDocumentId} · ${relatedDocs[0].title}${
                relatedDocs.length > 1 ? ` (+${relatedDocs.length - 1} tệp)` : ''
              }`
            : 'Không có chứng từ Workspace liên kết trực tiếp với kỳ này',
        state: relatedDocs.length > 0 ? 'done' : 'pending',
      },
      {
        id: 'audit',
        title: '5. Nhật ký hệ thống bất biến (audit_logs)',
        subtitle: relatedAudit
          ? `#${relatedAudit.seq} · ${relatedAudit.recordHash}`
          : 'Chưa có bản ghi nhật ký khóa kỳ khớp mã snapshot',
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
        title="Chốt sổ Kỳ & Kiểm tra Độc lập (UC-22, UC-29)"
        subtitle="Chốt sổ độc lập theo kỳ KPI quý và đối soát khách hàng/thương mại (A04-5). Bản đã LOCKED bất biến, mọi điều chỉnh tạo bản mới trỏ parent_snapshot_id."
        badge={
          currentRole.roleId === 'ACT-13'
            ? { label: 'Kiểm tra độc lập ACT-13 (Chỉ đọc)', tone: 'info' }
            : { label: 'Khóa kỳ Maker-Checker A04-5', tone: 'info' }
        }
        actions={
          canCreateDraft ? (
            <Button
              icon={<Plus className="w-4 h-4" />}
              onClick={() => setDraftOpen(true)}
              disabled={submitting}
            >
              Lập bản chốt nháp
            </Button>
          ) : (
            <StatusPill
              label={
                currentRole.roleId === 'ACT-13'
                  ? 'Kiểm tra độc lập · Chỉ đọc'
                  : 'Không có quyền lập chốt kỳ'
              }
              tone="info"
            />
          )
        }
      />

      {currentRole.roleId === 'ACT-13' && (
        <Callout tone="info" title="Chế độ Kiểm tra độc lập ACT-13 (UC-29 · Chỉ đọc)">
          <span className="inline-flex items-center gap-1.5">
            <Eye className="w-4 h-4 shrink-0" />
            Bạn đang truy vết toàn bộ bản chốt kỳ, checksum SHA-256, danh sách ID nguồn và chuỗi đối soát 5 bước ở chế độ chỉ đọc. Mọi thao tác ghi đều bị khóa cả ở UI lẫn PostgreSQL RLS/RPC.
          </span>
        </Callout>
      )}

      <Card>
        <div className="px-5 pt-3">
          <UnderlineTabs
            tabs={[
              {
                id: 'QUARTERLY_KPI',
                label: 'Bản chốt KPI (Theo quý)',
                count: snapshots.filter((s) => s.snapshotType === 'QUARTERLY_KPI').length,
              },
              {
                id: 'CUSTOMER_BILLING',
                label: 'Đối soát Khách hàng (CUSTOMER_BILLING)',
                count: snapshots.filter((s) => s.snapshotType === 'CUSTOMER_BILLING').length,
              },
              {
                id: 'COMMERCIAL',
                label: 'Tài chính Thương mại (COMMERCIAL)',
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
                sourceFooter="Bản LOCKED bất biến; mọi điều chỉnh sau chốt sổ tạo snapshot mới trỏ parent_snapshot_id"
              />
            </div>

            <div className="lg:col-span-5 space-y-4">
              {selected && (
                <>
                  <Card>
                    <CardHeader
                      title={formatSnapshotName(selected)}
                      subtitle={`${selected.snapshotId} · Kỳ ${selected.periodCode} · Chốt đến ${formatVnDate(selected.asOfDate)}`}
                      right={<L3StatusPill status={selected.snapshotStatus} />}
                    />
                    <CardBody className="space-y-4">
                      <HighlightMetricBar
                        label={TRACK_LABELS[selected.snapshotType]}
                        sublabel={
                          selected.parentSnapshotId
                            ? `Bản điều chỉnh từ ${selected.parentSnapshotId}`
                            : `Phạm vi: ${getCustomerName(selected.customerId)}`
                        }
                        value={SNAPSHOT_STATUS_LABELS[selected.snapshotStatus] ?? selected.snapshotStatus}
                      />

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <ReadOnlyField label="Checksum SHA-256" value={selected.hashDigest} mono />
                        <ReadOnlyField
                          label="Người chốt sổ (ACT-12)"
                          value={
                            selected.lockedBy
                              ? resolveUserName(selected.lockedBy)
                              : 'Chưa chốt (Bản nháp)'
                          }
                        />
                        <ReadOnlyField
                          label="Người lập đề nghị"
                          value={resolveUserName(selected.requestedBy)}
                        />
                        <ReadOnlyField
                          label="Phiên bản quy tắc"
                          value={selected.ruleVersionId ?? 'RV-V1'}
                          mono
                        />
                      </div>

                      {selected.adjustmentReason && (
                        <Callout tone="warning" title="Lý do điều chỉnh sau chốt sổ">
                          {selected.adjustmentReason}
                        </Callout>
                      )}

                      <div className="space-y-2">
                        <p className="text-xs font-semibold text-[#475569] uppercase tracking-wide">
                          Chi tiết chỉ tiêu &amp; Truy vết nguồn
                        </p>
                        <div className="rounded-lg border border-[#E4EAF2] divide-y divide-[#E4EAF2]">
                          {selected.lines.map((line) => (
                            <div key={line.lineId} className="p-3 space-y-1.5">
                              <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <p className="text-[13px] font-semibold text-[#0F172A]">
                                    {line.dimension}
                                  </p>
                                  <p className="text-[11px] font-mono text-[#64748B]">
                                    {line.metricCode} · {line.sourceObjectType} ({line.sourceIds.length} nguồn)
                                  </p>
                                </div>
                                <span className="text-[13px] font-bold text-[#1D5CE5] tabular-nums shrink-0">
                                  {line.valueLabel}
                                </span>
                              </div>
                              {line.sourceIds.length > 0 && (
                                <p className="text-[11px] font-mono text-[#475569] bg-[#F8FAFC] rounded px-2 py-1 break-all">
                                  IDs: {line.sourceIds.join(', ')}
                                </p>
                              )}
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
                              <strong>{sa.snapshotAdjustmentId}</strong>: {sa.adjustmentReason} (Giá trị mới:{' '}
                              {sa.adjustmentAmount})
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="pt-2 border-t border-[#E4EAF2] space-y-2">
                        {selected.snapshotStatus === 'DRAFT' ? (
                          isAct12 ? (
                            isSameMakerForLock ? (
                              <LockedButton
                                label="Chặn tự khóa bản chốt của chính mình"
                                reason="Maker-Checker bắt buộc người khóa (ACT-12) khác người lập bản chốt nháp."
                              />
                            ) : (
                              <Button
                                className="w-full"
                                icon={<Lock className="w-4 h-4" />}
                                onClick={() => handleLock(selected.snapshotId)}
                                disabled={submitting}
                              >
                                {submitting ? 'Đang khóa kỳ...' : 'Khóa kỳ bất biến (LOCKED) & Phát INT-04'}
                              </Button>
                            )
                          ) : (
                            <LockedButton
                              label="Khóa kỳ bất biến (LOCKED)"
                              reason={
                                currentRole.readOnly
                                  ? 'Tài khoản Kiểm tra độc lập chỉ có quyền xem.'
                                  : 'Theo D10 & UC-22, chỉ Trưởng dự án (ACT-12) được khóa kỳ LOCKED.'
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
                            Lập bản điều chỉnh mới (trỏ parent_snapshot_id)
                          </Button>
                        ) : (
                          <LockedButton
                            label="Lập bản điều chỉnh mới"
                            reason={
                              currentRole.readOnly
                                ? 'Tài khoản Kiểm tra độc lập chỉ có quyền xem và tra cứu chuỗi đối soát bên dưới.'
                                : 'Bản chốt sổ bất biến — chỉ Trưởng dự án (ACT-12) được lập bản điều chỉnh mới.'
                            }
                          />
                        )}
                      </div>
                    </CardBody>
                  </Card>

                  {/* Reverse Traceability Chain (UC-29) */}
                  <Card>
                    <CardHeader
                      title="Chuỗi đối soát & truy vết 5 bước (UC-29)"
                      subtitle="Bản chốt sổ → Phê duyệt → Dữ liệu nguồn → Chứng từ Workspace → Nhật ký hệ thống"
                      right={<FileSearch className="w-4 h-4 text-[#1D5CE5]" />}
                    />
                    <CardBody>
                      <VerticalStepper steps={auditTraceSteps} />
                      <div className="mt-4 pt-3 border-t border-[#E4EAF2] flex items-center justify-between text-xs text-[#15803D] font-medium">
                        <span className="inline-flex items-center gap-1.5">
                          <ShieldCheck className="w-4 h-4" />
                          Chuỗi đối soát 5 bước đầy đủ — sẵn sàng phục vụ ACT-13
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
        subtitle="Tạo bản nháp DRAFT để Trưởng dự án (ACT-12) kiểm tra chéo và khóa kỳ LOCKED."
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
            label="Khách hàng (tùy chọn — dùng cho đối soát riêng từng khách hàng)"
            value={draftCustomerId}
            onChange={(e) => setDraftCustomerId(e.target.value)}
            options={[
              { value: '', label: 'Toàn hệ thống (Tất cả khách hàng)' },
              ...customers.map((c) => ({ value: c.customerId, label: `${c.code} — ${c.name}` })),
            ]}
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
            ? `${selected.snapshotId} được giữ nguyên bất biến; hệ thống tạo bản mới trỏ parent_snapshot_id.`
            : undefined
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setAdjOpen(false)}>
              Hủy
            </Button>
            <Button onClick={handleCreateAdjustment} disabled={submitting}>
              {submitting ? 'Đang phát hành...' : 'Phát hành bản điều chỉnh'}
            </Button>
          </>
        }
      >
        {selected && (
          <div className="space-y-3.5">
            <ReadOnlyField label="Bản chốt gốc (parent_snapshot_id)" value={selected.snapshotId} mono />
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
                label: `${l.metricCode} — ${l.dimension}`,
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
