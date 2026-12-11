import React, { useState } from 'react';
import { BookOpen, Award, Target } from 'lucide-react';
import { useNevantaStore } from '../../store/useNevantaStore';
import { PageHeader } from '../../components/layout';
import {
  Card,
  CardHeader,
  CardBody,
  UnderlineTabs,
  DataTable,
  StatusPill,
  L3StatusPill,
  Callout,
  HighlightMetricBar,
} from '../../components/ui';

const JOB_CATALOG_ITEMS = [
  {
    code: 'JOB-SMT-OP',
    nameVi: 'Công nhân Vận hành Dây chuyền SMT',
    nameEn: 'SMT Production Line Operator',
    family: 'Sản xuất Điện tử',
    grade: 'L1 - Phổ thông kỹ thuật',
    status: 'ACTIVE',
  },
  {
    code: 'JOB-CNC-TECH',
    nameVi: 'Kỹ thuật viên Vận hành Máy CNC',
    nameEn: 'CNC Machine Technician',
    family: 'Cơ khí Chính xác',
    grade: 'L2 - Kỹ thuật viên',
    status: 'ACTIVE',
  },
  {
    code: 'JOB-QC-INS',
    nameVi: 'Nhân viên Kiểm tra Chất lượng (IQC/OQC)',
    nameEn: 'Quality Control Inspector',
    family: 'Quản lý Chất lượng',
    grade: 'L2 - Kỹ thuật viên',
    status: 'ACTIVE',
  },
];

const SKILLS_CATALOG_ITEMS = [
  {
    code: 'SKL-SMT-01',
    name: 'Vận hành & kiểm tra linh kiện SMT',
    category: 'Kỹ năng chuyên môn',
    evidenceRequired: 'Chứng chỉ đào tạo nội bộ / Kinh nghiệm >= 6 tháng',
    allowedUse: 'JOB_FIT_ELIGIBLE',
  },
  {
    code: 'SKL-CNC-02',
    name: 'Đọc bản vẽ cơ khí & vận hành máy CNC 3 trục',
    category: 'Kỹ năng kỹ thuật',
    evidenceRequired: 'Bằng trung cấp/cao đẳng cơ khí hoặc chứng chỉ nghề',
    allowedUse: 'JOB_FIT_ELIGIBLE',
  },
  {
    code: 'SKL-SAFE-01',
    name: 'An toàn lao động & phòng sạch ESD',
    category: 'An toàn & Tuân thủ',
    evidenceRequired: 'Thẻ an toàn nhóm 3 còn hiệu lực',
    allowedUse: 'JOB_FIT_ELIGIBLE',
  },
];

const SPD_KPI_TARGETS = [
  {
    targetId: 'KPI-2027-Q1-DHP',
    period: 'Q1/2027',
    hub: 'Hub Đông Hải Phòng',
    d1Target: 80,
    k03aRateTarget: '82%',
    draftedBy: 'Bộ phận Kế hoạch',
    approvedBy: 'Trưởng dự án',
    status: 'APPROVED',
  },
  {
    targetId: 'KPI-2027-Q1-QY',
    period: 'Q1/2027',
    hub: 'Hub Quảng Yên',
    d1Target: 45,
    k03aRateTarget: '80%',
    draftedBy: 'Bộ phận Kế hoạch',
    approvedBy: 'Trưởng dự án',
    status: 'APPROVED',
  },
  {
    targetId: 'KPI-2027-Q2-ALL',
    period: 'Q2/2027',
    hub: 'Toàn hệ thống',
    d1Target: 160,
    k03aRateTarget: '85%',
    draftedBy: 'Bộ phận Kế hoạch',
    approvedBy: 'Chờ duyệt',
    status: 'IN_REVIEW',
  },
];

