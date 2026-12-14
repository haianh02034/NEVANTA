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
  PII_VAULT_REVEALED: 'Giải mã PII Vault',
  RBAC_REVOKED_IMMEDIATE: 'Thu hồi quyền tức thì',
  SCHEDULER_SLA_SCAN: 'Quét hạn SLA tự động',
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
  PERSON_PII: 'Kho PII Vault',
  DATA_REQUEST: 'Yêu cầu I18',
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
          a.auditId.toLowerCase().includes(q) ||
          a.action.toLowerCase().includes(q) ||
          a.objectId.toLowerCase().includes(q) ||
          a.summary.toLowerCase().includes(q) ||
          (a.payloadHash?.toLowerCase().includes(q) ?? false)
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
      header: 'STT & Thời gian',
      width: '130px',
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
      header: 'Chủ thể (actorType)',
      render: (a) => (
        <div>
          <div className="flex items-center gap-1 flex-wrap">
            <StatusPill label={roleLabelMap[a.actorRole] ?? a.actorRole} tone="info" />
            <StatusPill
              label={a.actorType ?? 'HUMAN'}
              tone={a.actorType === 'HUMAN' || !a.actorType ? 'neutral' : 'warning'}
            />
          </div>
          <p className="text-[11px] text-[#64748B] mt-1">{resolveUserName(a.actorUserId)}</p>
        </div>
      ),
    },
    {
      key: 'action',
      header: 'Thao tác & Kết quả',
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
        title="Nhật ký hệ thống bất biến (Audit Logs)"
        subtitle="Ghi nhận đầy đủ mọi thao tác ALLOW/DENY theo chuỗi hash seq, maskedDiff và payloadHash (chỉ xem)."
        badge={
          chainValid
            ? { label: 'Chuỗi hash nguyên vẹn (Hash-Chain Valid)', tone: 'success' }
            : { label: 'Cảnh báo sai lệch chuỗi hash', tone: 'danger' }
        }
      />

      {!canReadAudit && (
        <Callout tone="warning" title="Phạm vi truy cập Nhật ký hệ thống (RLS)">
          Theo chính sách bảo mật RLS, chỉ Trưởng dự án (ACT-12), Kiểm tra độc lập (ACT-13), Đầu mối vận hành (ACT-03) và IT Admin (ACT-14) được xem bảng <code className="font-mono">audit_logs</code>.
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
          label="Tính nguyên vẹn chuỗi"
          value={chainValid ? '100%' : 'Lỗi'}
          icon={<ShieldCheck className="w-4 h-4" />}
          variant={chainValid ? 'neutral' : 'danger'}
        />
        <KpiCard
          label="Lượt bị chặn (DENY)"
          value={denyCount}
          unit="lượt"
          icon={<Users className="w-4 h-4" />}
          variant={denyCount > 0 ? 'warning' : 'neutral'}
        />
        <KpiCard
          label="Chủ thể thao tác"
          value={uniqueActors}
          unit="tài khoản"
          icon={<Link2 className="w-4 h-4" />}
          variant="neutral"
        />
      </div>

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Tìm theo mã bản ghi, thao tác, hồ sơ, mô tả, payloadHash..."
      >
        <div className="w-full sm:w-44">
          <SelectInput
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            options={[
              { value: 'ALL', label: 'Tất cả vai trò' },
              ...roles.map((r) => ({ value: r.roleId, label: `${r.roleId} — ${r.roleNameVi}` })),
            ]}
          />
        </div>
        <div className="w-full sm:w-44">
          <SelectInput
            value={objectFilter}
            onChange={(e) => setObjectFilter(e.target.value)}
            options={[
              { value: 'ALL', label: 'Tất cả đối tượng' },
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
              { value: 'ALLOW', label: 'Hợp lệ (ALLOW)' },
              { value: 'DENY', label: 'Bị chặn (DENY)' },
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
            sourceFooter="Bảng audit_logs bất biến (trg_audit_logs_immutable chặn UPDATE/DELETE)"
          />
        </div>

        <div className="lg:col-span-5">
          {selected && (
            <Card>
              <CardHeader
                title={`Chi tiết thao tác #${selected.seq} — ${selected.auditId}`}
                subtitle={`${getEventLabel(selected.action)} · ${selected.objectId}`}
                right={<L3StatusPill status={selected.result ?? 'ALLOW'} />}
              />
              <CardBody className="space-y-4">
                <Callout
                  tone={chainValid ? 'success' : 'danger'}
                  title={chainValid ? 'Chuỗi hash-chain toàn vẹn' : 'Phát hiện sai lệch chuỗi hash'}
                >
                  <p>
                    Bản ghi #{selected.seq} ({selected.actorType ?? 'HUMAN'}) liên kết với bản ghi trước qua <code className="font-mono">prevHash</code> và không thể chỉnh sửa/xóa bỏ.
                  </p>
                </Callout>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <ReadOnlyField
                    label="Số thứ tự & Mã"
                    value={`#${selected.seq} · ${selected.auditId}`}
                    mono
                  />
                  <ReadOnlyField
                    label="Thời điểm"
                    value={formatVnDateTime(selected.timestamp)}
                    mono
                  />
                  <ReadOnlyField label="prevHash" value={selected.prevHash} mono />
                  <ReadOnlyField label="recordHash" value={selected.recordHash} mono />
                  <ReadOnlyField
                    label="payloadHash"
                    value={selected.payloadHash ?? '—'}
                    mono
                  />
                  <ReadOnlyField
                    label="actorType / ruleVersionId"
                    value={`${selected.actorType ?? 'HUMAN'} / ${selected.ruleVersionId ?? '—'}`}
                    mono
                  />
                </div>

                {selected.scopeSummary && (
                  <ReadOnlyField label="Phạm vi (scopeSummary)" value={selected.scopeSummary} />
                )}

                <div>
                  <p className="text-xs font-semibold text-[#475569] mb-1.5">
                    Nội dung chi tiết &amp; maskedDiff (đã che PII)
                  </p>
                  <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-2 text-xs">
                    <div className="flex justify-between gap-3">
                      <span className="text-[#64748B]">Người thực hiện</span>
                      <span className="font-medium text-[#0F172A] text-right">
                        {resolveUserName(selected.actorUserId)} ({roleLabelMap[selected.actorRole] ?? selected.actorRole})
                      </span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-[#64748B]">Đối tượng</span>
                      <span className="font-medium text-[#0F172A] text-right">
                        {getObjectTypeLabel(selected.objectType)} · {selected.objectId}
                      </span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-[#64748B]">Tóm tắt</span>
                      <span className="font-medium text-[#0F172A] text-right">{selected.summary}</span>
                    </div>
                    {selected.maskedDiff && Object.keys(selected.maskedDiff).length > 0 && (
                      <div className="pt-2 border-t border-[#E2E8F0]">
                        <p className="text-[#64748B] mb-1">maskedDiff:</p>
                        <pre className="font-mono text-[11px] bg-white border border-[#E2E8F0] rounded p-2 overflow-x-auto">
                          {JSON.stringify(selected.maskedDiff, null, 2)}
                        </pre>
                      </div>
                    )}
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
