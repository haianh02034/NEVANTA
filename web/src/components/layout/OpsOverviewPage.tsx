import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Briefcase,
  AlertCircle,
  ArrowRight,
  Users,
  CheckCircle2,
  UserPlus,
  ExternalLink,
  Building2,
  Receipt,
  AlertTriangle,
  Bell,
} from 'lucide-react';
import { useNevantaStore } from '../../store/useNevantaStore';
import { canAccessRoute, canRoleReadTable } from '../../lib/rbac';
import {
  FALLBACK_LABEL_VI,
  INITIAL_DASHBOARD_KPI_STATE,
  loadDashboardKpiState,
  shouldShowFallbackNumbers,
  type DashboardKpiState,
} from '../../lib/dashboardKpiState';
import { PageHeader } from './PageHeader';
import { KpiCard, Card, CardHeader, CardBody, L3StatusPill, StatusPill, Button, Callout } from '../ui';
import { MyWorkPanel } from '../ui/MyWorkPanel';
import { SlaDashboardPanel, SlaHubItem } from '../ui/SlaDashboardPanel';
import type { MyWorkTask } from '../../lib/myWorkQueue';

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
  const navigate = useNavigate();
  const {
    isAuthenticated,
    currentRole,
    isHubVisible,
    requisitions,
    jdVersions,
    d1Proposals,
    disputes,
    checkpoints,
    charges,
    exceptions,
    placements,
    eventOutbox,
    notifications,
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

  const visibleCustomers = customers.filter((c) => isHubVisible(c.hubId));
  const visibleReqs = requisitions.filter((r) => isHubVisible(r.hubId));
  const openReqs = visibleReqs.filter((r) => r.status === 'OPEN');
  const pendingD1 = d1Proposals.filter(
    (p) => isHubVisible(p.hubId) && p.proposalStatus === 'PENDING_CHECK'
  );
  const pendingJds = jdVersions.filter((j) => {
    const req = requisitions.find((r) => r.requisitionId === j.requisitionId);
    return (!req || isHubVisible(req.hubId)) && j.lifecycleStatus === 'PENDING_CONFIRMATION';
  });
  const openDisputes = disputes.filter(
    (d) => isHubVisible(d.hubId) && d.disputeStatus !== 'DECIDED'
  );
  const openExceptions = exceptions.filter((e) => isHubVisible(e.hubId) && e.status === 'OPEN');
  const pendingCharges = charges.filter(
    (c) =>
      isHubVisible(c.hubId) &&
      ['DRAFT', 'ON_HOLD', 'DOCUMENT_REVIEW'].includes(c.chargeStatus)
  );

  const visiblePlacements = placements.filter((p) => isHubVisible(p.hubId));
  const matureD30 = checkpoints.filter(
    (c) => isHubVisible(c.hubId) && c.milestone === 'D30' && c.k03aStatus !== 'NOT_MATURE'
  );
  const achievedD30 = matureD30.filter((c) => c.k03aStatus === 'ACHIEVED').length;

  const roleId = currentRole.roleId;
  const scopedHubId =
    currentRole.hubScope.length === 1 && currentRole.hubScope[0] !== 'ALL'
      ? currentRole.hubScope[0]
      : null;

  const [kpiState, setKpiState] = useState<DashboardKpiState>(INITIAL_DASHBOARD_KPI_STATE);

  useEffect(() => {
    if (!isAuthenticated) {
      setKpiState(INITIAL_DASHBOARD_KPI_STATE);
      return;
    }
    let active = true;
    setKpiState({
      status: 'loading',
      metrics: null,
      source: null,
      asOf: null,
      scopeHub: scopedHubId,
      message: null,
    });
    void loadDashboardKpiState({
      hubId: scopedHubId,
      isCurrent: () => active,
    }).then((next) => {
      if (active && next) {
        setKpiState(next);
      }
    });
    return () => {
      active = false;
    };
  }, [isAuthenticated, roleId, scopedHubId]);

  const isKpiDenied = kpiState.status === 'denied';
  const isKpiFallback = shouldShowFallbackNumbers(kpiState);
  const serverKpi = kpiState.status === 'rpc' ? kpiState.metrics : null;
  const openReqsCount = serverKpi?.activeRequisitions ?? openReqs.length;
  const pendingD1Count = serverKpi?.pendingD1 ?? pendingD1.length;
  const totalPlacementsCount = serverKpi?.totalPlacements ?? visiblePlacements.length;
  const kpiAsOfLabel = kpiState.asOf
    ? new Date(kpiState.asOf).toLocaleString('vi-VN')
    : '—';
  const fallbackSuffix = isKpiFallback ? ` (${FALLBACK_LABEL_VI})` : '';

  const canSeeCustomers = canAccessRoute('/crm/customers', roleId);
  const canSeeJds = canAccessRoute('/crm/jds', roleId);
  const canSeeIntake = canAccessRoute('/ats/intake', roleId);
  const canSeeD1 = canAccessRoute('/ats/d1', roleId);
  const canSeeDisputes = canAccessRoute('/vms/disputes', roleId);
  const canSeeK03 = canAccessRoute('/employment/k03', roleId);
  const canSeeCharges = canAccessRoute('/commercial/charges', roleId);
  const canSeePeriodLock = canAccessRoute('/commercial/period-lock', roleId);
  const canSeeIntegrations = canAccessRoute('/admin/integrations', roleId);
  const canReadOutbox = canRoleReadTable('event_outbox', roleId);

  const actionQueue = [
    ...(canSeeD1
      ? pendingD1.map((p) => ({
          id: p.proposalId,
          type: 'Xác nhận đi làm D1',
          title: `${getPersonName(p.personId)} nhận việc tại ${getCustomerShortName(p.customerId)}`,
          status: p.proposalStatus,
          to: `/ats/d1?proposalId=${encodeURIComponent(p.proposalId)}`,
          cta: 'Kiểm tra',
        }))
      : []),
    ...(canSeeJds
      ? pendingJds.map((j) => ({
          id: j.jdVersionId,
          type: 'Duyệt tin tuyển dụng',
          title: j.titleVi,
          status: j.lifecycleStatus,
          to: `/crm/jds?jdVersionId=${encodeURIComponent(j.jdVersionId)}`,
          cta: 'Xem & duyệt',
        }))
      : []),
    ...(canSeeDisputes
      ? openDisputes.map((d) => ({
          id: d.disputeId,
          type: 'Tranh chấp nguồn VMS',
          title: `Kiểm tra nguồn giới thiệu của ${getPersonName(d.personId)}`,
          status: d.disputeStatus,
          to: `/vms/disputes?disputeId=${encodeURIComponent(d.disputeId)}`,
          cta: 'Xem xét',
        }))
      : []),
    ...(canSeeCharges
      ? pendingCharges.map((c) => ({
          id: c.chargeId,
          type: c.chargeStatus === 'ON_HOLD' ? 'Khoản phí tạm giữ' : 'Khoản phí chờ xử lý',
          title: `${c.counterpartyName} · ${c.amount.toLocaleString('vi-VN')} đ (${c.milestone})`,
          status: c.chargeStatus,
          to: `/commercial/charges?chargeId=${encodeURIComponent(c.chargeId)}`,
          cta: 'Đối soát phí',
        }))
      : []),
    ...openExceptions
      .filter((e) =>
        e.source === 'K03_RECONCILIATION' ? canSeeK03 : canSeeIntegrations
      )
      .map((e) => {
        const personMatch = e.message.match(/\bUV-0?(\d+)\b/i);
        const matchedPerson = personMatch
          ? persons.find((p) => p.personId === `PER-${personMatch[1].padStart(2, '0')}`)
          : undefined;
        const readableMsg = matchedPerson
          ? cleanExceptionMessage(e.message.replace(/\bUV-0?\d+\b/gi, matchedPerson.fullName))
          : cleanExceptionMessage(e.message);

        const routeBase = e.source === 'K03_RECONCILIATION' ? '/employment/k03' : '/admin/integrations';
        const queryParam = e.source === 'K03_RECONCILIATION' ? `checkpointId=${encodeURIComponent(e.objectId)}` : `exceptionId=${encodeURIComponent(e.exceptionId)}`;

        return {
          id: e.exceptionId,
          type:
            e.source === 'K03_RECONCILIATION'
              ? 'Xác minh đi làm 30 ngày'
              : 'Hàng chờ ngoại lệ',
          title: readableMsg,
          status: 'PENDING_VERIFICATION',
          to: `${routeBase}?${queryParam}`,
          cta: 'Xử lý',
        };
      }),
  ];

  // Chỉ tạo các thẻ KPI thuộc quyền đọc thật sự của vai trò đang đăng nhập (tránh hiện số 0 giả)
  const kpiCards: React.ReactNode[] = [];

  if (canSeeCustomers) {
    kpiCards.push(
      <Link
        key="customers"
        to="/crm/customers"
        className="block rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1D5CE5]"
      >
        <KpiCard
          label="Khách hàng & Đơn tuyển mở"
          value={`${visibleCustomers.length} / ${openReqsCount}`}
          unit="KH / đơn"
          variant="hero"
          icon={<Building2 className="w-4 h-4" />}
          sublabel={`Trong phạm vi Hub được cấp${fallbackSuffix}`}
        />
      </Link>
    );
  } else if (canSeeJds) {
    kpiCards.push(
      <Link
        key="jds"
        to="/crm/jds"
        className="block rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1D5CE5]"
      >
        <KpiCard
          label="Đơn tuyển mở & JD chờ duyệt"
          value={`${openReqsCount} / ${pendingJds.length}`}
          unit="đơn / JD"
          variant="hero"
          icon={<Building2 className="w-4 h-4" />}
          sublabel={`Tin tuyển dụng trong phạm vi phụ trách${fallbackSuffix}`}
        />
      </Link>
    );
  }

  if (canSeeD1 && canSeeDisputes) {
    kpiCards.push(
      <Link
        key="d1-disputes"
        to="/ats/d1"
        className="block rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1D5CE5]"
      >
        <KpiCard
          label="Chờ duyệt D1 & Tranh chấp"
          value={`${pendingD1Count} / ${openDisputes.length}`}
          unit="D1 / DSP"
          variant={pendingD1Count + openDisputes.length > 0 ? 'warning' : 'neutral'}
          icon={<AlertCircle className="w-4 h-4" />}
          sublabel={`Đề nghị D1 & Tranh chấp VMS đang mở${fallbackSuffix}`}
        />
      </Link>
    );
  } else if (canSeeD1) {
    kpiCards.push(
      <Link
        key="d1-only"
        to="/ats/d1"
        className="block rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1D5CE5]"
      >
        <KpiCard
          label="Đề nghị đi làm D1 chờ duyệt"
          value={pendingD1Count}
          unit="hồ sơ"
          variant={pendingD1Count > 0 ? 'warning' : 'neutral'}
          icon={<AlertCircle className="w-4 h-4" />}
          sublabel={`Kiểm tra chéo xác nhận ngày đầu đi làm${fallbackSuffix}`}
        />
      </Link>
    );
  } else if (canSeeDisputes) {
    kpiCards.push(
      <Link
        key="disputes-only"
        to="/vms/disputes"
        className="block rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1D5CE5]"
      >
        <KpiCard
          label="Tranh chấp nguồn đang mở"
          value={openDisputes.length}
          unit="hồ sơ"
          variant={openDisputes.length > 0 ? 'warning' : 'neutral'}
          icon={<AlertCircle className="w-4 h-4" />}
          sublabel={`Đối soát quyền hưởng phí đối tác cung ứng${fallbackSuffix}`}
        />
      </Link>
    );
  }

  if (canSeeK03) {
    kpiCards.push(
      <Link
        key="k03"
        to="/employment/k03"
        className="block rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1D5CE5]"
      >
        <KpiCard
          label="Mốc K03A đủ tuổi D30"
          value={`${achievedD30}/${matureD30.length}`}
          unit="đạt"
          variant="neutral"
          icon={<CheckCircle2 className="w-4 h-4" />}
          sublabel={`${totalPlacementsCount} lượt nhận việc đang theo dõi${fallbackSuffix}`}
        />
      </Link>
    );
  }

  if (canSeeCharges) {
    kpiCards.push(
      <Link
        key="charges"
        to="/commercial/charges"
        className="block rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1D5CE5]"
      >
        <KpiCard
          label={
            roleId === 'ACT-06'
              ? 'Phí đối tác chờ xử lý'
              : 'Khoản phí chờ xử lý'
          }
          value={pendingCharges.length}
          unit="khoản"
          variant={pendingCharges.length > 0 ? 'warning' : 'neutral'}
          icon={<Receipt className="w-4 h-4" />}
          sublabel={`Nháp, Tạm giữ & Chờ kiểm tra chứng từ${fallbackSuffix}`}
        />
      </Link>
    );
  }

  const signalCards: React.ReactNode[] = [];

  if (canSeeIntegrations || canSeeK03) {
    const relevantExceptions = openExceptions.filter((e) =>
      e.source === 'K03_RECONCILIATION' ? canSeeK03 : canSeeIntegrations
    );
    signalCards.push(
      <Link
        key="exceptions"
        to={canSeeIntegrations ? '/admin/integrations' : '/employment/k03'}
        className="block rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1D5CE5]"
      >
        <KpiCard
          label="Hàng chờ ngoại lệ mở"
          value={relevantExceptions.length}
          unit="mục"
          variant={relevantExceptions.length > 0 ? 'danger' : 'neutral'}
          icon={<AlertTriangle className="w-4 h-4" />}
          sublabel={
            canSeeIntegrations
              ? 'Workspace, Batch INT-03, K03 & Event Conflict'
              : 'Ngoại lệ đối soát đi làm 30 ngày'
          }
        />
      </Link>
    );
  }

  if (canSeeIntegrations && canReadOutbox) {
    signalCards.push(
      <Link
        key="outbox"
        to="/admin/integrations"
        className="block rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1D5CE5]"
      >
        <KpiCard
          label="Sự kiện Outbox (INT-01/04)"
          value={eventOutbox.length}
          unit="sự kiện"
          variant="neutral"
          icon={<Briefcase className="w-4 h-4" />}
          sublabel="Sự kiện đồng bộ trong phạm vi quyền"
        />
      </Link>
    );
  }

  const slaCardContent = (
    <KpiCard
      label="Thông báo cảnh báo SLA"
      value={notifications.length}
      unit="thông báo"
      variant={notifications.some((n) => n.isEscalation) ? 'warning' : 'neutral'}
      icon={<Bell className="w-4 h-4" />}
      sublabel="Cảnh báo quá hạn tự động (không chứa PII)"
    />
  );

  signalCards.push(
    <Link
      key="sla"
      to="/notifications"
      className="block rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1D5CE5]"
    >
      {slaCardContent}
    </Link>
  );

  const visibleHubs = hubs.filter((h) => isHubVisible(h.hubId));
  const myWorkTasks: MyWorkTask[] = actionQueue.map((item) => ({
    id: item.id,
    title: `${item.type}: ${item.title}`,
    route: item.to,
    priority:
      item.status === 'ON_HOLD' || item.status === 'PENDING_VERIFICATION'
        ? 'HIGH'
        : 'MEDIUM',
    dueDate: null,
    completed: false,
  }));
  const slaItems: SlaHubItem[] = [
    ...pendingD1.map((p) => ({
      id: `d1-${p.proposalId}`,
      hubCode: p.hubId,
      dueDate: null,
      completed: false,
    })),
    ...openDisputes.map((d) => ({
      id: `dsp-${d.disputeId}`,
      hubCode: d.hubId,
      dueDate: null,
      completed: false,
    })),
    ...matureD30.map((c) => ({
      id: `d30-${c.checkpointId}`,
      hubCode: c.hubId,
      dueDate: null,
      completed: c.k03aStatus === 'ACHIEVED',
    })),
  ];
  const scopeLabel = currentRole.hubScope.includes('ALL')
    ? 'Toàn hệ thống'
    : currentRole.hubScope.join(', ');

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tổng quan vận hành"
        subtitle={`${cleanRoleName} · Phạm vi Hub: ${scopeLabel}`}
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
            {!currentRole.readOnly && canSeeIntake && (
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

      {/* KPI Source Notice / Fail-Closed Permission Guard */}
      {isKpiDenied && (
        <Callout
          tone="danger"
          title="Không đủ quyền xem chỉ số KPI vận hành (Fail-Closed)"
        >
          {kpiState.message} Hệ thống không hiển thị số liệu tạm tính khi bị từ chối quyền.
          {' '}
          <span className="tabular-nums text-xs opacity-80">(Kiểm tra lúc {kpiAsOfLabel})</span>
        </Callout>
      )}
      {isKpiFallback && (
        <Callout
          tone="warning"
          title={`Không thể tải KPI từ máy chủ — ${FALLBACK_LABEL_VI}`}
        >
          {kpiState.message} Các thẻ chỉ số bên dưới đang dùng số đếm từ bộ nhớ phiên ({FALLBACK_LABEL_VI}).
          {' '}
          <span className="tabular-nums text-xs opacity-80">(Cập nhật lúc {kpiAsOfLabel})</span>
        </Callout>
      )}
      {kpiState.status === 'rpc' && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-xs text-[#475569]">
          <span className="inline-flex items-center gap-2 font-medium">
            <StatusPill label="Nguồn: Máy chủ (RPC)" tone="success" />
            <span>Phạm vi: {kpiState.scopeHub}</span>
          </span>
          <span className="tabular-nums">Cập nhật lúc {kpiAsOfLabel}</span>
        </div>
      )}

      {/* Row 1: Role-Filtered Operational KPIs */}
      {!isKpiDenied && kpiCards.length > 0 && (
        <div
          className={`grid grid-cols-1 sm:grid-cols-2 ${
            kpiCards.length >= 4
              ? 'lg:grid-cols-4'
              : kpiCards.length === 3
              ? 'lg:grid-cols-3'
              : ''
          } gap-4`}
        >
          {kpiCards}
        </div>
      )}

      {/* Row 2: Role-Filtered Governance & Integration Signals */}
      {!isKpiDenied && signalCards.length > 0 && (
        <div
          className={`grid grid-cols-1 ${
            signalCards.length >= 3
              ? 'sm:grid-cols-3'
              : signalCards.length === 2
              ? 'sm:grid-cols-2'
              : ''
          } gap-4`}
        >
          {signalCards}
        </div>
      )}

      {/* Main Action Queue (Hero) + Regional Progress */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-8">
          <CardHeader
            title="Việc cần xử lý ngay"
            subtitle="Ưu tiên xử lý các hồ sơ, đề nghị D1, tranh chấp, khoản phí và ngoại lệ đang chờ"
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
                Tuyệt vời! Hiện không có việc nào đang chờ xử lý trong phạm vi Hub của bạn.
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
              right={<Users className="w-4 h-4 text-[#1D5CE5]" />}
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
          {canSeePeriodLock && (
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
          )}
        </Card>
      </div>

      {/* P1 Task Center & P2 SLA Dashboard */}
      <MyWorkPanel
        tasks={myWorkTasks}
        onNavigate={(route) => navigate(route)}
      />
      <SlaDashboardPanel items={slaItems} />
    </div>
  );
};
