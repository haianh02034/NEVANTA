import React, { useMemo, useState } from 'react';
import {
  UserX,
  Clock,
  ShieldCheck,
  FileCheck2,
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
  DataTable,
  L3StatusPill,
  StatusPill,
  Callout,
  Button,
  LockedButton,
  ReadOnlyField,
  ToastBanner,
  type ToastMessage,
  type DataTableColumn,
} from '../../components/ui';
import type { DataRequest } from '../../types/domain';

const REQUEST_TYPE_LABELS: Record<DataRequest['requestType'], string> = {
  ACCESS: 'Xem dữ liệu cá nhân',
  RECTIFY: 'Sửa thông tin cá nhân',
  ERASE: 'Xóa / Ẩn thông tin',
  WITHDRAW_CONSENT: 'Rút lại đồng ý chia sẻ',
};

const RETENTION_POLICIES = [
  {
    id: 'CS-01',
    dataset: 'Hồ sơ ứng viên chưa nhận việc',
    retention: '24 tháng từ lần tương tác cuối',
    action: 'Tự động ẩn thông tin cá nhân',
  },
  {
    id: 'CS-02',
    dataset: 'Hồ sơ nhận việc & Chứng từ tài chính',
    retention: '5 năm theo quy định kế toán',
    action: 'Lưu trữ an toàn (Chỉ xem)',
  },
  {
    id: 'CS-03',
    dataset: 'Hồ sơ hỗ trợ người lao động',
    retention: '18 tháng sau khi đóng vụ việc',
    action: 'Thu hồi quyền xem và xóa liên kết',
  },
];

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
};

const formatIntakeChannel = (channel: string): string =>
  INTAKE_CHANNEL_LABELS[channel.trim().toLowerCase()] ?? channel;

