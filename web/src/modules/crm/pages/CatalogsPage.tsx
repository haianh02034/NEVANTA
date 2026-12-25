import React, { useState, useMemo } from 'react';
import { BookOpen, Award, Target, Plus, Pencil, CheckCircle2 } from 'lucide-react';
import { useNevantaStore } from '../../../store/useNevantaStore';
import { PageHeader } from '../../../components/layout';
import { resolveUserName } from '../../../utils/displayNames';
import {
  Card,
  CardBody,
  UnderlineTabs,
  DataTable,
  StatusPill,
  L3StatusPill,
  Callout,
  HighlightMetricBar,
  Button,
  LockedButton,
  Modal,
  TextInput,
  SelectInput,
  ToastBanner,
  type ToastMessage,
} from '../../../components/ui';

const OCCUPATION_LABELS: Record<string, string> = {
  PRODUCTION: 'Sản xuất',
  LOGISTICS: 'Kho vận',
  QUALITY: 'Kiểm tra chất lượng',
  MAINTENANCE: 'Bảo trì kỹ thuật',
};

const SERVICE_LINE_LABELS: Record<string, string> = {
  RPO_PRODUCTION: 'Tuyển dụng sản xuất',
  RPO: 'Tuyển dụng theo dự án',
  STAFFING: 'Cung ứng lao động',
};

const SKILL_CATEGORY_LABELS: Record<string, string> = {
  TECHNICAL: 'Kỹ thuật chuyên môn',
  SAFETY: 'An toàn lao động',
  QUALITY: 'Kiểm tra chất lượng',
  SOFT: 'Kỹ năng chung',
};

const KPI_CODE_LABELS: Record<string, string> = {
  D1_COUNT: 'Số người đi làm ngày đầu',
  K03A_RATE: 'Tỷ lệ gắn bó 30 ngày (%)',
  FILL_RATE: 'Tỷ lệ đáp ứng chỉ tiêu (%)',
};

