import React, { useState, useMemo } from 'react';
import {
  UserCheck,
  AlertTriangle,
  Users,
  FileCheck2,
  GitMerge,
  XCircle,
  RotateCcw,
  ShieldPlus,
} from 'lucide-react';
import { useNevantaStore } from '../../../store/useNevantaStore';
import { PageHeader } from '../../../components/layout';
import { CsvImportPreviewPanel } from '../../../components/ui/CsvImportPreviewPanel';
import {
  KpiCard,
  Card,
  CardHeader,
  CardBody,
  UnderlineTabs,
  DataTable,
  L3StatusPill,
  StatusPill,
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
} from '../../../components/ui';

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

const INTAKE_PAGE_SIZE = 50;

export const IntakePage: React.FC = () => {
  const {
    currentRole,
    persons,
    submissions,
    duplicates,
    mergeHistory,
    applications,
    hubs,
    isHubVisible,
    verifyPersonAndApplication,
    resolveDuplicate,
    revertMerge,
    advanceApplicationStatus,
  } = useNevantaStore();

  const [activeTab, setActiveTab] = useState<'submissions' | 'intake' | 'duplicates' | 'merges'>(
    'submissions'
  );
  const [subPage, setSubPage] = useState(1);
  const [personPage, setPersonPage] = useState(1);
  const [selectedSubId, setSelectedSubId] = useState<string>('');
  const [selectedPersonId, setSelectedPersonId] = useState<string>('');
  const [selectedDupId, setSelectedDupId] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  // Verify Submission Modal (UC-06: UUID/TEXT person_id + person_pii)
  const [verifyOpen, setVerifyOpen] = useState(false);
  const [vPersonId, setVPersonId] = useState('');
  const [vFullName, setVFullName] = useState('');
  const [vPhone, setVPhone] = useState('');
  const [vNationalId, setVNationalId] = useState('');
  const [vDob, setVDob] = useState('1999-05-15');
  const [vGender, setVGender] = useState<'Nam' | 'Nữ' | 'Khác'>('Nam');
  const [vHubId, setVHubId] = useState('');

  // Duplicate resolve reason
  const [dupReason, setDupReason] = useState('Xác nhận trùng SĐT/CCCD theo quy tắc DL-01.');

  // Revert merge modal
  const [revertMergeId, setRevertMergeId] = useState<string | null>(null);
  const [revertReason, setRevertReason] = useState('Hai ứng viên trùng SĐT gia đình nhưng khác CCCD.');

  const hubMap = useMemo(() => Object.fromEntries(hubs.map((h) => [h.hubId, h.name])), [hubs]);
  const personMap = useMemo(() => Object.fromEntries(persons.map((p) => [p.personId, p])), [persons]);

  const visiblePersons = useMemo(
    () => persons.filter((p) => isHubVisible(p.hubId)),
    [persons, isHubVisible]
  );

  const openDuplicates = useMemo(
    () => duplicates.filter((d) => d.status === 'OPEN'),
    [duplicates]
  );

  const selectedSub =
    submissions.find((s) => s.submissionId === selectedSubId) ?? submissions[0] ?? null;

  const selectedPerson =
    visiblePersons.find((p) => p.personId === selectedPersonId) ?? visiblePersons[0] ?? null;

  const selectedDup =
    duplicates.find((d) => d.candidateId === selectedDupId) ?? duplicates[0] ?? null;

  const primaryDupPerson = selectedDup
    ? persons.find((p) => p.personId === selectedDup.primaryPersonId)
    : undefined;
  const suspectedDupPerson = selectedDup
    ? persons.find((p) => p.personId === selectedDup.suspectedPersonId)
    : undefined;

  const canResolveDup = currentRole.roleId === 'ACT-12' || currentRole.roleId === 'ACT-03';
  const canVerifySub = ['ACT-04', 'ACT-05', 'ACT-02', 'ACT-03', 'ACT-12'].includes(
    currentRole.roleId
  );

  const openVerifyModal = (sub: (typeof submissions)[number]) => {
    setSelectedSubId(sub.submissionId);
    setVPersonId(sub.personId ?? '');
    setVFullName(sub.fullName);
    setVPhone('');
    setVNationalId('');
    setVDob('1999-05-15');
    setVGender('Nam');
    setVHubId(hubs[0]?.hubId ?? 'HUB-DHP');
    setVerifyOpen(true);
  };

  const handleVerifySubmission = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSub) return;
    setBusy(true);
    try {
      const res = await verifyPersonAndApplication({
        submissionId: selectedSub.submissionId,
        personId: vPersonId || undefined,
        fullName: vFullName.trim() || undefined,
        phone: vPhone.trim() || undefined,
        nationalId: vNationalId.trim() || undefined,
        dateOfBirth: vDob || undefined,
        gender: vGender,
        hubId: vHubId || undefined,
      });
      setToast({ ok: res.ok, text: res.message });
      if (res.ok) {
        if (res.data?.personId) setSelectedPersonId(res.data.personId);
        setVerifyOpen(false);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleResolveDup = async (decision: 'MERGED' | 'DISMISSED') => {
    if (!selectedDup) return;
    setBusy(true);
    try {
      const res = await resolveDuplicate(selectedDup.candidateId, decision, dupReason.trim());
      setToast({
        ok: res.ok,
        text: res.data?.disputeId
          ? `${res.message} · Tự động mở tranh chấp nguồn ${res.data.disputeId}`
          : res.message,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleRevertMerge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revertMergeId || !revertReason.trim()) return;
    setBusy(true);
    try {
      const res = await revertMerge(revertMergeId, revertReason.trim());
      setToast({ ok: res.ok, text: res.message });
      if (res.ok) setRevertMergeId(null);
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyPersonApp = async (personId: string) => {
    const pendingApp = applications.find(
      (a) => a.personId === personId && a.applicationStatus === 'PENDING_VERIFICATION'
    );
    if (!pendingApp) {
      setToast({ ok: false, text: 'Ứng viên này không có hồ sơ đang chờ xác minh.' });
      return;
    }
    setBusy(true);
    try {
      const res = await advanceApplicationStatus(
        pendingApp.applicationId,
        'RECEIVED',
        'Đã xác minh CCCD/SĐT và chuyển hồ sơ vào danh sách tiếp nhận.'
      );
      setToast({ ok: res.ok, text: res.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Tiếp nhận Hồ sơ Ứng viên (UC-06)"
        subtitle="Xác minh lượt nộp Website (cấp mã person_id độc lập, mã hóa PII Vault) và xử lý gộp/hoàn tác hồ sơ trùng."
        badge={{
          label:
            openDuplicates.length > 0
              ? `${openDuplicates.length} hồ sơ nghi trùng`
              : 'Không có hồ sơ nghi trùng',
          tone: openDuplicates.length > 0 ? 'warning' : 'success',
        }}
      />

      {/* 4-Col KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          variant="hero"
          label="Lượt nộp từ Website"
          value={submissions.length}
          unit={`${submissions.filter((s) => s.status === 'RECEIVED').length} chờ liên kết`}
          icon={<FileCheck2 className="w-4 h-4" />}
        />
        <KpiCard
          label="Chờ xác minh hồ sơ"
          value={
            applications.filter(
              (a) => isHubVisible(a.hubId) && a.applicationStatus === 'PENDING_VERIFICATION'
            ).length
          }
          unit="hồ sơ"
          icon={<UserCheck className="w-4 h-4" />}
        />
        <KpiCard
          variant={openDuplicates.length > 0 ? 'warning' : 'neutral'}
          label="Hồ sơ nghi trùng"
          value={openDuplicates.length}
          unit="cặp cần xử lý"
          icon={<AlertTriangle className="w-4 h-4" />}
        />
        <KpiCard
          label="Ứng viên đã xác minh"
          value={visiblePersons.filter((p) => p.verified).length}
          unit={`/ ${visiblePersons.length}`}
          icon={<Users className="w-4 h-4" />}
        />
      </div>

      {/* Amber Alert Banner when duplicate_candidates detected */}
      {openDuplicates.length > 0 && (
        <Callout tone="warning" title="Phát hiện hồ sơ nghi trùng">
          Có <strong>{openDuplicates.length}</strong> cặp ứng viên có dấu hiệu trùng số điện thoại,
          CCCD hoặc nhiều nguồn giới thiệu. Khi gộp hồ sơ, hệ thống tự kiểm tra nguồn giới thiệu và
          tạm giữ phí đối tác (<code>ON_HOLD</code>) nếu phát sinh tranh chấp.
        </Callout>
      )}

      <Card>
        <div className="px-5 pt-3">
          <UnderlineTabs
            activeId={activeTab}
            onChange={(id) =>
              setActiveTab(id as 'submissions' | 'intake' | 'duplicates' | 'merges')
            }
            tabs={[
              {
                id: 'submissions',
                label: 'Hàng chờ nộp hồ sơ (Submissions)',
                count: submissions.length,
              },
              {
                id: 'intake',
                label: 'Danh sách Ứng viên (Persons)',
                count: visiblePersons.length,
              },
              {
                id: 'duplicates',
                label: 'Hồ sơ Nghi trùng',
                count: duplicates.length,
              },
              {
                id: 'merges',
                label: 'Lịch sử Gộp & Hoàn tác',
                count: mergeHistory.length,
              },
            ]}
          />
        </div>

        <CardBody className="p-0">
          {activeTab === 'submissions' ? (
            (() => {
              const totalSubPages = Math.max(1, Math.ceil(submissions.length / INTAKE_PAGE_SIZE));
              const curSubPage = Math.min(Math.max(1, subPage), totalSubPages);
              const subStart = (curSubPage - 1) * INTAKE_PAGE_SIZE;
              const pagedSubmissions = submissions.slice(subStart, subStart + INTAKE_PAGE_SIZE);
              return (
                <>
                  <DataTable
                    data={pagedSubmissions}
              rowKey={(s) => s.submissionId}
              selectedKey={selectedSub?.submissionId}
              onSelectRow={(s) => setSelectedSubId(s.submissionId)}
              sourceFooter="Hàng chờ lượt nộp hồ sơ trực tuyến (application_submissions)"
              columns={[
                {
                  key: 'receipt',
                  header: 'Biên nhận & Ứng viên',
                  render: (s) => (
                    <div>
                      <p className="font-mono font-semibold text-[#1D5CE5]">{s.receiptId}</p>
                      <p className="text-xs font-medium text-[#0F172A]">
                        {s.fullName} · {s.phoneMasked}
                      </p>
                    </div>
                  ),
                },
                {
                  key: 'req',
                  header: 'Đơn tuyển & Consent',
                  render: (s) => (
                    <div className="text-xs">
                      <p className="font-mono text-[#0F172A]">{s.requisitionId}</p>
                      <p className="text-[#64748B]">
                        I18: {s.consentGranted ? s.consentVersion : 'Chưa đồng ý'}
                      </p>
                    </div>
                  ),
                },
                {
                  key: 'link',
                  header: 'Liên kết ATS',
                  render: (s) => (
                    <div className="text-xs font-mono text-[#475569]">
                      <p>Person: {s.personId ?? 'Chưa tạo'}</p>
                      <p>App: {s.linkedApplicationId ?? 'Chưa tạo'}</p>
                    </div>
                  ),
                },
                {
                  key: 'status',
                  header: 'Trạng thái',
                  render: (s) => <L3StatusPill status={s.status} />,
                },
                {
                  key: 'actions',
                  header: 'Xác minh & Tạo hồ sơ',
                  align: 'right',
                  render: (s) =>
                    s.linkedApplicationId ? (
                      <StatusPill label="Đã tạo hồ sơ ATS" tone="success" />
                    ) : currentRole.readOnly || !canVerifySub ? (
                      <span className="text-xs text-[#94A3B8]">Không có quyền</span>
                    ) : (
                      <Button
                        size="sm"
                        variant="primary"
                        disabled={busy}
                        icon={<ShieldPlus className="w-3.5 h-3.5" />}
                        onClick={(e) => {
                          e.stopPropagation();
                          openVerifyModal(s);
                        }}
                      >
                        Xác minh & Liên kết
                      </Button>
                    ),
                },
              ]}
            />
                  {totalSubPages > 1 && (
                    <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-t border-[#E2E8F0] bg-[#F8FAFC] text-xs">
                      <span className="text-[#64748B] tabular-nums">
                        Trang {curSubPage} / {totalSubPages} ({submissions.length} lượt nộp, tối đa {INTAKE_PAGE_SIZE}/trang)
                      </span>
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={curSubPage <= 1}
                          onClick={() => setSubPage((p) => Math.max(1, p - 1))}
                        >
                          Trang trước
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={curSubPage >= totalSubPages}
                          onClick={() => setSubPage((p) => Math.min(totalSubPages, p + 1))}
                        >
                          Trang sau
                        </Button>
                      </div>
                    </div>
                  )}
                </>
              );
            })()
          ) : activeTab === 'intake' ? (
            (() => {
              const totalPersonPages = Math.max(1, Math.ceil(visiblePersons.length / INTAKE_PAGE_SIZE));
              const curPersonPage = Math.min(Math.max(1, personPage), totalPersonPages);
              const personStart = (curPersonPage - 1) * INTAKE_PAGE_SIZE;
              const pagedPersons = visiblePersons.slice(personStart, personStart + INTAKE_PAGE_SIZE);
              return (
                <>
                  <DataTable
                    data={pagedPersons}
              rowKey={(p) => p.personId}
              selectedKey={selectedPerson?.personId}
              onSelectRow={(p) => setSelectedPersonId(p.personId)}
              sourceFooter="Danh sách ứng viên định danh bằng person_id độc lập (không dùng SĐT làm khóa)"
              columns={[
                {
                  key: 'person',
                  header: 'Ứng viên',
                  render: (p) => (
                    <div>
                      <p className="font-semibold text-[#0F172A]">{p.fullName}</p>
                      <p className="text-xs text-[#64748B] font-mono">
                        {p.code} · {p.personId}
                      </p>
                    </div>
                  ),
                },
                {
                  key: 'pii',
                  header: 'SĐT & CCCD (Masked)',
                  render: (p) => (
                    <div className="font-mono text-xs tabular-nums text-[#475569]">
                      <p>{p.phoneMasked}</p>
                      <p className="text-[#64748B]">{p.cccdMasked}</p>
                    </div>
                  ),
                },
                {
                  key: 'hub',
                  header: 'Khu vực & Nguồn',
                  render: (p) => (
                    <div>
                      <p className="text-[#0F172A]">{hubMap[p.hubId] ?? p.hubId}</p>
                      <p className="text-xs text-[#64748B]">
                        {SOURCE_CHANNEL_LABELS[p.sourceChannel] ?? p.sourceChannel}
                      </p>
                    </div>
                  ),
                },
                {
                  key: 'verified',
                  header: 'Xác minh',
                  render: (p) => (
                    <StatusPill
                      label={p.verified ? 'Đã xác minh' : p.verificationStatus ?? 'Chờ xác minh'}
                      tone={p.verified ? 'success' : 'warning'}
                    />
                  ),
                },
              ]}
            />
                  {totalPersonPages > 1 && (
                    <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-t border-[#E2E8F0] bg-[#F8FAFC] text-xs">
                      <span className="text-[#64748B] tabular-nums">
                        Trang {curPersonPage} / {totalPersonPages} ({visiblePersons.length} ứng viên, tối đa {INTAKE_PAGE_SIZE}/trang)
                      </span>
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={curPersonPage <= 1}
                          onClick={() => setPersonPage((p) => Math.max(1, p - 1))}
                        >
                          Trang trước
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={curPersonPage >= totalPersonPages}
                          onClick={() => setPersonPage((p) => Math.min(totalPersonPages, p + 1))}
                        >
                          Trang sau
                        </Button>
                      </div>
                    </div>
                  )}
                </>
              );
            })()
          ) : activeTab === 'duplicates' ? (
            <DataTable
              data={duplicates}
              rowKey={(d) => d.candidateId}
              selectedKey={selectedDup?.candidateId}
              onSelectRow={(d) => setSelectedDupId(d.candidateId)}
              sourceFooter="Danh sách cặp hồ sơ nghi trùng chờ duyệt"
              columns={[
                {
                  key: 'pair',
                  header: 'Cặp ứng viên nghi trùng',
                  render: (d) => (
                    <div>
                      <p className="font-semibold text-[#0F172A]">
                        {personMap[d.primaryPersonId]?.fullName ?? d.primaryPersonId} ↔{' '}
                        {personMap[d.suspectedPersonId]?.fullName ?? d.suspectedPersonId}
                      </p>
                      <p className="text-xs text-[#64748B] font-mono">{d.candidateId}</p>
                    </div>
                  ),
                },
                {
                  key: 'reason',
                  header: 'Lý do nghi trùng',
                  render: (d) => <span className="text-xs text-[#475569]">{d.matchReason}</span>,
                },
                {
                  key: 'conf',
                  header: 'Độ trùng khớp',
                  align: 'right',
                  render: (d) => (
                    <span className="font-bold text-[#A16207] tabular-nums">{d.confidence}%</span>
                  ),
                },
                {
                  key: 'status',
                  header: 'Trạng thái',
                  render: (d) => <L3StatusPill status={d.status} />,
                },
              ]}
            />
          ) : (
            <DataTable
              data={mergeHistory}
              rowKey={(m) => m.mergeId}
              sourceFooter="Lịch sử gộp hồ sơ ứng viên & hoàn tác (person_merge_history)"
              columns={[
                {
                  key: 'mergeId',
                  header: 'Mã gộp',
                  render: (m) => (
                    <div>
                      <p className="font-mono font-semibold text-[#1D5CE5]">{m.mergeId}</p>
                      <p className="text-xs text-[#64748B] tabular-nums">
                        {formatDateVn(m.mergedAt)}
                      </p>
                    </div>
                  ),
                },
                {
                  key: 'pair',
                  header: 'Hồ sơ đích ← Hồ sơ cũ',
                  render: (m) => (
                    <div className="text-xs">
                      <p className="font-semibold text-[#0F172A]">
                        {personMap[m.targetPersonId]?.fullName ?? m.targetPersonId} ←{' '}
                        {personMap[m.oldPersonId]?.fullName ?? m.oldPersonId}
                      </p>
                      <p className="font-mono text-[#64748B]">
                        {m.targetPersonId} ← {m.oldPersonId}
                      </p>
                    </div>
                  ),
                },
                {
                  key: 'reason',
                  header: 'Lý do gộp',
                  render: (m) => <span className="text-xs text-[#475569]">{m.mergeReason}</span>,
                },
                {
                  key: 'reverted',
                  header: 'Trạng thái',
                  render: (m) =>
                    m.isReverted ? (
                      <StatusPill
                        label={`Đã hoàn tác (${formatDateVn(m.revertedAt)})`}
                        tone="warning"
                      />
                    ) : (
                      <StatusPill label="Đang hiệu lực gộp" tone="success" />
                    ),
                },
                {
                  key: 'actions',
                  header: 'Thao tác',
                  align: 'right',
                  render: (m) =>
                    m.isReverted ? (
                      <span className="text-xs text-[#94A3B8]">Đã tách lại</span>
                    ) : currentRole.readOnly || !canResolveDup ? (
                      <span className="text-xs text-[#64748B]">Cần ACT-03 / ACT-12</span>
                    ) : (
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={busy}
                        icon={<RotateCcw className="w-3.5 h-3.5" />}
                        onClick={() => setRevertMergeId(m.mergeId)}
                      >
                        Hoàn tác gộp
                      </Button>
                    ),
                },
              ]}
            />
          )}
        </CardBody>
      </Card>

      {/* 7:5 Inspector Section */}
      {activeTab === 'intake' && selectedPerson && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <Card className="lg:col-span-7 min-w-0">
            <CardHeader
              title={selectedPerson.fullName}
              subtitle={`Mã ứng viên: ${selectedPerson.code} (${selectedPerson.personId}) · Nguồn: ${SOURCE_CHANNEL_LABELS[selectedPerson.sourceChannel] ?? selectedPerson.sourceChannel}`}
              right={
                <StatusPill
                  label={selectedPerson.verified ? 'Đã xác minh' : 'Chờ xác minh'}
                  tone={selectedPerson.verified ? 'success' : 'warning'}
                />
              }
            />
            <CardBody className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <ReadOnlyField label="Person ID (Khóa định danh)" value={selectedPerson.personId} mono />
                <ReadOnlyField label="Số điện thoại (Masked)" value={selectedPerson.phoneMasked} mono />
                <ReadOnlyField label="Số CCCD (Masked)" value={selectedPerson.cccdMasked} mono />
                <ReadOnlyField
                  label="Khu vực quản lý"
                  value={hubMap[selectedPerson.hubId] ?? selectedPerson.hubId}
                />
              </div>

              {!selectedPerson.verified && !currentRole.readOnly && (
                <Button
                  variant="primary"
                  disabled={busy}
                  icon={<UserCheck className="w-4 h-4" />}
                  onClick={() => void handleVerifyPersonApp(selectedPerson.personId)}
                >
                  {busy ? 'Đang xử lý...' : 'Xác minh thông tin & Tiếp nhận hồ sơ'}
                </Button>
              )}
              {currentRole.readOnly && (
                <LockedButton
                  label="Xác minh hồ sơ bị khóa"
                  reason="Tài khoản hiện tại chỉ có quyền xem."
                />
              )}
            </CardBody>
          </Card>

          <Card className="lg:col-span-5 min-w-0">
            <CardHeader
              title="Đơn nộp từ Website gần đây"
              subtitle="Biên nhận nộp hồ sơ trực tuyến của ứng viên"
            />
            <CardBody className="space-y-2.5">
              {submissions.slice(0, 4).map((sub) => (
                <div
                  key={sub.submissionId}
                  className="rounded-lg border border-[#E4EAF2] bg-[#F8FAFC] p-3 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-semibold text-[#1D5CE5]">{sub.receiptId}</span>
                    <L3StatusPill status={sub.status} />
                  </div>
                  <p className="font-medium text-[#0F172A]">
                    {sub.fullName} · {sub.phoneMasked}
                  </p>
                  <p className="text-[#64748B] text-[11px]">
                    Consent: {sub.consentVersion} · {sub.linkedApplicationId ?? 'Chưa liên kết ATS'}
                  </p>
                </div>
              ))}
            </CardBody>
          </Card>
        </div>
      )}

      {activeTab === 'duplicates' && selectedDup && (
        <Card>
          <CardHeader
            title="Đối chiếu cặp hồ sơ nghi trùng"
            subtitle={`Lý do: ${selectedDup.matchReason} (Độ trùng khớp ${selectedDup.confidence}%)`}
            right={<L3StatusPill status={selectedDup.status} />}
          />
          <CardBody className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-lg border border-[#D6E4FF] bg-[#EEF4FF]/50 p-4 space-y-2 text-xs">
                <p className="font-bold text-[#1646B8]">
                  HỒ SƠ CHÍNH ({primaryDupPerson?.code ?? selectedDup.primaryPersonId})
                </p>
                <p className="text-sm font-semibold text-[#0F172A]">{primaryDupPerson?.fullName}</p>
                <p className="font-mono text-[#475569]">
                  SĐT: {primaryDupPerson?.phoneMasked} · CCCD: {primaryDupPerson?.cccdMasked}
                </p>
                <p className="text-[#475569]">
                  Nguồn:{' '}
                  {primaryDupPerson
                    ? SOURCE_CHANNEL_LABELS[primaryDupPerson.sourceChannel] ??
                      primaryDupPerson.sourceChannel
                    : '—'}
                </p>
              </div>

              <div className="rounded-lg border border-[#F4D58D] bg-[#FEF6E4]/60 p-4 space-y-2 text-xs">
                <p className="font-bold text-[#A16207]">
                  HỒ SƠ NGHI TRÙNG ({suspectedDupPerson?.code ?? selectedDup.suspectedPersonId})
                </p>
                <p className="text-sm font-semibold text-[#0F172A]">
                  {suspectedDupPerson?.fullName ?? selectedDup.suspectedPersonId}
                </p>
                <p className="font-mono text-[#475569]">
                  SĐT: {suspectedDupPerson?.phoneMasked ?? 'Trùng số điện thoại'} · CCCD:{' '}
                  {suspectedDupPerson?.cccdMasked ?? 'Chờ xác minh'}
                </p>
                <p className="text-[#475569]">
                  Nguồn:{' '}
                  {suspectedDupPerson
                    ? SOURCE_CHANNEL_LABELS[suspectedDupPerson.sourceChannel] ??
                      suspectedDupPerson.sourceChannel
                    : 'Đối tác tuyển dụng'}
                </p>
              </div>
            </div>

            {selectedDup.status === 'OPEN' ? (
              currentRole.readOnly || !canResolveDup ? (
                <LockedButton
                  label="Duyệt gộp / tách hồ sơ"
                  reason="Chỉ Quản lý Vận hành (ACT-03) hoặc Trưởng dự án (ACT-12) mới có quyền duyệt gộp/tách hồ sơ."
                />
              ) : (
                <div className="space-y-3">
                  <TextInput
                    label="Ghi chú lý do xử lý trùng"
                    value={dupReason}
                    onChange={(e) => setDupReason(e.target.value)}
                  />
                  <div className="flex flex-wrap items-center gap-3">
                    <Button
                      variant="primary"
                      disabled={busy}
                      icon={<GitMerge className="w-4 h-4" />}
                      onClick={() => void handleResolveDup('MERGED')}
                    >
                      {busy ? 'Đang xử lý...' : 'Gộp thành 1 hồ sơ (MERGED)'}
                    </Button>
                    <Button
                      variant="secondary"
                      disabled={busy}
                      icon={<XCircle className="w-4 h-4" />}
                      onClick={() => void handleResolveDup('DISMISSED')}
                    >
                      Xác nhận 2 người khác nhau (DISMISSED)
                    </Button>
                  </div>
                </div>
              )
            ) : (
              <Callout
                tone="success"
                title={
                  selectedDup.status === 'MERGED'
                    ? 'Đã gộp hồ sơ'
                    : 'Đã xác nhận 2 người khác nhau'
                }
              >
                Người xử lý: <strong>{selectedDup.resolvedBy ?? 'Hệ thống'}</strong>. Quyết định đã
                được lưu vào lịch sử hệ thống.
              </Callout>
            )}
          </CardBody>
        </Card>
      )}

      {/* Modal: Verify Submission & Create Person/Application */}
      <Modal
        open={verifyOpen}
        onClose={() => setVerifyOpen(false)}
        title={`Xác minh & Liên kết Hồ sơ ATS — ${selectedSub?.receiptId ?? ''}`}
        subtitle="Sinh mã định danh độc lập (person_id), mã hóa PII vào Vault (pgcrypto) và tạo Application."
        size="lg"
        footer={
          <>
            <Button variant="secondary" disabled={busy} onClick={() => setVerifyOpen(false)}>
              Hủy
            </Button>
            <Button
              variant="primary"
              disabled={busy}
              onClick={(e) => void handleVerifySubmission(e)}
            >
              {busy ? 'Đang xác minh...' : 'Xác minh & Tạo hồ sơ ATS'}
            </Button>
          </>
        }
      >
        <form onSubmit={(e) => void handleVerifySubmission(e)} className="space-y-3">
          <SelectInput
            label="Liên kết ứng viên có sẵn (tùy chọn — bỏ trống để tạo person_id mới)"
            value={vPersonId}
            onChange={(e) => setVPersonId(e.target.value)}
            options={[
              { value: '', label: 'Tạo person_id mới hoàn toàn (khuyến nghị)' },
              ...visiblePersons.map((p) => ({
                value: p.personId,
                label: `${p.fullName} (${p.code} · ${p.phoneMasked})`,
              })),
            ]}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <TextInput
              label="Họ và tên"
              required
              value={vFullName}
              onChange={(e) => setVFullName(e.target.value)}
            />
            <TextInput
              label="Số điện thoại thật (mã hóa PII Vault)"
              value={vPhone}
              onChange={(e) => setVPhone(e.target.value)}
              placeholder="0912345678 (bỏ trống dùng SĐT đã nộp)"
            />
            <TextInput
              label="Số CCCD 12 số (bỏ trống → PENDING_VERIFICATION)"
              value={vNationalId}
              onChange={(e) => setVNationalId(e.target.value)}
              placeholder="031099001234"
            />
            <TextInput
              label="Ngày sinh"
              type="date"
              value={vDob}
              onChange={(e) => setVDob(e.target.value)}
            />
            <SelectInput
              label="Giới tính"
              value={vGender}
              onChange={(e) => setVGender(e.target.value as 'Nam' | 'Nữ' | 'Khác')}
              options={[
                { value: 'Nam', label: 'Nam' },
                { value: 'Nữ', label: 'Nữ' },
                { value: 'Khác', label: 'Khác' },
              ]}
            />
            <SelectInput
              label="Khu vực (Hub)"
              value={vHubId}
              onChange={(e) => setVHubId(e.target.value)}
              options={hubs.map((h) => ({ value: h.hubId, label: h.name }))}
            />
          </div>
        </form>
      </Modal>

      {/* Modal: Revert Merge */}
      <Modal
        open={Boolean(revertMergeId)}
        onClose={() => setRevertMergeId(null)}
        title={`Hoàn tác gộp hồ sơ — ${revertMergeId ?? ''}`}
        subtitle="Khôi phục hồ sơ applications & referrals về person_id cũ và đánh dấu is_reverted = true."
        footer={
          <>
            <Button variant="secondary" disabled={busy} onClick={() => setRevertMergeId(null)}>
              Hủy
            </Button>
            <Button variant="danger" disabled={busy} onClick={(e) => void handleRevertMerge(e)}>
              {busy ? 'Đang tách...' : 'Xác nhận hoàn tác'}
            </Button>
          </>
        }
      >
        <form onSubmit={(e) => void handleRevertMerge(e)} className="space-y-3">
          <TextareaInput
            label="Lý do hoàn tác gộp hồ sơ"
            required
            value={revertReason}
            onChange={(e) => setRevertReason(e.target.value)}
          />
        </form>
      </Modal>

      <CsvImportPreviewPanel
        title="Kiểm tra nhanh file CSV ứng viên trước khi nhập hàng loạt"
        onConfirm={(rows) => {
          setToast({
            ok: true,
            text: `Đã xác thực ${rows.length} dòng CSV hợp lệ, sẵn sàng gửi lên quy trình tiếp nhận.`,
          });
        }}
      />

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default IntakePage;
