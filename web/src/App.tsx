import React, { Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { NevantaStoreProvider } from './store/useNevantaStore';
import { LoginGate } from './components/auth/LoginGate';
import { RoleRouteGuard } from './components/auth/RoleRouteGuard';
import { PagePlaceholder } from './components/layout/PagePlaceholder';
import { ErrorBoundary } from './components/ui/ErrorBoundary';

const AppShell = React.lazy(() =>
  import('./components/layout/AppShell').then((m) => ({ default: m.AppShell }))
);
const PublicLayout = React.lazy(() =>
  import('./components/layout/PublicLayout').then((m) => ({ default: m.PublicLayout }))
);
const OpsOverviewPage = React.lazy(() =>
  import('./components/layout/OpsOverviewPage').then((m) => ({ default: m.OpsOverviewPage }))
);

type PageModule = { default?: React.ComponentType };

const pageLoaders = {
  ...import.meta.glob<PageModule>('./pages/**/*.tsx'),
  ...import.meta.glob<PageModule>('./modules/*/pages/*.tsx'),
};
const lazyPageCache = new Map<string, React.LazyExoticComponent<React.ComponentType>>();

const RouteLoadingFallback: React.FC = () => (
  <div className="min-h-[240px] flex items-center justify-center p-8" role="status" aria-label="Đang tải trang">
    <div className="w-6 h-6 rounded-full border-2 border-[#E2E8F0] border-t-[#1D5CE5] animate-spin" />
  </div>
);

function getLazyPage(
  relativePath: string,
  fallback: { title: string; subtitle: string; owner: '@portal-ui' | '@ops-ui' }
): React.LazyExoticComponent<React.ComponentType> {
  let LazyComp = lazyPageCache.get(relativePath);
  if (!LazyComp) {
    const loader = pageLoaders[relativePath];
    LazyComp = React.lazy(async () => {
      if (!loader) {
        return {
          default: () => (
            <PagePlaceholder
              title={fallback.title}
              subtitle={fallback.subtitle}
              owner={fallback.owner}
              expectedFile={`src/${relativePath.replace('./', '')}`}
            />
          ),
        };
      }
      const mod = await loader();
      return {
        default:
          mod.default ??
          (() => (
            <PagePlaceholder
              title={fallback.title}
              subtitle={fallback.subtitle}
              owner={fallback.owner}
              expectedFile={`src/${relativePath.replace('./', '')}`}
            />
          )),
      };
    });
    lazyPageCache.set(relativePath, LazyComp);
  }
  return LazyComp;
}

function resolvePage(
  relativePath: string,
  fallback: { title: string; subtitle: string; owner: '@portal-ui' | '@ops-ui' },
  guardedPath?: string
): React.ReactElement {
  const LazyComp = getLazyPage(relativePath, fallback);
  const content = (
    <Suspense fallback={<RouteLoadingFallback />}>
      <LazyComp />
    </Suspense>
  );

  if (!guardedPath) {
    return content;
  }
  return <RoleRouteGuard path={guardedPath}>{content}</RoleRouteGuard>;
}

const AppRoutes: React.FC = () => (
  <Routes>
    {/* Public VI-EN Recruitment Portal (No Login per A07-2) */}
    <Route
      path="/careers"
      element={
        <Suspense fallback={<RouteLoadingFallback />}>
          <PublicLayout>
            {resolvePage('./modules/careers/pages/CareersPortalPage.tsx', {
              title: 'Cổng Tuyển dụng Công khai VI–EN (UC-05)',
              subtitle: 'Danh sách tin tuyển dụng đã xuất bản và biểu mẫu nộp hồ sơ trực tuyến chuẩn I18.',
              owner: '@portal-ui',
            })}
          </PublicLayout>
        </Suspense>
      }
    />

    {/* Public Password Recovery Flow (No Login) */}
    <Route
      path="/auth/reset-password"
      element={resolvePage('./modules/auth/pages/ResetPasswordPage.tsx', {
        title: 'Khôi phục mật khẩu',
        subtitle: 'Xác minh mã 8 chữ số và đặt lại mật khẩu an toàn.',
        owner: '@ops-ui',
      })}
    />

    {/* Public Recovery Support / Contact IT Guide (No Login) */}
    <Route
      path="/auth/recovery-support"
      element={resolvePage('./modules/auth/pages/RecoverySupportPage.tsx', {
        title: 'Hỗ trợ khôi phục tài khoản',
        subtitle: 'Hướng dẫn liên hệ IT Admin (ACT-14) khi mất quyền truy cập email hoặc MFA.',
        owner: '@ops-ui',
      })}
    />

    {/* Internal Operations Workbench (Protected by LoginGate) */}
    <Route
      path="/*"
      element={
        <LoginGate>
          <Suspense fallback={<RouteLoadingFallback />}>
            <AppShell>
              <Routes>
                <Route path="/" element={<Navigate to="/ops" replace />} />
                <Route
                  path="/ops"
                  element={
                    <Suspense fallback={<RouteLoadingFallback />}>
                      <OpsOverviewPage />
                    </Suspense>
                  }
                />
              <Route
                path="/notifications"
                element={resolvePage('./modules/notification/pages/NotificationsPage.tsx', {
                  title: 'Trung tâm Thông báo',
                  subtitle: 'Cảnh báo SLA, nhắc mốc D7/D30/D60/D90 và thay đổi nghiệp vụ.',
                  owner: '@ops-ui',
                })}
              />
              <Route
                path="/profile"
                element={resolvePage('./pages/ProfilePage.tsx', {
                  title: 'Hồ sơ cá nhân',
                  subtitle: 'Quản lý và chỉnh sửa thông tin cá nhân của bạn.',
                  owner: '@ops-ui',
                })}
              />
              <Route
                path="/auth/mfa-enroll"
                element={resolvePage('./modules/auth/pages/MfaEnrollPage.tsx', {
                  title: 'Đăng ký xác thực hai lớp (TOTP)',
                  subtitle: 'Quét mã QR và kích hoạt Authenticator bảo vệ tài khoản.',
                  owner: '@ops-ui',
                })}
              />

              {/* CRM & Web Publications (@portal-ui) */}
              <Route
                path="/crm/customers"
                element={resolvePage(
                  './modules/crm/pages/CustomersPage.tsx',
                  {
                    title: 'Khách hàng, Nhà máy & Chiến dịch (UC-01)',
                    subtitle: 'Quản trị KH-01/KH-02, danh sách đầu mối customer_contacts và đơn tuyển.',
                    owner: '@portal-ui',
                  },
                  '/crm/customers'
                )}
              />
              <Route
                path="/crm/jds"
                element={resolvePage(
                  './modules/crm/pages/JdManagementPage.tsx',
                  {
                    title: 'Phiên bản JD & Xác nhận trực tiếp ACT-03 (UC-02, UC-03)',
                    subtitle: 'Quản lý JD v1 → v2, Anh Hữu xác nhận trực tiếp (A01-3) và tách bản công bố.',
                    owner: '@portal-ui',
                  },
                  '/crm/jds'
                )}
              />
              <Route
                path="/crm/catalogs"
                element={resolvePage(
                  './modules/crm/pages/CatalogsPage.tsx',
                  {
                    title: 'Danh mục nền & Chỉ tiêu KPI SPD (UC-27, UC-36)',
                    subtitle: 'Danh mục nghề, kỹ năng chuẩn hóa và chỉ tiêu KPI theo kỳ.',
                    owner: '@portal-ui',
                  },
                  '/crm/catalogs'
                )}
              />
              <Route
                path="/web-publications"
                element={resolvePage(
                  './modules/careers/pages/WebPublicationsPage.tsx',
                  {
                    title: 'Biên tập & Xuất bản Website VI–EN (UC-04)',
                    subtitle: 'Kiểm soát trường công khai allowed_fields, duyệt Pháp chế và Trưởng dự án.',
                    owner: '@portal-ui',
                  },
                  '/web-publications'
                )}
              />

              {/* ATS & Onsite D1 (@portal-ui) */}
              <Route
                path="/ats/intake"
                element={resolvePage(
                  './modules/ats/pages/IntakePage.tsx',
                  {
                    title: 'Tiếp nhận, Trùng & Gộp/Tách hồ sơ (UC-06)',
                    subtitle: 'Định danh ứng viên, kiểm tra trùng hash CCCD/SĐT và duyệt gộp/tách.',
                    owner: '@portal-ui',
                  },
                  '/ats/intake'
                )}
              />
              <Route
                path="/ats/pipeline"
                element={resolvePage(
                  './modules/ats/pages/PipelinePage.tsx',
                  {
                    title: 'Pipeline Sàng lọc, Phỏng vấn, Offer & Chuyển JD (UC-07, UC-08)',
                    subtitle: 'Theo dõi trạng thái ứng tuyển và chuyển đổi phiên bản JD giữ nguyên lịch sử cũ.',
                    owner: '@portal-ui',
                  },
                  '/ats/pipeline'
                )}
              />
              <Route
                path="/ats/d1"
                element={resolvePage(
                  './modules/ats/pages/D1VerificationPage.tsx',
                  {
                    title: 'Đề nghị & Xác nhận D1 Maker-Checker (UC-09)',
                    subtitle: 'Onsite nhập hộ 4 trường on_behalf_of và Điều phối Hub kiểm tra chéo (A01-5).',
                    owner: '@portal-ui',
                  },
                  '/ats/d1'
                )}
              />

              {/* VMS Partners & Disputes (@portal-ui) */}
              <Route
                path="/vms/partners"
                element={resolvePage(
                  './modules/vms/pages/PartnersPage.tsx',
                  {
                    title: 'Đối tác Nguồn tuyển & Phân bổ chỉ tiêu (UC-10)',
                    subtitle: 'Quản lý đối tác DT-A/DT-B, điều khoản phí 500.000đ và phân bổ đơn tuyển.',
                    owner: '@portal-ui',
                  },
                  '/vms/partners'
                )}
              />
              <Route
                path="/vms/disputes"
                element={resolvePage(
                  './modules/vms/pages/DisputesPage.tsx',
                  {
                    title: 'Tranh chấp Nguồn N bên & Tạm dừng ON_HOLD (UC-11, UC-12)',
                    subtitle: 'Thẩm định tranh chấp SLA 5–7 ngày (ACT-03) và chuyển quyền phí nguồn.',
                    owner: '@portal-ui',
                  },
                  '/vms/disputes'
                )}
              />

              {/* Worker Passport & Job Fit (@ops-ui) */}
              <Route
                path="/passport"
                element={resolvePage(
                  './modules/job-fit/pages/WorkerPassportPage.tsx',
                  {
                    title: 'Hộ chiếu Lao động & Cách ly Bằng chứng (UC-13)',
                    subtitle: 'Quản lý kỹ năng, bằng chứng JOB_FIT_ELIGIBLE và cô lập dữ liệu SUPPORT_ONLY.',
                    owner: '@ops-ui',
                  },
                  '/passport'
                )}
              />
              <Route
                path="/job-fit"
                element={resolvePage(
                  './modules/job-fit/pages/JobFitRubricPage.tsx',
                  {
                    title: 'Rubric 4 yếu tố 100đ, Job Fit Whitelist & Chất lượng (UC-14, UC-15, UC-28, UC-35)',
                    subtitle: 'Tách bạch 3 nhóm dữ liệu độc lập theo HC-04 và giải thích chi tiết từng tiêu chí.',
                    owner: '@ops-ui',
                  },
                  '/job-fit'
                )}
              />

              {/* Employment Dx, K03A/K03B & Support (@ops-ui) */}
              <Route
                path="/employment/dx"
                element={resolvePage(
                  './modules/workforce/pages/CohortsDxPage.tsx',
                  {
                    title: 'Nhóm D1, Lịch mốc Dx & Chuyển nhà máy (UC-16)',
                    subtitle: 'Tính tự động Dx = D1 + (x − 1) và bảo toàn K03A khi chuyển site cùng khách (A05-3).',
                    owner: '@ops-ui',
                  },
                  '/employment/dx'
                )}
              />
              <Route
                path="/employment/k03"
                element={resolvePage(
                  './modules/workforce/pages/K03ReconciliationPage.tsx',
                  {
                    title: 'Đối soát hai phía K03A / K03B (UC-17)',
                    subtitle: 'Tự động khớp hai phía (A05-4) và đẩy sai lệch / tự khai I17 vào hàng chờ ngoại lệ.',
                    owner: '@ops-ui',
                  },
                  '/employment/k03'
                )}
              />
              <Route
                path="/employment/support"
                element={resolvePage(
                  './modules/workforce/pages/SupportCasesPage.tsx',
                  {
                    title: 'Vụ việc Hỗ trợ & Duyệt chi Dịch vụ (UC-18, UC-30)',
                    subtitle: 'Cô lập bằng chứng SUPPORT_ONLY và Anh Hữu tự duyệt chi kèm phiếu báo cáo (A08-1).',
                    owner: '@ops-ui',
                  },
                  '/employment/support'
                )}
              />

              {/* Commercial & Period Lock (@ops-ui) */}
              <Route
                path="/commercial/contracts"
                element={resolvePage(
                  './modules/commercial/pages/ContractsPage.tsx',
                  {
                    title: 'Phụ lục Hợp đồng & Quy tắc Phí (UC-19)',
                    subtitle: 'Cấu hình Start 2.0M, Bonus D30 1.0M, bảo hành 15 ngày không chồng hiệu lực.',
                    owner: '@ops-ui',
                  },
                  '/commercial/contracts'
                )}
              />
              <Route
                path="/commercial/charges"
                element={resolvePage(
                  './modules/commercial/pages/ChargesPage.tsx',
                  {
                    title: 'Đề nghị Phí, Hóa đơn & Chống trùng entitlement_key (UC-20)',
                    subtitle: 'Tách biệt RECEIVABLE_CUSTOMER (INVOICED) vs PAYABLE_PARTNER (PAYMENT_ORDERED).',
                    owner: '@ops-ui',
                  },
                  '/commercial/charges'
                )}
              />
              <Route
                path="/commercial/costs"
                element={resolvePage(
                  './modules/commercial/pages/CostsPage.tsx',
                  {
                    title: 'Ghi nhận & Phân bổ Chi phí (UC-21)',
                    subtitle: 'Theo dõi chi phí vận hành, hỗ trợ NLĐ và phân bổ theo Hub/Khách hàng.',
                    owner: '@ops-ui',
                  },
                  '/commercial/costs'
                )}
              />
              <Route
                path="/commercial/period-lock"
                element={resolvePage(
                  './modules/commercial/pages/PeriodLockPage.tsx',
                  {
                    title: 'Khóa kỳ Độc lập & Kiểm tra Độc lập Read-only (UC-22, UC-29)',
                    subtitle: 'Tách QUARTERLY_KPI và CUSTOMER_BILLING (A04-5), bản LOCKED bất biến & parent_snapshot_id.',
                    owner: '@ops-ui',
                  },
                  '/commercial/period-lock'
                )}
              />

              {/* Governance, Security & Integrations (@ops-ui) */}
              <Route
                path="/admin/rbac"
                element={resolvePage(
                  './modules/admin/pages/RbacExportPage.tsx',
                  {
                    title: 'Phân quyền 5 chiều RBAC & Xuất dữ liệu có duyệt (UC-23, UC-37, UC-38)',
                    subtitle: 'Ma trận SEC-01, Scope Grants theo Hub và phê duyệt xuất PII bởi ACT-12.',
                    owner: '@ops-ui',
                  },
                  '/admin/rbac'
                )}
              />
              <Route
                path="/admin/pii"
                element={resolvePage(
                  './modules/admin/pages/PiiRequestsPage.tsx',
                  {
                    title: 'PII Vault, Consents & Yêu cầu Dữ liệu cá nhân I18 (UC-24)',
                    subtitle: 'Che PII, quản lý chấp thuận và theo dõi SLA yêu cầu xem/sửa/xóa.',
                    owner: '@ops-ui',
                  },
                  '/admin/pii'
                )}
              />
              <Route
                path="/admin/integrations"
                element={resolvePage(
                  './modules/admin/pages/IntegrationsPage.tsx',
                  {
                    title: 'Đồng bộ Google Workspace & Hàng chờ Ngoại lệ (UC-25, UC-26, UC-31)',
                    subtitle: 'Giám sát INT-01..05, tệp mất quyền Workspace và hàng chờ ngoại lệ.',
                    owner: '@ops-ui',
                  },
                  '/admin/integrations'
                )}
              />
              <Route
                path="/admin/audit"
                element={resolvePage(
                  './modules/admin/pages/AuditLogPage.tsx',
                  {
                    title: 'Nhật ký Kiểm toán Chuỗi băm Bất biến (UC-23, UC-29)',
                    subtitle: 'Tra cứu audit_logs có che PII và kiểm chứng toàn vẹn prev_hash / record_hash.',
                    owner: '@ops-ui',
                  },
                  '/admin/audit'
                )}
              />
              <Route
                path="/admin/auth-recovery-exceptions"
                element={resolvePage(
                  './modules/admin/pages/AuthRecoveryExceptionsPage.tsx',
                  {
                    title: 'Cảnh báo Khôi phục mật khẩu (ACT-14)',
                    subtitle: 'Theo dõi và xử lý ngoại lệ AUTH_RECOVERY khi thu hồi phiên thất bại.',
                    owner: '@ops-ui',
                  },
                  '/admin/integrations'
                )}
              />

              <Route path="*" element={<Navigate to="/ops" replace />} />
              </Routes>
            </AppShell>
          </Suspense>
        </LoginGate>
      }
    />
  </Routes>
);

export const App: React.FC = () => (
  <ErrorBoundary>
    <NevantaStoreProvider>
      <AppRoutes />
    </NevantaStoreProvider>
  </ErrorBoundary>
);

export default App;
