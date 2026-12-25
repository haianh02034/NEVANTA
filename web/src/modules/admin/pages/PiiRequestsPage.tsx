import React, { useMemo, useState } from 'react';
import {
  UserX,
  Clock,
  FileCheck2,
  Eye,
  Lock,
  Plus,
  KeyRound,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { useNevantaStore } from '../../../store/useNevantaStore';
import { PageHeader } from '../../../components/layout';
import { resolveUserName } from '../../../utils/displayNames';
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
} from '../../../components/ui';
import type { DataRequest, RevealedPersonPii } from '../../../types/domain';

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
  DELETE: 'Xóa dữ liệu',
  ANONYMIZE: 'Ẩn danh thông tin',
  ARCHIVE: 'Lưu trữ an toàn',
};

const VERIFICATION_STATUS_LABELS: Record<string, string> = {
  VERIFIED: 'Đã xác minh',
  PENDING: 'Chưa xác minh',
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

  // Reveal & Ingest
  const [vaultPersonId, setVaultPersonId] = useState(persons[0]?.personId ?? '');
  const [vaultReason, setVaultReason] = useState('Đối chiếu hồ sơ tuyển dụng');
  const [revealedPii, setRevealedPii] = useState<RevealedPersonPii | null>(null);
  const [ingestOpen, setIngestOpen] = useState(false);
  const [ingestPhone, setIngestPhone] = useState('0912345678');
  const [ingestNationalId, setIngestNationalId] = useState('031099001234');
  const [ingestAddress, setIngestAddress] = useState('Hải Phòng');

  // Create Request Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newPersonId, setNewPersonId] = useState(persons[0]?.personId ?? '');
  const [newReqType, setNewReqType] = useState<DataRequest['requestType']>('ERASE');
  const [newChannel, setNewChannel] = useState('zalo');
  const [newOnBehalfOf, setNewOnBehalfOf] = useState('');

  // Result of erasure
  const [lastPurgedCount, setLastPurgedCount] = useState<number>(0);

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
      const res = await revealPersonPii(pid, vaultReason.trim() || 'Đối chiếu hồ sơ');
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
        setLastPurgedCount(res.data.affectedStores.length);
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
            <p className="font-semibold text-[#0F172A]">{p ? p.fullName : r.personId}</p>
            <p className="text-xs text-[#64748B] tabular-nums">
              SĐT: {p?.phoneMasked ?? '•••'} · CCCD: {p?.cccdMasked ?? '•••'}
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
        <span className="text-xs tabular-nums text-[#475569] whitespace-nowrap">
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
        title="Bảo mật thông tin cá nhân"
        subtitle="Tra cứu SĐT/CCCD có kiểm soát, tiếp nhận và xử lý yêu cầu xem, sửa hoặc xóa dữ liệu cá nhân của người lao động."
        actions={
          canCreateI18 ? (
            <Button
              size="sm"
              icon={<Plus className="w-4 h-4" />}
              onClick={() => {
                setNewPersonId(visiblePersons[0]?.personId ?? '');
                setCreateOpen(true);
              }}
              disabled={submitting}
            >
              Tiếp nhận yêu cầu mới
            </Button>
          ) : (
            <StatusPill label="Chỉ xem" tone="neutral" />
          )
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Tổng yêu cầu"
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
          label="Đồng ý chia sẻ"
          value={
            consents.filter((c) => c.consentStatus === 'GRANTED').length ||
            submissions.filter((s) => s.consentGranted).length
          }
          unit="lượt"
          icon={<FileCheck2 className="w-4 h-4" />}
          variant="neutral"
        />
        <KpiCard
          label="Đã rút đồng ý"
          value={consents.filter((c) => c.consentStatus === 'WITHDRAWN').length}
          unit="người"
          icon={<ShieldAlert className="w-4 h-4" />}
          variant="danger"
        />
      </div>

      {/* Secure Lookup Card */}
      <Card>
        <CardHeader
          title="Tra cứu thông tin bảo mật (SĐT / CCCD)"
          subtitle="Chỉ Tuyển dụng hoặc Trưởng dự án đúng khu vực mới được xem số gốc; mọi lượt xem đều được ghi nhận."
          right={<KeyRound className="w-4 h-4 text-[#1D5CE5]" />}
        />
        <CardBody className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-4">
              <SelectInput
                label="Người lao động"
                value={vaultPersonId || visiblePersons[0]?.personId || ''}
                onChange={(e) => {
                  setVaultPersonId(e.target.value);
                  setRevealedPii(null);
                }}
                options={visiblePersons.map((p) => ({
                  value: p.personId,
                  label: `${p.fullName} (${p.phoneMasked})${p.isAnonymized ? ' — Đã ẩn danh' : ''}`,
                }))}
              />
            </div>
            <div className="md:col-span-4">
              <TextInput
                label="Lý do tra cứu"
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
                Xem SĐT / CCCD gốc
              </Button>
              {!currentRole.readOnly && (
                <Button
                  variant="secondary"
                  icon={<Lock className="w-4 h-4" />}
                  onClick={() => setIngestOpen(true)}
                  disabled={submitting || visiblePersons.length === 0}
                >
                  Cập nhật thông tin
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
        searchPlaceholder="Tìm theo họ tên người lao động..."
      >
        <div className="w-full sm:w-48">
          <SelectInput
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { value: 'ALL', label: 'Tất cả trạng thái' },
              { value: 'OPEN', label: 'Mới tiếp nhận' },
              { value: 'IN_PROGRESS', label: 'Đang xử lý' },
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
            sourceFooter="Số điện thoại và CCCD luôn được che mặc định trên toàn bộ giao diện."
          />

          <Card>
            <CardHeader
              title="Chính sách lưu trữ hồ sơ"
              subtitle="Thời hạn lưu trữ và tự động ẩn thông tin khi hết hạn"
            />
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="bg-[#F1F5FA] border-b border-[#E4EAF2] text-xs font-semibold text-[#475569]">
                    <th className="px-4 py-2.5">Nhóm dữ liệu</th>
                    <th className="px-4 py-2.5">Phạm vi</th>
                    <th className="px-4 py-2.5">Thời hạn</th>
                    <th className="px-4 py-2.5">Xử lý hết hạn</th>
                    <th className="px-4 py-2.5">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4EAF2]">
                  {retentionPolicies.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-6 text-center text-xs text-[#64748B]">
                        Chưa có chính sách lưu trữ nào được cấu hình.
                      </td>
                    </tr>
                  ) : (
                    retentionPolicies.map((rp) => (
                      <tr key={rp.retentionPolicyId} data-policy-id={rp.retentionPolicyId}>
                        <td className="px-4 py-2.5 font-medium text-[#0F172A]">
                          {rp.dataCategory}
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
                title={getPerson(selected.personId)?.fullName ?? selected.personId}
                subtitle={REQUEST_TYPE_LABELS[selected.requestType] ?? selected.requestType}
                right={<L3StatusPill status={selected.status} />}
              />
              <CardBody className="space-y-4">
                <Callout tone="info" title="Quy trình xử lý">
                  Cần xác minh danh tính người gửi trước khi thực hiện xóa hoặc ẩn thông tin đồng bộ trên toàn hệ thống.
                </Callout>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <ReadOnlyField
                    label="Trạng thái xác minh"
                    value={
                      VERIFICATION_STATUS_LABELS[selected.verificationStatus ?? 'PENDING'] ??
                      'Chưa xác minh'
                    }
                  />
                  <ReadOnlyField label="Hạn xử lý" value={formatVnDate(selected.dueAt)} />
                  <ReadOnlyField
                    label="Kênh tiếp nhận"
                    value={formatIntakeChannel(selected.onBehalfOfMeta.intakeChannel)}
                  />
                  <ReadOnlyField
                    label="Người ghi nhận"
                    value={resolveUserName(selected.onBehalfOfMeta.recordedBy)}
                  />
                </div>

                {lastPurgedCount > 0 && (
                  <Callout tone="success" title="Đã hoàn tất xóa/ẩn thông tin">
                    Thông tin cá nhân đã được xử lý đồng bộ trên {lastPurgedCount} nơi lưu trữ trong hệ thống.
                  </Callout>
                )}

                <div className="pt-2 border-t border-[#E4EAF2] space-y-2">
                  <p className="text-xs font-semibold text-[#475569]">Thao tác xử lý</p>
                  {canExecuteI18 ? (
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={submitting || selected.verificationStatus === 'VERIFIED'}
                        onClick={() => handleProcessAction(selected.requestId, 'VERIFY')}
                      >
                        1. Xác minh danh tính
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        icon={<Trash2 className="w-3.5 h-3.5" />}
                        disabled={submitting || selected.status === 'RESOLVED'}
                        onClick={() => handleProcessAction(selected.requestId, 'EXECUTE')}
                      >
                        2. Thực hiện xóa / ẩn danh
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={submitting || selected.status === 'RESOLVED'}
                        onClick={() => handleProcessAction(selected.requestId, 'WITHDRAW_CONSENT')}
                      >
                        Rút đồng ý chia sẻ
                      </Button>
                    </div>
                  ) : (
                    <LockedButton
                      label="Xác minh & Thực hiện xóa thông tin"
                      reason={
                        currentRole.readOnly
                          ? 'Tài khoản này chỉ có quyền xem.'
                          : 'Chỉ Pháp chế, Quản trị hệ thống hoặc Trưởng dự án được xử lý yêu cầu này.'
                      }
                    />
                  )}
                </div>
              </CardBody>
            </Card>
          )}

          <Card>
            <CardHeader
              title="Trạng thái đồng ý chia sẻ thông tin"
              subtitle="Người lao động rút đồng ý sẽ không được chấm điểm đánh giá mới"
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
                        <p className="text-[#64748B]">Biên nhận: {s.receiptId}</p>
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
                          {c.personId ? getPerson(c.personId)?.fullName ?? c.personId : 'Ứng viên trực tuyến'}
                        </p>
                        <p className="text-[#64748B]">Phiên bản thông báo: {c.noticeVersion}</p>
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
        title="Cập nhật thông tin bảo mật"
        subtitle="Thông tin gốc sẽ được mã hóa an toàn và tự động che trên giao diện."
        footer={
          <>
            <Button variant="secondary" onClick={() => setIngestOpen(false)}>
              Hủy
            </Button>
            <Button onClick={handleIngestPii} disabled={submitting}>
              {submitting ? 'Đang lưu...' : 'Lưu thông tin'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleIngestPii} className="space-y-3">
          <TextInput
            label="Số điện thoại"
            required
            value={ingestPhone}
            onChange={(e) => setIngestPhone(e.target.value)}
          />
          <TextInput
            label="Số CCCD"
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
        title="Tiếp nhận yêu cầu dữ liệu cá nhân"
        subtitle="Ghi nhận yêu cầu xem, sửa, xóa/ẩn danh hoặc rút lại đồng ý của người lao động."
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Hủy
            </Button>
            <Button onClick={handleCreateDataRequest} disabled={submitting}>
              {submitting ? 'Đang tạo...' : 'Tạo yêu cầu'}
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
              label: p.fullName,
            }))}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <SelectInput
              label="Loại yêu cầu"
              value={newReqType}
              onChange={(e) => setNewReqType(e.target.value as DataRequest['requestType'])}
              options={[
                { value: 'ERASE', label: 'Xóa / Ẩn danh thông tin' },
                { value: 'WITHDRAW_CONSENT', label: 'Rút lại đồng ý chia sẻ' },
                { value: 'ACCESS', label: 'Xem dữ liệu cá nhân' },
                { value: 'RECTIFY', label: 'Chỉnh sửa thông tin' },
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
            label="Người gửi thay (nếu có)"
            value={newOnBehalfOf}
            onChange={(e) => setNewOnBehalfOf(e.target.value)}
            placeholder="Để trống nếu người lao động tự gửi"
          />
        </form>
      </Modal>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default PiiRequestsPage;
