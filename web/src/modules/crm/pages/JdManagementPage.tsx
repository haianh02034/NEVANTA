import React, { useState, useMemo } from 'react';
import {
  Plus,
  CheckCircle2,
  AlertTriangle,
  FileDiff,
  PauseCircle,
  PlayCircle,
  XCircle,
  UserX,
  Send,
} from 'lucide-react';
import { useNevantaStore } from '../../../store/useNevantaStore';
import { PageHeader } from '../../../components/layout';
import { resolveUserName } from '../../../utils/displayNames';
import {
  Card,
  CardHeader,
  CardBody,
  DataTable,
  L3StatusPill,
  StatusPill,
  UnderlineTabs,
  VerticalStepper,
  Callout,
  Button,
  LockedButton,
  Modal,
  TextInput,
  SelectInput,
  TextareaInput,
  ReadOnlyField,
  ToastBanner,
  type ToastMessage,
  type StepItem,
} from '../../../components/ui';

const formatDateVn = (iso?: string): string => {
  if (!iso) return '—';
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
};

const ALL_DRAFT_FIELDS = [
  { key: 'title', label: 'Tiêu đề vị trí (title)' },
  { key: 'salaryRange', label: 'Khung lương hiển thị (salaryRange)' },
  { key: 'shiftPattern', label: 'Ca làm việc (shiftPattern)' },
  { key: 'requirements', label: 'Yêu cầu ứng viên (requirements)' },
  { key: 'benefits', label: 'Quyền lợi (benefits)' },
  { key: 'location', label: 'Địa điểm làm việc (location)' },
  { key: 'internalNotes', label: 'Ghi chú nội bộ (internalNotes — BỊ CHẶN CRM-03)' },
];

