import React, { useState, useEffect, useMemo } from 'react';
import { NavLink, Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Building2,
  FileText,
  BookOpen,
  Globe,
  UserPlus,
  GitBranch,
  ClipboardCheck,
  Handshake,
  Scale,
  BadgeCheck,
  Award,
  CalendarClock,
  CheckSquare,
  LifeBuoy,
  FileSpreadsheet,
  Receipt,
  PieChart,
  Lock,
  ShieldCheck,
  EyeOff,
  RefreshCw,
  ScrollText,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  ShieldAlert,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  LogOut,
  Loader2,
  AlertTriangle,
  HelpCircle,
  Compass,
  User,
} from 'lucide-react';
import { useNevantaStore } from '../../store/useNevantaStore';
import { isUatSwitcherEnabled } from '../../lib/supabase';
import { canAccessRoute } from '../../lib/rbac';
import { StatusPill } from '../ui/StatusPill';
import { NavigationGuideModal } from './NavigationGuideModal';
import { SpotlightTour, type SpotlightStep } from './SpotlightTour';
import { NotificationBell } from '../notifications/NotificationBell';
import { GlobalSearchBar } from '../ui/GlobalSearchBar';
import { RealtimeNotificationToast } from '../notifications/RealtimeNotificationToast';

type BadgeKey = 'pendingD1' | 'pendingJds' | 'pendingK03' | 'pendingDisputes';

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  badgeKey?: BadgeKey;
}

interface NavGroup {
  id: string;
  label?: string;
  collapsible?: boolean;
  defaultCollapsedOnLargeMenu?: boolean;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    id: 'overview',
    items: [
      { to: '/ops', label: 'Tổng quan hôm nay', icon: <LayoutDashboard className="w-4 h-4" /> },
    ],
  },
  {
    id: 'sourcing',
    label: 'Đơn tuyển & Nguồn',
    collapsible: true,
    items: [
      { to: '/crm/customers', label: 'Nhà máy & Đơn tuyển', icon: <Building2 className="w-4 h-4" /> },
      {
        to: '/crm/jds',
        label: 'Tin tuyển dụng (JD)',
        icon: <FileText className="w-4 h-4" />,
        badgeKey: 'pendingJds',
      },
      { to: '/web-publications', label: 'Đăng tin lên Website', icon: <Globe className="w-4 h-4" /> },
      { to: '/vms/partners', label: 'Đối tác cung ứng', icon: <Handshake className="w-4 h-4" /> },
      {
        to: '/vms/disputes',
        label: 'Xử lý trùng nguồn',
        icon: <Scale className="w-4 h-4" />,
        badgeKey: 'pendingDisputes',
      },
    ],
  },
  {
    id: 'recruiting',
    label: 'Tuyển dụng & Đánh giá',
    collapsible: true,
    items: [
      { to: '/ats/intake', label: 'Tiếp nhận ứng viên', icon: <UserPlus className="w-4 h-4" /> },
      { to: '/job-fit', label: 'Đánh giá độ phù hợp', icon: <Award className="w-4 h-4" /> },
      { to: '/ats/pipeline', label: 'Theo dõi phỏng vấn', icon: <GitBranch className="w-4 h-4" /> },
      { to: '/passport', label: 'Hồ sơ & Giấy tờ', icon: <BadgeCheck className="w-4 h-4" /> },
    ],
  },
  {
    id: 'employment',
    label: 'Đi làm & Theo dõi',
    collapsible: true,
    items: [
      {
        to: '/ats/d1',
        label: 'Xác nhận đi làm',
        icon: <ClipboardCheck className="w-4 h-4" />,
        badgeKey: 'pendingD1',
      },
      { to: '/employment/dx', label: 'Lịch theo dõi sau tuyển', icon: <CalendarClock className="w-4 h-4" /> },
      {
        to: '/employment/k03',
        label: 'Kiểm tra đi làm 30 ngày',
        icon: <CheckSquare className="w-4 h-4" />,
        badgeKey: 'pendingK03',
      },
      { to: '/employment/support', label: 'Hỗ trợ người lao động', icon: <LifeBuoy className="w-4 h-4" /> },
    ],
  },
  {
    id: 'commercial',
    label: 'Tài chính & Chốt kỳ',
    collapsible: true,
    defaultCollapsedOnLargeMenu: true,
    items: [
      { to: '/commercial/contracts', label: 'Hợp đồng & Bảng phí', icon: <FileSpreadsheet className="w-4 h-4" /> },
      { to: '/commercial/charges', label: 'Thu phí & Thanh toán', icon: <Receipt className="w-4 h-4" /> },
      { to: '/commercial/costs', label: 'Chi phí vận hành', icon: <PieChart className="w-4 h-4" /> },
      { to: '/commercial/period-lock', label: 'Chốt sổ cuối kỳ', icon: <Lock className="w-4 h-4" /> },
    ],
  },
  {
    id: 'system',
    label: 'Hệ thống & Cấu hình',
    collapsible: true,
    defaultCollapsedOnLargeMenu: true,
    items: [
      { to: '/crm/catalogs', label: 'Danh mục & Chỉ tiêu', icon: <BookOpen className="w-4 h-4" /> },
      { to: '/admin/rbac', label: 'Phân quyền nhân sự', icon: <ShieldCheck className="w-4 h-4" /> },
      { to: '/admin/pii', label: 'Bảo mật hồ sơ cá nhân', icon: <EyeOff className="w-4 h-4" /> },
      { to: '/admin/integrations', label: 'Đồng bộ dữ liệu', icon: <RefreshCw className="w-4 h-4" /> },
      { to: '/admin/audit', label: 'Lịch sử thao tác', icon: <ScrollText className="w-4 h-4" /> },
    ],
  },
];

