import React, { useState, useMemo } from 'react';
import { UserCheck, AlertTriangle, Users, FileCheck2, GitMerge, XCircle } from 'lucide-react';
import { useNevantaStore } from '../../store/useNevantaStore';
import { PageHeader } from '../../components/layout';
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
  ReadOnlyField,
  ToastBanner,
  type ToastMessage,
} from '../../components/ui';

const SOURCE_CHANNEL_LABELS: Record<string, string> = {
  WEB_DIRECT: 'Nộp qua Website',
  INTERNAL_RECRUITER: 'Tuyển dụng nội bộ',
  PARTNER_VMS: 'Đối tác cung ứng',
};

export const IntakePage: React.FC = () => {
  const {
    currentRole,
    persons,
    submissions,
    duplicates,
    applications,
    hubs,
    isHubVisible,
    resolveDuplicate,
    advanceApplicationStatus,
  } = useNevantaStore();

  const [activeTab, setActiveTab] = useState<'intake' | 'duplicates'>('intake');
  const [selectedPersonId, setSelectedPersonId] = useState<string>(persons[0]?.personId ?? '');
  const [selectedDupId, setSelectedDupId] = useState<string>(duplicates[0]?.candidateId ?? '');
  const [toast, setToast] = useState<ToastMessage | null>(null);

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

  const handleResolveDup = (decision: 'MERGED' | 'DISMISSED') => {
    if (!selectedDup) return;
    const res = resolveDuplicate(selectedDup.candidateId, decision);
    setToast({ ok: res.ok, text: res.message });
  };

  const handleVerifyPersonApp = (personId: string) => {
    const pendingApp = applications.find(
      (a) => a.personId === personId && a.applicationStatus === 'PENDING_VERIFICATION'
    );
    if (!pendingApp) {
      setToast({ ok: false, text: 'Ứng viên này không có hồ sơ đang chờ xác minh.' });
      return;
    }
    const res = advanceApplicationStatus(
      pendingApp.applicationId,
      'RECEIVED',
      'Đã xác minh CCCD/SĐT và chuyển hồ sơ vào danh sách tiếp nhận.'
    );
    setToast({ ok: res.ok, text: res.message });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Tiếp nhận Hồ sơ Ứng viên"
        subtitle="Xác minh thông tin ứng viên mới từ các kênh tuyển dụng và xử lý các hồ sơ nghi trùng."
        badge={{
          label: openDuplicates.length > 0 ? `${openDuplicates.length} hồ sơ nghi trùng` : 'Không có hồ sơ nghi trùng',
          tone: openDuplicates.length > 0 ? 'warning' : 'success',
        }}
      />

      {/* 4-Col KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          variant="hero"
          label="Chờ xác minh thông tin"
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
        <KpiCard
          label="Đơn nộp từ Website"
          value={submissions.length}
          unit="lượt nộp"
          icon={<FileCheck2 className="w-4 h-4" />}
        />
      </div>

      {/* Amber Alert Banner when duplicate_candidates detected */}
      {openDuplicates.length > 0 && (
        <Callout tone="warning" title="Phát hiện hồ sơ nghi trùng">
          Có <strong>{openDuplicates.length}</strong> cặp ứng viên có dấu hiệu trùng số điện thoại,
          CCCD hoặc nhiều nguồn giới thiệu. Khi gộp hồ sơ, hệ thống sẽ kiểm tra lại nguồn giới thiệu
          và tạm giữ phí đối tác nếu có tranh chấp.
        </Callout>
      )}

      <Card>
        <div className="px-5 pt-3">
          <UnderlineTabs
            activeId={activeTab}
            onChange={(id) => setActiveTab(id as 'intake' | 'duplicates')}
            tabs={[
              {
                id: 'intake',
                label: 'Danh sách Ứng viên',
                count: visiblePersons.length,
              },
              {
                id: 'duplicates',
                label: 'Hồ sơ Nghi trùng',
                count: duplicates.length,
              },
            ]}
          />
        </div>

        <CardBody className="p-0">
          {activeTab === 'intake' ? (
            <DataTable
              data={visiblePersons}
              rowKey={(p) => p.personId}
              selectedKey={selectedPerson?.personId}
              onSelectRow={(p) => setSelectedPersonId(p.personId)}
              sourceFooter="Danh sách ứng viên đã che thông tin nhạy cảm"
              columns={[
                {
                  key: 'person',
                  header: 'Ứng viên',
                  render: (p) => (
                    <div>
                      <p className="font-semibold text-[#0F172A]">{p.fullName}</p>
                      <p className="text-xs text-[#64748B] tabular-nums">{p.code}</p>
                    </div>
                  ),
                },
                {
                  key: 'pii',
                  header: 'SĐT & CCCD',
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
                      <p className="text-xs text-[#64748B]">{SOURCE_CHANNEL_LABELS[p.sourceChannel] ?? p.sourceChannel}</p>
                    </div>
                  ),
                },
                {
                  key: 'verified',
                  header: 'Xác minh',
                  render: (p) => (
                    <StatusPill
                      label={p.verified ? 'Đã xác minh' : 'Chờ xác minh'}
                      tone={p.verified ? 'success' : 'warning'}
                    />
                  ),
                },
              ]}
            />
          ) : (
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
          )}
        </CardBody>
      </Card>

      {/* 7:5 Inspector Section */}
      {activeTab === 'intake' && selectedPerson && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <Card className="lg:col-span-7 min-w-0">
            <CardHeader
              title={selectedPerson.fullName}
              subtitle={`Mã ứng viên: ${selectedPerson.code} · Nguồn: ${SOURCE_CHANNEL_LABELS[selectedPerson.sourceChannel] ?? selectedPerson.sourceChannel} · Năm sinh: ${selectedPerson.dobYear}`}
              right={
                <StatusPill
                  label={selectedPerson.verified ? 'Đã xác minh' : 'Chờ xác minh'}
                  tone={selectedPerson.verified ? 'success' : 'warning'}
                />
              }
            />
            <CardBody className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <ReadOnlyField label="Số điện thoại" value={selectedPerson.phoneMasked} mono />
                <ReadOnlyField label="Mã đối chiếu SĐT" value="Đã mã hóa đối chiếu trùng" />
                <ReadOnlyField label="Số CCCD" value={selectedPerson.cccdMasked} mono />
                <ReadOnlyField label="Khu vực quản lý" value={hubMap[selectedPerson.hubId] ?? selectedPerson.hubId} />
              </div>

              {!selectedPerson.verified && !currentRole.readOnly && (
                <Button
                  variant="primary"
                  icon={<UserCheck className="w-4 h-4" />}
                  onClick={() => handleVerifyPersonApp(selectedPerson.personId)}
                >
                  Xác minh thông tin & Tiếp nhận hồ sơ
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
                    Đã đồng ý điều khoản bảo mật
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
                  Nguồn: {primaryDupPerson ? (SOURCE_CHANNEL_LABELS[primaryDupPerson.sourceChannel] ?? primaryDupPerson.sourceChannel) : '—'}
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
                  Nguồn: {suspectedDupPerson ? (SOURCE_CHANNEL_LABELS[suspectedDupPerson.sourceChannel] ?? suspectedDupPerson.sourceChannel) : 'Đối tác tuyển dụng'}
                </p>
              </div>
            </div>

            {selectedDup.status === 'OPEN' ? (
              currentRole.readOnly || !canResolveDup ? (
                <LockedButton
                  label="Duyệt gộp / tách hồ sơ"
                  reason="Chỉ Quản lý Vận hành hoặc Trưởng dự án mới có quyền duyệt gộp/tách hồ sơ."
                />
              ) : (
                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    variant="primary"
                    icon={<GitMerge className="w-4 h-4" />}
                    onClick={() => handleResolveDup('MERGED')}
                  >
                    Gộp thành 1 hồ sơ
                  </Button>
                  <Button
                    variant="secondary"
                    icon={<XCircle className="w-4 h-4" />}
                    onClick={() => handleResolveDup('DISMISSED')}
                  >
                    Xác nhận 2 người khác nhau
                  </Button>
                </div>
              )
            ) : (
              <Callout
                tone="success"
                title={selectedDup.status === 'MERGED' ? 'Đã gộp hồ sơ' : 'Đã xác nhận 2 người khác nhau'}
              >
                Người xử lý: <strong>{selectedDup.resolvedBy ?? 'Hệ thống'}</strong>. Quyết định đã
                được lưu vào lịch sử hệ thống.
              </Callout>
            )}
          </CardBody>
        </Card>
      )}

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default IntakePage;
