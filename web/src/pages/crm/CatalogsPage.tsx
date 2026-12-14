import React, { useState, useMemo } from 'react';
import { BookOpen, Award, Target, Plus, Pencil, CheckCircle2 } from 'lucide-react';
import { useNevantaStore } from '../../store/useNevantaStore';
import { PageHeader } from '../../components/layout';
import { resolveUserName } from '../../utils/displayNames';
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
} from '../../components/ui';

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

  // KPI Target Modal (UC-36)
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
        title="Danh mục Chuẩn & Chỉ tiêu"
        subtitle="Quản lý danh mục nghề nghiệp, kỹ năng tiêu chuẩn (UC-27) và chỉ tiêu KPI theo quý (UC-36)."
        badge={{ label: 'Dữ liệu chuẩn hệ thống', tone: 'info' }}
        actions={
          !currentRole.readOnly ? (
            <div className="flex flex-wrap items-center gap-2">
              {activeTab === 'jobs' && (
                <Button
                  variant="primary"
                  disabled={busy}
                  icon={<Plus className="w-4 h-4" />}
                  onClick={openCreateJob}
                >
                  Thêm nghề chuẩn
                </Button>
              )}
              {activeTab === 'skills' && (
                <Button
                  variant="primary"
                  disabled={busy}
                  icon={<Plus className="w-4 h-4" />}
                  onClick={openCreateSkill}
                >
                  Thêm kỹ năng chuẩn
                </Button>
              )}
              {activeTab === 'kpi' && (
                <Button
                  variant="primary"
                  disabled={busy}
                  icon={<Plus className="w-4 h-4" />}
                  onClick={() => {
                    setKpiHubId(hubs[0]?.hubId ?? 'HUB-DHP');
                    setKpiModalOpen(true);
                  }}
                >
                  Tạo dự thảo KPI (SPD)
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
              { id: 'jobs', label: 'Danh mục Nghề', count: jobCatalog.length },
              {
                id: 'skills',
                label: 'Danh mục Kỹ năng',
                count: skillsCatalog.length,
              },
              {
                id: 'kpi',
                label: 'Chỉ tiêu Tuyển dụng (KPI)',
                count: kpiTargets.length,
              },
            ]}
          />
        </div>

        <CardBody className="space-y-4">
          {activeTab === 'jobs' && (
            <>
              {!canManageCatalog && !currentRole.readOnly && (
                <Callout tone="warning" title="Phân quyền danh mục (UC-27)">
                  Chỉ ACT-03, ACT-14 hoặc ACT-12 được tạo/cập nhật Danh mục Nghề chuẩn.
                </Callout>
              )}
              <DataTable
                data={jobCatalog}
                rowKey={(r) => r.jobId}
                sourceFooter="Danh mục nghề nghiệp chuẩn hóa (job_catalog)"
                columns={[
                  {
                    key: 'code',
                    header: 'Mã nghề',
                    render: (r) => (
                      <span className="font-mono font-semibold text-[#1D5CE5]">{r.jobCode}</span>
                    ),
                  },
                  {
                    key: 'name',
                    header: 'Tên nghề',
                    render: (r) => (
                      <div>
                        <p className="font-medium text-[#0F172A]">{r.jobName}</p>
                        <p className="text-xs text-[#64748B] font-mono">{r.jobId}</p>
                      </div>
                    ),
                  },
                  {
                    key: 'family',
                    header: 'Nhóm ngành & Dịch vụ',
                    render: (r) => (
                      <div>
                        <p className="text-[#0F172A]">{r.occupationGroup}</p>
                        <p className="text-xs text-[#64748B]">{r.serviceLine}</p>
                      </div>
                    ),
                  },
                  {
                    key: 'rubric',
                    header: 'Thang điểm đánh giá',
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
                      currentRole.readOnly ? (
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
                <Callout tone="warning" title="Phân quyền danh mục (UC-27)">
                  Chỉ ACT-03, ACT-14 hoặc ACT-12 được tạo/cập nhật Danh mục Kỹ năng chuẩn.
                </Callout>
              )}
              <DataTable
                data={skillsCatalog}
                rowKey={(r) => r.skillId}
                sourceFooter="Danh mục kỹ năng chuẩn (skills_catalog)"
                columns={[
                  {
                    key: 'code',
                    header: 'Mã kỹ năng',
                    render: (r) => (
                      <span className="font-mono font-semibold text-[#1D5CE5]">{r.skillCode}</span>
                    ),
                  },
                  {
                    key: 'name',
                    header: 'Tên kỹ năng',
                    render: (r) => (
                      <div>
                        <p className="font-medium text-[#0F172A]">{r.skillName}</p>
                        <p className="text-xs text-[#64748B] font-mono">{r.skillId}</p>
                      </div>
                    ),
                  },
                  {
                    key: 'cat',
                    header: 'Phân nhóm',
                    render: (r) => <span className="text-[#475569]">{r.skillCategory}</span>,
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
                      currentRole.readOnly ? (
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
              <Callout tone="info" title="Nguyên tắc công bố chỉ tiêu KPI (UC-36)">
                SPD (ACT-17) lập dự thảo chỉ tiêu KPI ở trạng thái <strong>DRAFT</strong>. Chỉ các
                chỉ tiêu đã được Trưởng dự án (ACT-12) phê duyệt (<strong>APPROVED</strong>) mới
                hiển thị trong báo cáo chính thức của các vai trò vận hành.
              </Callout>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <HighlightMetricBar
                  label="Chỉ tiêu đã phê duyệt (APPROVED)"
                  value={`${approvedKpis.length} chỉ tiêu`}
                  sublabel="Hiển thị trong báo cáo chính thức"
                />
                <HighlightMetricBar
                  label="Dự thảo chờ duyệt (DRAFT)"
                  value={`${draftKpis.length} chỉ tiêu`}
                  sublabel="Ẩn khỏi báo cáo chính thức đến khi ACT-12 duyệt"
                />
                <HighlightMetricBar
                  label="Tổng giá trị mục tiêu đã duyệt"
                  value={`${approvedKpis.reduce((sum, k) => sum + k.targetValue, 0)}`}
                  sublabel="Cộng dồn chỉ tiêu APPROVED trong phạm vi Hub"
                />
              </div>

              {!canCreateKpi && !currentRole.readOnly && (
                <Callout tone="warning" title="Phân quyền KPI">
                  Chỉ SPD (ACT-17), ACT-03 hoặc ACT-12 được lập dự thảo KPI; chỉ Trưởng dự án
                  (ACT-12) được phê duyệt (APPROVED).
                </Callout>
              )}

              <DataTable
                data={kpiTargets}
                rowKey={(r) => r.targetId}
                sourceFooter="Kế hoạch chỉ tiêu KPI theo quý và khu vực (kpi_targets)"
                columns={[
                  {
                    key: 'id',
                    header: 'Kỳ & Mã chỉ tiêu',
                    render: (r) => (
                      <div>
                        <p className="font-semibold text-[#0F172A] tabular-nums">{r.periodCode}</p>
                        <p className="text-xs text-[#64748B] font-mono">{r.targetId}</p>
                      </div>
                    ),
                  },
                  {
                    key: 'hub',
                    header: 'Khu vực & Khách hàng',
                    render: (r) => (
                      <div>
                        <p className="font-medium text-[#0F172A]">{hubMap[r.hubId] ?? r.hubId}</p>
                        <p className="text-xs text-[#64748B]">
                          {r.customerId ? customerMap[r.customerId] ?? r.customerId : 'Toàn Hub'}
                        </p>
                      </div>
                    ),
                  },
                  {
                    key: 'kpiCode',
                    header: 'Loại KPI & Giá trị',
                    align: 'right',
                    render: (r) => (
                      <div>
                        <p className="font-bold text-[#1D5CE5] tabular-nums">{r.targetValue}</p>
                        <p className="text-xs font-mono text-[#64748B]">{r.kpiCode}</p>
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
                          → {r.approvedBy ? resolveUserName(r.approvedBy) : 'Chờ ACT-12 duyệt'}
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
                        <StatusPill label="Đã duyệt chính thức" tone="success" />
                      ) : currentRole.readOnly || !isAct12 ? (
                        <span className="text-xs text-[#64748B]">Chờ ACT-12 duyệt</span>
                      ) : (
                        <Button
                          size="sm"
                          variant="primary"
                          disabled={busy}
                          icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                          onClick={() => void handleApproveKpi(r.targetId)}
                        >
                          Duyệt KPI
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
                Mỗi nghề chuẩn đều gắn với thang chấm điểm 100 điểm để đánh giá mức độ phù hợp.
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
                Chỉ các chứng chỉ và kỹ năng trong danh mục chuẩn mới được tính điểm đánh giá ứng viên.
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
                Chỉ tiêu APPROVED được lưu cố định làm căn cứ tổng kết hiệu quả cuối mỗi quý.
              </p>
            </div>
          </CardBody>
        </Card>
      </div>

      {/* Modal: Job Catalog */}
      <Modal
        open={jobModalOpen}
        onClose={() => setJobModalOpen(false)}
        title={jobId ? `Cập nhật nghề chuẩn (${jobId})` : 'Thêm nghề chuẩn mới'}
        footer={
          <>
            <Button variant="secondary" disabled={busy} onClick={() => setJobModalOpen(false)}>
              Hủy
            </Button>
            <Button variant="primary" disabled={busy} onClick={(e) => void handleSaveJob(e)}>
              {busy ? 'Đang lưu...' : 'Lưu danh mục nghề'}
            </Button>
          </>
        }
      >
        <form onSubmit={(e) => void handleSaveJob(e)} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <TextInput
              label="Mã nghề"
              value={jobCode}
              onChange={(e) => setJobCode(e.target.value)}
              placeholder="JOB-SMT-02"
            />
            <SelectInput
              label="Trạng thái"
              value={jobStatus}
              onChange={(e) => setJobStatus(e.target.value as 'ACTIVE' | 'DEPRECATED')}
              options={[
                { value: 'ACTIVE', label: 'Đang hoạt động' },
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
            <TextInput
              label="Nhóm ngành (occupation_group)"
              value={occupationGroup}
              onChange={(e) => setOccupationGroup(e.target.value)}
            />
            <TextInput
              label="Dòng dịch vụ (service_line)"
              value={serviceLine}
              onChange={(e) => setServiceLine(e.target.value)}
            />
          </div>
        </form>
      </Modal>

      {/* Modal: Skills Catalog */}
      <Modal
        open={skillModalOpen}
        onClose={() => setSkillModalOpen(false)}
        title={skillId ? `Cập nhật kỹ năng (${skillId})` : 'Thêm kỹ năng chuẩn mới'}
        footer={
          <>
            <Button variant="secondary" disabled={busy} onClick={() => setSkillModalOpen(false)}>
              Hủy
            </Button>
            <Button variant="primary" disabled={busy} onClick={(e) => void handleSaveSkill(e)}>
              {busy ? 'Đang lưu...' : 'Lưu danh mục kỹ năng'}
            </Button>
          </>
        }
      >
        <form onSubmit={(e) => void handleSaveSkill(e)} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <TextInput
              label="Mã kỹ năng"
              value={skillCode}
              onChange={(e) => setSkillCode(e.target.value)}
              placeholder="SKL-AOI-01"
            />
            <SelectInput
              label="Trạng thái"
              value={skillStatus}
              onChange={(e) => setSkillStatus(e.target.value as 'ACTIVE' | 'DEPRECATED')}
              options={[
                { value: 'ACTIVE', label: 'Đang hoạt động' },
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
          <TextInput
            label="Phân nhóm kỹ năng"
            value={skillCategory}
            onChange={(e) => setSkillCategory(e.target.value)}
          />
        </form>
      </Modal>

      {/* Modal: KPI Target Create */}
      <Modal
        open={kpiModalOpen}
        onClose={() => setKpiModalOpen(false)}
        title="Lập dự thảo chỉ tiêu KPI mới (UC-36)"
        subtitle="Chỉ tiêu tạo mới ở trạng thái DRAFT, cần ACT-12 duyệt trước khi đưa vào báo cáo."
        footer={
          <>
            <Button variant="secondary" disabled={busy} onClick={() => setKpiModalOpen(false)}>
              Hủy
            </Button>
            <Button variant="primary" disabled={busy} onClick={(e) => void handleCreateKpi(e)}>
              {busy ? 'Đang tạo...' : 'Tạo dự thảo KPI'}
            </Button>
          </>
        }
      >
        <form onSubmit={(e) => void handleCreateKpi(e)} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <SelectInput
              label="Khu vực (Hub)"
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
                { value: '', label: 'Chỉ tiêu chung toàn Hub' },
                ...customers.map((c) => ({ value: c.customerId, label: c.name })),
              ]}
            />
            <TextInput
              label="Mã chỉ tiêu (kpi_code)"
              required
              value={kpiCode}
              onChange={(e) => setKpiCode(e.target.value)}
              placeholder="D1_COUNT / K03A_RATE"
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
            label="Kỳ kế hoạch (period_code)"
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
