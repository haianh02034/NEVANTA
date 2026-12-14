import React, { useMemo, useState } from 'react';
import {
  Play,
  Sliders,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  Award,
  Sparkles,
  Scale,
  Plus,
  FlaskConical,
  ClipboardCheck,
} from 'lucide-react';
import { useNevantaStore } from '../../store/useNevantaStore';
import { PageHeader } from '../../components/layout';
import { resolveUserName } from '../../utils/displayNames';
import {
  Card,
  CardHeader,
  CardBody,
  HighlightMetricBar,
  DataTable,
  UnderlineTabs,
  L3StatusPill,
  StatusPill,
  Callout,
  Button,
  LockedButton,
  SelectInput,
  TextareaInput,
  TextInput,
  Modal,
  VerticalStepper,
  ToastBanner,
  type ToastMessage,
  type DataTableColumn,
  type StepItem,
} from '../../components/ui';
import type { JobFitResult, JobRubric, JobValueScore, QualityResult } from '../../types/domain';

const formatVnDate = (iso?: string) => {
  if (!iso) return '—';
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
};

const GROUP_BADGE_MAP: Record<
  'MANDATORY' | 'PREFERRED' | 'MISSING_EVIDENCE',
  { label: string; tone: 'info' | 'success' | 'danger' }
> = {
  MANDATORY: { label: 'Bắt buộc (MANDATORY)', tone: 'info' },
  PREFERRED: { label: 'Ưu tiên (PREFERRED)', tone: 'success' },
  MISSING_EVIDENCE: { label: 'Thiếu / Loại trừ (MISSING_EVIDENCE)', tone: 'danger' },
};