const PiiRequestsPage: React.FC = () => {
  const {
    currentRole,
    dataRequests,
    persons,
    submissions,
    updateDataRequestStatus,
  } = useNevantaStore();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedId, setSelectedId] = useState<string>(dataRequests[0]?.requestId ?? '');
  const [toast, setToast] = useState<ToastMessage | null>(null);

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

  const handleStatusUpdate = (requestId: string, status: DataRequest['status']) => {
    const res = updateDataRequestStatus(requestId, status);
    setToast({ ok: res.ok, text: res.message });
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
              {p ? p.fullName : 'Người lao động'} · {REQUEST_TYPE_LABELS[r.requestType]}
            </p>
            <p className="text-xs text-[#64748B] font-mono">
              SĐT: {p?.phoneMasked ?? '•••'} · CCCD: {p?.cccdMasked ?? '•••'}
            </p>
          </div>
        );
      },
    },
    {
      key: 'type',
      header: 'Loại yêu cầu',
      render: (r) => <StatusPill label={REQUEST_TYPE_LABELS[r.requestType]} tone="info" />,
    },
    {
      key: 'due',
      header: 'Hạn xử lý',
      render: (r) => <span className="font-mono text-xs tabular-nums text-[#475569]">{formatVnDate(r.dueAt)}</span>,
    },
    {
      key: 'status',
      header: 'Trạng thái',
      render: (r) => <L3StatusPill status={r.status} />,
    },
  ];

  const openOrOverdue = dataRequests.filter(
    (r) => r.status === 'OPEN' || r.status === 'IN_PROGRESS' || r.status === 'OVERDUE'
  ).length;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Bảo mật hồ sơ cá nhân"
        subtitle="Che thông tin nhạy cảm, quản lý đồng ý chia sẻ thông tin và xử lý yêu cầu từ người lao động."
        badge={{ label: 'Đã che thông tin nhạy cảm', tone: 'info' }}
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
          label="Đồng ý đã ghi nhận"
          value={submissions.filter((s) => s.consentGranted).length}
          unit="lượt"
          icon={<FileCheck2 className="w-4 h-4" />}
          variant="neutral"
        />
        <KpiCard
          label="Chính sách lưu trữ"
          value={RETENTION_POLICIES.length}
          unit="chính sách"
          icon={<ShieldCheck className="w-4 h-4" />}
          variant="neutral"
        />
      </div>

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
              { value: 'IN_PROGRESS', label: 'Đang xử lý' },
              { value: 'RESOLVED', label: 'Đã xử lý' },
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
            sourceFooter="Số điện thoại và CCCD luôn được che trên màn hình."
          />

          <Card>
            <CardHeader
              title="Chính sách lưu trữ hồ sơ"
              subtitle="Thời hạn lưu trữ và tự động ẩn thông tin theo quy định"
            />
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="bg-[#F1F5FA] border-b border-[#E4EAF2] text-xs font-semibold text-[#475569]">
                    <th className="px-4 py-2.5">Mã</th>
                    <th className="px-4 py-2.5">Nhóm hồ sơ</th>
                    <th className="px-4 py-2.5">Thời hạn</th>
                    <th className="px-4 py-2.5">Khi hết hạn</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4EAF2]">
                  {RETENTION_POLICIES.map((rp) => (
                    <tr key={rp.id}>
                      <td className="px-4 py-2.5 font-mono text-xs text-[#1D5CE5]">{rp.id}</td>
                      <td className="px-4 py-2.5 font-medium text-[#0F172A]">{rp.dataset}</td>
                      <td className="px-4 py-2.5 text-[#475569]">{rp.retention}</td>
                      <td className="px-4 py-2.5 text-xs text-[#64748B]">{rp.action}</td>
                    </tr>
                  ))}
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
                subtitle={REQUEST_TYPE_LABELS[selected.requestType]}
                right={<L3StatusPill status={selected.status} />}
              />
              <CardBody className="space-y-4">
                <Callout tone="info" title="Thông tin cá nhân đang được che">
                  <p>
                    SĐT: <code className="font-mono font-semibold">{getPerson(selected.personId)?.phoneMasked ?? '•••'}</code> · CCCD: <code className="font-mono font-semibold">{getPerson(selected.personId)?.cccdMasked ?? '•••'}</code>. Thông tin gốc chỉ được mở khi có phê duyệt của Trưởng dự án.
                  </p>
                </Callout>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <ReadOnlyField
                    label="Người lao động"
                    value={getPerson(selected.personId)?.fullName ?? selected.personId}
                  />
                  <ReadOnlyField label="Hạn xử lý" value={formatVnDate(selected.dueAt)} mono />
                  <ReadOnlyField
                    label="Người ghi nhận"
                    value={resolveUserName(selected.onBehalfOfMeta.recordedBy)}
                  />
                  <ReadOnlyField
                    label="Kênh tiếp nhận"
                    value={formatIntakeChannel(selected.onBehalfOfMeta.intakeChannel)}
                  />
                </div>

                <ReadOnlyField
                  label="Người gửi yêu cầu"
                  value={selected.onBehalfOfMeta.onBehalfOf}
                />

                <div className="pt-2 border-t border-[#E4EAF2] space-y-2">
                  <p className="text-xs font-semibold text-[#475569]">
                    Cập nhật trạng thái xử lý
                  </p>
                  {currentRole.readOnly ? (
                    <LockedButton
                      label="Cập nhật trạng thái"
                      reason="Tài khoản này ở chế độ Chỉ xem."
                    />
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={selected.status === 'IN_PROGRESS'}
                        onClick={() => handleStatusUpdate(selected.requestId, 'IN_PROGRESS')}
                      >
                        Đang xử lý
                      </Button>
                      <Button
                        size="sm"
                        variant="primary"
                        disabled={selected.status === 'RESOLVED'}
                        onClick={() => handleStatusUpdate(selected.requestId, 'RESOLVED')}
                      >
                        Hoàn tất
                      </Button>
                    </div>
                  )}
                </div>
              </CardBody>
            </Card>
          )}

          <Card>
            <CardHeader
              title="Đồng ý chia sẻ thông tin"
              subtitle="Ghi nhận tự động khi ứng viên nộp hồ sơ trực tuyến"
            />
            <CardBody className="space-y-2.5">
              {submissions.slice(0, 4).map((s) => (
                <div
                  key={s.submissionId}
                  className="rounded-lg border border-[#E4EAF2] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[#0F172A] truncate">
                      {s.fullName} ({s.phoneMasked})
                    </p>
                    <p className="text-[#64748B] font-mono">
                      Mã biên nhận: {s.receiptId}
                    </p>
                  </div>
                  <StatusPill label="Đã đồng ý" tone="success" />
                </div>
              ))}
            </CardBody>
          </Card>
        </div>
      </div>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default PiiRequestsPage;
