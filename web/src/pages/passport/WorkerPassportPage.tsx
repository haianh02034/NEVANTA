import React, { useMemo, useState } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  FileCheck2,
  Award,
  ExternalLink,
  Eye,
  Lock,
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
  Button,
  Modal,
  ReadOnlyField,
  type DataTableColumn,
} from '../../components/ui';
import type { Evidence, WorkerPassport } from '../../types/domain';

const SKILL_LEVEL_VI: Record<string, string> = {
  BASIC: 'Cơ bản',
  BEGINNER: 'Cơ bản',
  INTERMEDIATE: 'Trung bình',
  ADVANCED: 'Thành thạo',
  EXPERT: 'Chuyên sâu',
};

const EVIDENCE_CATEGORY_VI: Record<string, string> = {
  SKILL_CERT: 'Chứng chỉ nghề',
  D1_TIMESHEET: 'Bảng chấm công ngày đầu',
  DX_CONFIRMATION: 'Xác nhận sau tuyển',
  SUPPORT_COMPLAINT: 'Phản ánh hỗ trợ',
  DISPUTE_PROOF: 'Chứng từ tranh chấp',
  INVOICE_DOC: 'Chứng từ hóa đơn',
  D1_PROOF: 'Chứng từ nhận việc',
  ID_CARD: 'Giấy tờ tùy thân',
};

const getSkillLevelLabel = (level: string) => SKILL_LEVEL_VI[level] ?? level;
const getEvidenceCategoryLabel = (category: string) => EVIDENCE_CATEGORY_VI[category] ?? category;

interface PassportRow {
  passport: WorkerPassport;
  personCode: string;
  fullName: string;
  hubId: string;
  hubName: string;
  phoneMasked: string;
  verifiedSkills: number;
  eligibleEvidences: number;
  isolatedEvidences: number;
}

const formatVnDate = (iso?: string) => {
  if (!iso) return '—';
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
};

