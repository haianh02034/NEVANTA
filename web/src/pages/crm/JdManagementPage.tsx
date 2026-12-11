import React, { useState, useMemo } from 'react';
import { Plus, CheckCircle2, AlertTriangle, FileDiff, PauseCircle, UserX } from 'lucide-react';
import { useNevantaStore } from '../../store/useNevantaStore';
import { PageHeader } from '../../components/layout';
import { resolveUserName } from '../../utils/displayNames';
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
} from '../../components/ui';

const formatDateVn = (iso?: string): string => {
  if (!iso) return '—';
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
};

export const JdManagementPage: React.FC = () => {
  const {
    currentRole,
    act03Absent,
    setAct03Absent,
    requisitions,
    jdVersions,
    webPublications,
    confirmJdVersion,
    createJdVersion,
    toggleRequisitionStatus,
  } = useNevantaStore();

  const [activeTab, setActiveTab] = useState<'versions' | 'web_split'>('versions');
  const [selectedJdId, setSelectedJdId] = useState<string>(jdVersions[0]?.jdVersionId ?? '');
  const [createOpen, setCreateOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  // Create JD version modal state
  const [newReqId, setNewReqId] = useState(requisitions[0]?.requisitionId ?? '');
  const [newTitleVi, setNewTitleVi] = useState('Công nhân Vận hành Dây chuyền SMT (Ca ngày/đêm)');
  const [newTitleEn, setNewTitleEn] = useState('SMT Production Line Operator (Day/Night Shift)');
  const [newSalary, setNewSalary] = useState('10.0 - 13.5 triệu VND');
  const [newShift, setNewShift] = useState('Ca 12h luân phiên, hỗ trợ ăn ca & xe đưa đón');
  const [newInternalNotes, setNewInternalNotes] = useState(
    'Ghi chú nội bộ: Ưu tiên ứng viên từng làm tại KCN VSIP, áp dụng mức phí theo phụ lục hợp đồng hiện hành.'
  );
  const [newSummary, setNewSummary] = useState('Cập nhật phụ cấp chuyên cần & ca đêm theo đề xuất khách hàng.');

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

  const isMakerViolation = selectedJd ? selectedJd.createdBy === currentRole.userId : false;
  const canConfirmRole =
    currentRole.roleId === 'ACT-03' || (currentRole.roleId === 'ACT-12' && act03Absent);

  const handleConfirm = () => {
    if (!selectedJd) return;
    const res = confirmJdVersion(selectedJd.jdVersionId);
    setToast({ ok: res.ok, text: res.message });
  };

  const handleCreateJd = (e: React.FormEvent) => {
    e.preventDefault();
    const res = createJdVersion({
      requisitionId: newReqId,
      titleVi: newTitleVi,
      titleEn: newTitleEn,
      salaryRange: newSalary,
      shiftPattern: newShift,
      requirements: ['Tốt nghiệp THPT trở lên', 'Sức khỏe tốt, sẵn sàng đi ca', 'Không yêu cầu kinh nghiệm'],
      benefits: ['BHXH đầy đủ từ tháng đầu', 'Xe đưa đón tuyến Hải Phòng', 'Thưởng chuyên cần 1.2M'],
      internalNotes: newInternalNotes,
      changeSummary: newSummary,
    });
    setToast({ ok: res.ok, text: res.message });
    if (res.ok && res.data) {
      setSelectedJdId(res.data.jdVersionId);
      setCreateOpen(false);
    }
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
          ? 'Quản lý Vận hành đang vắng mặt → tự động chuyển Trưởng dự án duyệt thay'
          : 'Xác nhận trực tiếp, không qua bước trung gian',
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
        state:
          st === 'CONFIRMED'
            ? 'done'
            : st === 'SUPERSEDED'
            ? 'done'
            : 'locked',
      },
      {
        id: 'superseded',
        title: 'Đã thay thế bởi bản mới',
        subtitle: 'Giữ nguyên lịch sử cho các hồ sơ đã nộp theo phiên bản cũ',
        state: st === 'SUPERSEDED' ? 'done' : 'pending',
      },
    ];
  }, [selectedJd, act03Absent]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Quản lý Mô tả Công việc"
        subtitle="Tạo, so sánh và xác nhận phiên bản mô tả công việc trước khi công bố lên Website."
        badge={
          act03Absent
            ? { label: 'Quản lý Vận hành vắng → Trưởng dự án duyệt thay', tone: 'warning' }
            : { label: 'Quy trình chuẩn: Quản lý Vận hành duyệt trực tiếp', tone: 'info' }
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              icon={<UserX className="w-3.5 h-3.5" />}
              onClick={() => setAct03Absent(!act03Absent)}
            >
              {act03Absent ? 'Tắt chế độ duyệt thay' : 'Bật chế độ duyệt thay khi vắng'}
            </Button>
            <Button
              variant="primary"
              disabled={currentRole.readOnly}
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
                label: 'Kiểm tra bản đăng Website',
                count: webPublications.length,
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
                      {reqMap[j.requisitionId]?.title ?? 'Đơn tuyển dụng'}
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
                  : `Bản công khai Website — ${selectedJd.titleVi}`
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
                    {selectedJd.internalNotes}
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
                          reason={`Người tạo (${resolveUserName(selectedJd.createdBy)}) không được tự duyệt phiên bản do mình lập.`}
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
                              ? 'Quản lý Vận hành đang vắng mặt: hãy chuyển sang vai trò Trưởng dự án để duyệt thay.'
                              : 'Hãy chuyển sang vai trò Quản lý Vận hành (Anh Hữu) để xác nhận trực tiếp.'
                          }
                        />
                      ) : (
                        <Button
                          variant="primary"
                          className="w-full"
                          icon={<CheckCircle2 className="w-4 h-4" />}
                          onClick={handleConfirm}
                        >
                          {currentRole.roleId === 'ACT-03'
                            ? 'Xác nhận JD trực tiếp'
                            : 'Phê duyệt thay (Trưởng dự án)'}
                        </Button>
                      )}
                    </div>
                  )}

                  {/* Cascade Pause/Close Warning */}
                  {selectedReq && !currentRole.readOnly && selectedReq.status === 'OPEN' && (
                    <div className="pt-3 border-t border-[#E4EAF2] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-2 text-xs text-[#92400E]">
                        <AlertTriangle className="w-4 h-4 shrink-0 text-[#A16207] mt-0.5" />
                        <span>
                          Tạm dừng đơn <strong>{selectedReq.title}</strong> sẽ tự động gỡ tin đăng
                          Website và đóng phân bổ cho đối tác tuyển dụng.
                        </span>
                      </div>
                      <Button
                        size="sm"
                        variant="secondary"
                        icon={<PauseCircle className="w-3.5 h-3.5" />}
                        onClick={() => {
                          const res = toggleRequisitionStatus(selectedReq.requisitionId, 'PAUSED');
                          setToast({ ok: res.ok, text: res.message });
                        }}
                      >
                        Tạm dừng đơn
                      </Button>
                    </div>
                  )}
                </>
              ) : (
                <div className="space-y-4">
                  <Callout tone="info" title="Quy tắc công khai tin tuyển dụng">
                    Chỉ bản mô tả công việc đã được xác nhận mới được đăng lên Website. Toàn bộ
                    thông tin nội bộ (mức phí, ghi chú khách hàng) sẽ được ẩn tự động.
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
                      <p>• Ghi chú nội bộ: {selectedJd.internalNotes}</p>
                      <p>• Mã phụ lục hợp đồng & mức phí dịch vụ</p>
                      <p>• Thông tin liên hệ riêng của khách hàng</p>
                    </div>
                  </div>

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
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Hủy
            </Button>
            <Button variant="primary" onClick={handleCreateJd}>
              Lưu & Trình xác nhận
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateJd} className="space-y-3.5">
          <SelectInput
            label="Đơn tuyển"
            required
            value={newReqId}
            onChange={(e) => setNewReqId(e.target.value)}
            options={requisitions.map((r) => ({
              value: r.requisitionId,
              label: r.title,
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

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default JdManagementPage;
