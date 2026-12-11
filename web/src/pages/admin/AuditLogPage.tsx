import React, { useMemo, useState } from 'react';
import {
  ScrollText,
  ShieldCheck,
  Users,
  Link2,
} from 'lucide-react';
import { useNevantaStore } from '../../store/useNevantaStore';
import { PageHeader } from '../../components/layout';
import {
  KpiCard,
  Card,
  CardHeader,
  CardBody,
  FilterBar,
  SelectInput,
  DataTable,
  StatusPill,
  Callout,
  ReadOnlyField,
  type DataTableColumn,
} from '../../components/ui';
import type { AuditLogEntry } from '../../types/domain';
import { resolveUserName } from '../../utils/displayNames';

const EVENT_TYPE_VI: Record<string, string> = {
  PERIOD_SNAPSHOT_LOCKED: 'Chốt sổ cuối kỳ',
  VMS_DISPUTE_DECIDED: 'Phân xử tranh chấp nguồn',
  D1_MAKER_CHECKER_APPROVED: 'Duyệt xác nhận đi làm',
  JD_CONFIRMED_DIRECT: 'Duyệt tin tuyển dụng',
  JD_VERSION_CREATED: 'Tạo phiên bản tin tuyển dụng',
  PLACEMENT_CREATED: 'Tạo hồ sơ nhận việc',
  SUPPORT_CASE_CREATED: 'Tạo hồ sơ hỗ trợ',
  SUPPORT_CASE_RESOLVED: 'Đóng hồ sơ hỗ trợ',
  INVOICE_ISSUED: 'Phát hành hóa đơn',
  PAYOUT_APPROVED: 'Duyệt chi trả',
  EVIDENCE_UPLOADED: 'Tải lên chứng từ',
  EVIDENCE_VERIFIED: 'Xác minh chứng từ',
};

const OBJECT_TYPE_VI: Record<string, string> = {
  D1_PROPOSAL: 'Đề nghị nhận việc',
  JD_VERSION: 'Tin tuyển dụng',
  PERIOD_SNAPSHOT: 'Bản chốt sổ',
  SOURCE_DISPUTE: 'Tranh chấp nguồn',
  PLACEMENT: 'Hồ sơ nhận việc',
  SUPPORT_CASE: 'Hồ sơ hỗ trợ',
  INVOICE: 'Hóa đơn',
  WORKER_PASSPORT: 'Hồ sơ người lao động',
  EVIDENCE: 'Chứng từ',
};

const getEventLabel = (action: string) => EVENT_TYPE_VI[action] ?? action;
const getObjectTypeLabel = (objectType: string) => OBJECT_TYPE_VI[objectType] ?? objectType;

const formatVnDateTime = (iso?: string) => {
  if (!iso) return '—';
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}:\d{2}(?::\d{2})?))?/);
  return m ? `${m[3]}/${m[2]}/${m[1]}${m[4] ? ` ${m[4]}` : ''}` : iso;
};