const WorkerPassportPage: React.FC = () => {
  const { persons, passports, evidences, hubs, isHubVisible } = useNevantaStore();

  const [search, setSearch] = useState('');
  const [hubFilter, setHubFilter] = useState('ALL');
  const [selectedPassportId, setSelectedPassportId] = useState<string>(
    passports[0]?.passportId ?? ''
  );
  const [previewEvidence, setPreviewEvidence] = useState<Evidence | null>(null);

  const rows: PassportRow[] = useMemo(() => {
    return passports
      .map((passport) => {
        const person = persons.find((p) => p.personId === passport.personId);
        if (!person) return null;
        const hub = hubs.find((h) => h.hubId === person.hubId);
        const personEvidences = evidences.filter((e) => e.personId === person.personId);
        return {
          passport,
          personCode: person.code,
          fullName: person.fullName,
          hubId: person.hubId,
          hubName: hub?.name ?? person.hubId,
          phoneMasked: person.phoneMasked,
          verifiedSkills: passport.skills.filter((s) => s.status === 'VERIFIED').length,
          eligibleEvidences: personEvidences.filter(
            (e) => e.allowedUse === 'JOB_FIT_ELIGIBLE' && e.status !== 'EXPIRED'
          ).length,
          isolatedEvidences: personEvidences.filter(
            (e) => e.allowedUse !== 'JOB_FIT_ELIGIBLE' || e.status === 'EXPIRED'
          ).length,
        };
      })
      .filter((r): r is PassportRow => r !== null)
      .filter((r) => isHubVisible(r.hubId))
      .filter((r) => hubFilter === 'ALL' || r.hubId === hubFilter)
      .filter((r) => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        return (
          r.personCode.toLowerCase().includes(q) ||
          r.fullName.toLowerCase().includes(q) ||
          r.passport.passportId.toLowerCase().includes(q)
        );
      });
  }, [passports, persons, hubs, evidences, isHubVisible, hubFilter, search]);

  const selectedRow =
    rows.find((r) => r.passport.passportId === selectedPassportId) ?? rows[0] ?? null;

  const selectedEvidences = useMemo(() => {
    if (!selectedRow) return [];
    return evidences.filter((e) => e.personId === selectedRow.passport.personId);
  }, [evidences, selectedRow]);

  const totalVerifiedSkills = rows.reduce((s, r) => s + r.verifiedSkills, 0);
  const totalEligible = rows.reduce((s, r) => s + r.eligibleEvidences, 0);
  const totalIsolated = rows.reduce((s, r) => s + r.isolatedEvidences, 0);

  const columns: DataTableColumn<PassportRow>[] = [
    {
      key: 'worker',
      header: 'Người lao động',
      render: (r) => (
        <div>
          <p className="font-semibold text-[#0F172A]">{r.fullName}</p>
          <p className="text-xs text-[#64748B] tabular-nums">
            {r.phoneMasked} · Phiên bản {r.passport.version}
          </p>
        </div>
      ),
    },
    {
      key: 'hub',
      header: 'Khu vực',
      render: (r) => <span className="text-[#475569]">{r.hubName}</span>,
    },
    {
      key: 'skills',
      header: 'Kỹ năng xác minh',
      align: 'center',
      render: (r) => (
        <span className="font-semibold tabular-nums text-[#0F172A]">
          {r.verifiedSkills}/{r.passport.skills.length}
        </span>
      ),
    },
    {
      key: 'whitelist',
      header: 'Phân loại chứng từ',
      render: (r) => (
        <div className="flex items-center gap-1.5 flex-wrap">
          <StatusPill label={`${r.eligibleEvidences} hợp lệ`} tone="success" />
          {r.isolatedEvidences > 0 && (
            <StatusPill label={`${r.isolatedEvidences} tách riêng`} tone="danger" />
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Hồ sơ người lao động"
        subtitle="Quản lý kỹ năng đã xác minh và phân loại chứng từ dùng cho đánh giá độ phù hợp."
        badge={{ label: 'Bảo vệ dữ liệu công bằng', tone: 'info' }}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Hồ sơ người lao động"
          value={rows.length}
          unit="hồ sơ"
          icon={<Award className="w-4 h-4" />}
          variant="hero"
        />
        <KpiCard
          label="Kỹ năng đã xác minh"
          value={totalVerifiedSkills}
          unit="chứng chỉ"
          icon={<FileCheck2 className="w-4 h-4" />}
          variant="neutral"
        />
        <KpiCard
          label="Chứng từ dùng đánh giá"
          value={totalEligible}
          unit="tệp"
          icon={<ShieldCheck className="w-4 h-4" />}
          variant="neutral"
        />
        <KpiCard
          label="Chứng từ tách riêng"
          value={totalIsolated}
          unit="tệp"
          icon={<ShieldAlert className="w-4 h-4" />}
          variant="danger"
        />
      </div>

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Tìm theo họ tên hoặc số điện thoại..."
      >
        <div className="w-full sm:w-48">
          <SelectInput
            value={hubFilter}
            onChange={(e) => setHubFilter(e.target.value)}
            options={[
              { value: 'ALL', label: 'Tất cả khu vực' },
              ...hubs.map((h) => ({ value: h.hubId, label: h.name })),
            ]}
          />
        </div>
      </FilterBar>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-4">
          <DataTable
            columns={columns}
            data={rows}
            rowKey={(r) => r.passport.passportId}
            selectedKey={selectedRow?.passport.passportId}
            onSelectRow={(r) => setSelectedPassportId(r.passport.passportId)}
            sourceFooter="Danh sách hồ sơ người lao động theo phạm vi đang chọn"
          />

          {selectedRow && (
            <Card>
              <CardHeader
                title={`Kỹ năng — ${selectedRow.fullName}`}
                subtitle={`Phiên bản ${selectedRow.passport.version} · Cập nhật ${formatVnDate(selectedRow.passport.updatedAt)}`}
                right={
                  <StatusPill
                    label={`${selectedRow.passport.yearsExperience} năm kinh nghiệm`}
                    tone="info"
                  />
                }
              />
              <CardBody className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <ReadOnlyField
                    label="Ca làm việc ưu tiên"
                    value={selectedRow.passport.preferredShift}
                  />
                  <ReadOnlyField
                    label="Khu vực quản lý"
                    value={selectedRow.hubName}
                  />
                </div>

                <div className="border border-[#E2E8F0] rounded-lg overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F1F5FA] border-b border-[#E4EAF2] text-xs font-semibold text-[#475569]">
                        <th className="px-3.5 py-2.5">Kỹ năng</th>
                        <th className="px-3.5 py-2.5">Mức độ</th>
                        <th className="px-3.5 py-2.5">Chứng từ</th>
                        <th className="px-3.5 py-2.5">Trạng thái</th>
                        <th className="px-3.5 py-2.5 text-right">Hiệu lực đến</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4EAF2] text-[13px]">
                      {selectedRow.passport.skills.map((sk) => {
                        const linkedEv = sk.evidenceId
                          ? selectedEvidences.find((e) => e.evidenceId === sk.evidenceId)
                          : undefined;
                        return (
                          <tr key={sk.passportSkillId} className="hover:bg-[#F8FAFC]">
                            <td className="px-3.5 py-2.5">
                              <p className="font-medium text-[#0F172A]">{sk.skillName}</p>
                            </td>
                            <td className="px-3.5 py-2.5 text-[#475569]">{getSkillLevelLabel(sk.level)}</td>
                            <td className="px-3.5 py-2.5 text-xs text-[#1D5CE5]">
                              {linkedEv ? linkedEv.title : '—'}
                            </td>
                            <td className="px-3.5 py-2.5">
                              <L3StatusPill status={sk.status} />
                            </td>
                            <td className="px-3.5 py-2.5 text-right tabular-nums text-xs text-[#64748B] whitespace-nowrap">
                              {sk.validTo ? formatVnDate(sk.validTo) : 'Không thời hạn'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </CardBody>
            </Card>
          )}
        </div>

        <div className="lg:col-span-5 space-y-4">
          <Card>
            <CardHeader
              title="Chứng từ & Quyền sử dụng"
              subtitle={
                selectedRow
                  ? `Chứng từ của ${selectedRow.fullName} (${selectedEvidences.length} tệp)`
                  : 'Chọn người lao động để xem chứng từ'
              }
            />
            <CardBody className="space-y-3.5">
              <Callout tone="info" title="Nguyên tắc phân loại chứng từ">
                Chỉ chứng từ thuộc nhóm <strong>Dùng đánh giá phù hợp</strong> và còn hiệu lực mới được tính điểm độ phù hợp. Mọi tệp <strong>Chỉ dùng hỗ trợ</strong> hoặc <strong>Hồ sơ hạn chế</strong> (khiếu nại, vụ việc hỗ trợ) luôn được tách riêng.
              </Callout>

              {selectedEvidences.length === 0 ? (
                <p className="text-[13px] text-[#64748B] text-center py-6">
                  Chưa có chứng từ đính kèm cho người lao động này.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {selectedEvidences.map((ev) => {
                    const isEligible =
                      ev.allowedUse === 'JOB_FIT_ELIGIBLE' && ev.status !== 'EXPIRED';
                    return (
                      <div
                        key={ev.evidenceId}
                        className={`rounded-lg border p-3.5 transition-colors ${
                          isEligible
                            ? 'bg-white border-[#E4EAF2]'
                            : 'bg-[#FEF6E4]/35 border-[#FECDD3]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-[13px] font-semibold text-[#0F172A] truncate">
                              {ev.title}
                            </p>
                            <p className="text-[11px] text-[#64748B] mt-0.5">{getEvidenceCategoryLabel(ev.category)}</p>
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            icon={<Eye className="w-3.5 h-3.5" />}
                            onClick={() => setPreviewEvidence(ev)}
                          >
                            Xem
                          </Button>
                        </div>

                        <div className="mt-2.5 flex items-center gap-1.5 flex-wrap">
                          <L3StatusPill status={ev.allowedUse} />
                          <L3StatusPill status={ev.status} />
                        </div>

                        <div className="mt-2.5 pt-2 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B] tabular-nums">
                          <span>Hiệu lực: {formatVnDate(ev.validFrom)}{ev.validTo ? ` → ${formatVnDate(ev.validTo)}` : ''}</span>
                          <span className="inline-flex items-center gap-1">
                            {isEligible ? (
                              <>
                                <ShieldCheck className="w-3.5 h-3.5 text-[#15803D]" />
                                <span className="text-[#15803D] font-medium">Dùng đánh giá phù hợp</span>
                              </>
                            ) : (
                              <>
                                <Lock className="w-3.5 h-3.5 text-[#C92A3E]" />
                                <span className="text-[#C92A3E] font-medium">Không dùng chấm điểm</span>
                              </>
                            )}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardBody>
          </Card>
        </div>
      </div>

      <Modal
        open={Boolean(previewEvidence)}
        onClose={() => setPreviewEvidence(null)}
        title={previewEvidence?.title ?? 'Chi tiết chứng từ'}
        subtitle={previewEvidence ? getEvidenceCategoryLabel(previewEvidence.category) : undefined}
        footer={
          <Button variant="secondary" onClick={() => setPreviewEvidence(null)}>
            Đóng
          </Button>
        }
      >
        {previewEvidence && (
          <div className="space-y-3.5">
            <div className="flex items-center gap-2 flex-wrap">
              <L3StatusPill status={previewEvidence.allowedUse} />
              <L3StatusPill status={previewEvidence.status} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <ReadOnlyField label="Loại chứng từ" value={getEvidenceCategoryLabel(previewEvidence.category)} />
              <ReadOnlyField label="Người xác minh" value={previewEvidence.verifiedBy ?? 'Chưa xác minh'} />
              <ReadOnlyField label="Hiệu lực từ" value={formatVnDate(previewEvidence.validFrom)} mono />
              <ReadOnlyField label="Hiệu lực đến" value={previewEvidence.validTo ? formatVnDate(previewEvidence.validTo) : 'Không thời hạn'} mono />
            </div>
            <ReadOnlyField label="Đường dẫn lưu trữ" value={previewEvidence.workspaceUrl} mono />
            <Callout
              tone={previewEvidence.allowedUse === 'JOB_FIT_ELIGIBLE' ? 'success' : 'danger'}
              title={
                previewEvidence.allowedUse === 'JOB_FIT_ELIGIBLE'
                  ? 'Được dùng khi đánh giá độ phù hợp'
                  : 'Tách riêng khỏi đánh giá độ phù hợp'
              }
            >
              {previewEvidence.allowedUse === 'JOB_FIT_ELIGIBLE'
                ? 'Chứng từ này hợp lệ để tính điểm mức độ phù hợp với vị trí tuyển dụng.'
                : 'Chứng từ thuộc nhóm Chỉ dùng hỗ trợ hoặc Hồ sơ hạn chế nên hệ thống tự động loại trừ để đảm bảo công bằng cho người lao động.'}
            </Callout>
            <div className="flex justify-end">
              <span className="inline-flex items-center gap-1 text-xs text-[#1D5CE5] font-medium">
                <ExternalLink className="w-3.5 h-3.5" />
                Liên kết tệp gốc trên Google Workspace
              </span>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default WorkerPassportPage;