const MOBILE_QUICK_ITEMS: NavItem[] = [
  { to: '/ops', label: 'Tổng quan', icon: <LayoutDashboard className="w-4 h-4" /> },
  { to: '/ats/intake', label: 'Ứng viên', icon: <UserPlus className="w-4 h-4" /> },
  { to: '/ats/pipeline', label: 'Phỏng vấn', icon: <GitBranch className="w-4 h-4" /> },
  { to: '/ats/d1', label: 'Nhận việc', icon: <ClipboardCheck className="w-4 h-4" /> },
  { to: '/employment/k03', label: 'Đi làm 30d', icon: <CheckSquare className="w-4 h-4" /> },
  { to: '/crm/customers', label: 'Đơn tuyển', icon: <Building2 className="w-4 h-4" /> },
  { to: '/vms/partners', label: 'Đối tác', icon: <Handshake className="w-4 h-4" /> },
  { to: '/web-publications', label: 'Đăng tin', icon: <Globe className="w-4 h-4" /> },
  { to: '/commercial/charges', label: 'Thu phí', icon: <Receipt className="w-4 h-4" /> },
  { to: '/commercial/period-lock', label: 'Chốt sổ', icon: <Lock className="w-4 h-4" /> },
  { to: '/admin/rbac', label: 'Phân quyền', icon: <ShieldCheck className="w-4 h-4" /> },
];

const NAV_STORAGE_PREFIX = 'nevanta.sidebar.openGroups.v1';
const NAV_GUIDE_STORAGE_PREFIX = 'nevanta.navGuide.seen.v1';

function findGroupIdByPath(pathname: string): string | undefined {
  return NAV_GROUPS.find((g) => g.items.some((i) => i.to === pathname))?.id;
}

function loadStoredGroupPrefs(storageKey: string): Record<string, boolean> | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return parsed as Record<string, boolean>;
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

function saveStoredGroupPrefs(storageKey: string, prefs: Record<string, boolean>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota / privacy errors
  }
}