export const CatalogsPage: React.FC = () => {
  const {
    currentRole,
    hubs,
    customers,
    jobCatalog,
    skillsCatalog,
    kpiTargets,
    rubrics,
    upsertCatalog,
    manageKpiTarget,
  } = useNevantaStore();

  const [activeTab, setActiveTab] = useState<'jobs' | 'skills' | 'kpi'>('jobs');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  // Job Catalog Modal
  const [jobModalOpen, setJobModalOpen] = useState(false);
  const [jobId, setJobId] = useState('');
  const [jobCode, setJobCode] = useState('');
  const [jobName, setJobName] = useState('');
  const [occupationGroup, setOccupationGroup] = useState('PRODUCTION');
  const [serviceLine, setServiceLine] = useState('RPO_PRODUCTION');
  const [jobStatus, setJobStatus] = useState<'ACTIVE' | 'DEPRECATED'>('ACTIVE');

  // Skills Catalog Modal
  const [skillModalOpen, setSkillModalOpen] = useState(false);
  const [skillId, setSkillId] = useState('');
  const [skillCode, setSkillCode] = useState('');
  const [skillName, setSkillName] = useState('');
  const [skillCategory, setSkillCategory] = useState('TECHNICAL');
  const [skillStatus, setSkillStatus] = useState<'ACTIVE' | 'DEPRECATED'>('ACTIVE');

  // KPI Target Modal
  const [kpiModalOpen, setKpiModalOpen] = useState(false);
  const [kpiHubId, setKpiHubId] = useState('HUB-DHP');
  const [kpiCustomerId, setKpiCustomerId] = useState('');
  const [kpiCode, setKpiCode] = useState('D1_COUNT');
  const [kpiValue, setKpiValue] = useState('80');
  const [kpiPeriod, setKpiPeriod] = useState('Q2/2027');

  const hubMap = useMemo(() => Object.fromEntries(hubs.map((h) => [h.hubId, h.name])), [hubs]);
  const customerMap = useMemo(
    () => Object.fromEntries(customers.map((c) => [c.customerId, c.name])),
    [customers]
  );

  const canManageCatalog = ['ACT-03', 'ACT-14', 'ACT-12'].includes(currentRole.roleId);
  const canCreateKpi = ['ACT-17', 'ACT-03', 'ACT-12'].includes(currentRole.roleId);
  const isAct12 = currentRole.roleId === 'ACT-12';

  const approvedKpis = useMemo(
    () => kpiTargets.filter((k) => k.status === 'APPROVED'),
    [kpiTargets]
  );
  const draftKpis = useMemo(
    () => kpiTargets.filter((k) => k.status !== 'APPROVED'),
    [kpiTargets]
  );

  const openCreateJob = () => {
    setJobId('');
    setJobCode('');
    setJobName('');
    setOccupationGroup('PRODUCTION');
    setServiceLine('RPO_PRODUCTION');
    setJobStatus('ACTIVE');
    setJobModalOpen(true);
  };

  const openEditJob = (item: (typeof jobCatalog)[number]) => {
    setJobId(item.jobId);
    setJobCode(item.jobCode);
    setJobName(item.jobName);
    setOccupationGroup(item.occupationGroup);
    setServiceLine(item.serviceLine);
    setJobStatus(item.status);
    setJobModalOpen(true);
  };

  const handleSaveJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!jobName.trim()) return;
    setBusy(true);
    try {
      const res = await upsertCatalog('job_catalog', {
        ...(jobId ? { job_id: jobId } : {}),
        ...(jobCode.trim() ? { job_code: jobCode.trim() } : {}),
        job_name: jobName.trim(),
        occupation_group: occupationGroup.trim(),
        service_line: serviceLine.trim(),
        status: jobStatus,
      });
      setToast({ ok: res.ok, text: res.message });
      if (res.ok) setJobModalOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const openCreateSkill = () => {
    setSkillId('');
    setSkillCode('');
    setSkillName('');
    setSkillCategory('TECHNICAL');
    setSkillStatus('ACTIVE');
    setSkillModalOpen(true);
  };

  const openEditSkill = (item: (typeof skillsCatalog)[number]) => {
    setSkillId(item.skillId);
    setSkillCode(item.skillCode);
    setSkillName(item.skillName);
    setSkillCategory(item.skillCategory);
    setSkillStatus(item.status);
    setSkillModalOpen(true);
  };

  const handleSaveSkill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!skillName.trim()) return;
    setBusy(true);
    try {
      const res = await upsertCatalog('skills_catalog', {
        ...(skillId ? { skill_id: skillId } : {}),
        ...(skillCode.trim() ? { skill_code: skillCode.trim() } : {}),
        skill_name: skillName.trim(),
        skill_category: skillCategory.trim(),
        status: skillStatus,
      });
      setToast({ ok: res.ok, text: res.message });
      if (res.ok) setSkillModalOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const handleCreateKpi = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await manageKpiTarget('CREATE', {
        hub_id: kpiHubId,
        ...(kpiCustomerId ? { customer_id: kpiCustomerId } : {}),
        kpi_code: kpiCode.trim(),
        target_value: Number(kpiValue) || 0,
        period_code: kpiPeriod.trim(),
      });
      setToast({ ok: res.ok, text: res.message });
      if (res.ok) setKpiModalOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const handleApproveKpi = async (targetId: string) => {
    setBusy(true);
    try {
      const res = await manageKpiTarget('APPROVE', { target_id: targetId });
      setToast({ ok: res.ok, text: res.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Danh mục & Chỉ tiêu"
        subtitle="Quản lý danh mục nghề nghiệp, kỹ năng chuẩn và chỉ tiêu tuyển dụng theo quý."
        actions={
          !currentRole.readOnly ? (
            <div className="flex flex-wrap items-center gap-2">
              {activeTab === 'jobs' && canManageCatalog && (
                <Button
                  size="sm"
                  variant="primary"
                  disabled={busy}
                  icon={<Plus className="w-4 h-4" />}
                  onClick={openCreateJob}
                >
                  Thêm nghề chuẩn
                </Button>
              )}
              {activeTab === 'skills' && canManageCatalog && (
                <Button
                  size="sm"
                  variant="primary"
                  disabled={busy}
                  icon={<Plus className="w-4 h-4" />}
                  onClick={openCreateSkill}
                >
                  Thêm kỹ năng chuẩn
                </Button>
              )}
              {activeTab === 'kpi' && canCreateKpi && (
                <Button
                  size="sm"
                  variant="primary"
                  disabled={busy}
                  icon={<Plus className="w-4 h-4" />}
                  onClick={() => {
                    setKpiHubId(hubs[0]?.hubId ?? 'HUB-DHP');
                    setKpiModalOpen(true);
                  }}
                >
                  Lập chỉ tiêu mới
                </Button>
              )}
            </div>
          ) : undefined
        }
      />

      <Card>
        <div className="px-5 pt-3">
          <UnderlineTabs
            activeId={activeTab}
            onChange={(id) => setActiveTab(id as 'jobs' | 'skills' | 'kpi')}
            tabs={[
              { id: 'jobs', label: 'Danh mục nghề', count: jobCatalog.length },
              { id: 'skills', label: 'Danh mục kỹ năng', count: skillsCatalog.length },
              { id: 'kpi', label: 'Chỉ tiêu tuyển dụng', count: kpiTargets.length },
            ]}
          />
        </div>

        <CardBody className="space-y-4">
          {activeTab === 'jobs' && (
            <>
              {!canManageCatalog && !currentRole.readOnly && (
                <Callout tone="warning" title="Phân quyền cập nhật">
                  Chỉ Đầu mối vận hành, Quản trị hệ thống hoặc Trưởng dự án được thêm/sửa danh mục nghề chuẩn.
                </Callout>
              )}
              <DataTable
                data={jobCatalog}
                rowKey={(r) => r.jobId}
                sourceFooter="Danh mục nghề nghiệp dùng chung cho tin tuyển dụng và thang điểm."
                columns={[
                  {
                    key: 'name',
                    header: 'Tên nghề',
                    render: (r) => (
                      <div>
                        <p className="font-semibold text-[#0F172A]">{r.jobName}</p>
                        <p className="text-xs text-[#64748B]">{r.jobCode}</p>
                      </div>
                    ),
                  },
                  {
                    key: 'family',
                    header: 'Nhóm ngành & Dịch vụ',
                    render: (r) => (
                      <div>
                        <p className="text-[#0F172A]">
                          {OCCUPATION_LABELS[r.occupationGroup] ?? r.occupationGroup}
                        </p>
                        <p className="text-xs text-[#64748B]">
                          {SERVICE_LINE_LABELS[r.serviceLine] ?? r.serviceLine}
                        </p>
                      </div>
                    ),
                  },
                  {
                    key: 'rubric',
                    header: 'Thang điểm',
                    render: (r) => {
                      const matched = rubrics.find((rb) => rb.jobCatalogCode === r.jobCode);
                      return matched ? (
                        <StatusPill label={`${matched.totalScore}/100 điểm`} tone="info" />
                      ) : (
                        <span className="text-xs text-[#64748B]">Chưa gán</span>
                      );
                    },
                  },
                  {
                    key: 'status',
                    header: 'Trạng thái',
                    render: (r) => <L3StatusPill status={r.status} />,
                  },
                  {
                    key: 'actions',
                    header: 'Thao tác',
                    align: 'right',
                    render: (r) =>
                      currentRole.readOnly || !canManageCatalog ? (
                        <span className="text-xs text-[#94A3B8]">Chỉ xem</span>
                      ) : (
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={busy}
                          icon={<Pencil className="w-3.5 h-3.5" />}
                          onClick={() => openEditJob(r)}
                        >
                          Sửa
                        </Button>
                      ),
                  },
                ]}
              />
            </>
          )}

          {activeTab === 'skills' && (
            <>
              {!canManageCatalog && !currentRole.readOnly && (
                <Callout tone="warning" title="Phân quyền cập nhật">
                  Chỉ Đầu mối vận hành, Quản trị hệ thống hoặc Trưởng dự án được thêm/sửa danh mục kỹ năng.
                </Callout>
              )}
              <DataTable
                data={skillsCatalog}
                rowKey={(r) => r.skillId}
                sourceFooter="Danh mục kỹ năng chuẩn dùng khi xác minh tay nghề người lao động."
                columns={[
                  {
                    key: 'name',
                    header: 'Tên kỹ năng',
                    render: (r) => (
                      <div>
                        <p className="font-semibold text-[#0F172A]">{r.skillName}</p>
                        <p className="text-xs text-[#64748B]">{r.skillCode}</p>
                      </div>
                    ),
                  },
                  {
                    key: 'cat',
                    header: 'Phân nhóm',
                    render: (r) => (
                      <span className="text-[#475569]">
                        {SKILL_CATEGORY_LABELS[r.skillCategory] ?? r.skillCategory}
                      </span>
                    ),
                  },
                  {
                    key: 'status',
                    header: 'Trạng thái',
                    render: (r) => <L3StatusPill status={r.status} />,
                  },
                  {
                    key: 'actions',
                    header: 'Thao tác',
                    align: 'right',
                    render: (r) =>
                      currentRole.readOnly || !canManageCatalog ? (
                        <span className="text-xs text-[#94A3B8]">Chỉ xem</span>
                      ) : (
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={busy}
                          icon={<Pencil className="w-3.5 h-3.5" />}
                          onClick={() => openEditSkill(r)}
                        >
                          Sửa
                        </Button>
                      ),
                  },
                ]}
              />
            </>
          )}

          {activeTab === 'kpi' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <HighlightMetricBar
                  label="Chỉ tiêu đã phê duyệt"
                  value={`${approvedKpis.length} chỉ tiêu`}
                  sublabel="Hiển thị trong báo cáo chính thức"
                />
                <HighlightMetricBar
                  label="Dự thảo chờ duyệt"
                  value={`${draftKpis.length} chỉ tiêu`}
                  sublabel="Chờ Trưởng dự án phê duyệt"
                />
                <HighlightMetricBar
                  label="Tổng mục tiêu đã duyệt"
                  value={`${approvedKpis.reduce((sum, k) => sum + k.targetValue, 0)}`}
                  sublabel="Cộng dồn theo khu vực"
                />
              </div>

              <DataTable
                data={kpiTargets}
                rowKey={(r) => r.targetId}
                sourceFooter="Chỉ tiêu đã được Trưởng dự án duyệt mới hiển thị trên báo cáo chính thức."
                columns={[
                  {
                    key: 'id',
                    header: 'Kỳ & Khu vực',
                    render: (r) => (
                      <div>
                        <p className="font-semibold text-[#0F172A] tabular-nums">
                          {r.periodCode} · {hubMap[r.hubId] ?? r.hubId}
                        </p>
                        <p className="text-xs text-[#64748B]">
                          {r.customerId ? customerMap[r.customerId] ?? r.customerId : 'Toàn cụm vận hành'}
                        </p>
                      </div>
                    ),
                  },
                  {
                    key: 'kpiCode',
                    header: 'Chỉ tiêu & Mục tiêu',
                    align: 'right',
                    render: (r) => (
                      <div>
                        <p className="font-bold text-[#1D5CE5] tabular-nums">{r.targetValue}</p>
                        <p className="text-xs text-[#64748B]">
                          {KPI_CODE_LABELS[r.kpiCode] ?? r.kpiCode}
                        </p>
                      </div>
                    ),
                  },
                  {
                    key: 'flow',
                    header: 'Lập / Duyệt',
                    render: (r) => (
                      <div className="text-xs text-[#475569]">
                        <p>{resolveUserName(r.createdBy)}</p>
                        <p className="text-[#64748B]">
                          → {r.approvedBy ? resolveUserName(r.approvedBy) : 'Chờ duyệt'}
                        </p>
                      </div>
                    ),
                  },
                  {
                    key: 'status',
                    header: 'Trạng thái',
                    render: (r) => <L3StatusPill status={r.status} />,
                  },
                  {
                    key: 'actions',
                    header: 'Phê duyệt',
                    align: 'right',
                    render: (r) =>
                      r.status === 'APPROVED' ? (
                        <StatusPill label="Đã duyệt" tone="success" />
                      ) : currentRole.readOnly || !isAct12 ? (
                        <span className="text-xs text-[#64748B]">Chờ Trưởng dự án</span>
                      ) : (
                        <Button
                          size="sm"
                          variant="primary"
                          disabled={busy}
                          icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                          onClick={() => void handleApproveKpi(r.targetId)}
                        >
                          Phê duyệt
                        </Button>
                      ),
                  },
                ]}
              />
            </div>
          )}
        </CardBody>
      </Card>

      {currentRole.readOnly && (
        <LockedButton
          label="Cập nhật danh mục & chỉ tiêu bị khóa"
          reason="Tài khoản hiện tại chỉ có quyền xem."
        />
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardBody className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#EEF4FF] text-[#1D5CE5] flex items-center justify-center shrink-0">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-[#0F172A]">Đồng bộ thang điểm nghề</p>
              <p className="text-xs text-[#64748B] mt-0.5">
                Mỗi nghề chuẩn gắn với thang điểm 100 để đánh giá mức độ phù hợp.
              </p>
            </div>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#E8F7EE] text-[#15803D] flex items-center justify-center shrink-0">
              <Award className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-[#0F172A]">Kỹ năng được công nhận</p>
              <p className="text-xs text-[#64748B] mt-0.5">
                Chỉ kỹ năng trong danh mục chuẩn mới được tính điểm đánh giá ứng viên.
              </p>
            </div>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#FEF6E4] text-[#A16207] flex items-center justify-center shrink-0">
              <Target className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-[#0F172A]">Mốc đối chiếu cuối quý</p>
              <p className="text-xs text-[#64748B] mt-0.5">
                Chỉ tiêu đã duyệt được lưu cố định làm căn cứ tổng kết cuối mỗi quý.
              </p>
            </div>
          </CardBody>
        </Card>
      </div>

      {/* Modal: Job Catalog */}
      <Modal
        open={jobModalOpen}
        onClose={() => setJobModalOpen(false)}
        title={jobId ? 'Cập nhật nghề chuẩn' : 'Thêm nghề chuẩn mới'}
        footer={
          <>
            <Button variant="secondary" disabled={busy} onClick={() => setJobModalOpen(false)}>
              Hủy
            </Button>
            <Button variant="primary" disabled={busy} onClick={(e) => void handleSaveJob(e)}>
              {busy ? 'Đang lưu...' : 'Lưu nghề chuẩn'}
            </Button>
          </>
        }
      >
        <form onSubmit={(e) => void handleSaveJob(e)} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <TextInput
              label="Mã nghề (tùy chọn)"
              value={jobCode}
              onChange={(e) => setJobCode(e.target.value)}
              placeholder="Tự tạo nếu để trống"
            />
            <SelectInput
              label="Trạng thái"
              value={jobStatus}
              onChange={(e) => setJobStatus(e.target.value as 'ACTIVE' | 'DEPRECATED')}
              options={[
                { value: 'ACTIVE', label: 'Đang sử dụng' },
                { value: 'DEPRECATED', label: 'Ngừng sử dụng' },
              ]}
            />
          </div>
          <TextInput
            label="Tên nghề chuẩn"
            required
            value={jobName}
            onChange={(e) => setJobName(e.target.value)}
            placeholder="Kỹ thuật viên Kiểm tra Quang học (AOI)"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <SelectInput
              label="Nhóm ngành"
              value={occupationGroup}
              onChange={(e) => setOccupationGroup(e.target.value)}
              options={[
                { value: 'PRODUCTION', label: 'Sản xuất' },
                { value: 'LOGISTICS', label: 'Kho vận' },
                { value: 'QUALITY', label: 'Kiểm tra chất lượng' },
                { value: 'MAINTENANCE', label: 'Bảo trì kỹ thuật' },
              ]}
            />
            <SelectInput
              label="Dịch vụ"
              value={serviceLine}
              onChange={(e) => setServiceLine(e.target.value)}
              options={[
                { value: 'RPO_PRODUCTION', label: 'Tuyển dụng sản xuất' },
                { value: 'RPO', label: 'Tuyển dụng theo dự án' },
                { value: 'STAFFING', label: 'Cung ứng lao động' },
              ]}
            />
          </div>
        </form>
      </Modal>

      {/* Modal: Skills Catalog */}
      <Modal
        open={skillModalOpen}
        onClose={() => setSkillModalOpen(false)}
        title={skillId ? 'Cập nhật kỹ năng chuẩn' : 'Thêm kỹ năng chuẩn mới'}
        footer={
          <>
            <Button variant="secondary" disabled={busy} onClick={() => setSkillModalOpen(false)}>
              Hủy
            </Button>
            <Button variant="primary" disabled={busy} onClick={(e) => void handleSaveSkill(e)}>
              {busy ? 'Đang lưu...' : 'Lưu kỹ năng'}
            </Button>
          </>
        }
      >
        <form onSubmit={(e) => void handleSaveSkill(e)} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <TextInput
              label="Mã kỹ năng (tùy chọn)"
              value={skillCode}
              onChange={(e) => setSkillCode(e.target.value)}
              placeholder="Tự tạo nếu để trống"
            />
            <SelectInput
              label="Trạng thái"
              value={skillStatus}
              onChange={(e) => setSkillStatus(e.target.value as 'ACTIVE' | 'DEPRECATED')}
              options={[
                { value: 'ACTIVE', label: 'Đang sử dụng' },
                { value: 'DEPRECATED', label: 'Ngừng sử dụng' },
              ]}
            />
          </div>
          <TextInput
            label="Tên kỹ năng chuẩn"
            required
            value={skillName}
            onChange={(e) => setSkillName(e.target.value)}
            placeholder="Kiểm tra lỗi mạch in bằng máy AOI"
          />
          <SelectInput
            label="Phân nhóm kỹ năng"
            value={skillCategory}
            onChange={(e) => setSkillCategory(e.target.value)}
            options={[
              { value: 'TECHNICAL', label: 'Kỹ thuật chuyên môn' },
              { value: 'SAFETY', label: 'An toàn lao động' },
              { value: 'QUALITY', label: 'Kiểm tra chất lượng' },
              { value: 'SOFT', label: 'Kỹ năng chung' },
            ]}
          />
        </form>
      </Modal>

      {/* Modal: KPI Target Create */}
      <Modal
        open={kpiModalOpen}
        onClose={() => setKpiModalOpen(false)}
        title="Lập chỉ tiêu tuyển dụng mới"
        subtitle="Chỉ tiêu mới tạo ở trạng thái dự thảo, cần Trưởng dự án phê duyệt trước khi áp dụng."
        footer={
          <>
            <Button variant="secondary" disabled={busy} onClick={() => setKpiModalOpen(false)}>
              Hủy
            </Button>
            <Button variant="primary" disabled={busy} onClick={(e) => void handleCreateKpi(e)}>
              {busy ? 'Đang tạo...' : 'Tạo dự thảo'}
            </Button>
          </>
        }
      >
        <form onSubmit={(e) => void handleCreateKpi(e)} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <SelectInput
              label="Khu vực"
              required
              value={kpiHubId}
              onChange={(e) => setKpiHubId(e.target.value)}
              options={hubs.map((h) => ({ value: h.hubId, label: h.name }))}
            />
            <SelectInput
              label="Khách hàng (tùy chọn)"
              value={kpiCustomerId}
              onChange={(e) => setKpiCustomerId(e.target.value)}
              options={[
                { value: '', label: 'Chỉ tiêu chung toàn cụm' },
                ...customers.map((c) => ({ value: c.customerId, label: c.name })),
              ]}
            />
            <SelectInput
              label="Loại chỉ tiêu"
              required
              value={kpiCode}
              onChange={(e) => setKpiCode(e.target.value)}
              options={[
                { value: 'D1_COUNT', label: 'Số người đi làm ngày đầu' },
                { value: 'K03A_RATE', label: 'Tỷ lệ gắn bó 30 ngày (%)' },
                { value: 'FILL_RATE', label: 'Tỷ lệ đáp ứng chỉ tiêu (%)' },
              ]}
            />
            <TextInput
              label="Giá trị mục tiêu"
              type="number"
              required
              value={kpiValue}
              onChange={(e) => setKpiValue(e.target.value)}
            />
          </div>
          <TextInput
            label="Kỳ kế hoạch"
            required
            value={kpiPeriod}
            onChange={(e) => setKpiPeriod(e.target.value)}
            placeholder="Q2/2027"
          />
        </form>
      </Modal>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default CatalogsPage;
