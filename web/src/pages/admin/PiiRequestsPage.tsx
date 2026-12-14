import React, { useMemo, useState } from 'react';
import {
  UserX,
  Clock,
  ShieldCheck,
  FileCheck2,
  Eye,
  Lock,
  Plus,
  KeyRound,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { useNevantaStore } from '../../store/useNevantaStore';
import { PageHeader } from '../../components/layout';
import { resolveUserName } from '../../utils/displayNames';
import {
  KpiCard,
  Card,
  CardHeader,
  CardBody,
  FilterBar,
  SelectInput,
  TextInput,
  DataTable,
  L3StatusPill,
  StatusPill,
  Callout,
  Button,
  LockedButton,
  ReadOnlyField,
  Modal,
  ToastBanner,
  type ToastMessage,
  type DataTableColumn,
} from '../../components/ui';
import type { DataRequest, RevealedPersonPii } from '../../types/domain';

const REQUEST_TYPE_LABELS: Record<DataRequest['requestType'], string> = {
  ACCESS: 'Xem dữ liệu cá nhân',
  CORRECTION: 'Chỉnh sửa thông tin',
  RECTIFY: 'Sửa thông tin cá nhân',
  DELETE: 'Xóa dữ liệu cá nhân',
  ERASE: 'Xóa / Ẩn danh thông tin',
  ERASURE: 'Xóa / Ẩn danh thông tin',
  REVOKE_CONSENT: 'Thu hồi đồng ý chia sẻ',
  WITHDRAW_CONSENT: 'Rút lại đồng ý chia sẻ',
};

const DISPOSAL_METHOD_LABELS: Record<string, string> = {
  DELETE: 'Xóa dữ liệu (DELETE)',
  ANONYMIZE: 'Ẩn danh PII (ANONYMIZE)',
  ARCHIVE: 'Lưu trữ an toàn (ARCHIVE)',
};

const formatVnDate = (iso?: string) => {
  if (!iso) return '—';
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
};

const INTAKE_CHANNEL_LABELS: Record<string, string> = {
  zalo: 'Zalo',
  email: 'Email',
  phone: 'Điện thoại',
  direct: 'Trực tiếp',
  in_person: 'Trực tiếp',
  onsite_direct: 'Trực tiếp tại nhà máy',
  web_portal: 'Cổng tuyển dụng',
};

const formatIntakeChannel = (channel: string): string =>
  INTAKE_CHANNEL_LABELS[channel.trim().toLowerCase()] ?? channel;

const PiiRequestsPage: React.FC = () => {
  const {
    currentRole,
    dataRequests,
    persons,
    consents,
    submissions,
    retentionPolicies,
    isHubVisible,
    revealPersonPii,
    ingestPersonPii,
    processDataRequest,
  } = useNevantaStore();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedId, setSelectedId] = useState<string>(dataRequests[0]?.requestId ?? '');

  // PII Vault Reveal & Ingest
  const [vaultPersonId, setVaultPersonId] = useState(persons[0]?.personId ?? '');
  const [vaultReason, setVaultReason] = useState('Đối chiếu hồ sơ tuyển dụng / I18');
  const [revealedPii, setRevealedPii] = useState<RevealedPersonPii | null>(null);
  const [ingestOpen, setIngestOpen] = useState(false);
  const [ingestPhone, setIngestPhone] = useState('0912345678');
  const [ingestNationalId, setIngestNationalId] = useState('031099001234');
  const [ingestAddress, setIngestAddress] = useState('Hải Phòng');

  // Create I18 Request Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newPersonId, setNewPersonId] = useState(persons[0]?.personId ?? '');
  const [newReqType, setNewReqType] = useState<DataRequest['requestType']>('ERASE');
  const [newChannel, setNewChannel] = useState('zalo');
  const [newOnBehalfOf, setNewOnBehalfOf] = useState('');

  // Result of 6-location erasure
  const [lastPurgedStores, setLastPurgedStores] = useState<string[]>([]);

  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const visiblePersons = useMemo(
    () => persons.filter((p) => isHubVisible(p.hubId)),
    [persons, isHubVisible]
  );

  const filtered = useMemo(() => {
    return dataRequests
      .filter((r) => statusFilter === 'ALL' || r.status === statusFilter)
      .filter((r) => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        const p = persons.find((x) => x.personId === r.personId);
        return (
          r.requestId.toLowerCase().includes(q) ||
          (p?.fullName.toLowerCase().includes(q) ?? false) ||
          (p?.code.toLowerCase().includes(q) ?? false)
        );
      });
  }, [dataRequests, statusFilter, search, persons]);

  const selected = filtered.find((r) => r.requestId === selectedId) ?? filtered[0] ?? null;

  const getPerson = (personId: string) => persons.find((p) => p.personId === personId);

  const canCreateI18 =
    !currentRole.readOnly &&
    ['ACT-04', 'ACT-05', 'ACT-11', 'ACT-14', 'ACT-12'].includes(currentRole.roleId);
  const canExecuteI18 =
    !currentRole.readOnly && ['ACT-11', 'ACT-14', 'ACT-12'].includes(currentRole.roleId);

  const handleRevealPii = async () => {
    const pid = vaultPersonId || visiblePersons[0]?.personId;
    if (!pid) return;
    setSubmitting(true);
    try {
      const res = await revealPersonPii(pid, vaultReason.trim() || 'OPERATIONAL_VERIFICATION');
      setToast({ ok: res.ok, text: res.message });
      if (res.ok && res.data) {
        setRevealedPii(res.data);
      } else {
        setRevealedPii(null);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleIngestPii = async (e: React.FormEvent) => {
    e.preventDefault();
    const pid = vaultPersonId || visiblePersons[0]?.personId;
    if (!pid) return;
    setSubmitting(true);
    try {
      const res = await ingestPersonPii({
        personId: pid,
        phone: ingestPhone.trim(),
        nationalId: ingestNationalId.trim(),
        address: ingestAddress.trim() || undefined,
      });
      setToast({ ok: res.ok, text: res.message });
      if (res.ok) setIngestOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateDataRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    const pid = newPersonId || visiblePersons[0]?.personId;
    if (!pid) return;
    const pObj = getPerson(pid);
    setSubmitting(true);
    try {
      const res = await processDataRequest('CREATE', {
        person_id: pid,
        request_type: newReqType,
        intake_channel: newChannel,
        on_behalf_of: newOnBehalfOf.trim() || pObj?.fullName || pid,
      });
      setToast({ ok: res.ok, text: res.message });
      if (res.ok) {
        if (res.data?.requestId) setSelectedId(res.data.requestId);
        setCreateOpen(false);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleProcessAction = async (
    requestId: string,
    action: 'VERIFY' | 'EXECUTE' | 'WITHDRAW_CONSENT'
  ) => {
    setSubmitting(true);
    try {
      const res = await processDataRequest(action, { request_id: requestId });
      setToast({ ok: res.ok, text: res.message });
      if (res.ok && res.data?.affectedStores?.length) {
        setLastPurgedStores(res.data.affectedStores);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const columns: DataTableColumn<DataRequest>[] = [
    {
      key: 'req',
      header: 'Người yêu cầu',
      render: (r) => {
        const p = getPerson(r.personId);
        return (
          <div>
            <p className="font-semibold text-[#0F172A]">
              {p ? p.fullName : r.personId} · {REQUEST_TYPE_LABELS[r.requestType] ?? r.requestType}
            </p>
            <p className="text-xs text-[#64748B] font-mono">
              {r.requestId} · SĐT: {p?.phoneMasked ?? '•••'} · CCCD: {p?.cccdMasked ?? '•••'}
            </p>
          </div>
        );
      },
    },
    {
      key: 'type',
      header: 'Loại yêu cầu',
      render: (r) => (
        <StatusPill label={REQUEST_TYPE_LABELS[r.requestType] ?? r.requestType} tone="info" />
      ),
    },
    {
      key: 'due',
      header: 'Hạn xử lý',
      render: (r) => (
        <span className="font-mono text-xs tabular-nums text-[#475569]">
          {formatVnDate(r.dueAt)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Trạng thái',
      render: (r) => <L3StatusPill status={r.status} />,
    },
  ];

  const openOrOverdue = dataRequests.filter(
    (r) =>
      r.status === 'OPEN' ||
      r.status === 'NEW' ||
      r.status === 'IN_PROGRESS' ||
      r.status === 'OVERDUE'
  ).length;

  return (
    <div className="space-y-5">
      <PageHeader
        title="PII Vault & Quyền dữ liệu cá nhân (I18 / UC-24)"
        subtitle="Giải mã PII có kiểm soát (chỉ ACT-04 / ACT-12 theo Hub), xác minh danh tính và ẩn danh/xóa PII đồng bộ trên đủ 6 vị trí lưu trữ."
        badge={{ label: 'pgcrypto Vault · 6 vị trí xóa I18', tone: 'info' }}
        actions={
          canCreateI18 ? (
            <Button
              icon={<Plus className="w-4 h-4" />}
              onClick={() => {
                setNewPersonId(visiblePersons[0]?.personId ?? '');
                setCreateOpen(true);
              }}
              disabled={submitting}
            >
              Tiếp nhận yêu cầu I18
            </Button>
          ) : (
            <StatusPill label="Chế độ chỉ đọc" tone="neutral" />
          )
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Tổng yêu cầu I18"
          value={dataRequests.length}
          unit="yêu cầu"
          icon={<UserX className="w-4 h-4" />}
          variant="hero"
        />
        <KpiCard
          label="Đang chờ xử lý"
          value={openOrOverdue}
          unit="yêu cầu"
          icon={<Clock className="w-4 h-4" />}
          variant={openOrOverdue > 0 ? 'warning' : 'neutral'}
        />
        <KpiCard
          label="Đồng ý đã ghi nhận"
          value={consents.filter((c) => c.consentStatus === 'GRANTED').length || submissions.filter((s) => s.consentGranted).length}
          unit="lượt"
          icon={<FileCheck2 className="w-4 h-4" />}
          variant="neutral"
        />
        <KpiCard
          label="Đã rút đồng ý (WITHDRAWN)"
          value={consents.filter((c) => c.consentStatus === 'WITHDRAWN').length}
          unit="người"
          icon={<ShieldAlert className="w-4 h-4" />}
          variant="danger"
        />
      </div>

      {/* PII Vault Card */}
      <Card>
        <CardHeader
          title="Kho lưu trữ mã hóa PII Vault (person_pii)"
          subtitle="Chỉ Tuyển dụng (ACT-04) hoặc Trưởng dự án (ACT-12) trong đúng Hub được giải mã SĐT/CCCD/Địa chỉ; mọi truy cập đều ghi Audit Log."
          right={<KeyRound className="w-4 h-4 text-[#1D5CE5]" />}
        />
        <CardBody className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-4">
              <SelectInput
                label="Chọn người lao động"
                value={vaultPersonId || visiblePersons[0]?.personId || ''}
                onChange={(e) => {
                  setVaultPersonId(e.target.value);
                  setRevealedPii(null);
                }}
                options={visiblePersons.map((p) => ({
                  value: p.personId,
                  label: `${p.code} — ${p.fullName} (${p.phoneMasked})${p.isAnonymized ? ' [ĐÃ ẨN DANH]' : ''}`,
                }))}
              />
            </div>
            <div className="md:col-span-4">
              <TextInput
                label="Lý do giải mã (ghi Audit Log)"
                value={vaultReason}
                onChange={(e) => setVaultReason(e.target.value)}
              />
            </div>
            <div className="md:col-span-4 flex flex-wrap gap-2">
              <Button
                icon={<Eye className="w-4 h-4" />}
                onClick={handleRevealPii}
                disabled={submitting || visiblePersons.length === 0}
              >
                Giải mã xem PII gốc
              </Button>
              {!currentRole.readOnly && (
                <Button
                  variant="secondary"
                  icon={<Lock className="w-4 h-4" />}
                  onClick={() => setIngestOpen(true)}
                  disabled={submitting || visiblePersons.length === 0}
                >
                  Nhập PII vào Vault
                </Button>
              )}
            </div>
          </div>

          {revealedPii && (
            <div className="rounded-lg border border-[#D6E4FF] bg-[#EEF4FF]/50 p-3.5 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <ReadOnlyField label="Số điện thoại gốc" value={revealedPii.phone} mono />
              <ReadOnlyField label="Số CCCD gốc" value={revealedPii.nationalId} mono />
              <ReadOnlyField label="Địa chỉ" value={revealedPii.address ?? '—'} />
            </div>
          )}
        </CardBody>
      </Card>

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Tìm theo mã yêu cầu, mã ứng viên, họ tên..."
      >
        <div className="w-full sm:w-48">
          <SelectInput
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { value: 'ALL', label: 'Tất cả trạng thái' },
              { value: 'OPEN', label: 'Đang mở' },
              { value: 'IN_PROGRESS', label: 'Đã xác minh (Đang xử lý)' },
              { value: 'RESOLVED', label: 'Đã hoàn tất' },
              { value: 'OVERDUE', label: 'Quá hạn' },
            ]}
          />
        </div>
      </FilterBar>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-4">
          <DataTable
            columns={columns}
            data={filtered}
            rowKey={(r) => r.requestId}
            selectedKey={selected?.requestId}
            onSelectRow={(r) => setSelectedId(r.requestId)}
            sourceFooter="Số điện thoại và CCCD luôn được che mặc định trên giao diện."
          />

          <Card>
            <CardHeader
              title="Chính sách lưu trữ hồ sơ (retention_policies)"
              subtitle="Thời hạn lưu trữ và tự động ẩn thông tin theo quy định I18"
            />
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="bg-[#F1F5FA] border-b border-[#E4EAF2] text-xs font-semibold text-[#475569]">
                    <th className="px-4 py-2.5">Mã</th>
                    <th className="px-4 py-2.5">Nhóm dữ liệu</th>
                    <th className="px-4 py-2.5">Bảng mục tiêu</th>
                    <th className="px-4 py-2.5">Phạm vi</th>
                    <th className="px-4 py-2.5">Thời hạn</th>
                    <th className="px-4 py-2.5">Xử lý hết hạn</th>
                    <th className="px-4 py-2.5">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4EAF2]">
                  {retentionPolicies.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-6 text-center text-xs text-[#64748B]">
                        Chưa có chính sách lưu trữ nào được cấu hình trong hệ thống.
                      </td>
                    </tr>
                  ) : (
                    retentionPolicies.map((rp) => (
                      <tr key={rp.retentionPolicyId}>
                        <td className="px-4 py-2.5 font-mono text-xs text-[#1D5CE5] whitespace-nowrap">
                          {rp.retentionPolicyId}
                        </td>
                        <td className="px-4 py-2.5 font-medium text-[#0F172A]">
                          {rp.dataCategory}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-xs text-[#475569]">
                          {rp.targetTable}
                        </td>
                        <td className="px-4 py-2.5 text-xs text-[#475569]">{rp.targetScope}</td>
                        <td className="px-4 py-2.5 text-[#475569] tabular-nums whitespace-nowrap">
                          {rp.retentionDays} ngày
                        </td>
                        <td className="px-4 py-2.5 text-xs text-[#64748B]">
                          {DISPOSAL_METHOD_LABELS[rp.disposalMethod] ?? rp.disposalMethod}
                        </td>
                        <td className="px-4 py-2.5">
                          <L3StatusPill status={rp.policyStatus} />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        <div className="lg:col-span-5 space-y-4">
          {selected && (
            <Card>
              <CardHeader
                title={`Chi tiết yêu cầu — ${selected.requestId}`}
                subtitle={REQUEST_TYPE_LABELS[selected.requestType] ?? selected.requestType}
                right={<L3StatusPill status={selected.status} />}
              />
              <CardBody className="space-y-4">
                <Callout tone="info" title="Xác minh & Xóa 6 vị trí PII (UC-24)">
                  <p>
                    Bắt buộc xác minh danh tính (<code className="font-mono">VERIFY</code>) trước khi thực thi xóa/ẩn danh (<code className="font-mono">EXECUTE</code>) trên đủ 6 vị trí: <code className="font-mono">person_pii</code>, <code className="font-mono">application_submissions</code>, <code className="font-mono">checkpoint_observations</code>, <code className="font-mono">support_cases</code>, <code className="font-mono">workspace_documents</code> và <code className="font-mono">backups_purge_queue</code>.
                  </p>
                </Callout>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <ReadOnlyField
                    label="Người lao động"
                    value={getPerson(selected.personId)?.fullName ?? selected.personId}
                  />
                  <ReadOnlyField label="Hạn xử lý" value={formatVnDate(selected.dueAt)} mono />
                  <ReadOnlyField
                    label="Trạng thái xác minh"
                    value={selected.verificationStatus ?? 'CHƯA XÁC MINH'}
                    mono
                  />
                  <ReadOnlyField
                    label="Kênh tiếp nhận"
                    value={formatIntakeChannel(selected.onBehalfOfMeta.intakeChannel)}
                  />
                </div>

                <ReadOnlyField
                  label="Người ghi nhận & Người gửi"
                  value={`${resolveUserName(selected.onBehalfOfMeta.recordedBy)} · ${selected.onBehalfOfMeta.onBehalfOf}`}
                />

                {lastPurgedStores.length > 0 && (
                  <Callout tone="success" title="Đã xử lý đồng bộ trên 6 vị trí lưu trữ PII">
                    <ul className="list-disc pl-4 text-xs space-y-0.5">
                      {lastPurgedStores.map((st) => (
                        <li key={st} className="font-mono">
                          {st}
                        </li>
                      ))}
                    </ul>
                  </Callout>
                )}

                <div className="pt-2 border-t border-[#E4EAF2] space-y-2">
                  <p className="text-xs font-semibold text-[#475569]">
                    Quy trình xử lý yêu cầu I18
                  </p>
                  {canExecuteI18 ? (
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={submitting || selected.verificationStatus === 'VERIFIED'}
                        onClick={() => handleProcessAction(selected.requestId, 'VERIFY')}
                      >
                        1. Xác minh danh tính (VERIFY)
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        icon={<Trash2 className="w-3.5 h-3.5" />}
                        disabled={submitting || selected.status === 'RESOLVED'}
                        onClick={() => handleProcessAction(selected.requestId, 'EXECUTE')}
                      >
                        2. Thực thi xóa 6 vị trí
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={submitting || selected.status === 'RESOLVED'}
                        onClick={() => handleProcessAction(selected.requestId, 'WITHDRAW_CONSENT')}
                      >
                        Rút đồng ý (Chặn Job Fit)
                      </Button>
                    </div>
                  ) : (
                    <LockedButton
                      label="Xác minh & Thực thi xóa PII"
                      reason={
                        currentRole.readOnly
                          ? 'Tài khoản này ở chế độ Chỉ xem.'
                          : 'Chỉ Pháp chế (ACT-11), IT (ACT-14) hoặc Trưởng dự án (ACT-12) được xác minh & thực thi I18.'
                      }
                    />
                  )}
                </div>
              </CardBody>
            </Card>
          )}

          <Card>
            <CardHeader
              title="Trạng thái đồng ý dữ liệu cá nhân (consents)"
              subtitle="Rút đồng ý (WITHDRAWN) sẽ tự động chặn chấm Job Fit mới"
            />
            <CardBody className="space-y-2.5">
              {consents.length === 0
                ? submissions.slice(0, 4).map((s) => (
                    <div
                      key={s.submissionId}
                      className="rounded-lg border border-[#E4EAF2] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[#0F172A] truncate">
                          {s.fullName} ({s.phoneMasked})
                        </p>
                        <p className="text-[#64748B] font-mono">Mã biên nhận: {s.receiptId}</p>
                      </div>
                      <StatusPill label="Đã đồng ý" tone="success" />
                    </div>
                  ))
                : consents.slice(0, 6).map((c) => (
                    <div
                      key={c.consentId}
                      className="rounded-lg border border-[#E4EAF2] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[#0F172A] truncate">
                          {c.personId ? getPerson(c.personId)?.fullName ?? c.personId : 'Ứng viên công khai'} · {c.noticeVersion}
                        </p>
                        <p className="text-[#64748B] font-mono">{c.consentId}</p>
                      </div>
                      <StatusPill
                        label={c.consentStatus === 'WITHDRAWN' ? 'Đã rút đồng ý' : 'Đã đồng ý'}
                        tone={c.consentStatus === 'WITHDRAWN' ? 'danger' : 'success'}
                      />
                    </div>
                  ))}
            </CardBody>
          </Card>
        </div>
      </div>

      {/* Ingest PII Modal */}
      <Modal
        open={ingestOpen}
        onClose={() => setIngestOpen(false)}
        title="Mã hóa & Lưu PII vào Vault (person_pii)"
        subtitle="Dữ liệu gốc được mã hóa pgcrypto trong PostgreSQL và trả về bản che hiển thị."
        footer={
          <>
            <Button variant="secondary" onClick={() => setIngestOpen(false)}>
              Hủy
            </Button>
            <Button onClick={handleIngestPii} disabled={submitting}>
              {submitting ? 'Đang mã hóa...' : 'Lưu vào Vault'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleIngestPii} className="space-y-3">
          <TextInput
            label="Số điện thoại thật"
            required
            value={ingestPhone}
            onChange={(e) => setIngestPhone(e.target.value)}
          />
          <TextInput
            label="Số CCCD thật"
            required
            value={ingestNationalId}
            onChange={(e) => setIngestNationalId(e.target.value)}
          />
          <TextInput
            label="Địa chỉ cư trú"
            value={ingestAddress}
            onChange={(e) => setIngestAddress(e.target.value)}
          />
        </form>
      </Modal>

      {/* Create Data Request Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Tiếp nhận yêu cầu dữ liệu cá nhân I18 (UC-24)"
        subtitle="Ghi nhận yêu cầu xem, sửa, xóa/ẩn danh hoặc rút lại đồng ý của người lao động."
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Hủy
            </Button>
            <Button onClick={handleCreateDataRequest} disabled={submitting}>
              {submitting ? 'Đang tạo...' : 'Tạo yêu cầu I18'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateDataRequest} className="space-y-3">
          <SelectInput
            label="Người lao động"
            required
            value={newPersonId || visiblePersons[0]?.personId || ''}
            onChange={(e) => setNewPersonId(e.target.value)}
            options={visiblePersons.map((p) => ({
              value: p.personId,
              label: `${p.code} — ${p.fullName}`,
            }))}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <SelectInput
              label="Loại yêu cầu"
              value={newReqType}
              onChange={(e) => setNewReqType(e.target.value as DataRequest['requestType'])}
              options={[
                { value: 'ERASE', label: 'Xóa / Ẩn danh (ERASE)' },
                { value: 'WITHDRAW_CONSENT', label: 'Rút đồng ý (WITHDRAW_CONSENT)' },
                { value: 'ACCESS', label: 'Xem dữ liệu (ACCESS)' },
                { value: 'RECTIFY', label: 'Chỉnh sửa dữ liệu (RECTIFY)' },
              ]}
            />
            <SelectInput
              label="Kênh tiếp nhận"
              value={newChannel}
              onChange={(e) => setNewChannel(e.target.value)}
              options={[
                { value: 'zalo', label: 'Zalo' },
                { value: 'email', label: 'Email' },
                { value: 'phone', label: 'Điện thoại' },
                { value: 'onsite_direct', label: 'Trực tiếp' },
              ]}
            />
          </div>
          <TextInput
            label="Người gửi yêu cầu (on_behalf_of)"
            value={newOnBehalfOf}
            onChange={(e) => setNewOnBehalfOf(e.target.value)}
            placeholder="Để trống sẽ tự điền tên người lao động"
          />
        </form>
      </Modal>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default PiiRequestsPage;