const ROUTE_BREADCRUMBS: Record<string, [string, string]> = {
  '/ops': ['Tổng quan', 'Tổng quan hôm nay'],
  '/notifications': ['Tổng quan', 'Trung tâm Thông báo'],
  '/profile': ['Tài khoản', 'Hồ sơ cá nhân'],
  '/crm/customers': ['Đơn tuyển & Nguồn', 'Nhà máy & Đơn tuyển'],
  '/crm/jds': ['Đơn tuyển & Nguồn', 'Tin tuyển dụng (JD)'],
  '/web-publications': ['Đơn tuyển & Nguồn', 'Đăng tin lên Website'],
  '/vms/partners': ['Đơn tuyển & Nguồn', 'Đối tác cung ứng'],
  '/vms/disputes': ['Đơn tuyển & Nguồn', 'Xử lý trùng nguồn'],
  '/ats/intake': ['Tuyển dụng & Đánh giá', 'Tiếp nhận ứng viên'],
  '/job-fit': ['Tuyển dụng & Đánh giá', 'Đánh giá độ phù hợp'],
  '/ats/pipeline': ['Tuyển dụng & Đánh giá', 'Theo dõi phỏng vấn'],
  '/passport': ['Tuyển dụng & Đánh giá', 'Hồ sơ & Giấy tờ'],
  '/ats/d1': ['Đi làm & Theo dõi', 'Xác nhận đi làm'],
  '/employment/dx': ['Đi làm & Theo dõi', 'Lịch theo dõi sau tuyển'],
  '/employment/k03': ['Đi làm & Theo dõi', 'Kiểm tra đi làm 30 ngày'],
  '/employment/support': ['Đi làm & Theo dõi', 'Hỗ trợ người lao động'],
  '/commercial/contracts': ['Tài chính & Chốt kỳ', 'Hợp đồng & Bảng phí'],
  '/commercial/charges': ['Tài chính & Chốt kỳ', 'Thu phí & Thanh toán'],
  '/commercial/costs': ['Tài chính & Chốt kỳ', 'Chi phí vận hành'],
  '/commercial/period-lock': ['Tài chính & Chốt kỳ', 'Chốt sổ cuối kỳ'],
  '/crm/catalogs': ['Hệ thống & Cấu hình', 'Danh mục & Chỉ tiêu'],
  '/admin/rbac': ['Hệ thống & Cấu hình', 'Phân quyền nhân sự'],
  '/admin/pii': ['Hệ thống & Cấu hình', 'Bảo mật hồ sơ cá nhân'],
  '/admin/integrations': ['Hệ thống & Cấu hình', 'Đồng bộ dữ liệu'],
  '/admin/audit': ['Hệ thống & Cấu hình', 'Lịch sử thao tác'],
};

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  const {
    currentRole,
    roles,
    hubs,
    setRole,
    signOut,
    act03Absent,
    setAct03Absent,
    dataLoading,
    loadError,
    refreshAll,
    isHubVisible,
    d1Proposals,
    jdVersions,
    exceptions,
    disputes,
    accessPolicies,
  } = useNevantaStore();
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);
  const [switchingRole, setSwitchingRole] = useState(false);
  const [roleError, setRoleError] = useState<string | null>(null);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [sidebarHovered, setSidebarHovered] = useState(false);
  const [navGuideOpen, setNavGuideOpen] = useState(false);
  const [spotlightOpen, setSpotlightOpen] = useState(false);

  const uatSwitcherVisible = isUatSwitcherEnabled();

  const userStorageKey = `${NAV_STORAGE_PREFIX}:${currentRole.userId || currentRole.roleId}`;
  const navGuideStorageKey = `${NAV_GUIDE_STORAGE_PREFIX}:${currentRole.userId || currentRole.roleId}`;
  const activeGroupId = useMemo(() => findGroupIdByPath(location.pathname), [location.pathname]);

  const hasSupportException = useMemo(
    () =>
      currentRole.roleId === 'ACT-04' &&
      accessPolicies.some(
        (ap) =>
          ap.userId === currentRole.userId &&
          ap.policyStatus === 'ACTIVE' &&
          ['support_cases', 'evidences', 'SUPPORT_ONLY'].includes(ap.resource) &&
          (!ap.expiresAt || new Date(ap.expiresAt).getTime() > Date.now())
      ),
    [accessPolicies, currentRole.roleId, currentRole.userId]
  );

  // Lọc nhóm & mục theo nguồn phân quyền chung canAccessRoute (kèm ngoại lệ SEC-07)
  const visibleGroups = useMemo(() => {
    return NAV_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter(
        (item) =>
          canAccessRoute(item.to, currentRole.roleId) ||
          (item.to === '/employment/support' && hasSupportException)
      ),
    })).filter((group) => group.items.length > 0);
  }, [currentRole.roleId, hasSupportException]);

  const totalVisibleItems = useMemo(
    () => visibleGroups.reduce((sum, g) => sum + g.items.length, 0),
    [visibleGroups]
  );

  // Khởi tạo & đồng bộ trạng thái đóng/mở nhóm riêng cho từng người dùng
  const [groupPrefsState, setGroupPrefsState] = useState<{
    key: string;
    prefs: Record<string, boolean>;
  }>(() => ({
    key: userStorageKey,
    prefs: loadStoredGroupPrefs(userStorageKey) ?? {},
  }));

  const groupPrefs = useMemo(() => {
    if (groupPrefsState.key === userStorageKey) {
      return groupPrefsState.prefs;
    }
    return loadStoredGroupPrefs(userStorageKey) ?? {};
  }, [groupPrefsState, userStorageKey]);

  // Đóng mobile drawer khi chuyển trang
  useEffect(() => {
    setMobileDrawerOpen(false);
  }, [location.pathname]);

  const spotlightSteps: SpotlightStep[] = useMemo(
    () => [
      {
        selector: '[data-tour="brand-logo"]',
        title: 'Logo NEVANTA',
        description:
          'Bấm vào logo ở góc trên bên trái bất kỳ lúc nào để quay về trang Tổng quan hôm nay (/ops).',
        placement: 'right',
      },
      {
        selector: '[data-tour="sidebar-nav"]',
        title: 'Danh sách chức năng theo vai trò',
        description:
          'Bấm vào tiêu đề từng nhóm để đóng/mở. Các số màu cam cho biết số hồ sơ hoặc việc đang chờ bạn xử lý.',
        placement: 'right',
      },
      {
        selector: '[data-tour="sidebar-collapse"]',
        title: 'Thu gọn / Mở rộng menu',
        description:
          'Khi thu gọn, chỉ cần di chuột vào các biểu tượng là menu tự sổ ra. Bấm chọn trang xong, menu sẽ tự thu vào.',
        placement: 'right',
      },
      {
        selector: '[data-tour="main-workspace"]',
        title: 'Khu vực làm việc chính',
        description:
          'Đây là nơi hiển thị bảng dữ liệu, biểu mẫu và chi tiết nghiệp vụ của trang bạn đang chọn. Hãy bấm vào từng dòng trong bảng để xem chi tiết bên phải.',
        placement: 'top',
      },
      {
        selector: '[data-tour="topbar-notifications"]',
        title: 'Chuông thông báo',
        description:
          'Xem cảnh báo SLA, nhắc mốc D7/D30/D60/D90 và các việc mới giao. Bấm vào từng mục để mở thẳng trang xử lý.',
        placement: 'left',
      },
      {
        selector: '[data-tour="topbar-role"]',
        title: 'Tài khoản & Vai trò',
        description:
          'Xem thông tin tài khoản, phạm vi khu vực đang phụ trách hoặc đăng xuất tại đây.',
        placement: 'left',
      },
      {
        selector: '[data-tour="sidebar-pages-guide"]',
        title: 'Nhiệm vụ từng trang',
        description:
          'Bấm vào đây để xem danh sách toàn bộ các trang bạn được phép truy cập và nhiệm vụ của từng trang.',
        placement: 'right',
      },
      {
        selector: '[data-tour="sidebar-guide"]',
        title: 'Chỉ dẫn thao tác',
        description:
          'Bất kỳ lúc nào muốn chạy lại hướng dẫn bo khung từng bước này, hãy bấm nút Chỉ dẫn thao tác.',
        placement: 'right',
      },
    ],
    []
  );

  // Hiển thị hướng dẫn lần đầu đăng nhập theo từng vai trò/người dùng
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const seen = window.localStorage.getItem(navGuideStorageKey);
      if (!seen) {
        setSpotlightOpen(true);
      }
    } catch {
      // Ignore storage errors
    }
  }, [navGuideStorageKey]);

  const handleCloseSpotlight = () => {
    setSpotlightOpen(false);
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(navGuideStorageKey, '1');
    } catch {
      // Ignore storage errors
    }
  };

  const handleCloseNavGuide = () => {
    setNavGuideOpen(false);
  };

  const isGroupOpen = (group: NavGroup): boolean => {
    if (!group.collapsible) return true;
    // Luôn mở nhóm đang chứa trang hiện tại
    if (group.id === activeGroupId) return true;
    if (typeof groupPrefs[group.id] === 'boolean') {
      return groupPrefs[group.id];
    }
    // Mặc định: vai trò nhiều mảng (> 10 mục) thì thu gọn sẵn Tài chính & Hệ thống cho gọn trên laptop nhỏ;
    // vai trò chuyên trách ít mục (<= 10 mục) thì mở sẵn toàn bộ.
    if (totalVisibleItems > 10 && group.defaultCollapsedOnLargeMenu) {
      return false;
    }
    return true;
  };

  const handleToggleGroup = (group: NavGroup) => {
    if (group.id === activeGroupId) return;
    const nextOpen = !isGroupOpen(group);
    const nextPrefs = { ...groupPrefs, [group.id]: nextOpen };
    setGroupPrefsState({ key: userStorageKey, prefs: nextPrefs });
    saveStoredGroupPrefs(userStorageKey, nextPrefs);
  };

  const badgeCounts = useMemo(
    () => ({
      pendingD1: d1Proposals.filter(
        (p) => isHubVisible(p.hubId) && p.proposalStatus === 'PENDING_CHECK'
      ).length,
      pendingJds: jdVersions.filter((j) => j.lifecycleStatus === 'PENDING_CONFIRMATION').length,
      pendingK03: exceptions.filter(
        (e) => isHubVisible(e.hubId) && e.status === 'OPEN' && e.source === 'K03_RECONCILIATION'
      ).length,
      pendingDisputes: disputes.filter(
        (d) => isHubVisible(d.hubId) && d.disputeStatus !== 'DECIDED'
      ).length,
    }),
    [d1Proposals, jdVersions, exceptions, disputes, isHubVisible]
  );

  const crumb = ROUTE_BREADCRUMBS[location.pathname] ?? ['Vận hành', 'NEVANTA'];
  const initials = currentRole.userName
    .split(' ')
    .filter(Boolean)
    .slice(-2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  const scopeLabel = useMemo(() => {
    if (currentRole.hubScope.includes('ALL')) {
      return 'Khu vực: Toàn hệ thống';
    }
    if (currentRole.hubScope.length === 0) {
      return 'Khu vực: Chưa cấp phạm vi';
    }
    const hubNames = currentRole.hubScope.map((id) => {
      const hub = hubs.find((h) => h.hubId === id);
      return hub ? hub.name.replace(/^Hub\s+/i, '') : id;
    });
    return `Khu vực: ${hubNames.join(', ')}`;
  }, [currentRole.hubScope, hubs]);

  const cleanRoleTitle = currentRole.roleNameVi.replace(/\s*\(ACT-\d+\)/gi, '').trim();

  const mobileQuickItems = useMemo(
    () =>
      MOBILE_QUICK_ITEMS.filter((item) => canAccessRoute(item.to, currentRole.roleId)).slice(0, 4),
    [currentRole.roleId]
  );

  const handleSwitchRole = async (profileId: string) => {
    setRoleError(null);
    setSwitchingRole(true);
    try {
      const res = await setRole(profileId);
      if (!res.ok) {
        setRoleError(res.message);
      } else {
        setRoleMenuOpen(false);
      }
    } finally {
      setSwitchingRole(false);
    }
  };

  const handleToggleAct03Absent = async (checked: boolean) => {
    setRoleError(null);
    const res = await setAct03Absent(checked);
    if (!res.ok) {
      setRoleError(res.message);
    }
  };

  const renderSidebarContent = (isDrawer: boolean) => {
    const compact = !isDrawer && sidebarCollapsed && !sidebarHovered;
    return (
      <>
        {/* Brand Header 56px */}
        <div
          className={`h-14 flex items-center border-b border-[#1E3159] shrink-0 ${
            compact ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          <Link
            to="/ops"
            data-tour={!isDrawer ? 'brand-logo' : undefined}
            onClick={() => {
              if (sidebarCollapsed) setSidebarHovered(false);
              if (isDrawer) setMobileDrawerOpen(false);
            }}
            title="Về trang Tổng quan hôm nay"
            className="flex items-center gap-2.5 min-w-0 rounded-lg hover:opacity-90 transition-opacity cursor-pointer"
          >
            <div className="w-8 h-8 rounded-lg bg-[#17284E] flex items-center justify-center shrink-0">
              <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
                <circle cx="8" cy="8" r="3.5" fill="#60A5FA" />
                <circle cx="16" cy="8" r="3.5" fill="#3B82F6" />
                <circle cx="8" cy="16" r="3.5" fill="#2563EB" />
                <circle cx="16" cy="16" r="3.5" fill="#93C5FD" />
              </svg>
            </div>
            {!compact && (
              <div className="min-w-0">
                <p className="text-sm font-bold text-white tracking-tight leading-4 truncate">
                  NEVANTA
                </p>
                <p className="text-[11px] text-[#7C8FB0] font-medium mt-0.5 truncate">
                  Vận hành nhân sự
                </p>
              </div>
            )}
          </Link>
          {isDrawer && (
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(false)}
              aria-label="Đóng thanh điều hướng"
              className="w-10 h-10 rounded-lg flex items-center justify-center text-[#CBD5E1] hover:bg-[#17284E] hover:text-white transition-colors duration-200 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Unified End-to-End Flow Navigation */}
        <nav
          aria-label="Điều hướng chính"
          data-tour={!isDrawer ? 'sidebar-nav' : undefined}
          className="flex-1 overflow-y-auto px-2.5 py-2.5 space-y-2"
        >
          {visibleGroups.map((group, groupIndex) => {
            const isCollapsible = Boolean(group.collapsible) && !compact;
            const isActiveGroup = group.id === activeGroupId;
            const isOpen = compact ? true : isGroupOpen(group);
            const groupBadgeTotal = group.items.reduce(
              (sum, item) => sum + (item.badgeKey ? badgeCounts[item.badgeKey] : 0),
              0
            );

            return (
              <div
                key={group.id}
                className={
                  groupIndex > 0
                    ? compact
                      ? 'pt-2 border-t border-[#1E3159]/80'
                      : 'pt-1.5 border-t border-[#1E3159]/60'
                    : undefined
                }
              >
                {!compact && group.label && (
                  isCollapsible ? (
                    <button
                      type="button"
                      onClick={() => handleToggleGroup(group)}
                      aria-expanded={isOpen}
                      title={
                        isActiveGroup
                          ? 'Nhóm đang chứa trang hiện tại'
                          : isOpen
                          ? `Thu gọn nhóm ${group.label}`
                          : `Mở nhóm ${group.label}`
                      }
                      className={`w-full px-2.5 py-1.5 rounded-lg flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.05em] transition-colors duration-200 ${
                        isActiveGroup
                          ? 'text-[#E2E8F0] cursor-default'
                          : 'text-[#8FA3C4] hover:text-white hover:bg-[#17284E] cursor-pointer'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5 min-w-0">
                        {isOpen ? (
                          <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-80" />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-80" />
                        )}
                        <span className="truncate">{group.label}</span>
                      </span>

                      {!isOpen && groupBadgeTotal > 0 ? (
                        <span
                          aria-label={`${groupBadgeTotal} việc cần xử lý trong nhóm ${group.label}`}
                          className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#F59E0B] text-[#0F172A] text-[11px] font-bold inline-flex items-center justify-center tabular-nums shrink-0"
                        >
                          {groupBadgeTotal}
                        </span>
                      ) : !isOpen ? (
                        <span className="text-[11px] font-medium text-[#64748B] tabular-nums shrink-0">
                          {group.items.length}
                        </span>
                      ) : null}
                    </button>
                  ) : (
                    <p className="px-2.5 mb-1 text-[11px] font-bold uppercase tracking-[0.05em] text-[#7C8FB0]">
                      {group.label}
                    </p>
                  )
                )}

                {isOpen && (
                  <div className={`space-y-0.5 ${isCollapsible && group.label ? 'mt-0.5' : ''}`}>
                    {group.items.map((item) => {
                      const count = item.badgeKey ? badgeCounts[item.badgeKey] : 0;
                      return (
                        <NavLink
                          key={item.to}
                          to={item.to}
                          onClick={() => {
                            if (sidebarCollapsed) setSidebarHovered(false);
                          }}
                          title={compact ? item.label : undefined}
                          className={({ isActive }) =>
                            `min-h-[40px] lg:min-h-[36px] rounded-lg flex items-center text-[13px] font-medium transition-colors duration-200 cursor-pointer ${
                              compact ? 'justify-center px-2 relative' : 'gap-2.5 px-2.5'
                            } ${
                              isActive
                                ? 'bg-gradient-to-r from-[#1D5CE5] to-[#2563EB] text-white shadow-sm'
                                : 'text-[#CBD5E1] hover:bg-[#17284E] hover:text-white'
                            }`
                          }
                        >
                          <span className="shrink-0 opacity-90">{item.icon}</span>
                          {!compact && <span className="flex-1 truncate">{item.label}</span>}
                          {!compact && count > 0 && (
                            <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#F59E0B] text-[#0F172A] text-[11px] font-bold inline-flex items-center justify-center tabular-nums shrink-0">
                              {count}
                            </span>
                          )}
                          {compact && count > 0 && (
                            <span
                              aria-label={`${count} việc cần xử lý`}
                              className="w-2 h-2 rounded-full bg-[#F59E0B] absolute top-1.5 right-1.5"
                            />
                          )}
                        </NavLink>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Footer Utilities */}
        <div className="p-2.5 border-t border-[#1E3159] space-y-1 shrink-0">
          <Link
            to="/careers"
            title={compact ? 'Trang tuyển dụng công khai' : undefined}
            className={`min-h-[40px] lg:min-h-[36px] rounded-lg flex items-center text-xs font-medium text-[#CBD5E1] hover:bg-[#17284E] hover:text-white transition-colors duration-200 cursor-pointer ${
              compact ? 'justify-center px-2' : 'justify-between px-2.5'
            }`}
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <Globe className="w-4 h-4 text-[#60A5FA] shrink-0" />
              {!compact && <span className="truncate">Trang tuyển dụng</span>}
            </span>
            {!compact && <ExternalLink className="w-3.5 h-3.5 text-[#7C8FB0] shrink-0" />}
          </Link>

          <button
            type="button"
            data-tour={!isDrawer ? 'sidebar-pages-guide' : undefined}
            onClick={() => {
              if (sidebarCollapsed) setSidebarHovered(false);
              if (isDrawer) setMobileDrawerOpen(false);
              setNavGuideOpen(true);
            }}
            title={compact ? 'Nhiệm vụ từng trang' : undefined}
            className={`w-full min-h-[40px] lg:min-h-[36px] rounded-lg flex items-center text-xs font-medium text-[#CBD5E1] hover:bg-[#17284E] hover:text-white transition-colors duration-200 cursor-pointer ${
              compact ? 'justify-center px-2' : 'gap-2 px-2.5'
            }`}
          >
            <HelpCircle className="w-4 h-4 text-[#60A5FA] shrink-0" />
            {!compact && <span className="truncate">Nhiệm vụ từng trang</span>}
          </button>

          <button
            type="button"
            data-tour={!isDrawer ? 'sidebar-guide' : undefined}
            onClick={() => {
              if (sidebarCollapsed) setSidebarHovered(false);
              if (isDrawer) {
                setMobileDrawerOpen(false);
                setNavGuideOpen(true);
              } else {
                setSpotlightOpen(true);
              }
            }}
            title={compact ? 'Chỉ dẫn thao tác' : undefined}
            className={`w-full min-h-[40px] lg:min-h-[36px] rounded-lg flex items-center text-xs font-medium text-[#CBD5E1] hover:bg-[#17284E] hover:text-white transition-colors duration-200 cursor-pointer ${
              compact ? 'justify-center px-2' : 'gap-2 px-2.5'
            }`}
          >
            <Compass className="w-4 h-4 text-[#60A5FA] shrink-0" />
            {!compact && <span className="truncate">Chỉ dẫn thao tác</span>}
          </button>

          {!isDrawer && (
            <button
              type="button"
              data-tour="sidebar-collapse"
              onClick={() => {
                setSidebarHovered(false);
                setSidebarCollapsed((c) => !c);
              }}
              className={`w-full h-9 rounded-lg flex items-center text-xs font-medium text-[#7C8FB0] hover:bg-[#17284E] hover:text-white transition-colors duration-200 cursor-pointer ${
                compact ? 'justify-center px-2' : 'gap-2 px-2.5'
              }`}
              title={compact ? 'Mở rộng thanh điều hướng' : 'Thu gọn thanh điều hướng'}
            >
              {compact ? (
                <PanelLeftOpen className="w-4 h-4 shrink-0" />
              ) : (
                <>
                  <PanelLeftClose className="w-4 h-4 shrink-0" />
                  <span className="truncate">Thu gọn menu</span>
                </>
              )}
            </button>
          )}
        </div>
      </>
    );
  };

  return (
    <div className="min-h-screen flex bg-[#F4F7FB] overflow-x-hidden">
      {/* Desktop (256px) & Laptop (224px / collapsible 72px, hover-to-expand overlay) Fixed Sidebar */}
      <aside
        onMouseEnter={() => {
          if (sidebarCollapsed) setSidebarHovered(true);
        }}
        onMouseLeave={() => setSidebarHovered(false)}
        className={`hidden lg:flex flex-col fixed inset-y-0 left-0 z-30 bg-[#0F1D3D] text-[#CBD5E1] transition-[width] duration-200 ${
          sidebarCollapsed && !sidebarHovered
            ? 'lg:w-[72px]'
            : sidebarCollapsed && sidebarHovered
            ? 'lg:w-[224px] xl:w-[256px] shadow-xl'
            : 'lg:w-[224px] xl:w-[256px]'
        }`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Tablet & Mobile Slide-Over Drawer Sidebar */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#0F172A]/50 transition-opacity"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <aside className="relative w-[272px] max-w-[85vw] h-full bg-[#0F1D3D] text-[#CBD5E1] flex flex-col shadow-modal z-10">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div
        className={`flex-1 min-w-0 flex flex-col transition-[padding] duration-200 ${
          sidebarCollapsed ? 'lg:pl-[72px]' : 'lg:pl-[224px] xl:pl-[256px]'
        }`}
      >
        {/* Sticky 56px White Topbar */}
        <header className="h-14 bg-white border-b border-[#E2E8F0] px-3 sm:px-5 lg:px-6 xl:px-8 flex items-center justify-between gap-2 sm:gap-4 sticky top-0 z-20">
          {/* Left: Hamburger (Mobile/Tablet) + Breadcrumb */}
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Mở menu điều hướng"
              className="lg:hidden w-11 h-11 -ml-1.5 rounded-lg flex items-center justify-center text-[#0F172A] hover:bg-[#F1F5F9] transition-colors duration-200 shrink-0 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-1.5 sm:gap-2 text-[13px] min-w-0">
              <span className="hidden xl:inline text-[#64748B] shrink-0">Cổng Vận hành</span>
              <span className="hidden xl:inline text-[#CBD5E1]">/</span>
              <span className="hidden md:inline text-[#64748B] truncate">{crumb[0]}</span>
              <span className="hidden md:inline text-[#CBD5E1]">/</span>
              <span className="font-semibold text-[#0F172A] truncate">{crumb[1]}</span>
            </div>
            <div className="hidden md:block">
              <GlobalSearchBar />
            </div>
          </div>

          {/* Right Controls: Sync indicator + Scope Badge + Actor Menu */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {dataLoading && (
              <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-[#64748B]">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1D5CE5]" />
                Đang đồng bộ...
              </span>
            )}

            <div className="hidden md:block">
              <StatusPill label={scopeLabel} tone="info" />
            </div>

            <NotificationBell />

            <div className="relative" data-tour="topbar-role">
              <button
                type="button"
                onClick={() => setRoleMenuOpen((v) => !v)}
                className="min-h-[44px] lg:min-h-[38px] flex items-center gap-2 pl-1.5 pr-2 py-1 rounded-lg hover:bg-[#F8FAFC] border border-transparent hover:border-[#E2E8F0] transition-colors duration-200 cursor-pointer"
              >
                <div className="w-8 h-8 rounded-full bg-[#EEF4FF] text-[#1D5CE5] font-bold text-xs flex items-center justify-center shrink-0">
                  {initials || 'NV'}
                </div>
                <div className="hidden sm:block text-left leading-tight max-w-[140px] lg:max-w-[180px]">
                  <p className="text-xs font-semibold text-[#0F172A] truncate">
                    {currentRole.userName}
                  </p>
                  <p className="text-[11px] text-[#64748B] truncate">{cleanRoleTitle}</p>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
              </button>

              {roleMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setRoleMenuOpen(false)}
                  />
                  <div className="absolute right-0 mt-1.5 w-[340px] max-w-[calc(100vw-1.5rem)] bg-white rounded-xl border border-[#E2E8F0] shadow-popover z-40 overflow-hidden">
                    <div className="px-4 py-3 bg-[#F8FAFC] border-b border-[#E2E8F0]">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-[#0F172A]">
                          {currentRole.userName}
                        </p>
                        <span className="text-[11px] font-mono font-semibold text-[#1D5CE5]">
                          {currentRole.roleId}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#64748B] mt-0.5 truncate">
                        {currentRole.email} · {scopeLabel}
                      </p>
                    </div>

                    {roleError && (
                      <div className="px-4 py-2 bg-[#FEECEE] border-b border-[#FECDD3] text-[11px] text-[#C92A3E]">
                        {roleError}
                      </div>
                    )}

                    {uatSwitcherVisible && (
                      <>
                        <div className="px-4 py-2 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between">
                          <span className="text-[11px] font-semibold text-[#475569]">
                            Đổi vai trò UAT (Auth thật)
                          </span>
                          {switchingRole && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1D5CE5]" />}
                        </div>
                        <div className="max-h-[260px] overflow-y-auto divide-y divide-[#F1F5F9]">
                          {roles.map((r) => {
                            const active = r.userId === currentRole.userId;
                            return (
                              <button
                                key={r.profileId}
                                type="button"
                                disabled={switchingRole}
                                onClick={() => void handleSwitchRole(r.profileId)}
                                className={`w-full text-left px-4 py-2.5 transition-colors duration-200 cursor-pointer disabled:opacity-60 ${
                                  active ? 'bg-[#EEF4FF]' : 'hover:bg-[#F8FAFC]'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-semibold text-[#0F172A]">
                                    {r.roleNameVi}
                                  </span>
                                  <span className="text-[11px] font-mono text-[#1D5CE5] font-semibold">
                                    {r.roleId}
                                  </span>
                                </div>
                                <p className="text-[11px] text-[#64748B] mt-0.5 line-clamp-1">
                                  {r.userName} · {r.hubScope.join(', ')}
                                </p>
                              </button>
                            );
                          })}
                        </div>
                      </>
                    )}

                    <div className="px-4 py-2.5 bg-[#FEF6E4] border-t border-[#F4D58D] flex items-center justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-semibold text-[#92400E]">
                          Anh Hữu đang vắng mặt (A01-4)
                        </p>
                        <p className="text-[10px] text-[#A16207]">
                          Chuyển duyệt JD lên Trưởng dự án (ACT-12)
                        </p>
                      </div>
                      <input
                        type="checkbox"
                        checked={act03Absent}
                        onChange={(e) => void handleToggleAct03Absent(e.target.checked)}
                        className="w-4 h-4 accent-[#1D5CE5] cursor-pointer"
                      />
                    </div>

                    <div className="p-2 bg-white border-t border-[#E2E8F0] space-y-1">
                      <Link
                        to="/profile"
                        onClick={() => setRoleMenuOpen(false)}
                        className="w-full min-h-[36px] px-3 rounded-lg text-xs font-semibold text-[#0F172A] hover:bg-[#F1F5F9] flex items-center justify-center gap-2 transition-colors cursor-pointer"
                      >
                        <User className="w-3.5 h-3.5 text-[#1D5CE5]" />
                        Hồ sơ cá nhân
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          setRoleMenuOpen(false);
                          void signOut();
                        }}
                        className="w-full min-h-[36px] px-3 rounded-lg text-xs font-semibold text-[#C92A3E] hover:bg-[#FEECEE] flex items-center justify-center gap-2 transition-colors cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        Đăng xuất
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Sync Error Banner */}
        {loadError && (
          <div className="bg-[#FEECEE] border-b border-[#FECDD3] px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#C92A3E]">
            <span className="inline-flex items-center gap-2 font-semibold">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{loadError}</span>
            </span>
            <button
              type="button"
              onClick={() => void refreshAll()}
              className="underline font-semibold cursor-pointer"
            >
              Thử tải lại
            </button>
          </div>
        )}

        {/* Read-Only Auditor Banner */}
        {currentRole.readOnly && (
          <div className="bg-[#EBF3FF] border-b border-[#BFDBFE] px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#1D4ED8]">
            <span className="inline-flex items-center gap-2 font-semibold">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>
                Chế độ chỉ xem — Bạn chỉ có thể xem dữ liệu và đối chiếu, không thể chỉnh sửa.
              </span>
            </span>
            <Link to="/commercial/period-lock" className="underline font-semibold whitespace-nowrap">
              Xem báo cáo chốt sổ →
            </Link>
          </div>
        )}

        {/* Main Responsive Viewport (pb-20 on Mobile for bottom bar) */}
        <main
          data-tour="main-workspace"
          className="flex-1 px-4 py-4 pb-20 md:px-5 md:py-5 md:pb-6 lg:px-6 xl:px-8 xl:py-6 space-y-5 max-w-7xl w-full mx-auto min-w-0"
        >
          {children}
        </main>
      </div>

      {/* Mobile Bottom Quick-Nav Bar (375px–767px, filtered by current role) */}
      <nav
        aria-label="Điều hướng nhanh di động"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#E2E8F0] shadow-popover px-1 py-1 flex items-center"
      >
        {mobileQuickItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `flex-1 min-w-0 min-h-[44px] rounded-lg flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors duration-200 cursor-pointer ${
                isActive ? 'text-[#1D5CE5] bg-[#EEF4FF]' : 'text-[#64748B] hover:text-[#0F172A]'
              }`
            }
          >
            {item.icon}
            <span className="truncate max-w-[68px]">{item.label}</span>
          </NavLink>
        ))}
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(true)}
          className="flex-1 min-w-0 min-h-[44px] rounded-lg flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold text-[#64748B] hover:text-[#0F172A] transition-colors duration-200 cursor-pointer"
        >
          <Menu className="w-4 h-4" />
          <span>Menu</span>
        </button>
      </nav>
      <NavigationGuideModal
        open={navGuideOpen}
        onClose={handleCloseNavGuide}
        roleName={cleanRoleTitle}
        roleId={currentRole.roleId}
        groups={visibleGroups}
      />

      <SpotlightTour
        open={spotlightOpen}
        onClose={handleCloseSpotlight}
        steps={spotlightSteps}
      />

      <RealtimeNotificationToast />
    </div>
  );
};