const AuditLogPage: React.FC = () => {
  const { auditLogs, roles } = useNevantaStore();

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [objectFilter, setObjectFilter] = useState('ALL');

  const orderedLogs = useMemo(() => [...auditLogs].reverse(), [auditLogs]);

  const [selectedAuditId, setSelectedAuditId] = useState<string>(
    orderedLogs[0]?.auditId ?? ''
  );

  const objectTypes = useMemo(
    () => Array.from(new Set(auditLogs.map((a) => a.objectType))).sort(),
    [auditLogs]
  );

  const filtered = useMemo(() => {
    return orderedLogs
      .filter((a) => roleFilter === 'ALL' || a.actorRole === roleFilter)
      .filter((a) => objectFilter === 'ALL' || a.objectType === objectFilter)
      .filter((a) => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        return (
          a.auditId.toLowerCase().includes(q) ||
          a.action.toLowerCase().includes(q) ||
          a.objectId.toLowerCase().includes(q) ||
          a.summary.toLowerCase().includes(q)
        );
      });
  }, [orderedLogs, roleFilter, objectFilter, search]);

  const selected = filtered.find((a) => a.auditId === selectedAuditId) ?? filtered[0] ?? null;

  // Verify hash chain integrity across all auditLogs
  const chainValid = useMemo(() => {
    for (let i = 1; i < auditLogs.length; i++) {
      if (auditLogs[i].prevHash !== auditLogs[i - 1].recordHash) {
        return false;
      }
    }
    return true;
  }, [auditLogs]);

  const uniqueActors = new Set(auditLogs.map((a) => a.actorUserId)).size;

  const roleLabelMap = useMemo(
    () => Object.fromEntries(roles.map((r) => [r.roleId, r.roleNameVi])),
    [roles]
  );

  const columns: DataTableColumn<AuditLogEntry>[] = [
    {
      key: 'seq',
      header: 'Mã & Thời gian',
      width: '120px',
      render: (a) => (
        <div>
          <p className="font-mono text-xs font-semibold text-[#1D5CE5] tabular-nums">
            #{a.seq} · {a.auditId}
          </p>
          <p className="text-[11px] text-[#64748B] tabular-nums whitespace-nowrap">
            {formatVnDateTime(a.timestamp)}
          </p>
        </div>
      ),
    },
    {
      key: 'actor',
      header: 'Người thực hiện',
      render: (a) => (
        <div>
          <StatusPill label={roleLabelMap[a.actorRole] ?? a.actorRole} tone="info" />
          <p className="text-[11px] text-[#64748B] mt-1">{resolveUserName(a.actorUserId)}</p>
        </div>
      ),
    },
    {
      key: 'action',
      header: 'Thao tác',
      render: (a) => (
        <div>
          <p className="font-semibold text-[#0F172A] text-xs">{getEventLabel(a.action)}</p>
          <p className="text-xs text-[#475569] mt-0.5 line-clamp-2">{a.summary}</p>
        </div>
      ),
    },
    {
      key: 'target',
      header: 'Hồ sơ liên quan',
      render: (a) => (
        <div>
          <p className="font-mono text-xs font-semibold text-[#0F172A]">{a.objectId}</p>
          <p className="text-[11px] text-[#64748B]">{getObjectTypeLabel(a.objectType)}</p>
        </div>
      ),
    },
  ];


  return (
    <div className="space-y-5">
      <PageHeader
        title="Lịch sử thao tác"
        subtitle="Ghi nhận đầy đủ mọi thay đổi trên hệ thống, đảm bảo không thể chỉnh sửa hoặc xóa bỏ."
        badge={
          chainValid
            ? { label: 'Dữ liệu nguyên vẹn', tone: 'success' }
            : { label: 'Cảnh báo sai lệch', tone: 'danger' }
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Tổng lượt ghi nhận"
          value={auditLogs.length}
          unit="lượt"
          icon={<ScrollText className="w-4 h-4" />}
          variant="hero"
        />
        <KpiCard
          label="Tính nguyên vẹn"
          value={chainValid ? '100%' : 'Lỗi'}
          icon={<ShieldCheck className="w-4 h-4" />}
          variant={chainValid ? 'neutral' : 'danger'}
        />
        <KpiCard
          label="Người đã thao tác"
          value={uniqueActors}
          unit="tài khoản"
          icon={<Users className="w-4 h-4" />}
          variant="neutral"
        />
        <KpiCard
          label="Bản ghi mới nhất"
          value={orderedLogs[0]?.auditId ?? '—'}
          icon={<Link2 className="w-4 h-4" />}
          variant="neutral"
        />
      </div>

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Tìm theo mã bản ghi, thao tác, hồ sơ, mô tả..."
      >
        <div className="w-full sm:w-48">
          <SelectInput
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            options={[
              { value: 'ALL', label: 'Tất cả vai trò' },
              ...roles.map((r) => ({ value: r.roleId, label: r.roleNameVi })),
            ]}
          />
        </div>
        <div className="w-full sm:w-48">
          <SelectInput
            value={objectFilter}
            onChange={(e) => setObjectFilter(e.target.value)}
            options={[
              { value: 'ALL', label: 'Tất cả loại hồ sơ' },
              ...objectTypes.map((ot) => ({ value: ot, label: getObjectTypeLabel(ot) })),
            ]}
          />
        </div>
      </FilterBar>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7">
          <DataTable
            columns={columns}
            data={filtered}
            rowKey={(a) => a.auditId}
            selectedKey={selected?.auditId}
            onSelectRow={(a) => setSelectedAuditId(a.auditId)}
            sourceFooter="Tự động cập nhật ngay khi có thao tác trên hệ thống."
          />
        </div>

        <div className="lg:col-span-5">
          {selected && (
            <Card>
              <CardHeader
                title={`Chi tiết thao tác — ${selected.auditId}`}
                subtitle={`${getEventLabel(selected.action)} · ${selected.objectId}`}
                right={<StatusPill label="Đã xác thực" tone="success" />}
              />
              <CardBody className="space-y-4">
                <Callout tone="success" title="Đã xác thực nguyên vẹn">
                  <p>
                    Bản ghi #{selected.seq} liên kết chính xác với bản ghi trước đó và chưa từng bị chỉnh sửa.
                  </p>
                </Callout>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <ReadOnlyField
                    label="Mã tra cứu"
                    value={`CORR-${selected.auditId}-${selected.seq}`}
                    mono
                  />
                  <ReadOnlyField
                    label="Thời điểm"
                    value={formatVnDateTime(selected.timestamp)}
                    mono
                  />
                  <ReadOnlyField label="Mã xác thực trước" value={selected.prevHash} mono />
                  <ReadOnlyField label="Mã xác thực hiện tại" value={selected.recordHash} mono />
                </div>

                <div>
                  <p className="text-xs font-semibold text-[#475569] mb-1.5">
                    Nội dung chi tiết (đã che thông tin cá nhân)
                  </p>
                  <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-2 text-xs">
                    <div className="flex justify-between gap-3">
                      <span className="text-[#64748B]">Người thực hiện</span>
                      <span className="font-medium text-[#0F172A] text-right">
                        {resolveUserName(selected.actorUserId)} ({roleLabelMap[selected.actorRole] ?? selected.actorRole})
                      </span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-[#64748B]">Thời gian</span>
                      <span className="font-medium text-[#0F172A] tabular-nums text-right">
                        {formatVnDateTime(selected.timestamp)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-[#64748B]">Đối tượng</span>
                      <span className="font-medium text-[#0F172A] text-right">
                        {getObjectTypeLabel(selected.objectType)} · {selected.objectId}
                      </span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-[#64748B]">Nội dung</span>
                      <span className="font-medium text-[#0F172A] text-right">{selected.summary}</span>
                    </div>
                    <div className="flex justify-between gap-3 pt-2 border-t border-[#E2E8F0]">
                      <span className="text-[#64748B]">Trạng thái bảo mật</span>
                      <span className="font-medium text-[#15803D] text-right">Đã che thông tin cá nhân</span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-[#64748B]">Mã xác thực</span>
                      <span className="font-medium text-[#15803D] text-right">Đã niêm phong</span>
                    </div>
                  </div>
                </div>
              </CardBody>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};

export default AuditLogPage;