export const JdManagementPage: React.FC = () => {
  const {
    currentRole,
    act03Absent,
    setAct03Absent,
    requisitions,
    jdVersions,
    webPublications,
    publicationDrafts,
    confirmJdVersion,
    createJdVersion,
    toggleRequisitionStatus,
    createPublicationDraft,
  } = useNevantaStore();

  const [activeTab, setActiveTab] = useState<'versions' | 'web_split'>('versions');
  const [selectedJdId, setSelectedJdId] = useState<string>('');
  const [createOpen, setCreateOpen] = useState(false);
  const [draftOpen, setDraftOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  // Create JD version modal state
  const [newReqId, setNewReqId] = useState('');
  const [newTitleVi, setNewTitleVi] = useState('Công nhân Vận hành Dây chuyền SMT (Ca ngày/đêm)');
  const [newTitleEn, setNewTitleEn] = useState('SMT Production Line Operator (Day/Night Shift)');
  const [newSalary, setNewSalary] = useState('10.0 - 13.5 triệu VND');
  const [newShift, setNewShift] = useState('Ca 12h luân phiên, hỗ trợ ăn ca & xe đưa đón');
  const [newReqsText, setNewReqsText] = useState(
    'Tốt nghiệp THPT trở lên\nSức khỏe tốt, sẵn sàng đi ca\nKhông yêu cầu kinh nghiệm'
  );
  const [newBenefitsText, setNewBenefitsText] = useState(
    'BHXH đầy đủ từ tháng đầu\nXe đưa đón tuyến Hải Phòng\nThưởng chuyên cần 1.2M'
  );
  const [newInternalNotes, setNewInternalNotes] = useState(
    'Ghi chú nội bộ: Ưu tiên ứng viên từng làm tại KCN VSIP, áp dụng mức phí theo phụ lục hợp đồng hiện hành.'
  );
  const [newSummary, setNewSummary] = useState(
    'Cập nhật phụ cấp chuyên cần & ca đêm theo đề xuất khách hàng.'
  );

  // Create Publication Draft state (UC-03)
  const [selectedFields, setSelectedFields] = useState<string[]>([
    'title',
    'salaryRange',
    'shiftPattern',
    'requirements',
    'benefits',
    'location',
  ]);
  const [draftNote, setDraftNote] = useState('Tách bản nháp công bố chuẩn từ JD đã xác nhận.');

  const effectiveNewReqId = newReqId || requisitions[0]?.requisitionId || '';

  const reqMap = useMemo(
    () => Object.fromEntries(requisitions.map((r) => [r.requisitionId, r])),
    [requisitions]
  );

  const selectedJd =
    jdVersions.find((j) => j.jdVersionId === selectedJdId) ?? jdVersions[0] ?? null;

  const selectedReq = selectedJd
    ? requisitions.find((r) => r.requisitionId === selectedJd.requisitionId)
    : undefined;

  const activeJd = selectedReq?.activeJdVersionId
    ? jdVersions.find((j) => j.jdVersionId === selectedReq.activeJdVersionId)
    : undefined;

  const previousConfirmedJd = useMemo(() => {
    if (!selectedJd) return null;
    return (
      jdVersions.find(
        (j) =>
          j.requisitionId === selectedJd.requisitionId &&
          j.jdVersionId !== selectedJd.jdVersionId &&
          (j.lifecycleStatus === 'CONFIRMED' || j.lifecycleStatus === 'SUPERSEDED')
      ) ?? null
    );
  }, [jdVersions, selectedJd]);

  const linkedPublication = selectedJd
    ? webPublications.find((p) => p.requisitionId === selectedJd.requisitionId)
    : undefined;

  const jdDrafts = useMemo(
    () =>
      selectedJd
        ? publicationDrafts.filter((d) => d.jdVersionId === selectedJd.jdVersionId)
        : [],
    [publicationDrafts, selectedJd]
  );

  const isMakerViolation = selectedJd ? selectedJd.createdBy === currentRole.userId : false;
  const canConfirmRole =
    currentRole.roleId === 'ACT-03' || (currentRole.roleId === 'ACT-12' && act03Absent);

  const handleToggleAbsent = async () => {
    setBusy(true);
    try {
      const res = await setAct03Absent(!act03Absent);
      setToast({ ok: res.ok, text: res.message });
    } finally {
      setBusy(false);
    }
  };

  const handleConfirm = async () => {
    if (!selectedJd) return;
    setBusy(true);
    try {
      const res = await confirmJdVersion(selectedJd.jdVersionId);
      setToast({ ok: res.ok, text: res.message });
    } finally {
      setBusy(false);
    }
  };

  const handleCreateJd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveNewReqId) {
      setToast({ ok: false, text: 'Chưa có đơn tuyển dụng để lập JD.' });
      return;
    }
    setBusy(true);
    try {
      const res = await createJdVersion({
        requisitionId: effectiveNewReqId,
        titleVi: newTitleVi,
        titleEn: newTitleEn,
        salaryRange: newSalary,
        shiftPattern: newShift,
        requirements: newReqsText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        benefits: newBenefitsText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        internalNotes: newInternalNotes,
        changeSummary: newSummary,
      });
      setToast({ ok: res.ok, text: res.message });
      if (res.ok && res.data) {
        setSelectedJdId(res.data.jdVersionId);
        setCreateOpen(false);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleToggleReqStatus = async (
    requisitionId: string,
    status: 'OPEN' | 'PAUSED' | 'CLOSED'
  ) => {
    setBusy(true);
    try {
      const res = await toggleRequisitionStatus(requisitionId, status);
      setToast({ ok: res.ok, text: res.message });
    } finally {
      setBusy(false);
    }
  };

  const handleCreatePublicationDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedJd) return;
    setBusy(true);
    try {
      const res = await createPublicationDraft(selectedJd.jdVersionId, selectedFields, {
        title_vi: selectedJd.titleVi,
        title_en: selectedJd.titleEn,
        salary_range: selectedJd.salaryRange,
        shift_pattern: selectedJd.shiftPattern,
        note: draftNote,
      });
      setToast({ ok: res.ok, text: res.message });
      if (res.ok) setDraftOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const toggleDraftField = (key: string) => {
    setSelectedFields((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  };

  const stepperSteps: StepItem[] = useMemo(() => {
    if (!selectedJd) return [];
    const st = selectedJd.lifecycleStatus;
    return [
      {
        id: 'draft',
        title: `Tạo bản nháp v${selectedJd.versionNumber}`,
        subtitle: `Người tạo: ${resolveUserName(selectedJd.createdBy)} · ${selectedJd.changeSummary}`,
        state: 'done',
      },
      {
        id: 'pending',
        title: 'Trình Quản lý Vận hành xác nhận',
        subtitle: act03Absent
          ? 'Quản lý Vận hành đang vắng mặt → tự động chuyển Trưởng dự án duyệt thay (A01-4)'
          : 'Xác nhận trực tiếp bởi Anh Hữu (A01-3)',
        state:
          st === 'PENDING_CONFIRMATION' ? 'current' : st === 'DRAFT' ? 'pending' : 'done',
      },
      {
        id: 'confirmed',
        title: 'Đã xác nhận & có hiệu lực',
        subtitle: selectedJd.confirmedBy
          ? `Xác nhận bởi ${resolveUserName(selectedJd.confirmedBy)}`
          : 'Chờ xác nhận',
        timestamp: selectedJd.confirmedAt ? formatDateVn(selectedJd.confirmedAt) : undefined,
        state: st === 'CONFIRMED' || st === 'SUPERSEDED' ? 'done' : 'locked',
      },
      {
        id: 'superseded',
        title: 'Đã thay thế bởi bản mới',
        subtitle: 'Giữ nguyên lịch sử cho các hồ sơ đã nộp theo phiên bản cũ (UC-08)',
        state: st === 'SUPERSEDED' ? 'done' : 'pending',
      },
    ];
  }, [selectedJd, act03Absent]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Quản lý Mô tả Công việc"
        subtitle="Tạo, so sánh, xác nhận phiên bản JD và tách bản nháp công khai trước khi xuất bản Website."
        badge={
          act03Absent
            ? { label: 'ACT-03 vắng mặt → Trưởng dự án duyệt thay (A01-4)', tone: 'warning' }
            : { label: 'Quy trình chuẩn: Anh Hữu (ACT-03) duyệt trực tiếp (A01-3)', tone: 'info' }
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              disabled={busy}
              icon={<UserX className="w-3.5 h-3.5" />}
              onClick={() => void handleToggleAbsent()}
            >
              {act03Absent ? 'Tắt chế độ duyệt thay' : 'Bật chế độ duyệt thay khi vắng'}
            </Button>
            <Button
              variant="primary"
              disabled={currentRole.readOnly || busy}
              icon={<Plus className="w-4 h-4" />}
              onClick={() => setCreateOpen(true)}
            >
              Tạo phiên bản JD mới
            </Button>
          </div>
        }
      />

      <Card>
        <div className="px-5 pt-3">
          <UnderlineTabs
            activeId={activeTab}
            onChange={(id) => setActiveTab(id as 'versions' | 'web_split')}
            tabs={[
              { id: 'versions', label: 'Phiên bản JD & Duyệt', count: jdVersions.length },
              {
                id: 'web_split',
                label: 'Tách bản nháp Website (UC-03)',
                count: publicationDrafts.length + webPublications.length,
              },
            ]}
          />
        </div>

        <CardBody className="p-0">
          <DataTable
            data={jdVersions}
            rowKey={(j) => j.jdVersionId}
            selectedKey={selectedJd?.jdVersionId}
            onSelectRow={(j) => setSelectedJdId(j.jdVersionId)}
            sourceFooter="Danh sách phiên bản mô tả công việc"
            columns={[
              {
                key: 'title',
                header: 'Chức danh & Đơn tuyển',
                render: (j) => (
                  <div>
                    <p className="font-semibold text-[#0F172A]">{j.titleVi}</p>
                    <p className="text-xs text-[#64748B]">
                      {reqMap[j.requisitionId]?.title ?? j.requisitionId}
                    </p>
                  </div>
                ),
              },
              {
                key: 'version',
                header: 'Phiên bản & Lương',
                render: (j) => (
                  <div>
                    <p className="font-medium text-[#0F172A] tabular-nums">
                      Phiên bản v{j.versionNumber}
                    </p>
                    <p className="text-xs text-[#1D5CE5] font-medium tabular-nums">
                      {j.salaryRange}
                    </p>
                  </div>
                ),
              },
              {
                key: 'summary',
                header: 'Tóm tắt thay đổi',
                render: (j) => <span className="text-xs text-[#475569]">{j.changeSummary}</span>,
              },
              {
                key: 'status',
                header: 'Trạng thái',
                render: (j) => <L3StatusPill status={j.lifecycleStatus} />,
              },
            ]}
          />
        </CardBody>
      </Card>

      {selectedJd && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left 7-col */}
          <Card className="lg:col-span-7 min-w-0">
            <CardHeader
              title={
                activeTab === 'versions'
                  ? `Chi tiết JD v${selectedJd.versionNumber} — ${selectedJd.titleVi}`
                  : `Tách bản nháp Website — ${selectedJd.titleVi}`
              }
              subtitle={`Người tạo: ${resolveUserName(selectedJd.createdBy)} · Đơn tuyển: ${selectedReq?.title ?? selectedReq?.code ?? selectedJd.requisitionId}`}
              right={<L3StatusPill status={selectedJd.lifecycleStatus} />}
            />
            <CardBody className="space-y-4">
              {activeTab === 'versions' ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <ReadOnlyField label="Tiêu đề Tiếng Việt" value={selectedJd.titleVi} />
                    <ReadOnlyField label="Tiêu đề Tiếng Anh" value={selectedJd.titleEn} />
                    <ReadOnlyField label="Mức lương" value={selectedJd.salaryRange} />
                    <ReadOnlyField label="Ca làm việc" value={selectedJd.shiftPattern} />
                  </div>

                  {/* Diff comparison against previous version */}
                  {previousConfirmedJd && (
                    <div className="rounded-lg border border-[#D6E4FF] bg-[#EEF4FF]/60 p-3.5 space-y-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-[#1646B8]">
                        <FileDiff className="w-4 h-4" />
                        SO SÁNH VỚI PHIÊN BẢN TRƯỚC (v{previousConfirmedJd.versionNumber})
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        <div className="p-2.5 rounded bg-white border border-[#E4EAF2]">
                          <p className="text-[#64748B] font-semibold">
                            Bản cũ (v{previousConfirmedJd.versionNumber})
                          </p>
                          <p className="text-[#0F172A] mt-1">{previousConfirmedJd.salaryRange}</p>
                          <p className="text-[#475569] mt-0.5">{previousConfirmedJd.shiftPattern}</p>
                        </div>
                        <div className="p-2.5 rounded bg-white border border-[#1D5CE5]/40">
                          <p className="text-[#1D5CE5] font-semibold">
                            Bản đang chọn (v{selectedJd.versionNumber})
                          </p>
                          <p className="text-[#0F172A] font-medium mt-1">{selectedJd.salaryRange}</p>
                          <p className="text-[#475569] mt-0.5">{selectedJd.shiftPattern}</p>
                        </div>
                      </div>
                    </div>
                  )}

                  <Callout tone="warning" title="Ghi chú nội bộ (Không hiển thị trên Website)">
                    {selectedJd.internalNotes || 'Không có ghi chú nội bộ.'}
                  </Callout>

                  {/* Confirmation CTA with Maker-Checker guard */}
                  {selectedJd.lifecycleStatus === 'PENDING_CONFIRMATION' && (
                    <div className="pt-2">
                      {currentRole.readOnly ? (
                        <LockedButton
                          label="Xác nhận JD bị khóa"
                          reason="Tài khoản hiện tại chỉ có quyền xem."
                        />
                      ) : isMakerViolation ? (
                        <LockedButton
                          label="Không thể tự xác nhận"
                          reason={`Người tạo (${resolveUserName(selectedJd.createdBy)}) không được tự duyệt phiên bản do mình lập (Maker-Checker).`}
                        />
                      ) : !canConfirmRole ? (
                        <LockedButton
                          label={
                            act03Absent
                              ? 'Chờ Trưởng dự án duyệt thay'
                              : 'Chỉ Quản lý Vận hành được duyệt'
                          }
                          reason={
                            act03Absent
                              ? 'Quản lý Vận hành đang vắng mặt: hãy chuyển sang vai trò Trưởng dự án (ACT-12) để duyệt thay.'
                              : 'Hãy chuyển sang vai trò Anh Hữu (ACT-03) để xác nhận trực tiếp.'
                          }
                        />
                      ) : (
                        <Button
                          variant="primary"
                          className="w-full"
                          disabled={busy}
                          icon={<CheckCircle2 className="w-4 h-4" />}
                          onClick={() => void handleConfirm()}
                        >
                          {busy
                            ? 'Đang xác nhận...'
                            : currentRole.roleId === 'ACT-03'
                            ? 'Xác nhận JD trực tiếp (ACT-03)'
                            : 'Phê duyệt thay (Trưởng dự án ACT-12)'}
                        </Button>
                      )}
                    </div>
                  )}

                  {/* Cascade Pause/Close/Reopen Requisition */}
                  {selectedReq && !currentRole.readOnly && (
                    <div className="pt-3 border-t border-[#E4EAF2] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-2 text-xs text-[#92400E]">
                        <AlertTriangle className="w-4 h-4 shrink-0 text-[#A16207] mt-0.5" />
                        <span>
                          Tạm dừng hoặc đóng đơn <strong>{selectedReq.title}</strong> sẽ tự động
                          thu hồi tin đăng Website và đóng toàn bộ phân bổ đối tác VMS.
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {selectedReq.status !== 'OPEN' && (
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={busy}
                            icon={<PlayCircle className="w-3.5 h-3.5" />}
                            onClick={() =>
                              void handleToggleReqStatus(selectedReq.requisitionId, 'OPEN')
                            }
                          >
                            Mở lại đơn
                          </Button>
                        )}
                        {selectedReq.status === 'OPEN' && (
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={busy}
                            icon={<PauseCircle className="w-3.5 h-3.5" />}
                            onClick={() =>
                              void handleToggleReqStatus(selectedReq.requisitionId, 'PAUSED')
                            }
                          >
                            Tạm dừng đơn
                          </Button>
                        )}
                        {selectedReq.status !== 'CLOSED' && (
                          <Button
                            size="sm"
                            variant="danger"
                            disabled={busy}
                            icon={<XCircle className="w-3.5 h-3.5" />}
                            onClick={() =>
                              void handleToggleReqStatus(selectedReq.requisitionId, 'CLOSED')
                            }
                          >
                            Đóng đơn
                          </Button>
                        )}
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="space-y-4">
                  <Callout tone="info" title="Quy tắc tách bản nháp công khai (UC-03 / CRM-03)">
                    Chỉ phiên bản JD ở trạng thái <strong>CONFIRMED</strong> mới được tách bản nháp
                    công bố. Trường nội bộ (<code>internalNotes</code>, <code>feeValue</code>,{' '}
                    <code>customerRate</code>) bị chặn ở cả giao diện và máy chủ DB.
                  </Callout>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="rounded-lg border border-[#BBF7D0] bg-[#E8F7EE]/50 p-3.5 space-y-1.5 text-xs">
                      <p className="font-bold text-[#15803D]">Thông tin hiển thị công khai</p>
                      <p>• Tiêu đề: {selectedJd.titleVi}</p>
                      <p>• Khung lương hiển thị: {selectedJd.salaryRange}</p>
                      <p>• Ca làm việc: {selectedJd.shiftPattern}</p>
                      <p>• Yêu cầu & Quyền lợi chuẩn hóa</p>
                    </div>
                    <div className="rounded-lg border border-[#FECDD3] bg-[#FEECEE]/60 p-3.5 space-y-1.5 text-xs">
                      <p className="font-bold text-[#C92A3E]">Thông tin nội bộ (Tự động ẩn)</p>
                      <p>• Ghi chú nội bộ: {selectedJd.internalNotes || '—'}</p>
                      <p>• Mã phụ lục hợp đồng & mức phí dịch vụ</p>
                      <p>• Thông tin liên hệ riêng của khách hàng</p>
                    </div>
                  </div>

                  {!currentRole.readOnly && (
                    <Button
                      variant="primary"
                      disabled={busy}
                      icon={<Send className="w-4 h-4" />}
                      onClick={() => setDraftOpen(true)}
                    >
                      Tách bản nháp công bố (createPublicationDraft)
                    </Button>
                  )}

                  {jdDrafts.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-semibold uppercase tracking-wide text-[#475569]">
                        Bản nháp đã tách từ JD này ({jdDrafts.length})
                      </p>
                      {jdDrafts.map((dft) => (
                        <div
                          key={dft.draftId}
                          className="rounded-lg border border-[#E4EAF2] bg-[#F8FAFC] p-3 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-semibold text-[#1D5CE5]">
                              {dft.draftId}
                            </span>
                            <L3StatusPill status={dft.draftStatus} />
                          </div>
                          <p className="text-[#475569]">
                            Trường cho phép: {dft.allowedFields.join(', ')}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  {linkedPublication && (
                    <div className="rounded-lg border border-[#E4EAF2] p-3.5 flex items-center justify-between">
                      <div>
                        <p className="text-xs font-semibold text-[#0F172A]">
                          Bản đăng Website: {linkedPublication.titleVi}
                        </p>
                        <p className="text-xs text-[#64748B] tabular-nums">
                          Hạn hiệu lực: {formatDateVn(linkedPublication.expiresAt)}
                        </p>
                      </div>
                      <L3StatusPill status={linkedPublication.publicationStatus} />
                    </div>
                  )}
                </div>
              )}
            </CardBody>
          </Card>

          {/* Right 5-col: Version Stepper & History */}
          <Card className="lg:col-span-5 min-w-0">
            <CardHeader
              title="Tiến trình duyệt JD"
              subtitle="Bản nháp → Chờ xác nhận → Đang hiệu lực → Đã thay thế"
            />
            <CardBody className="space-y-4">
              <VerticalStepper steps={stepperSteps} />
              <div className="pt-3 border-t border-[#E4EAF2] space-y-2">
                <p className="text-xs font-semibold text-[#475569]">
                  Đơn tuyển liên kết ({selectedReq?.title ?? selectedReq?.code})
                </p>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[#64748B]">
                    JD hiệu lực hiện tại:{' '}
                    <strong className="text-[#0F172A]">
                      {activeJd ? `Phiên bản v${activeJd.versionNumber}` : 'Chưa có'}
                    </strong>
                  </span>
                  {selectedReq && <L3StatusPill status={selectedReq.status} />}
                </div>
              </div>
            </CardBody>
          </Card>
        </div>
      )}

      {/* Modal: Create New JD Version */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Tạo phiên bản JD mới"
        subtitle="Phiên bản mới sẽ chuyển sang trạng thái chờ Quản lý Vận hành xác nhận."
        size="lg"
        footer={
          <>
            <Button variant="secondary" disabled={busy} onClick={() => setCreateOpen(false)}>
              Hủy
            </Button>
            <Button variant="primary" disabled={busy} onClick={(e) => void handleCreateJd(e)}>
              {busy ? 'Đang lưu...' : 'Lưu & Trình xác nhận'}
            </Button>
          </>
        }
      >
        <form onSubmit={(e) => void handleCreateJd(e)} className="space-y-3.5">
          <SelectInput
            label="Đơn tuyển"
            required
            value={effectiveNewReqId}
            onChange={(e) => setNewReqId(e.target.value)}
            options={requisitions.map((r) => ({
              value: r.requisitionId,
              label: `${r.code} — ${r.title}`,
            }))}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <TextInput
              label="Tiêu đề Tiếng Việt"
              required
              value={newTitleVi}
              onChange={(e) => setNewTitleVi(e.target.value)}
            />
            <TextInput
              label="Tiêu đề Tiếng Anh"
              required
              value={newTitleEn}
              onChange={(e) => setNewTitleEn(e.target.value)}
            />
            <TextInput
              label="Khung lương hiển thị"
              required
              value={newSalary}
              onChange={(e) => setNewSalary(e.target.value)}
            />
            <TextInput
              label="Chế độ ca làm việc"
              required
              value={newShift}
              onChange={(e) => setNewShift(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <TextareaInput
              label="Yêu cầu công việc (mỗi dòng 1 ý)"
              value={newReqsText}
              onChange={(e) => setNewReqsText(e.target.value)}
            />
            <TextareaInput
              label="Quyền lợi (mỗi dòng 1 ý)"
              value={newBenefitsText}
              onChange={(e) => setNewBenefitsText(e.target.value)}
            />
          </div>
          <TextareaInput
            label="Tóm tắt thay đổi so với phiên bản trước"
            required
            value={newSummary}
            onChange={(e) => setNewSummary(e.target.value)}
          />
          <TextareaInput
            label="Ghi chú nội bộ (Tự động ẩn khỏi Website công khai)"
            value={newInternalNotes}
            onChange={(e) => setNewInternalNotes(e.target.value)}
          />
        </form>
      </Modal>

      {/* Modal: Create Publication Draft (UC-03) */}
      <Modal
        open={draftOpen}
        onClose={() => setDraftOpen(false)}
        title={`Tách bản nháp công bố — ${selectedJd?.jdVersionId ?? ''}`}
        subtitle="Chọn các trường công khai hợp lệ. Hệ thống tự động chặn trường nội bộ."
        footer={
          <>
            <Button variant="secondary" disabled={busy} onClick={() => setDraftOpen(false)}>
              Hủy
            </Button>
            <Button
              variant="primary"
              disabled={busy}
              onClick={(e) => void handleCreatePublicationDraft(e)}
            >
              {busy ? 'Đang tách...' : 'Tạo bản nháp công bố'}
            </Button>
          </>
        }
      >
        <form onSubmit={(e) => void handleCreatePublicationDraft(e)} className="space-y-3">
          {selectedJd && selectedJd.lifecycleStatus !== 'CONFIRMED' && (
            <Callout tone="warning" title="JD chưa ở trạng thái CONFIRMED">
              JD đang ở trạng thái {selectedJd.lifecycleStatus}. Máy chủ sẽ từ chối tách bản nháp
              nếu JD chưa được xác nhận.
            </Callout>
          )}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#475569]">Danh sách trường đưa lên Web:</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {ALL_DRAFT_FIELDS.map((f) => (
                <label
                  key={f.key}
                  className={`flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer ${
                    f.key === 'internalNotes'
                      ? 'border-[#FECDD3] bg-[#FEECEE]/50 text-[#C92A3E]'
                      : 'border-[#E4EAF2] bg-white text-[#0F172A]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={selectedFields.includes(f.key)}
                    onChange={() => toggleDraftField(f.key)}
                  />
                  <span>{f.label}</span>
                </label>
              ))}
            </div>
          </div>
          <TextareaInput
            label="Ghi chú chuyển biên tập Website"
            value={draftNote}
            onChange={(e) => setDraftNote(e.target.value)}
          />
        </form>
      </Modal>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default JdManagementPage;
