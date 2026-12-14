import React, { useMemo, useState } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  FileCheck2,
  Award,
  ExternalLink,
  Eye,
  Lock,
  Plus,
  RefreshCw,
  Clock,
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
  TextInput,
  DataTable,
  L3StatusPill,
  StatusPill,
  Callout,
  Button,
  LockedButton,
  Modal,
  ReadOnlyField,
  ToastBanner,
  type ToastMessage,
  type DataTableColumn,
} from '../../components/ui';
import type { Evidence, EvidenceAllowedUse, WorkerPassport } from '../../types/domain';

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
  CV: 'Hồ sơ xin việc',
  EMPLOYMENT_CONTRACT: 'Hợp đồng lao động',
  OTHER: 'Khác',
};

const ALLOWED_USE_VI: Record<EvidenceAllowedUse, string> = {
  JOB_FIT_ELIGIBLE: 'Dùng đánh giá phù hợp',
  SUPPORT_ONLY: 'Chỉ dùng hỗ trợ',
  RESTRICTED: 'Hồ sơ hạn chế',
  UNCLASSIFIED: 'Chưa phân loại',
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

const isDateExpired = (validTo?: string): boolean => {
  if (!validTo) return false;
  const today = new Date().toISOString().slice(0, 10);
  return validTo.slice(0, 10) < today;
};

const WorkerPassportPage: React.FC = () => {
  const {
    currentRole,
    persons,
    passports,
    evidences,
    skillsCatalog,
    hubs,
    isHubVisible,
    upsertPassportSkill,
    runSchedulerScan,
  } = useNevantaStore();

  const [search, setSearch] = useState('');
  const [hubFilter, setHubFilter] = useState('ALL');
  const [selectedPassportId, setSelectedPassportId] = useState<string>(
    passports[0]?.passportId ?? ''
  );
  const [previewEvidence, setPreviewEvidence] = useState<Evidence | null>(null);

  // Add/Verify Skill & Evidence Modal
  const [skillModalOpen, setSkillModalOpen] = useState(false);
  const [targetPersonId, setTargetPersonId] = useState('');
  const [skillCode, setSkillCode] = useState('SKL-SMT');
  const [skillName, setSkillName] = useState('Vận hành máy SMT');
  const [skillLevel, setSkillLevel] = useState<'BASIC' | 'INTERMEDIATE' | 'ADVANCED'>('INTERMEDIATE');
  const [evMode, setEvMode] = useState<'NEW' | 'EXISTING'>('NEW');
  const [existingEvId, setExistingEvId] = useState('');
  const [evTitle, setEvTitle] = useState('Chứng chỉ tay nghề SMT');
  const [evCategory, setEvCategory] = useState<Evidence['category']>('SKILL_CERT');
  const [evAllowedUse, setEvAllowedUse] = useState<EvidenceAllowedUse>('JOB_FIT_ELIGIBLE');
  const [evWorkspaceUrl, setEvWorkspaceUrl] = useState('https://drive.google.com/file/d/smt-cert');
  const [evValidFrom, setEvValidFrom] = useState(new Date().toISOString().slice(0, 10));
  const [evValidTo, setEvValidTo] = useState('2028-12-31');
  const [verifyNow, setVerifyNow] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const visiblePersons = useMemo(
    () => persons.filter((p) => isHubVisible(p.hubId) && !p.isAnonymized),
    [persons, isHubVisible]
  );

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
            (e) =>
              e.allowedUse === 'JOB_FIT_ELIGIBLE' &&
              e.status !== 'EXPIRED' &&
              !isDateExpired(e.validTo)
          ).length,
          isolatedEvidences: personEvidences.filter(
            (e) =>
              e.allowedUse !== 'JOB_FIT_ELIGIBLE' ||
              e.status === 'EXPIRED' ||
              isDateExpired(e.validTo)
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

  const canEditPassport =
    !currentRole.readOnly &&
    ['ACT-04', 'ACT-06', 'ACT-03', 'ACT-12'].includes(currentRole.roleId);
  const canScanExpiry =
    !currentRole.readOnly &&
    ['ACT-14', 'ACT-12', 'ACT-03', 'ACT-15'].includes(currentRole.roleId);

  const openSkillModal = () => {
    const defaultPerson = selectedRow?.passport.personId ?? visiblePersons[0]?.personId ?? '';
    setTargetPersonId(defaultPerson);
    const firstSkill = skillsCatalog[0];
    if (firstSkill) {
      setSkillCode(firstSkill.skillCode);
      setSkillName(firstSkill.skillName);
    }
    const personEvs = evidences.filter((e) => e.personId === defaultPerson);
    setExistingEvId(personEvs[0]?.evidenceId ?? '');
    setSkillModalOpen(true);
  };

  const handleSaveSkill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetPersonId || !skillCode.trim() || !skillName.trim()) {
      setToast({ ok: false, text: 'Vui lòng chọn người lao động và nhập đầy đủ thông tin kỹ năng.' });
      return;
    }
    setSubmitting(true);
    try {
      const res = await upsertPassportSkill({
        personId: targetPersonId,
        skillCode: skillCode.trim(),
        skillName: skillName.trim(),
        level: skillLevel,
        evidenceId: evMode === 'EXISTING' && existingEvId ? existingEvId : undefined,
        verify: verifyNow,
        evidencePayload:
          evMode === 'NEW'
            ? {
                title: evTitle.trim() || skillName.trim(),
                category: evCategory,
                allowed_use: evAllowedUse,
                workspace_url: evWorkspaceUrl.trim(),
                valid_from: evValidFrom,
                valid_to: evValidTo || null,
              }
            : undefined,
      });
      setToast({ ok: res.ok, text: res.message });
      if (res.ok) {
        if (res.data?.passportId) {
          setSelectedPassportId(res.data.passportId);
        }
        setSkillModalOpen(false);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyExistingEvidence = async (ev: Evidence) => {
    if (!ev.personId) return;
    const personPassport = passports.find((pp) => pp.personId === ev.personId);
    const linkedSkill = personPassport?.skills.find((sk) => sk.evidenceId === ev.evidenceId);
    const unverifiedSkill = personPassport?.skills.find(
      (sk) => sk.status !== 'VERIFIED' && sk.status !== 'EXPIRED'
    );
    const titleLower = ev.title.toLowerCase();
    const matchedCatalog = skillsCatalog.find(
      (c) =>
        c.status === 'ACTIVE' &&
        (titleLower.includes(c.skillName.toLowerCase()) ||
          titleLower.includes(c.skillCode.toLowerCase()))
    );
    const fallbackCatalog = skillsCatalog.find((c) => c.status === 'ACTIVE') ?? skillsCatalog[0];

    const resolvedSkill = linkedSkill
      ? {
          skillCode: linkedSkill.skillCode,
          skillName: linkedSkill.skillName,
          level: linkedSkill.level,
        }
      : matchedCatalog
      ? {
          skillCode: matchedCatalog.skillCode,
          skillName: matchedCatalog.skillName,
          level: 'INTERMEDIATE' as const,
        }
      : unverifiedSkill
      ? {
          skillCode: unverifiedSkill.skillCode,
          skillName: unverifiedSkill.skillName,
          level: unverifiedSkill.level,
        }
      : fallbackCatalog
      ? {
          skillCode: fallbackCatalog.skillCode,
          skillName: fallbackCatalog.skillName,
          level: 'INTERMEDIATE' as const,
        }
      : null;

    if (!resolvedSkill) {
      setTargetPersonId(ev.personId);
      setEvMode('EXISTING');
      setExistingEvId(ev.evidenceId);
      setVerifyNow(true);
      setSkillModalOpen(true);
      setToast({
        ok: false,
        text: 'Vui lòng chọn hoặc nhập mã kỹ năng trong danh mục để xác minh chứng từ.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await upsertPassportSkill({
        personId: ev.personId,
        skillCode: resolvedSkill.skillCode,
        skillName: resolvedSkill.skillName,
        level: resolvedSkill.level,
        evidenceId: ev.evidenceId,
        verify: true,
      });
      setToast({ ok: res.ok, text: res.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRunExpiryScan = async () => {
    setSubmitting(true);
    try {
      const res = await runSchedulerScan();
      setToast({ ok: res.ok, text: res.message });
    } finally {
      setSubmitting(false);
    }
  };

  const columns: DataTableColumn<PassportRow>[] = [
    {
      key: 'worker',
      header: 'Người lao động',
      render: (r) => (
        <div>
          <p className="font-semibold text-[#0F172A]">{r.fullName}</p>
          <p className="text-xs text-[#64748B] tabular-nums">
            {r.personCode} · {r.phoneMasked} · Phiên bản {r.passport.version}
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
            <StatusPill label={`${r.isolatedEvidences} tách riêng/hết hạn`} tone="danger" />
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Hồ sơ người lao động (Worker Passport)"
        subtitle="Quản lý kỹ năng đã xác minh, hạn sử dụng chứng từ và phân loại mục đích dùng cho đánh giá độ phù hợp."
        badge={{ label: 'Cách ly chứng từ HC-04', tone: 'info' }}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canScanExpiry && (
              <Button
                variant="secondary"
                icon={<RefreshCw className="w-4 h-4" />}
                onClick={handleRunExpiryScan}
                disabled={submitting}
              >
                Quét hạn chứng từ
              </Button>
            )}
            {canEditPassport ? (
              <Button
                icon={<Plus className="w-4 h-4" />}
                onClick={openSkillModal}
                disabled={submitting}
              >
                Thêm kỹ năng &amp; chứng từ
              </Button>
            ) : (
              <StatusPill
                label={currentRole.readOnly ? 'Chế độ chỉ xem' : 'Không có quyền sửa Hộ chiếu'}
                tone="neutral"
              />
            )}
          </div>
        }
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
          label="Chứng từ tách riêng / hết hạn"
          value={totalIsolated}
          unit="tệp"
          icon={<ShieldAlert className="w-4 h-4" />}
          variant="danger"
        />
      </div>

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Tìm theo họ tên, mã ứng viên hoặc số điện thoại..."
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
            sourceFooter="Danh sách hồ sơ người lao động theo phạm vi Hub đang chọn"
          />

          {selectedRow && (
            <Card>
              <CardHeader
                title={`Kỹ năng — ${selectedRow.fullName}`}
                subtitle={`${selectedRow.passport.passportId} · Phiên bản ${selectedRow.passport.version} · Cập nhật ${formatVnDate(selectedRow.passport.updatedAt)}`}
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
                    value={selectedRow.passport.preferredShift || 'Chưa cập nhật'}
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
                      {selectedRow.passport.skills.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-3.5 py-6 text-center text-xs text-[#64748B]">
                            Chưa có kỹ năng nào được ghi nhận trên Hộ chiếu này.
                          </td>
                        </tr>
                      ) : (
                        selectedRow.passport.skills.map((sk) => {
                          const linkedEv = sk.evidenceId
                            ? selectedEvidences.find((e) => e.evidenceId === sk.evidenceId)
                            : undefined;
                          const expired = sk.status === 'EXPIRED' || isDateExpired(sk.validTo);
                          return (
                            <tr key={sk.passportSkillId} className="hover:bg-[#F8FAFC]">
                              <td className="px-3.5 py-2.5">
                                <p className="font-medium text-[#0F172A]">{sk.skillName}</p>
                                <p className="text-[11px] font-mono text-[#64748B]">{sk.skillCode}</p>
                              </td>
                              <td className="px-3.5 py-2.5 text-[#475569]">
                                {getSkillLevelLabel(sk.level)}
                              </td>
                              <td className="px-3.5 py-2.5 text-xs text-[#1D5CE5]">
                                {linkedEv ? linkedEv.title : sk.evidenceId ?? '—'}
                              </td>
                              <td className="px-3.5 py-2.5">
                                <L3StatusPill status={expired ? 'EXPIRED' : sk.status} />
                              </td>
                              <td className="px-3.5 py-2.5 text-right tabular-nums text-xs text-[#64748B] whitespace-nowrap">
                                {sk.validTo ? (
                                  <span className={expired ? 'text-[#C92A3E] font-semibold' : ''}>
                                    {formatVnDate(sk.validTo)}
                                  </span>
                                ) : (
                                  'Không thời hạn'
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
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
              title="Chứng từ & Quyền sử dụng (HC-04)"
              subtitle={
                selectedRow
                  ? `Chứng từ của ${selectedRow.fullName} (${selectedEvidences.length} tệp)`
                  : 'Chọn người lao động để xem chứng từ'
              }
            />
            <CardBody className="space-y-3.5">
              <Callout tone="info" title="Nguyên tắc phân loại chứng từ">
                Chỉ chứng từ thuộc nhóm <strong>Dùng đánh giá phù hợp</strong>, đã xác minh và còn hạn (
                <code className="font-mono">validTo &ge; hôm nay</code>) mới được đưa vào View Whitelist. Mọi tệp{' '}
                <strong>Chỉ dùng hỗ trợ</strong>, <strong>Hồ sơ hạn chế</strong>, <strong>Chưa phân loại</strong> hoặc{' '}
                <strong>Hết hạn</strong> đều tự động bị loại trừ.
              </Callout>

              {selectedEvidences.length === 0 ? (
                <p className="text-[13px] text-[#64748B] text-center py-6">
                  Chưa có chứng từ đính kèm cho người lao động này.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {selectedEvidences.map((ev) => {
                    const expired = ev.status === 'EXPIRED' || isDateExpired(ev.validTo);
                    const isEligible =
                      ev.allowedUse === 'JOB_FIT_ELIGIBLE' &&
                      ev.status === 'VERIFIED' &&
                      !expired;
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
                            <p className="text-[11px] text-[#64748B] mt-0.5">
                              {ev.evidenceId} · {getEvidenceCategoryLabel(ev.category)}
                            </p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {canEditPassport && ev.status !== 'VERIFIED' && !expired && (
                              <Button
                                variant="secondary"
                                size="sm"
                                disabled={submitting}
                                onClick={() => handleVerifyExistingEvidence(ev)}
                              >
                                Xác minh
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="sm"
                              icon={<Eye className="w-3.5 h-3.5" />}
                              onClick={() => setPreviewEvidence(ev)}
                            >
                              Xem
                            </Button>
                          </div>
                        </div>

                        <div className="mt-2.5 flex items-center gap-1.5 flex-wrap">
                          <L3StatusPill status={ev.allowedUse} />
                          <L3StatusPill status={expired ? 'EXPIRED' : ev.status} />
                          {expired && (
                            <StatusPill label="Quá hạn hiệu lực" tone="danger" />
                          )}
                        </div>

                        <div className="mt-2.5 pt-2 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B] tabular-nums">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            Hiệu lực: {formatVnDate(ev.validFrom)}
                            {ev.validTo ? ` → ${formatVnDate(ev.validTo)}` : ' (Không thời hạn)'}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            {isEligible ? (
                              <>
                                <ShieldCheck className="w-3.5 h-3.5 text-[#15803D]" />
                                <span className="text-[#15803D] font-medium">Đạt chuẩn Whitelist</span>
                              </>
                            ) : (
                              <>
                                <Lock className="w-3.5 h-3.5 text-[#C92A3E]" />
                                <span className="text-[#C92A3E] font-medium">
                                  {expired ? 'Hết hạn — Loại trừ' : 'Không dùng chấm điểm'}
                                </span>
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

      {/* Add / Verify Skill & Evidence Modal */}
      <Modal
        open={skillModalOpen}
        onClose={() => setSkillModalOpen(false)}
        title="Thêm / Xác minh kỹ năng & chứng từ"
        subtitle="Cập nhật Hộ chiếu lao động và phân loại mục đích sử dụng chứng từ (UC-13)."
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setSkillModalOpen(false)}>
              Hủy
            </Button>
            {canEditPassport ? (
              <Button onClick={handleSaveSkill} disabled={submitting}>
                {submitting ? 'Đang lưu...' : 'Lưu kỹ năng & chứng từ'}
              </Button>
            ) : (
              <LockedButton
                label="Lưu kỹ năng"
                reason="Chỉ Tuyển dụng, VMS, Đầu mối vận hành hoặc Trưởng dự án được cập nhật Hộ chiếu."
              />
            )}
          </>
        }
      >
        <form onSubmit={handleSaveSkill} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <SelectInput
              label="Người lao động"
              required
              value={targetPersonId}
              onChange={(e) => {
                setTargetPersonId(e.target.value);
                const evs = evidences.filter((x) => x.personId === e.target.value);
                setExistingEvId(evs[0]?.evidenceId ?? '');
              }}
              options={visiblePersons.map((p) => ({
                value: p.personId,
                label: `${p.code} — ${p.fullName}`,
              }))}
            />
            <SelectInput
              label="Mức độ thành thạo"
              value={skillLevel}
              onChange={(e) =>
                setSkillLevel(e.target.value as 'BASIC' | 'INTERMEDIATE' | 'ADVANCED')
              }
              options={[
                { value: 'BASIC', label: 'Cơ bản (BASIC)' },
                { value: 'INTERMEDIATE', label: 'Trung bình (INTERMEDIATE)' },
                { value: 'ADVANCED', label: 'Thành thạo (ADVANCED)' },
              ]}
            />
            {skillsCatalog.length > 0 && (
              <div className="sm:col-span-2">
                <SelectInput
                  label="Chọn từ danh mục kỹ năng (skills_catalog)"
                  value={
                    skillsCatalog.some((c) => c.skillCode === skillCode) ? skillCode : ''
                  }
                  onChange={(e) => {
                    const item = skillsCatalog.find((c) => c.skillCode === e.target.value);
                    if (item) {
                      setSkillCode(item.skillCode);
                      setSkillName(item.skillName);
                    }
                  }}
                  options={[
                    { value: '', label: 'Nhập mã/tên kỹ năng tùy chỉnh bên dưới' },
                    ...skillsCatalog.map((c) => ({
                      value: c.skillCode,
                      label: `${c.skillCode} — ${c.skillName}`,
                    })),
                  ]}
                />
              </div>
            )}
            <TextInput
              label="Mã kỹ năng"
              required
              value={skillCode}
              onChange={(e) => setSkillCode(e.target.value)}
              placeholder="SKL-SMT"
            />
            <TextInput
              label="Tên kỹ năng"
              required
              value={skillName}
              onChange={(e) => setSkillName(e.target.value)}
              placeholder="Vận hành máy SMT"
            />
          </div>

          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#0F172A]">Chứng từ đi kèm</span>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant={evMode === 'NEW' ? 'primary' : 'secondary'}
                  onClick={() => setEvMode('NEW')}
                >
                  Tạo chứng từ mới
                </Button>
                <Button
                  size="sm"
                  variant={evMode === 'EXISTING' ? 'primary' : 'secondary'}
                  onClick={() => setEvMode('EXISTING')}
                >
                  Chọn chứng từ có sẵn
                </Button>
              </div>
            </div>

            {evMode === 'EXISTING' ? (
              <SelectInput
                label="Chứng từ hiện có của người lao động"
                value={existingEvId}
                onChange={(e) => setExistingEvId(e.target.value)}
                options={
                  evidences.filter((x) => x.personId === targetPersonId).length > 0
                    ? evidences
                        .filter((x) => x.personId === targetPersonId)
                        .map((x) => ({
                          value: x.evidenceId,
                          label: `${x.evidenceId} — ${x.title} (${ALLOWED_USE_VI[x.allowedUse]})`,
                        }))
                    : [{ value: '', label: 'Chưa có chứng từ nào — chuyển sang tạo mới' }]
                }
              />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <TextInput
                  label="Tiêu đề chứng từ"
                  required
                  value={evTitle}
                  onChange={(e) => setEvTitle(e.target.value)}
                />
                <SelectInput
                  label="Loại chứng từ"
                  value={evCategory}
                  onChange={(e) => setEvCategory(e.target.value as Evidence['category'])}
                  options={[
                    { value: 'SKILL_CERT', label: 'Chứng chỉ nghề' },
                    { value: 'EMPLOYMENT_CONTRACT', label: 'Hợp đồng lao động' },
                    { value: 'SUPPORT_COMPLAINT', label: 'Phản ánh hỗ trợ' },
                    { value: 'OTHER', label: 'Khác' },
                  ]}
                />
                <SelectInput
                  label="Phân loại sử dụng (HC-04)"
                  value={evAllowedUse}
                  onChange={(e) => setEvAllowedUse(e.target.value as EvidenceAllowedUse)}
                  options={[
                    { value: 'JOB_FIT_ELIGIBLE', label: 'Dùng đánh giá phù hợp (JOB_FIT_ELIGIBLE)' },
                    { value: 'SUPPORT_ONLY', label: 'Chỉ dùng hỗ trợ (SUPPORT_ONLY)' },
                    { value: 'RESTRICTED', label: 'Hồ sơ hạn chế (RESTRICTED)' },
                    { value: 'UNCLASSIFIED', label: 'Chưa phân loại (UNCLASSIFIED)' },
                  ]}
                />
                <TextInput
                  label="Liên kết Workspace"
                  value={evWorkspaceUrl}
                  onChange={(e) => setEvWorkspaceUrl(e.target.value)}
                />
                <TextInput
                  label="Hiệu lực từ ngày"
                  type="date"
                  value={evValidFrom}
                  onChange={(e) => setEvValidFrom(e.target.value)}
                />
                <TextInput
                  label="Hiệu lực đến ngày"
                  type="date"
                  value={evValidTo}
                  onChange={(e) => setEvValidTo(e.target.value)}
                />
              </div>
            )}

            <label className="inline-flex items-center gap-2 text-xs text-[#0F172A] cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={verifyNow}
                onChange={(e) => setVerifyNow(e.target.checked)}
                className="rounded border-[#CBD5E1]"
              />
              Xác minh ngay (chuyển trạng thái sang Đã xác minh nếu còn hạn)
            </label>
          </div>
        </form>
      </Modal>

      {/* Evidence Detail Modal */}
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
              <L3StatusPill
                status={
                  previewEvidence.status === 'EXPIRED' || isDateExpired(previewEvidence.validTo)
                    ? 'EXPIRED'
                    : previewEvidence.status
                }
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <ReadOnlyField label="Loại chứng từ" value={getEvidenceCategoryLabel(previewEvidence.category)} />
              <ReadOnlyField label="Người xác minh" value={previewEvidence.verifiedBy ?? 'Chưa xác minh'} />
              <ReadOnlyField label="Hiệu lực từ" value={formatVnDate(previewEvidence.validFrom)} mono />
              <ReadOnlyField
                label="Hiệu lực đến"
                value={previewEvidence.validTo ? formatVnDate(previewEvidence.validTo) : 'Không thời hạn'}
                mono
              />
            </div>
            <ReadOnlyField label="Đường dẫn lưu trữ" value={previewEvidence.workspaceUrl} mono />
            <Callout
              tone={
                previewEvidence.allowedUse === 'JOB_FIT_ELIGIBLE' &&
                !isDateExpired(previewEvidence.validTo)
                  ? 'success'
                  : 'danger'
              }
              title={
                previewEvidence.allowedUse === 'JOB_FIT_ELIGIBLE' &&
                !isDateExpired(previewEvidence.validTo)
                  ? 'Được dùng khi đánh giá độ phù hợp'
                  : 'Tách riêng khỏi đánh giá độ phù hợp'
              }
            >
              {previewEvidence.allowedUse === 'JOB_FIT_ELIGIBLE' &&
              !isDateExpired(previewEvidence.validTo)
                ? 'Chứng từ này hợp lệ để tính điểm mức độ phù hợp với vị trí tuyển dụng.'
                : 'Chứng từ thuộc nhóm Chỉ dùng hỗ trợ, Hồ sơ hạn chế, Chưa phân loại hoặc đã quá hạn nên hệ thống tự động loại trừ để đảm bảo công bằng cho người lao động.'}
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

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default WorkerPassportPage;
