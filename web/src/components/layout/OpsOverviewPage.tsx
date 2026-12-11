import React from 'react';
import { Link } from 'react-router-dom';
import {
  Briefcase,
  AlertCircle,
  ArrowRight,
  Users,
  CheckCircle2,
  UserPlus,
  ExternalLink,
} from 'lucide-react';
import { useNevantaStore } from '../../store/useNevantaStore';
import { PageHeader } from './PageHeader';
import { KpiCard, Card, CardHeader, CardBody, L3StatusPill, StatusPill, Button } from '../ui';

function cleanExceptionMessage(raw: string): string {
  return raw
    .replace(/\s*\((?:I\d+|UC-\d+|A\d+-\d+|ACT-\d+)\)/gi, '')
    .replace(/\bD30\b/g, 'mốc 30 ngày')
    .replace(/tranh chấp\s+DSP-\d+/gi, 'hồ sơ tranh chấp')
    .replace(/\bDSP-\d+\b/g, 'hồ sơ tranh chấp')
    .replace(/\s+—\s+chờ bổ sung\.?/gi, ' — cần bổ sung giấy tờ xác nhận.')
    .trim();
}

export const OpsOverviewPage: React.FC = () => {
  const {
    currentRole,
    isHubVisible,
    requisitions,
    jdVersions,
    d1Proposals,
    disputes,
    checkpoints,
    exceptions,
    placements,
    hubs,
    persons,
    customers,
  } = useNevantaStore();

  const getPersonName = (personId: string) =>
    persons.find((p) => p.personId === personId)?.fullName ?? 'Ứng viên';

  const getCustomerShortName = (customerId: string) => {
    const full = customers.find((c) => c.customerId === customerId)?.name;
    if (!full) return 'Nhà máy';
    return full.replace(/^Công ty TNHH\s+/i, '');
  };

  const cleanRoleName = currentRole.roleNameVi.replace(/\s*\(ACT-\d+\)/gi, '').trim();

  const visibleReqs = requisitions.filter((r) => isHubVisible(r.hubId));
  const openReqs = visibleReqs.filter((r) => r.status === 'OPEN');
  const pendingD1 = d1Proposals.filter(
    (p) => isHubVisible(p.hubId) && p.proposalStatus === 'PENDING_CHECK'
  );
  const pendingJds = jdVersions.filter((j) => j.lifecycleStatus === 'PENDING_CONFIRMATION');
  const openExceptions = exceptions.filter((e) => isHubVisible(e.hubId) && e.status === 'OPEN');

  const visiblePlacements = placements.filter((p) => isHubVisible(p.hubId));
  const matureD30 = checkpoints.filter(
    (c) => isHubVisible(c.hubId) && c.milestone === 'D30' && c.k03aStatus !== 'NOT_MATURE'
  );
  const achievedD30 = matureD30.filter((c) => c.k03aStatus === 'ACHIEVED').length;

  const actionQueue = [
    ...pendingD1.map((p) => ({
      id: p.proposalId,
      type: 'Xác nhận đi làm',
      title: `${getPersonName(p.personId)} nhận việc tại ${getCustomerShortName(p.customerId)}`,
      status: p.proposalStatus,
      to: '/ats/d1',
      cta: 'Kiểm tra',
    })),
    ...pendingJds.map((j) => ({
      id: j.jdVersionId,
      type: 'Duyệt tin tuyển dụng',
      title: j.titleVi,
      status: j.lifecycleStatus,
      to: '/crm/jds',
      cta: 'Xem & duyệt',
    })),
    ...disputes
      .filter((d) => isHubVisible(d.hubId) && d.disputeStatus !== 'DECIDED')
      .map((d) => ({
        id: d.disputeId,
        type: 'Tranh chấp nguồn',
        title: `Kiểm tra nguồn giới thiệu của ${getPersonName(d.personId)}`,
        status: d.disputeStatus,
        to: '/vms/disputes',
        cta: 'Xem xét',
      })),
    ...openExceptions.map((e) => {
      const personMatch = e.message.match(/\bUV-0?(\d+)\b/i);
      const matchedPerson = personMatch
        ? persons.find((p) => p.personId === `PER-${personMatch[1].padStart(2, '0')}`)
        : undefined;
      const readableMsg = matchedPerson
        ? cleanExceptionMessage(e.message.replace(/\bUV-0?\d+\b/gi, matchedPerson.fullName))
        : cleanExceptionMessage(e.message);

      return {
        id: e.exceptionId,
        type:
          e.source === 'K03_RECONCILIATION'
            ? 'Xác minh đi làm 30 ngày'
            : 'Lỗi đồng bộ tài liệu',
        title: readableMsg,
        status: 'PENDING_VERIFICATION',
        to: e.source === 'K03_RECONCILIATION' ? '/employment/k03' : '/admin/integrations',
        cta: 'Xử lý',
      };
    }),
  ];

  const visibleHubs = hubs.filter((h) => isHubVisible(h.hubId));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tổng quan hôm nay"
        subtitle={`Quý 1/2027 · ${cleanRoleName}`}
        badge={{
          label: currentRole.readOnly ? 'Chế độ chỉ xem' : 'Đang hoạt động',
          tone: currentRole.readOnly ? 'info' : 'success',
        }}
        actions={
          <>
            <Link to="/careers" className="flex-1 sm:flex-none">
              <Button
                variant="secondary"
                icon={<ExternalLink className="w-3.5 h-3.5" />}
                className="w-full sm:w-auto"
              >
                Trang tuyển dụng
              </Button>
            </Link>
            {!currentRole.readOnly && (
              <Link to="/ats/intake" className="flex-1 sm:flex-none">
                <Button
                  variant="primary"
                  icon={<UserPlus className="w-4 h-4" />}
                  className="w-full sm:w-auto"
                >
                  Tiếp nhận ứng viên
                </Button>
              </Link>
            )}
          </>
        }
      />

      {/* 4 Core Summary Cards (Single Row, Clickable) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Việc cần xử lý ngay"
          value={actionQueue.length}
          unit="việc"
          variant={actionQueue.length > 0 ? 'warning' : 'neutral'}
          icon={<AlertCircle className="w-4 h-4" />}
          sublabel="Đang chờ bạn duyệt & xử lý"
        />
        <Link to="/crm/customers" className="block rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1D5CE5]">
          <KpiCard
            label="Đơn tuyển đang mở"
            value={openReqs.length}
            unit="đơn"
            variant="hero"
            icon={<Briefcase className="w-4 h-4" />}
            sublabel="Đang tuyển tại các nhà máy"
          />
        </Link>
        <Link to="/employment/dx" className="block rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1D5CE5]">
          <KpiCard
            label="Đã nhận việc"
            value={visiblePlacements.length}
            unit="người"
            variant="neutral"
            icon={<Users className="w-4 h-4" />}
            sublabel="Trong Quý 1/2027"
          />
        </Link>
        <Link to="/employment/k03" className="block rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1D5CE5]">
          <KpiCard
            label="Đi làm ổn định 30 ngày"
            value={`${achievedD30}/${matureD30.length}`}
            unit="người"
            variant="neutral"
            icon={<CheckCircle2 className="w-4 h-4" />}
            sublabel="Đã xác nhận qua mốc 30 ngày"
          />
        </Link>
      </div>

      {/* Main Action Queue (Hero) + Regional Progress */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-8">
          <CardHeader
            title="Việc cần xử lý ngay"
            subtitle="Ưu tiên xử lý các hồ sơ và yêu cầu đang chờ duyệt"
            right={
              actionQueue.length > 0 ? (
                <StatusPill label={`${actionQueue.length} việc chờ`} tone="warning" />
              ) : (
                <StatusPill label="Đã xử lý hết" tone="success" />
              )
            }
          />
          <div className="divide-y divide-[#E2E8F0]">
            {actionQueue.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-[#64748B]">
                Tuyệt vời! Hiện không có việc nào đang chờ xử lý.
              </div>
            ) : (
              actionQueue.map((item) => (
                <div
                  key={item.id}
                  className="px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 hover:bg-[#F8FAFC] transition-colors duration-200"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-semibold text-[#475569]">{item.type}</span>
                      <L3StatusPill status={item.status} />
                    </div>
                    <p className="text-[14px] text-[#0F172A] font-medium mt-1.5 leading-5">
                      {item.title}
                    </p>
                  </div>
                  <Link to={item.to} className="shrink-0">
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={<ArrowRight className="w-3.5 h-3.5" />}
                      className="w-full sm:w-auto"
                    >
                      {item.cta}
                    </Button>
                  </Link>
                </div>
              ))
            )}
          </div>
        </Card>

        <Card className="lg:col-span-4 flex flex-col justify-between">
          <div>
            <CardHeader
              title="Nhận việc theo khu vực"
              subtitle="Khu vực bạn đang phụ trách"
            />
            <CardBody className="space-y-4">
              {visibleHubs.map((hub) => {
                const count = placements.filter((p) => p.hubId === hub.hubId).length;
                const pct = Math.min(
                  100,
                  Math.round((count / Math.max(1, visiblePlacements.length)) * 100)
                );
                return (
                  <div key={hub.hubId}>
                    <div className="flex items-center justify-between text-sm mb-1.5 gap-2">
                      <span className="font-semibold text-[#0F172A] truncate">
                        {hub.name.replace(/^Hub\s+/i, '')}
                      </span>
                      <span className="tabular-nums text-[#475569] font-medium shrink-0">
                        {count} người ({pct}%)
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-[#F1F5F9] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#1D5CE5] transition-all duration-200"
                        style={{ width: `${Math.max(pct, count > 0 ? 12 : 0)}%` }}
                      />
                    </div>
                    <p className="text-xs text-[#64748B] mt-1">{hub.region}</p>
                  </div>
                );
              })}
            </CardBody>
          </div>
          <div className="px-4 sm:px-5 py-3 border-t border-[#E2E8F0] bg-[#F8FAFC] rounded-b-xl flex items-center justify-between text-xs">
            <span className="text-[#64748B]">Báo cáo tài chính &amp; chốt sổ</span>
            <Link
              to="/commercial/period-lock"
              className="font-semibold text-[#1D5CE5] hover:underline inline-flex items-center gap-1"
            >
              Xem chốt kỳ
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
};
