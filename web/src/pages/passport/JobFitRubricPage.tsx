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
} from 'lucide-react';
import { useNevantaStore } from '../../store/useNevantaStore';
import { PageHeader } from '../../components/layout';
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
  VerticalStepper,
  ToastBanner,
  type ToastMessage,
  type DataTableColumn,
  type StepItem,
} from '../../components/ui';
import type { JobFitResult, JobRubric, QualityResult } from '../../types/domain';

const formatVnDate = (iso?: string) => {
  if (!iso) return '—';
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
};

const JobFitRubricPage: React.FC = () => {
  const {
    currentRole,
    applications,
    persons,
    jdVersions,
    rubrics,
    jobFitResults,
    qualityResults,
    runJobFitWhitelist,
    reviewJobFit,
    updateRubricWeights,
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
    skillWeight: activeRubric?.skillWeight ?? 30,
    effortWeight: activeRubric?.effortWeight ?? 25,
    responsibilityWeight: activeRubric?.responsibilityWeight ?? 20,
    conditionWeight: activeRubric?.conditionWeight ?? 25,
  });

  const [toast, setToast] = useState<ToastMessage | null>(null);

  const selectedFit =
    jobFitResults.find((f) => f.fitId === selectedFitId) ?? jobFitResults[0] ?? null;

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

  const handleSelectRubric = (r: JobRubric) => {
    setSelectedRubricId(r.rubricId);
    setWeights({
      skillWeight: r.skillWeight,
      effortWeight: r.effortWeight,
      responsibilityWeight: r.responsibilityWeight,
      conditionWeight: r.conditionWeight,
    });
  };

  const handleRunWhitelist = () => {
    if (!runAppId) return;
    const res = runJobFitWhitelist(runAppId);
    setToast({ ok: res.ok, text: res.message });
    if (res.ok && res.data) {
      setSelectedFitId(res.data.fitId);
    }
  };

  const handleReviewSubmit = () => {
    if (!selectedFit) return;
    if (!reviewNote.trim()) {
      setToast({ ok: false, text: 'Vui lòng nhập lý do xét lại kết quả trước khi lưu.' });
      return;
    }
    const res = reviewJobFit(selectedFit.fitId, reviewRec, reviewNote.trim());
    setToast({ ok: res.ok, text: res.message });
    if (res.ok) setReviewNote('');
  };

  const weightSum =
    weights.skillWeight +
    weights.effortWeight +
    weights.responsibilityWeight +
    weights.conditionWeight;

  const handleSaveWeights = () => {
    if (!activeRubric) return;
    const res = updateRubricWeights(activeRubric.rubricId, weights);
    setToast({ ok: res.ok, text: res.message });
  };

  const canReview =
    !currentRole.readOnly && (currentRole.roleId === 'ACT-03' || currentRole.roleId === 'ACT-12');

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
          <p className="text-xs text-[#64748B]">Phiên bản {r.ruleVersion}</p>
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
      title: '1. Soạn thảo bộ tiêu chí đánh giá',
      subtitle: 'Thiết lập trọng số các nhóm tiêu chí và điều kiện chọn chứng từ hợp lệ.',
      timestamp: '02/03/2027',
      state: 'done',
    },
    {
      id: 'sandbox',
      title: '2. Chạy thử trên hồ sơ mẫu',
      subtitle: 'Kiểm tra đảm bảo không có hồ sơ hỗ trợ hoặc hạn chế nào bị đưa vào tính điểm.',
      timestamp: '08/03/2027',
      state: 'done',
    },
    {
      id: 'approval',
      title: '3. Trình Trưởng dự án phê duyệt',
      subtitle: 'Đính kèm báo cáo so sánh mức độ thay đổi điểm giữa hai phiên bản.',
      timestamp: '12/03/2027',
      state: 'done',
    },
    {
      id: 'active',
      title: '4. Áp dụng chính thức',
      subtitle: 'Áp dụng cho mọi lượt đánh giá mới; các kết quả cũ vẫn được giữ nguyên lịch sử.',
      timestamp: '15/03/2027',
      state: 'current',
    },
  ];

  const tabItems = useMemo(
    () => [
      { id: 'jobfit', label: 'Đánh giá độ phù hợp', count: jobFitResults.length },
      { id: 'rubric', label: 'Thang điểm 100 (4 yếu tố)', count: rubrics.length },
      { id: 'sandbox', label: 'Quy tắc & Phiên bản' },
      { id: 'quality', label: 'Chất lượng tuyển dụng', count: qualityResults.length },
    ],
    [jobFitResults.length, rubrics.length, qualityResults.length]
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Đánh giá độ phù hợp"
        subtitle="Chấm điểm mức độ phù hợp của ứng viên theo thang điểm 100, cấu hình trọng số và theo dõi chất lượng tuyển dụng."
        badge={{ label: 'Thang điểm 100', tone: 'info' }}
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
                    label="Chọn hồ sơ ứng tuyển để đánh giá độ phù hợp"
                    value={runAppId}
                    onChange={(e) => setRunAppId(e.target.value)}
                    options={applications.map((a) => ({
                      value: a.applicationId,
                      label: `${getPersonLabel(a.personId)} — ${getJdLabel(a.jdVersionId)}`,
                    }))}
                  />
                </div>
                {currentRole.readOnly ? (
                  <LockedButton
                    label="Chạy đánh giá độ phù hợp"
                    reason="Tài khoản hiện tại chỉ có quyền xem."
                    className="sm:w-52"
                  />
                ) : (
                  <Button icon={<Play className="w-4 h-4" />} onClick={handleRunWhitelist}>
                    Chạy đánh giá độ phù hợp
                  </Button>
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
                    sourceFooter="Danh sách kết quả đánh giá độ phù hợp"
                  />
                </div>

                <div className="lg:col-span-5 space-y-4">
                  {selectedFit ? (
                    <Card>
                      <CardHeader
                        title={`Chi tiết đánh giá — ${getPersonLabel(selectedFit.personId)}`}
                        subtitle={getJdLabel(selectedFit.jdVersionId)}
                        right={<L3StatusPill status={selectedFit.recommendation} />}
                      />
                      <CardBody className="space-y-4">
                        <HighlightMetricBar
                          label="Điểm phù hợp tổng hợp"
                          sublabel={`Ngày chấm ${formatVnDate(selectedFit.assessedAt)}`}
                          value={`${selectedFit.totalScore} / 100`}
                        />

                        <Callout tone="success" title="Kiểm tra chứng từ hợp lệ">
                          Đã dùng <strong>{selectedFit.whitelistedEvidenceIds.length}</strong> chứng từ hợp lệ và tự động loại trừ <strong>{selectedFit.excludedEvidenceCount}</strong> tệp chỉ dùng hỗ trợ, hồ sơ hạn chế hoặc đã hết hạn.
                        </Callout>

                        <div className="space-y-2">
                          <p className="text-xs font-semibold text-[#475569] uppercase tracking-wide">
                            Chi tiết từng tiêu chí
                          </p>
                          {selectedFit.items.map((item) => (
                            <div
                              key={item.fitItemId}
                              className="rounded-lg border border-[#E4EAF2] p-3 bg-white flex items-start gap-2.5"
                            >
                              {item.passed ? (
                                <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
                              ) : (
                                <XCircle className="w-4 h-4 text-[#C92A3E] shrink-0 mt-0.5" />
                              )}
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                  <p className="text-[13px] font-semibold text-[#0F172A]">
                                    {item.criterion}
                                  </p>
                                  <span className="text-xs font-mono font-semibold text-[#1D5CE5] tabular-nums">
                                    {item.weight} điểm
                                  </span>
                                </div>
                                <p className="text-xs text-[#64748B] mt-0.5">{item.explanation}</p>
                              </div>
                            </div>
                          ))}
                        </div>

                        {selectedFit.reviewedBy && (
                          <Callout tone="info" title={`Đã xét lại bởi ${selectedFit.reviewedBy}`}>
                            {selectedFit.reviewOverrideNote}
                          </Callout>
                        )}

                        <div className="pt-3 border-t border-[#E4EAF2] space-y-3">
                          <p className="text-xs font-semibold text-[#0F172A]">
                            Xét lại kết quả đánh giá
                          </p>
                          <SelectInput
                            label="Kết luận sau xét lại"
                            value={reviewRec}
                            onChange={(e) =>
                              setReviewRec(e.target.value as 'FIT' | 'CONDITIONAL' | 'NOT_FIT')
                            }
                            options={[
                              { value: 'FIT', label: 'Phù hợp' },
                              { value: 'CONDITIONAL', label: 'Phù hợp có điều kiện' },
                              { value: 'NOT_FIT', label: 'Chưa phù hợp' },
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
                            >
                              Lưu kết quả xét lại
                            </Button>
                          ) : (
                            <LockedButton
                              label="Lưu kết quả xét lại"
                              reason={
                                currentRole.readOnly
                                  ? 'Tài khoản hiện tại chỉ có quyền xem.'
                                  : 'Chỉ Quản lý tuyển dụng hoặc Trưởng dự án mới được xét lại kết quả.'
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
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-7">
                <DataTable
                  columns={rubricColumns}
                  data={rubrics}
                  rowKey={(r) => r.rubricId}
                  selectedKey={activeRubric?.rubricId}
                  onSelectRow={handleSelectRubric}
                  sourceFooter="Bảng cấu hình thang điểm 100 theo vị trí công việc"
                />
              </div>

              <div className="lg:col-span-5">
                {activeRubric && (
                  <Card>
                    <CardHeader
                      title={`Cấu hình thang điểm — ${activeRubric.jobTitle}`}
                      subtitle={`Phiên bản ${activeRubric.ruleVersion}`}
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

                      <div className="space-y-2 pt-2 border-t border-[#E4EAF2]">
                        <p className="text-xs font-semibold text-[#475569]">
                          Điểm đánh giá hiện tại ({activeRubric.totalScore}/100)
                        </p>
                        {[
                          { label: 'Kỹ năng', score: activeRubric.skillScore, max: weights.skillWeight },
                          { label: 'Mức độ nỗ lực', score: activeRubric.effortScore, max: weights.effortWeight },
                          {
                            label: 'Trách nhiệm',
                            score: activeRubric.responsibilityScore,
                            max: weights.responsibilityWeight,
                          },
                          {
                            label: 'Điều kiện làm việc',
                            score: activeRubric.conditionScore,
                            max: weights.conditionWeight,
                          },
                        ].map((f) => (
                          <div key={f.label} className="space-y-1">
                            <div className="flex justify-between text-xs">
                              <span className="text-[#475569]">{f.label}</span>
                              <span className="font-semibold tabular-nums text-[#0F172A]">
                                {f.score} / {f.max} điểm
                              </span>
                            </div>
                            <div className="h-2 rounded-full bg-[#F1F5F9] overflow-hidden">
                              <div
                                className="h-full bg-[#1D5CE5] rounded-full"
                                style={{
                                  width: `${Math.min(100, f.max > 0 ? (f.score / f.max) * 100 : 0)}%`,
                                }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>

                      {currentRole.readOnly ? (
                        <LockedButton
                          label="Lưu thang điểm"
                          reason="Tài khoản hiện tại chỉ có quyền xem."
                        />
                      ) : (
                        <Button
                          className="w-full"
                          icon={<Sliders className="w-4 h-4" />}
                          onClick={handleSaveWeights}
                          disabled={weightSum !== 100}
                        >
                          Lưu trọng số thang điểm 100
                        </Button>
                      )}
                    </CardBody>
                  </Card>
                )}
              </div>
            </div>
          )}

          {activeTab === 'sandbox' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-7 space-y-4">
                <Callout tone="info" title="Quy trình cập nhật bộ tiêu chí">
                  Mọi thay đổi về cách tính điểm đều phải chạy thử trên hồ sơ mẫu và được Trưởng dự án phê duyệt trước khi áp dụng chính thức. Phiên bản cũ vẫn được lưu lại để đối chiếu lịch sử.
                </Callout>

                <Card>
                  <CardHeader
                    title="Điều kiện chọn chứng từ và ngưỡng xếp loại"
                    subtitle="Đang áp dụng cho mọi lượt đánh giá mới"
                    right={<StatusPill label="Đang áp dụng" tone="success" />}
                  />
                  <CardBody className="space-y-3 text-[13px] text-[#475569]">
                    <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 text-xs text-[#334155] space-y-1.5">
                      <p className="font-semibold text-[#0F172A]">Chứng từ hợp lệ để tính điểm gồm:</p>
                      <ul className="list-disc pl-4 space-y-1">
                        <li>Thuộc nhóm <strong>Dùng đánh giá phù hợp</strong> (không dùng hồ sơ hỗ trợ hoặc hạn chế).</li>
                        <li>Đã được xác minh, đang chờ duyệt hoặc tự khai hợp lệ.</li>
                        <li>Vẫn còn thời hạn sử dụng tại thời điểm đánh giá.</li>
                      </ul>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                      <div className="rounded-lg border border-[#E4EAF2] p-3">
                        <p className="text-xs text-[#64748B]">Phù hợp</p>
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
                sourceFooter="Kết quả đánh giá chất lượng hồ sơ tuyển dụng"
              />
            </div>
          )}
        </CardBody>
      </Card>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default JobFitRubricPage;