const JobFitRubricPage: React.FC = () => {
  const {
    currentRole,
    applications,
    persons,
    jdVersions,
    jobCatalog,
    rubrics,
    jobValueScores,
    jobFitResults,
    jobFitReviews,
    qualityResults,
    isHubVisible,
    runJobFitWhitelist,
    reviewJobFit,
    manageRubric,
    updateRubricWeights,
    recordQualityResult,
  } = useNevantaStore();

  const [activeTab, setActiveTab] = useState<'jobfit' | 'rubric' | 'sandbox' | 'quality'>('jobfit');
  const [selectedFitId, setSelectedFitId] = useState<string>(jobFitResults[0]?.fitId ?? '');
  const [runAppId, setRunAppId] = useState<string>(applications[0]?.applicationId ?? '');
  const [reviewRec, setReviewRec] = useState<'FIT' | 'CONDITIONAL' | 'NOT_FIT'>('FIT');
  const [reviewNote, setReviewNote] = useState('');

  const [selectedRubricId, setSelectedRubricId] = useState<string>(rubrics[0]?.rubricId ?? '');
  const activeRubric =
    rubrics.find((r) => r.rubricId === selectedRubricId) ?? rubrics[0] ?? null;

  const [weights, setWeights] = useState({
    skillWeight: activeRubric?.skillWeight ?? 25,
    effortWeight: activeRubric?.effortWeight ?? 25,
    responsibilityWeight: activeRubric?.responsibilityWeight ?? 25,
    conditionWeight: activeRubric?.conditionWeight ?? 25,
  });

  // Create Rubric Modal
  const [createRubricOpen, setCreateRubricOpen] = useState(false);
  const [newRubricName, setNewRubricName] = useState('Rubric 4 yếu tố Sản xuất SMT v2');
  const [newRubricVersion, setNewRubricVersion] = useState('v2.0');
  const [newJobCatalogCode, setNewJobCatalogCode] = useState(jobCatalog[0]?.jobCode ?? 'JOB-SMT-OP');
  const [newSkillW, setNewSkillW] = useState('25');
  const [newEffortW, setNewEffortW] = useState('25');
  const [newRespW, setNewRespW] = useState('25');
  const [newCondW, setNewCondW] = useState('25');
  const [newEffectiveFrom, setNewEffectiveFrom] = useState(new Date().toISOString().slice(0, 10));
  const [newEffectiveTo, setNewEffectiveTo] = useState('');

  // Score Job Value form
  const [scoreJobId, setScoreJobId] = useState(jobCatalog[0]?.jobId ?? 'JOB-01');
  const [scoreSkill, setScoreSkill] = useState('24');
  const [scoreEffort, setScoreEffort] = useState('22');
  const [scoreResp, setScoreResp] = useState('20');
  const [scoreCond, setScoreCond] = useState('22');

  // Quality Result Modal
  const [qualityModalOpen, setQualityModalOpen] = useState(false);
  const [qAppId, setQAppId] = useState(applications[0]?.applicationId ?? '');
  const [qDocComp, setQDocComp] = useState('95');
  const [qSlaComp, setQSlaComp] = useState('95');
  const [qGrade, setQGrade] = useState<'A' | 'B' | 'C'>('A');

  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const visibleApps = useMemo(
    () => applications.filter((a) => isHubVisible(a.hubId)),
    [applications, isHubVisible]
  );

  const selectedFit =
    jobFitResults.find((f) => f.fitId === selectedFitId) ?? jobFitResults[0] ?? null;

  const selectedFitReviews = useMemo(
    () => (selectedFit ? jobFitReviews.filter((rv) => rv.fitId === selectedFit.fitId) : []),
    [jobFitReviews, selectedFit]
  );

  const getPersonLabel = (personId: string) => {
    const p = persons.find((x) => x.personId === personId);
    return p ? p.fullName : personId;
  };

  const getJdLabel = (jdVersionId: string) => {
    const j = jdVersions.find((x) => x.jdVersionId === jdVersionId);
    return j ? j.titleVi : jdVersionId;
  };

  const getAppJdLabel = (applicationId: string) => {
    const app = applications.find((a) => a.applicationId === applicationId);
    return app ? getJdLabel(app.jdVersionId) : 'Hồ sơ tuyển dụng';
  };

  const getJobCatalogLabel = (jobId: string) => {
    const j = jobCatalog.find((x) => x.jobId === jobId || x.jobCode === jobId);
    return j ? `${j.jobCode} — ${j.jobName}` : jobId;
  };

  const handleSelectRubric = (r: JobRubric) => {
    setSelectedRubricId(r.rubricId);
    setWeights({
      skillWeight: r.skillWeight,
      effortWeight: r.effortWeight,
      responsibilityWeight: r.responsibilityWeight,
      conditionWeight: r.conditionWeight,
    });
  };

  const handleRunWhitelist = async () => {
    const targetAppId = runAppId || visibleApps[0]?.applicationId || '';
    if (!targetAppId) {
      setToast({ ok: false, text: 'Chưa có hồ sơ ứng tuyển hợp lệ trong Hub.' });
      return;
    }
    setSubmitting(true);
    try {
      const res = await runJobFitWhitelist(targetAppId);
      setToast({ ok: res.ok, text: res.message });
      if (res.ok && res.data) {
        setSelectedFitId(res.data.fitId);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleReviewSubmit = async () => {
    if (!selectedFit) return;
    if (!reviewNote.trim()) {
      setToast({ ok: false, text: 'Vui lòng nhập lý do xét lại kết quả trước khi lưu.' });
      return;
    }
    setSubmitting(true);
    try {
      const res = await reviewJobFit(selectedFit.fitId, reviewRec, reviewNote.trim());
      setToast({ ok: res.ok, text: res.message });
      if (res.ok) setReviewNote('');
    } finally {
      setSubmitting(false);
    }
  };

  const weightSum =
    weights.skillWeight +
    weights.effortWeight +
    weights.responsibilityWeight +
    weights.conditionWeight;

  const handleSaveWeights = async () => {
    if (!activeRubric) return;
    setSubmitting(true);
    try {
      const res = await updateRubricWeights(activeRubric.rubricId, weights);
      setToast({ ok: res.ok, text: res.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateRubric = async (e: React.FormEvent) => {
    e.preventDefault();
    const sW = Number(newSkillW) || 0;
    const eW = Number(newEffortW) || 0;
    const rW = Number(newRespW) || 0;
    const cW = Number(newCondW) || 0;
    if (sW + eW + rW + cW !== 100) {
      setToast({ ok: false, text: `Tổng 4 trọng số phải bằng 100 (hiện tại: ${sW + eW + rW + cW}).` });
      return;
    }
    setSubmitting(true);
    try {
      const res = await manageRubric('CREATE', {
        name: newRubricName.trim(),
        version: newRubricVersion.trim(),
        job_catalog_code: newJobCatalogCode,
        skill_weight: sW,
        effort_weight: eW,
        responsibility_weight: rW,
        condition_weight: cW,
        effective_from: newEffectiveFrom,
        effective_to: newEffectiveTo || null,
      });
      setToast({ ok: res.ok, text: res.message });
      if (res.ok) {
        if (res.data?.rubricId) setSelectedRubricId(res.data.rubricId);
        setCreateRubricOpen(false);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSandboxTest = async (rubricId: string) => {
    setSubmitting(true);
    try {
      const res = await manageRubric('SANDBOX_TEST', { rubric_id: rubricId });
      setToast({ ok: res.ok, text: res.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleApproveRubric = async (rubricId: string) => {
    setSubmitting(true);
    try {
      const res = await manageRubric('APPROVE', { rubric_id: rubricId });
      setToast({ ok: res.ok, text: res.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleScoreJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRubric) return;
    setSubmitting(true);
    try {
      const res = await manageRubric('SCORE_JOB', {
        rubric_id: activeRubric.rubricId,
        job_id: scoreJobId || jobCatalog[0]?.jobId || 'JOB-01',
        skill_score: Number(scoreSkill) || 0,
        effort_score: Number(scoreEffort) || 0,
        responsibility_score: Number(scoreResp) || 0,
        condition_score: Number(scoreCond) || 0,
      });
      setToast({ ok: res.ok, text: res.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecordQuality = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetAppId = qAppId || visibleApps[0]?.applicationId || '';
    if (!targetAppId) return;
    setSubmitting(true);
    try {
      const res = await recordQualityResult({
        applicationId: targetAppId,
        docCompleteness: Number(qDocComp) || 95,
        slaCompliance: Number(qSlaComp) || 95,
        grade: qGrade,
      });
      setToast({ ok: res.ok, text: res.message });
      if (res.ok) setQualityModalOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  const canRunJobFit =
    !currentRole.readOnly &&
    ['ACT-04', 'ACT-06', 'ACT-03', 'ACT-12'].includes(currentRole.roleId);
  const canReview =
    !currentRole.readOnly && (currentRole.roleId === 'ACT-03' || currentRole.roleId === 'ACT-12');
  const canEditRubric =
    !currentRole.readOnly && (currentRole.roleId === 'ACT-03' || currentRole.roleId === 'ACT-12');
  const canApproveRubric = !currentRole.readOnly && currentRole.roleId === 'ACT-12';

  const fitColumns: DataTableColumn<JobFitResult>[] = [
    {
      key: 'fit',
      header: 'Ứng viên',
      render: (f) => (
        <div>
          <p className="font-semibold text-[#0F172A]">{getPersonLabel(f.personId)}</p>
          <p className="text-xs text-[#64748B]">{getJdLabel(f.jdVersionId)}</p>
        </div>
      ),
    },
    {
      key: 'score',
      header: 'Điểm',
      align: 'right',
      render: (f) => (
        <span className="font-bold text-[#1D5CE5] tabular-nums">{f.totalScore}/100</span>
      ),
    },
    {
      key: 'whitelist',
      header: 'Chứng từ loại trừ',
      align: 'center',
      render: (f) => (
        <StatusPill
          label={`Loại ${f.excludedEvidenceCount} tệp`}
          tone={f.excludedEvidenceCount > 0 ? 'warning' : 'neutral'}
        />
      ),
    },
    {
      key: 'rec',
      header: 'Kết luận',
      render: (f) => <L3StatusPill status={f.recommendation} />,
    },
  ];

  const rubricColumns: DataTableColumn<JobRubric>[] = [
    {
      key: 'job',
      header: 'Vị trí công việc',
      render: (r) => (
        <div>
          <p className="font-semibold text-[#0F172A]">{r.jobTitle}</p>
          <p className="text-xs text-[#64748B]">
            Phiên bản {r.ruleVersion} · {r.jobCatalogCode || 'Chung'}
          </p>
        </div>
      ),
    },
    {
      key: 'weights',
      header: 'Trọng số 4 yếu tố',
      render: (r) => (
        <span className="text-xs font-mono tabular-nums text-[#475569]">
          {r.skillWeight} / {r.effortWeight} / {r.responsibilityWeight} / {r.conditionWeight}
        </span>
      ),
    },
    {
      key: 'total',
      header: 'Tổng điểm',
      align: 'right',
      render: (r) => <span className="font-bold tabular-nums text-[#0F172A]">{r.totalScore}/100</span>,
    },
    {
      key: 'status',
      header: 'Trạng thái',
      render: (r) => <L3StatusPill status={r.status} />,
    },
  ];

  const jobValueColumns: DataTableColumn<JobValueScore>[] = [
    {
      key: 'jobId',
      header: 'Vị trí danh mục',
      render: (j) => (
        <div>
          <p className="font-semibold text-[#0F172A]">{getJobCatalogLabel(j.jobId)}</p>
          <p className="text-xs text-[#64748B] font-mono">{j.jobValueId} · Rubric {j.rubricId}</p>
        </div>
      ),
    },
    {
      key: 'breakdown',
      header: 'Điểm 4 yếu tố',
      render: (j) => (
        <span className="text-xs font-mono tabular-nums text-[#475569]">
          KN {j.skillScore} / NL {j.effortScore} / TN {j.responsibilityScore} / ĐK {j.conditionScore}
        </span>
      ),
    },
    {
      key: 'total',
      header: 'Tổng giá trị công việc',
      align: 'right',
      render: (j) => <span className="font-bold text-[#1D5CE5] tabular-nums">{j.totalScore}/100</span>,
    },
    {
      key: 'eff',
      header: 'Ngày chấm',
      render: (j) => <span className="text-xs tabular-nums text-[#64748B]">{formatVnDate(j.effectiveAt)}</span>,
    },
  ];

  const qualityColumns: DataTableColumn<QualityResult>[] = [
    {
      key: 'person',
      header: 'Ứng viên',
      render: (q) => (
        <div>
          <p className="font-semibold text-[#0F172A]">{getPersonLabel(q.personId)}</p>
          <p className="text-xs text-[#64748B]">{getAppJdLabel(q.applicationId)}</p>
        </div>
      ),
    },
    {
      key: 'rule',
      header: 'Bộ tiêu chí',
      render: (q) => <span className="text-xs text-[#475569]">{q.ruleSetVersion}</span>,
    },
    {
      key: 'completeness',
      header: 'Đủ hồ sơ',
      align: 'right',
      render: (q) => <span className="tabular-nums font-semibold">{q.documentCompleteness}%</span>,
    },
    {
      key: 'sla',
      header: 'Đúng hạn',
      align: 'right',
      render: (q) => <span className="tabular-nums font-semibold">{q.slaCompliance}%</span>,
    },
    {
      key: 'grade',
      header: 'Xếp loại',
      align: 'center',
      render: (q) => (
        <StatusPill
          label={`Hạng ${q.overallGrade}`}
          tone={q.overallGrade === 'A' ? 'success' : q.overallGrade === 'B' ? 'info' : 'warning'}
        />
      ),
    },
  ];

  const sandboxSteps: StepItem[] = [
    {
      id: 'draft',
      title: '1. Soạn thảo bộ tiêu chí đánh giá (DRAFT)',
      subtitle: 'Thiết lập 4 trọng số tổng bằng 100 và hiệu lực không chồng lấn.',
      state: 'done',
    },
    {
      id: 'sandbox',
      title: '2. Chạy thử Sandbox (SANDBOX_TESTED)',
      subtitle: 'Kiểm tra đảm bảo View Whitelist HC-04 loại 100% chứng cứ SUPPORT_ONLY/EXPIRED.',
      state: activeRubric?.status === 'DRAFT' ? 'current' : 'done',
    },
    {
      id: 'approval',
      title: '3. Trưởng dự án (ACT-12) phê duyệt (ACTIVE)',
      subtitle: 'Kích hoạt áp dụng chính thức và kiểm tra ràng buộc không chồng lấn ngày.',
      state:
        activeRubric?.status === 'ACTIVE' || activeRubric?.status === 'APPROVED'
          ? 'done'
          : 'current',
    },
    {
      id: 'audit',
      title: '4. Tách biệt 3 bảng điểm (HC-04)',
      subtitle: 'job_value_scores, job_fit_results và quality_results luôn lưu tách riêng độc lập.',
      state: 'done',
    },
  ];

  const tabItems = useMemo(
    () => [
      { id: 'jobfit', label: '1. Độ phù hợp (Job Fit)', count: jobFitResults.length },
      { id: 'rubric', label: '2. Rubric & Giá trị công việc', count: rubrics.length },
      { id: 'sandbox', label: 'Quy tắc & Phiên bản' },
      { id: 'quality', label: '3. Chất lượng tuyển dụng', count: qualityResults.length },
    ],
    [jobFitResults.length, rubrics.length, qualityResults.length]
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Đánh giá độ phù hợp, Rubric & Chất lượng"
        subtitle="Tách biệt hoàn toàn 3 bảng điểm (Giá trị công việc, Độ phù hợp Job Fit qua View HC-04, và Chất lượng tuyển dụng)."
        badge={{ label: 'Tách biệt 3 bảng điểm HC-04', tone: 'info' }}
      />

      <Card>
        <div className="px-5 pt-3">
          <UnderlineTabs
            tabs={tabItems}
            activeId={activeTab}
            onChange={(id) => setActiveTab(id as typeof activeTab)}
          />
        </div>

        <CardBody>
          {activeTab === 'jobfit' && (
            <div className="space-y-5">
              <div className="rounded-lg bg-[#F8FAFC] border border-[#E4EAF2] p-4 flex flex-col sm:flex-row sm:items-end gap-3">
                <div className="flex-1">
                  <SelectInput
                    label="Chọn hồ sơ ứng tuyển để chấm Job Fit (qua View Whitelist HC-04)"
                    value={runAppId || visibleApps[0]?.applicationId || ''}
                    onChange={(e) => setRunAppId(e.target.value)}
                    options={
                      visibleApps.length > 0
                        ? visibleApps.map((a) => ({
                            value: a.applicationId,
                            label: `${a.applicationId} · ${getPersonLabel(a.personId)} — ${getJdLabel(a.jdVersionId)}`,
                          }))
                        : [{ value: '', label: 'Chưa có hồ sơ ứng tuyển trong Hub' }]
                    }
                  />
                </div>
                {canRunJobFit ? (
                  <Button
                    icon={<Play className="w-4 h-4" />}
                    onClick={handleRunWhitelist}
                    disabled={submitting || visibleApps.length === 0}
                  >
                    {submitting ? 'Đang chấm...' : 'Chạy chấm Job Fit Whitelist'}
                  </Button>
                ) : (
                  <LockedButton
                    label="Chạy đánh giá độ phù hợp"
                    reason={
                      currentRole.readOnly
                        ? 'Tài khoản hiện tại chỉ có quyền xem.'
                        : 'Chỉ Tuyển dụng, VMS, Đầu mối vận hành hoặc Trưởng dự án được chạy Job Fit.'
                    }
                    className="sm:w-56"
                  />
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <div className="lg:col-span-7">
                  <DataTable
                    columns={fitColumns}
                    data={jobFitResults}
                    rowKey={(f) => f.fitId}
                    selectedKey={selectedFit?.fitId}
                    onSelectRow={(f) => setSelectedFitId(f.fitId)}
                    sourceFooter="Bảng job_fit_results — Chỉ đọc chứng từ JOB_FIT_ELIGIBLE còn hạn từ v_job_fit_eligible_evidences"
                  />
                </div>

                <div className="lg:col-span-5 space-y-4">
                  {selectedFit ? (
                    <Card>
                      <CardHeader
                        title={`Chi tiết Job Fit — ${getPersonLabel(selectedFit.personId)}`}
                        subtitle={`${selectedFit.fitId} · ${getJdLabel(selectedFit.jdVersionId)}`}
                        right={<L3StatusPill status={selectedFit.recommendation} />}
                      />
                      <CardBody className="space-y-4">
                        <HighlightMetricBar
                          label="Điểm phù hợp gốc (được bảo toàn khi xét lại)"
                          sublabel={`Ngày chấm ${formatVnDate(selectedFit.assessedAt)}`}
                          value={`${selectedFit.totalScore} / 100`}
                        />

                        <Callout tone="success" title="Kiểm tra View Whitelist HC-04">
                          <p>
                            Đã sử dụng <strong>{selectedFit.whitelistedEvidenceIds.length}</strong> chứng từ hợp lệ (
                            {selectedFit.whitelistedEvidenceIds.length > 0
                              ? selectedFit.whitelistedEvidenceIds.join(', ')
                              : 'chưa có'}
                            ) và tự động loại trừ <strong>{selectedFit.excludedEvidenceCount}</strong> tệp{' '}
                            <code className="font-mono">SUPPORT_ONLY / RESTRICTED / UNCLASSIFIED / EXPIRED</code>.
                          </p>
                        </Callout>

                        <div className="space-y-2">
                          <p className="text-xs font-semibold text-[#475569] uppercase tracking-wide">
                            Chi tiết từng tiêu chí (MANDATORY / PREFERRED / MISSING_EVIDENCE)
                          </p>
                          {selectedFit.items.map((item) => {
                            const gBadge = GROUP_BADGE_MAP[item.group] ?? {
                              label: item.group,
                              tone: 'neutral' as const,
                            };
                            return (
                              <div
                                key={item.fitItemId}
                                className="rounded-lg border border-[#E4EAF2] p-3 bg-white flex items-start gap-2.5"
                              >
                                {item.passed ? (
                                  <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
                                ) : (
                                  <XCircle className="w-4 h-4 text-[#C92A3E] shrink-0 mt-0.5" />
                                )}
                                <div className="min-w-0 flex-1 space-y-1">
                                  <div className="flex items-center justify-between gap-2 flex-wrap">
                                    <StatusPill label={gBadge.label} tone={gBadge.tone} />
                                    <span className="text-xs font-mono font-semibold text-[#1D5CE5] tabular-nums">
                                      +{item.weight} điểm
                                    </span>
                                  </div>
                                  <p className="text-[13px] font-semibold text-[#0F172A]">
                                    {item.criterion}
                                  </p>
                                  <p className="text-xs text-[#64748B]">{item.explanation}</p>
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {selectedFit.reviewedBy && (
                          <Callout
                            tone="info"
                            title={`Đã xét lại bởi ${resolveUserName(selectedFit.reviewedBy)}`}
                          >
                            {selectedFit.reviewOverrideNote}
                          </Callout>
                        )}

                        {selectedFitReviews.length > 0 && (
                          <div className="rounded-lg border border-[#E4EAF2] bg-[#F8FAFC] p-3 space-y-1.5 text-xs">
                            <p className="font-semibold text-[#0F172A]">Lịch sử xét lại Job Fit</p>
                            {selectedFitReviews.map((rv) => (
                              <div key={rv.reviewId} className="flex justify-between gap-2 text-[#475569]">
                                <span>
                                  v{rv.reviewVersion}: <strong>{rv.reviewResult}</strong> — {rv.reviewReason}
                                </span>
                                <span className="text-[11px] text-[#64748B] shrink-0">
                                  {formatVnDate(rv.reviewedAt)}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="pt-3 border-t border-[#E4EAF2] space-y-3">
                          <p className="text-xs font-semibold text-[#0F172A]">
                            Xét lại kết quả đánh giá (UC-15 · Giữ nguyên điểm gốc)
                          </p>
                          <SelectInput
                            label="Kết luận sau xét lại"
                            value={reviewRec}
                            onChange={(e) =>
                              setReviewRec(e.target.value as 'FIT' | 'CONDITIONAL' | 'NOT_FIT')
                            }
                            options={[
                              { value: 'FIT', label: 'Phù hợp (FIT)' },
                              { value: 'CONDITIONAL', label: 'Phù hợp có điều kiện (CONDITIONAL)' },
                              { value: 'NOT_FIT', label: 'Chưa phù hợp (NOT_FIT)' },
                            ]}
                          />
                          <TextareaInput
                            label="Lý do xét lại"
                            required
                            value={reviewNote}
                            onChange={(e) => setReviewNote(e.target.value)}
                            placeholder="Ví dụ: Đã bổ sung chứng chỉ tay nghề mới còn hiệu lực..."
                          />
                          {canReview ? (
                            <Button
                              className="w-full"
                              icon={<ShieldCheck className="w-4 h-4" />}
                              onClick={handleReviewSubmit}
                              disabled={submitting}
                            >
                              {submitting ? 'Đang lưu...' : 'Lưu kết quả xét lại'}
                            </Button>
                          ) : (
                            <LockedButton
                              label="Lưu kết quả xét lại"
                              reason={
                                currentRole.readOnly
                                  ? 'Tài khoản hiện tại chỉ có quyền xem.'
                                  : 'Chỉ Đầu mối vận hành (ACT-03) hoặc Trưởng dự án (ACT-12) được xét lại Job Fit.'
                              }
                            />
                          )}
                        </div>
                      </CardBody>
                    </Card>
                  ) : (
                    <Callout tone="info">Chọn một ứng viên để xem chi tiết đánh giá.</Callout>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'rubric' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <Callout tone="info" title="Tách biệt Job Value Rubric (UC-14) khỏi Job Fit & Quality">
                  Bảng <code className="font-mono">job_rubrics</code> &amp;{' '}
                  <code className="font-mono">job_value_scores</code> đánh giá giá trị công việc (4 yếu tố: Kỹ năng, Nỗ lực, Trách nhiệm, Điều kiện), không lẫn với hồ sơ cá nhân ứng viên.
                </Callout>
                {canEditRubric && (
                  <Button
                    icon={<Plus className="w-4 h-4" />}
                    onClick={() => setCreateRubricOpen(true)}
                    disabled={submitting}
                  >
                    Tạo Rubric mới
                  </Button>
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <div className="lg:col-span-7 space-y-5">
                  <DataTable
                    columns={rubricColumns}
                    data={rubrics}
                    rowKey={(r) => r.rubricId}
                    selectedKey={activeRubric?.rubricId}
                    onSelectRow={handleSelectRubric}
                    sourceFooter="Bảng job_rubrics — Trọng số 4 yếu tố phải bằng 100 và không chồng lấn hiệu lực khi ACTIVE"
                  />

                  <Card>
                    <CardHeader
                      title="Bảng điểm Giá trị công việc (job_value_scores)"
                      subtitle="Chấm điểm vị trí trong Danh mục việc làm theo Rubric đang chọn"
                    />
                    <CardBody className="space-y-4">
                      {canEditRubric && activeRubric && (
                        <form
                          onSubmit={handleScoreJob}
                          className="rounded-lg bg-[#F8FAFC] border border-[#E4EAF2] p-3.5 space-y-3"
                        >
                          <p className="text-xs font-semibold text-[#0F172A]">
                            Chấm điểm vị trí công việc mới theo {activeRubric.rubricId}
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
                            <div className="sm:col-span-2">
                              <SelectInput
                                label="Vị trí công việc"
                                value={scoreJobId}
                                onChange={(e) => setScoreJobId(e.target.value)}
                                options={
                                  jobCatalog.length > 0
                                    ? jobCatalog.map((j) => ({
                                        value: j.jobId,
                                        label: `${j.jobCode} — ${j.jobName}`,
                                      }))
                                    : [{ value: 'JOB-01', label: 'JOB-01 — Công nhân sản xuất' }]
                                }
                              />
                            </div>
                            <TextInput
                              label="Kỹ năng"
                              type="number"
                              value={scoreSkill}
                              onChange={(e) => setScoreSkill(e.target.value)}
                            />
                            <TextInput
                              label="Nỗ lực"
                              type="number"
                              value={scoreEffort}
                              onChange={(e) => setScoreEffort(e.target.value)}
                            />
                            <TextInput
                              label="Trách nhiệm"
                              type="number"
                              value={scoreResp}
                              onChange={(e) => setScoreResp(e.target.value)}
                            />
                          </div>
                          <div className="flex flex-wrap items-end justify-between gap-3">
                            <div className="w-32">
                              <TextInput
                                label="Điều kiện"
                                type="number"
                                value={scoreCond}
                                onChange={(e) => setScoreCond(e.target.value)}
                              />
                            </div>
                            <Button
                              type="submit"
                              size="sm"
                              icon={<ClipboardCheck className="w-3.5 h-3.5" />}
                              disabled={submitting}
                            >
                              Lưu điểm Job Value
                            </Button>
                          </div>
                        </form>
                      )}

                      <DataTable
                        columns={jobValueColumns}
                        data={jobValueScores}
                        rowKey={(j) => j.jobValueId}
                        sourceFooter="Bảng job_value_scores (độc lập với job_fit_results và quality_results)"
                      />
                    </CardBody>
                  </Card>
                </div>

                <div className="lg:col-span-5">
                  {activeRubric && (
                    <Card>
                      <CardHeader
                        title={`Cấu hình thang điểm — ${activeRubric.jobTitle}`}
                        subtitle={`${activeRubric.rubricId} · Phiên bản ${activeRubric.ruleVersion}`}
                        right={<L3StatusPill status={activeRubric.status} />}
                      />
                      <CardBody className="space-y-4">
                        <HighlightMetricBar
                          label="Tổng trọng số 4 yếu tố (phải bằng 100)"
                          sublabel={
                            weightSum === 100
                              ? 'Hợp lệ — sẵn sàng lưu cấu hình'
                              : `Đang lệch ${weightSum - 100 > 0 ? '+' : ''}${weightSum - 100} điểm`
                          }
                          value={`${weightSum} / 100`}
                        />

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <TextInput
                            label="1. Kỹ năng"
                            type="number"
                            min={0}
                            max={100}
                            value={weights.skillWeight}
                            onChange={(e) =>
                              setWeights((w) => ({ ...w, skillWeight: Number(e.target.value) || 0 }))
                            }
                          />
                          <TextInput
                            label="2. Mức độ nỗ lực"
                            type="number"
                            min={0}
                            max={100}
                            value={weights.effortWeight}
                            onChange={(e) =>
                              setWeights((w) => ({ ...w, effortWeight: Number(e.target.value) || 0 }))
                            }
                          />
                          <TextInput
                            label="3. Trách nhiệm"
                            type="number"
                            min={0}
                            max={100}
                            value={weights.responsibilityWeight}
                            onChange={(e) =>
                              setWeights((w) => ({
                                ...w,
                                responsibilityWeight: Number(e.target.value) || 0,
                              }))
                            }
                          />
                          <TextInput
                            label="4. Điều kiện làm việc"
                            type="number"
                            min={0}
                            max={100}
                            value={weights.conditionWeight}
                            onChange={(e) =>
                              setWeights((w) => ({
                                ...w,
                                conditionWeight: Number(e.target.value) || 0,
                              }))
                            }
                          />
                        </div>

                        <div className="text-xs text-[#64748B] flex justify-between">
                          <span>Hiệu lực từ: {formatVnDate(activeRubric.effectiveFrom)}</span>
                          <span>Đến: {formatVnDate(activeRubric.effectiveTo)}</span>
                        </div>

                        {canEditRubric ? (
                          <div className="space-y-2 pt-2 border-t border-[#E4EAF2]">
                            <Button
                              className="w-full"
                              icon={<Sliders className="w-4 h-4" />}
                              onClick={handleSaveWeights}
                              disabled={submitting || weightSum !== 100}
                            >
                              Lưu trọng số 4 yếu tố (= 100)
                            </Button>
                            <div className="grid grid-cols-2 gap-2">
                              <Button
                                variant="secondary"
                                icon={<FlaskConical className="w-4 h-4" />}
                                onClick={() => handleSandboxTest(activeRubric.rubricId)}
                                disabled={submitting}
                              >
                                Chạy thử Sandbox
                              </Button>
                              {canApproveRubric ? (
                                <Button
                                  variant="primary"
                                  icon={<ShieldCheck className="w-4 h-4" />}
                                  onClick={() => handleApproveRubric(activeRubric.rubricId)}
                                  disabled={submitting || activeRubric.status === 'ACTIVE'}
                                >
                                  Duyệt kích hoạt
                                </Button>
                              ) : (
                                <LockedButton
                                  label="Duyệt kích hoạt"
                                  reason="Chỉ Trưởng dự án (ACT-12) được duyệt kích hoạt Rubric."
                                />
                              )}
                            </div>
                          </div>
                        ) : (
                          <LockedButton
                            label="Lưu thang điểm"
                            reason="Chỉ Đầu mối vận hành (ACT-03) hoặc Trưởng dự án (ACT-12) được sửa Rubric."
                          />
                        )}
                      </CardBody>
                    </Card>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'sandbox' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-7 space-y-4">
                <Callout tone="info" title="Quy trình cập nhật bộ tiêu chí">
                  Mọi thay đổi về cách tính điểm đều phải chạy thử trên hồ sơ mẫu và được Trưởng dự án (ACT-12) phê duyệt trước khi áp dụng chính thức. Phiên bản cũ vẫn được lưu lại để đối chiếu lịch sử.
                </Callout>

                <Card>
                  <CardHeader
                    title="Điều kiện chọn chứng từ và ngưỡng xếp loại"
                    subtitle="Đang áp dụng cho mọi lượt đánh giá mới"
                    right={<StatusPill label="Đang áp dụng" tone="success" />}
                  />
                  <CardBody className="space-y-3 text-[13px] text-[#475569]">
                    <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 text-xs text-[#334155] space-y-1.5">
                      <p className="font-semibold text-[#0F172A]">Chứng từ hợp lệ trên v_job_fit_eligible_evidences gồm:</p>
                      <ul className="list-disc pl-4 space-y-1">
                        <li>Thuộc nhóm <strong>JOB_FIT_ELIGIBLE</strong> (loại trừ 100% SUPPORT_ONLY, RESTRICTED, UNCLASSIFIED).</li>
                        <li>Trạng thái xác minh là <strong>VERIFIED</strong>.</li>
                        <li>Còn hiệu lực (<code className="font-mono">valid_to IS NULL OR valid_to &ge; CURRENT_DATE</code>).</li>
                      </ul>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                      <div className="rounded-lg border border-[#E4EAF2] p-3">
                        <p className="text-xs text-[#64748B]">Phù hợp (FIT)</p>
                        <p className="text-lg font-bold text-[#15803D] tabular-nums mt-0.5">&ge; 80 điểm</p>
                      </div>
                      <div className="rounded-lg border border-[#E4EAF2] p-3">
                        <p className="text-xs text-[#64748B]">Phù hợp có điều kiện</p>
                        <p className="text-lg font-bold text-[#A16207] tabular-nums mt-0.5">65 – 79 điểm</p>
                      </div>
                      <div className="rounded-lg border border-[#E4EAF2] p-3">
                        <p className="text-xs text-[#64748B]">Chưa phù hợp</p>
                        <p className="text-lg font-bold text-[#C92A3E] tabular-nums mt-0.5">&lt; 65 điểm</p>
                      </div>
                    </div>
                  </CardBody>
                </Card>
              </div>

              <div className="lg:col-span-5">
                <Card>
                  <CardHeader
                    title="Lộ trình ban hành bộ tiêu chí"
                    subtitle="Các bước kiểm duyệt trước khi áp dụng chính thức"
                    right={<Sparkles className="w-4 h-4 text-[#1D5CE5]" />}
                  />
                  <CardBody>
                    <VerticalStepper steps={sandboxSteps} />
                  </CardBody>
                </Card>
              </div>
            </div>
          )}

          {activeTab === 'quality' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <Callout tone="info" title="Đánh giá chất lượng tuyển dụng (UC-35)">
                  Bảng <code className="font-mono">quality_results</code> đo lường độ đầy đủ hồ sơ &amp; tuân thủ SLA tuyển dụng, tách biệt hoàn toàn với điểm Job Fit ứng viên.
                </Callout>
                {canRunJobFit && (
                  <Button
                    icon={<Plus className="w-4 h-4" />}
                    onClick={() => {
                      setQAppId(visibleApps[0]?.applicationId ?? '');
                      setQualityModalOpen(true);
                    }}
                    disabled={submitting}
                  >
                    Ghi nhận kết quả chất lượng
                  </Button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="rounded-xl border border-[#D6E4FF] bg-[#EEF4FF] p-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-[#1646B8]">Độ đầy đủ hồ sơ trung bình</p>
                    <p className="text-2xl font-bold text-[#1D5CE5] tabular-nums mt-1">
                      {qualityResults.length
                        ? Math.round(
                            qualityResults.reduce((s, q) => s + q.documentCompleteness, 0) /
                              qualityResults.length
                          )
                        : 0}
                      %
                    </p>
                  </div>
                  <Award className="w-6 h-6 text-[#1D5CE5]" />
                </div>
                <div className="rounded-xl border border-[#E4EAF2] bg-white p-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-[#475569]">Tỷ lệ xử lý đúng hạn</p>
                    <p className="text-2xl font-bold text-[#0F172A] tabular-nums mt-1">
                      {qualityResults.length
                        ? Math.round(
                            qualityResults.reduce((s, q) => s + q.slaCompliance, 0) /
                              qualityResults.length
                          )
                        : 0}
                      %
                    </p>
                  </div>
                  <Scale className="w-6 h-6 text-[#1D5CE5]" />
                </div>
                <div className="rounded-xl border border-[#E4EAF2] bg-white p-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-[#475569]">Hồ sơ đạt Hạng A</p>
                    <p className="text-2xl font-bold text-[#15803D] tabular-nums mt-1">
                      {qualityResults.filter((q) => q.overallGrade === 'A').length} /{' '}
                      {qualityResults.length}
                    </p>
                  </div>
                  <CheckCircle2 className="w-6 h-6 text-[#15803D]" />
                </div>
              </div>

              <DataTable
                columns={qualityColumns}
                data={qualityResults}
                rowKey={(q) => q.qualityResultId}
                sourceFooter="Bảng quality_results — Kết quả đánh giá chất lượng quy trình tuyển dụng"
              />
            </div>
          )}
        </CardBody>
      </Card>

      {/* Create Rubric Modal */}
      <Modal
        open={createRubricOpen}
        onClose={() => setCreateRubricOpen(false)}
        title="Tạo Rubric 4 yếu tố mới"
        subtitle="Tổng trọng số 4 yếu tố phải bằng đúng 100. Rubric mới tạo ở trạng thái DRAFT."
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateRubricOpen(false)}>
              Hủy
            </Button>
            <Button onClick={handleCreateRubric} disabled={submitting}>
              {submitting ? 'Đang tạo...' : 'Tạo Rubric DRAFT'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateRubric} className="space-y-3">
          <TextInput
            label="Tên bộ tiêu chí"
            required
            value={newRubricName}
            onChange={(e) => setNewRubricName(e.target.value)}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <TextInput
              label="Phiên bản"
              required
              value={newRubricVersion}
              onChange={(e) => setNewRubricVersion(e.target.value)}
            />
            <SelectInput
              label="Mã công việc"
              value={newJobCatalogCode}
              onChange={(e) => setNewJobCatalogCode(e.target.value)}
              options={
                jobCatalog.length > 0
                  ? jobCatalog.map((j) => ({ value: j.jobCode, label: `${j.jobCode} — ${j.jobName}` }))
                  : [{ value: 'JOB-SMT-OP', label: 'JOB-SMT-OP' }]
              }
            />
            <TextInput
              label="Trọng số Kỹ năng"
              type="number"
              value={newSkillW}
              onChange={(e) => setNewSkillW(e.target.value)}
            />
            <TextInput
              label="Trọng số Nỗ lực"
              type="number"
              value={newEffortW}
              onChange={(e) => setNewEffortW(e.target.value)}
            />
            <TextInput
              label="Trọng số Trách nhiệm"
              type="number"
              value={newRespW}
              onChange={(e) => setNewRespW(e.target.value)}
            />
            <TextInput
              label="Trọng số Điều kiện"
              type="number"
              value={newCondW}
              onChange={(e) => setNewCondW(e.target.value)}
            />
            <TextInput
              label="Hiệu lực từ"
              type="date"
              required
              value={newEffectiveFrom}
              onChange={(e) => setNewEffectiveFrom(e.target.value)}
            />
            <TextInput
              label="Hiệu lực đến (tùy chọn)"
              type="date"
              value={newEffectiveTo}
              onChange={(e) => setNewEffectiveTo(e.target.value)}
            />
          </div>
        </form>
      </Modal>

      {/* Record Quality Result Modal */}
      <Modal
        open={qualityModalOpen}
        onClose={() => setQualityModalOpen(false)}
        title="Ghi nhận kết quả chất lượng tuyển dụng"
        subtitle="Lưu đánh giá độ đầy đủ hồ sơ & SLA vào bảng quality_results (UC-35)."
        footer={
          <>
            <Button variant="secondary" onClick={() => setQualityModalOpen(false)}>
              Hủy
            </Button>
            <Button onClick={handleRecordQuality} disabled={submitting}>
              {submitting ? 'Đang lưu...' : 'Lưu kết quả chất lượng'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleRecordQuality} className="space-y-3">
          <SelectInput
            label="Hồ sơ ứng tuyển"
            required
            value={qAppId || visibleApps[0]?.applicationId || ''}
            onChange={(e) => setQAppId(e.target.value)}
            options={visibleApps.map((a) => ({
              value: a.applicationId,
              label: `${a.applicationId} · ${getPersonLabel(a.personId)}`,
            }))}
          />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <TextInput
              label="Độ đầy đủ hồ sơ (%)"
              type="number"
              min={0}
              max={100}
              value={qDocComp}
              onChange={(e) => setQDocComp(e.target.value)}
            />
            <TextInput
              label="Tuân thủ SLA (%)"
              type="number"
              min={0}
              max={100}
              value={qSlaComp}
              onChange={(e) => setQSlaComp(e.target.value)}
            />
            <SelectInput
              label="Xếp loại tổng thể"
              value={qGrade}
              onChange={(e) => setQGrade(e.target.value as 'A' | 'B' | 'C')}
              options={[
                { value: 'A', label: 'Hạng A' },
                { value: 'B', label: 'Hạng B' },
                { value: 'C', label: 'Hạng C' },
              ]}
            />
          </div>
        </form>
      </Modal>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default JobFitRubricPage;