export const CatalogsPage: React.FC = () => {
  const { rubrics } = useNevantaStore();
  const [activeTab, setActiveTab] = useState<'jobs' | 'skills' | 'kpi'>('jobs');

  return (
    <div className="space-y-5">
      <PageHeader
        title="Danh mục Chuẩn & Chỉ tiêu"
        subtitle="Quản lý danh mục nghề nghiệp, kỹ năng tiêu chuẩn và chỉ tiêu tuyển dụng theo quý."
        badge={{ label: 'Dữ liệu chuẩn hệ thống', tone: 'info' }}
      />

      <Card>
        <div className="px-5 pt-3">
          <UnderlineTabs
            activeId={activeTab}
            onChange={(id) => setActiveTab(id as 'jobs' | 'skills' | 'kpi')}
            tabs={[
              { id: 'jobs', label: 'Danh mục Nghề', count: JOB_CATALOG_ITEMS.length },
              {
                id: 'skills',
                label: 'Danh mục Kỹ năng',
                count: SKILLS_CATALOG_ITEMS.length,
              },
              {
                id: 'kpi',
                label: 'Chỉ tiêu Tuyển dụng',
                count: SPD_KPI_TARGETS.length,
              },
            ]}
          />
        </div>

        <CardBody className="space-y-4">
          {activeTab === 'jobs' && (
            <DataTable
              data={JOB_CATALOG_ITEMS}
              rowKey={(r) => r.code}
              sourceFooter="Danh mục nghề nghiệp chuẩn hóa"
              columns={[
                {
                  key: 'code',
                  header: 'Mã nghề',
                  render: (r) => (
                    <span className="font-mono font-semibold text-[#1D5CE5]">{r.code}</span>
                  ),
                },
                {
                  key: 'name',
                  header: 'Tên nghề',
                  render: (r) => (
                    <div>
                      <p className="font-medium text-[#0F172A]">{r.nameVi}</p>
                      <p className="text-xs text-[#64748B]">{r.nameEn}</p>
                    </div>
                  ),
                },
                {
                  key: 'family',
                  header: 'Ngành & Cấp bậc',
                  render: (r) => (
                    <div>
                      <p className="text-[#0F172A]">{r.family}</p>
                      <p className="text-xs text-[#64748B]">{r.grade}</p>
                    </div>
                  ),
                },
                {
                  key: 'rubric',
                  header: 'Thang điểm đánh giá',
                  render: (r) => {
                    const matched = rubrics.find((rb) => rb.jobCatalogCode === r.code);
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
              ]}
            />
          )}

          {activeTab === 'skills' && (
            <DataTable
              data={SKILLS_CATALOG_ITEMS}
              rowKey={(r) => r.code}
              sourceFooter="Danh mục kỹ năng và yêu cầu bằng chứng"
              columns={[
                {
                  key: 'code',
                  header: 'Mã kỹ năng',
                  render: (r) => (
                    <span className="font-mono font-semibold text-[#1D5CE5]">{r.code}</span>
                  ),
                },
                {
                  key: 'name',
                  header: 'Tên kỹ năng',
                  render: (r) => <span className="font-medium text-[#0F172A]">{r.name}</span>,
                },
                {
                  key: 'cat',
                  header: 'Phân nhóm',
                  render: (r) => <span className="text-[#475569]">{r.category}</span>,
                },
                {
                  key: 'ev',
                  header: 'Bằng chứng yêu cầu',
                  render: (r) => <span className="text-xs text-[#475569]">{r.evidenceRequired}</span>,
                },
                {
                  key: 'use',
                  header: 'Phạm vi áp dụng',
                  render: (r) => <L3StatusPill status={r.allowedUse} />,
                },
              ]}
            />
          )}

          {activeTab === 'kpi' && (
            <div className="space-y-4">
              <Callout tone="info" title="Quy trình chốt chỉ tiêu theo quý">
                Bộ phận Kế hoạch lập chỉ tiêu theo Quý và khu vực, sau đó trình Trưởng dự án phê
                duyệt để làm mốc đối chiếu kết quả cuối quý.
              </Callout>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <HighlightMetricBar
                  label="Chỉ tiêu nhận việc Q1/2027"
                  value="125 người"
                  sublabel="Đông Hải Phòng (80) + Quảng Yên (45)"
                />
                <HighlightMetricBar
                  label="Tỷ lệ giữ chân sau 30 ngày"
                  value=">= 81%"
                  sublabel="Tính trên số lao động đã nhận việc đủ 30 ngày"
                />
                <HighlightMetricBar
                  label="Kỳ kế hoạch tiếp theo"
                  value="Q2/2027"
                  sublabel="Đang chờ Trưởng dự án duyệt"
                />
              </div>

              <DataTable
                data={SPD_KPI_TARGETS}
                rowKey={(r) => r.targetId}
                sourceFooter="Kế hoạch chỉ tiêu theo quý và khu vực"
                columns={[
                  {
                    key: 'id',
                    header: 'Kỳ kế hoạch',
                    render: (r) => (
                      <div>
                        <p className="font-semibold text-[#0F172A] tabular-nums">{r.period}</p>
                        <p className="text-xs text-[#64748B]">{r.targetId}</p>
                      </div>
                    ),
                  },
                  {
                    key: 'hub',
                    header: 'Khu vực',
                    render: (r) => <span className="font-medium text-[#0F172A]">{r.hub}</span>,
                  },
                  {
                    key: 'd1',
                    header: 'Chỉ tiêu nhận việc',
                    align: 'right',
                    render: (r) => <span className="font-bold tabular-nums">{r.d1Target}</span>,
                  },
                  {
                    key: 'k03a',
                    header: 'Tỷ lệ giữ chân',
                    align: 'right',
                    render: (r) => (
                      <span className="font-semibold text-[#1D5CE5] tabular-nums">
                        {r.k03aRateTarget}
                      </span>
                    ),
                  },
                  {
                    key: 'flow',
                    header: 'Lập / Duyệt',
                    render: (r) => (
                      <div className="text-xs text-[#475569]">
                        <p>{r.draftedBy}</p>
                        <p className="text-[#64748B]">→ {r.approvedBy}</p>
                      </div>
                    ),
                  },
                  {
                    key: 'status',
                    header: 'Trạng thái',
                    render: (r) => <L3StatusPill status={r.status} />,
                  },
                ]}
              />
            </div>
          )}
        </CardBody>
      </Card>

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
                Chỉ tiêu đã duyệt được lưu cố định làm căn cứ tổng kết hiệu quả cuối mỗi quý.
              </p>
            </div>
          </CardBody>
        </Card>
      </div>
    </div>
  );
};

export default CatalogsPage;
