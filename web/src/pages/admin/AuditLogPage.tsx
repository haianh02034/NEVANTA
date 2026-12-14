import React, { useMemo, useState } from 'react';
import {
  ScrollText,
  ShieldCheck,
  Users,
  Link2,
  ChevronDown,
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
  L3StatusPill,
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
  PII_VAULT_REVEALED: 'Tra cứu SĐT / CCCD gốc',
  RBAC_REVOKED_IMMEDIATE: 'Thu hồi quyền tức thì',
  SCHEDULER_SLA_SCAN: 'Quét nhắc hạn tự động',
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
  PERSON_PII: 'Thông tin bảo mật',
  DATA_REQUEST: 'Yêu cầu dữ liệu cá nhân',
  DATA_EXPORT: 'Xuất dữ liệu',
};

const getEventLabel = (action: string) => EVENT_TYPE_VI[action] ?? action;
const getObjectTypeLabel = (objectType: string) => OBJECT_TYPE_VI[objectType] ?? objectType;

const formatVnDateTime = (iso?: string) => {
  if (!iso) return '—';
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}:\d{2}(?::\d{2})?))?/);
  return m ? `${m[3]}/${m[2]}/${m[1]}${m[4] ? ` ${m[4]}` : ''}` : iso;
};

const AuditLogPage: React.FC = () => {
  const { currentRole, auditLogs, roles } = useNevantaStore();

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [objectFilter, setObjectFilter] = useState('ALL');
  const [resultFilter, setResultFilter] = useState('ALL');

  const orderedAsc = useMemo(
    () => [...auditLogs].sort((a, b) => a.seq - b.seq),
    [auditLogs]
  );

  const orderedDesc = useMemo(
    () => [...auditLogs].sort((a, b) => b.seq - a.seq),
    [auditLogs]
  );

  const [selectedAuditId, setSelectedAuditId] = useState<string>(
    orderedDesc[0]?.auditId ?? ''
  );

  const objectTypes = useMemo(
    () => Array.from(new Set(auditLogs.map((a) => a.objectType))).sort(),
    [auditLogs]
  );

  const filtered = useMemo(() => {
    return orderedDesc
      .filter((a) => roleFilter === 'ALL' || a.actorRole === roleFilter)
      .filter((a) => objectFilter === 'ALL' || a.objectType === objectFilter)
      .filter((a) => resultFilter === 'ALL' || (a.result ?? 'ALLOW') === resultFilter)
      .filter((a) => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        return (
          getEventLabel(a.action).toLowerCase().includes(q) ||
          resolveUserName(a.actorUserId).toLowerCase().includes(q) ||
          a.summary.toLowerCase().includes(q) ||
          a.objectId.toLowerCase().includes(q)
        );
      });
  }, [orderedDesc, roleFilter, objectFilter, resultFilter, search]);

  const selected = filtered.find((a) => a.auditId === selectedAuditId) ?? filtered[0] ?? null;

  // Verify hash chain integrity across contiguous seq entries
  const chainValid = useMemo(() => {
    for (let i = 1; i < orderedAsc.length; i++) {
      if (
        orderedAsc[i].seq === orderedAsc[i - 1].seq + 1 &&
        orderedAsc[i].prevHash !== orderedAsc[i - 1].recordHash
      ) {
        return false;
      }
    }
    return true;
  }, [orderedAsc]);

  const uniqueActors = new Set(auditLogs.map((a) => a.actorUserId)).size;
  const denyCount = auditLogs.filter((a) => a.result === 'DENY').length;

  const roleLabelMap = useMemo(
    () => Object.fromEntries(roles.map((r) => [r.roleId, r.roleNameVi])),
    [roles]
  );

  const canReadAudit = ['ACT-12', 'ACT-13', 'ACT-03', 'ACT-14'].includes(currentRole.roleId);

  const columns: DataTableColumn<AuditLogEntry>[] = [
    {
      key: 'seq',
      header: 'Thời gian',
      width: '130px',
      render: (a) => (
        <div>
          <p className="text-xs font-semibold text-[#1D5CE5] tabular-nums">#{a.seq}</p>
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
          <p className="font-semibold text-[#0F172A] text-xs">{resolveUserName(a.actorUserId)}</p>
          <div className="mt-1">
            <StatusPill label={roleLabelMap[a.actorRole] ?? a.actorRole} tone="info" />
          </div>
        </div>
      ),
    },
    {
      key: 'action',
      header: 'Hoạt động & Kết quả',
      render: (a) => (
        <div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <p className="font-semibold text-[#0F172A] text-xs">{getEventLabel(a.action)}</p>
            <L3StatusPill status={a.result ?? 'ALLOW'} />
          </div>
          <p className="text-xs text-[#475569] mt-0.5 line-clamp-2">{a.summary}</p>
        </div>
      ),
    },
    {
      key: 'target',
      header: 'Mục liên quan',
      render: (a) => (
        <span className="text-xs text-[#475569]">{getObjectTypeLabel(a.objectType)}</span>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Nhật ký hoạt động"
        subtitle="Ghi nhận tự động các thao tác quan trọng trong hệ thống. Dữ liệu chỉ xem và được bảo vệ chống chỉnh sửa."
        badge={
          chainValid
            ? { label: 'Dữ liệu toàn vẹn', tone: 'success' }
            : { label: 'Cảnh báo sai lệch', tone: 'danger' }
        }
      />

      {!canReadAudit && (
        <Callout tone="warning" title="Giới hạn quyền xem nhật ký">
          Chỉ Trưởng dự án, Kiểm tra độc lập, Đầu mối vận hành và Quản trị hệ thống được xem nhật ký hoạt động.
        </Callout>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Tổng lượt ghi nhận"
          value={auditLogs.length}
          unit="lượt"
          icon={<ScrollText className="w-4 h-4" />}
          variant="hero"
        />
        <KpiCard
          label="Độ toàn vẹn dữ liệu"
          value={chainValid ? '100%' : 'Lỗi'}
          icon={<ShieldCheck className="w-4 h-4" />}
          variant={chainValid ? 'neutral' : 'danger'}
        />
        <KpiCard
          label="Thao tác bị chặn"
          value={denyCount}
          unit="lượt"
          icon={<Users className="w-4 h-4" />}
          variant={denyCount > 0 ? 'warning' : 'neutral'}
        />
        <KpiCard
          label="Tài khoản hoạt động"
          value={uniqueActors}
          unit="người"
          icon={<Link2 className="w-4 h-4" />}
          variant="neutral"
        />
      </div>

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Tìm theo tên người thực hiện, hoạt động hoặc mô tả..."
      >
        <div className="w-full sm:w-44">
          <SelectInput
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            options={[
              { value: 'ALL', label: 'Tất cả vai trò' },
              ...roles.map((r) => ({ value: r.roleId, label: r.roleNameVi })),
            ]}
          />
        </div>
        <div className="w-full sm:w-44">
          <SelectInput
            value={objectFilter}
            onChange={(e) => setObjectFilter(e.target.value)}
            options={[
              { value: 'ALL', label: 'Tất cả mục dữ liệu' },
              ...objectTypes.map((ot) => ({ value: ot, label: getObjectTypeLabel(ot) })),
            ]}
          />
        </div>
        <div className="w-full sm:w-36">
          <SelectInput
            value={resultFilter}
            onChange={(e) => setResultFilter(e.target.value)}
            options={[
              { value: 'ALL', label: 'Mọi kết quả' },
              { value: 'ALLOW', label: 'Hợp lệ' },
              { value: 'DENY', label: 'Bị chặn' },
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
            sourceFooter="Nhật ký hoạt động được khóa cố định, không thể chỉnh sửa hoặc xóa bỏ."
          />
        </div>

        <div className="lg:col-span-5">
          {selected && (
            <Card>
              <CardHeader
                title={getEventLabel(selected.action)}
                subtitle={`Bản ghi #${selected.seq} · ${formatVnDateTime(selected.timestamp)}`}
                right={<L3StatusPill status={selected.result ?? 'ALLOW'} />}
              />
              <CardBody className="space-y-4">
                <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-2.5 text-xs">
                  <div className="flex justify-between gap-3">
                    <span className="text-[#64748B]">Người thực hiện</span>
                    <span className="font-semibold text-[#0F172A] text-right">
                      {resolveUserName(selected.actorUserId)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-[#64748B]">Vai trò</span>
                    <span className="font-medium text-[#0F172A] text-right">
                      {roleLabelMap[selected.actorRole] ?? selected.actorRole}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-[#64748B]">Mục liên quan</span>
                    <span className="font-medium text-[#0F172A] text-right">
                      {getObjectTypeLabel(selected.objectType)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-[#64748B]">Nội dung</span>
                    <span className="font-medium text-[#0F172A] text-right">{selected.summary}</span>
                  </div>
                </div>

                {selected.scopeSummary && (
                  <ReadOnlyField label="Phạm vi áp dụng" value={selected.scopeSummary} />
                )}

                <details className="rounded-lg border border-[#E4EAF2] bg-white">
                  <summary className="px-3.5 py-2.5 text-xs font-semibold text-[#475569] cursor-pointer list-none flex items-center justify-between select-none">
                    <span>Thông tin kiểm chứng kỹ thuật</span>
                    <ChevronDown className="w-3.5 h-3.5" />
                  </summary>
                  <div className="px-3.5 pb-3.5 pt-2 border-t border-[#E4EAF2] space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <ReadOnlyField label="Mã bản ghi" value={selected.auditId} mono />
                      <ReadOnlyField label="Mã hồ sơ" value={selected.objectId} mono />
                      <ReadOnlyField label="Mã chuỗi trước" value={selected.prevHash} mono />
                      <ReadOnlyField label="Mã chuỗi hiện tại" value={selected.recordHash} mono />
                    </div>
                    {selected.maskedDiff && Object.keys(selected.maskedDiff).length > 0 && (
                      <div>
                        <p className="text-[11px] font-medium text-[#64748B] mb-1">
                          Chi tiết thay đổi (đã che thông tin cá nhân):
                        </p>
                        <pre className="font-mono text-[11px] bg-[#F8FAFC] border border-[#E2E8F0] rounded p-2 overflow-x-auto">
                          {JSON.stringify(selected.maskedDiff, null, 2)}
                        </pre>
                      </div>
                    )}
                  </div>
                </details>
              </CardBody>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};

export default AuditLogPage;
