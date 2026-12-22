import { test, expect, type Page } from '@playwright/test';
import {
  adminClient,
  callRpc,
  FixtureTracker,
  restoreBaselineSettings,
  signInAs,
  UAT_ACCOUNTS,
  UAT_PASSWORD,
  uniqueId,
} from '../integration/setup';
import { canAccessRoute, ROUTE_ALLOWED_ROLES } from '../../src/lib/rbac';
import type { ActorRoleId } from '../../src/types/domain/auth';

const tracker = new FixtureTracker();

async function loginWithCredentials(page: Page, email: string): Promise<void> {
  // Always start from a clean unauthenticated state when switching roles
  await page.context().clearCookies();
  await page.goto('/ops');
  if (!(await page.locator('#login-email').isVisible().catch(() => false))) {
    await page.evaluate(() => {
      window.localStorage.clear();
      window.sessionStorage.clear();
    });
    await page.goto('/ops');
  }
  await expect(page.locator('#login-email')).toBeVisible({ timeout: 20_000 });
  await page.locator('#login-email').fill(email);
  await page.locator('#login-password').fill(UAT_PASSWORD);
  await page.getByRole('button', { name: /Đăng nhập hệ thống/i }).click();
  await expect(page.locator('header')).toBeVisible({ timeout: 20_000 });
}

async function assertNoLoadErrorBanner(page: Page, contextLabel: string): Promise<void> {
  // Wait for any initial sync indicator to finish
  const syncing = page.getByText('Đang đồng bộ...');
  if (await syncing.isVisible().catch(() => false)) {
    await expect(syncing).toBeHidden({ timeout: 20_000 });
  }
  // Must have zero sync error banners (safeSelect throws into loadError banner if any query fails!)
  await expect(
    page.getByRole('button', { name: 'Thử tải lại' }),
    `Load error banner appeared on ${contextLabel}`
  ).toHaveCount(0);
  await expect(
    page.getByText(/Không thể tải bảng|Không thể đồng bộ dữ liệu/i),
    `Query error message appeared on ${contextLabel}`
  ).toHaveCount(0);
}

test.describe('Wave 1 Browser Verification: SEC-07 UI Lifecycle & All-Roles Allowed Screens Smoke', () => {
  test.beforeAll(async () => {
    await restoreBaselineSettings();
  });

  test.beforeEach(async ({ page }) => {
    // Hard-block any accidental outbound request to cloud Supabase (*.supabase.co)
    await page.route('**/*.supabase.co/**', (route) => route.abort('blockedbyclient'));
  });

  test.afterAll(async () => {
    await tracker.cleanup();
  });

  test('1. Step 3 UI: ACT-04 WITHOUT vs WITH SEC-07 exception on /employment/support (menu + route guard + data)', async ({
    page,
  }) => {
    await loginWithCredentials(page, UAT_ACCOUNTS['ACT-04'].email);
    await assertNoLoadErrorBanner(page, 'ACT-04 /ops');

    // A) Without SEC-07: sidebar hides "Hỗ trợ người lao động", direct URL shows 403 and hides CASE-01
    const sidebar = page.locator('aside').first();
    await expect(sidebar.getByRole('link', { name: 'Hỗ trợ người lao động' })).toHaveCount(0);
    await expect(sidebar.getByText('Tài chính & Chốt kỳ')).toHaveCount(0);
    await expect(sidebar.getByText('Hệ thống & Cấu hình')).toHaveCount(0);

    await page.goto('/employment/support');
    await expect(page.getByText(/403 · Không có quyền truy cập/i)).toBeVisible();
    await expect(page.getByText(/HT-DHP-2027-001|CASE-01/)).toHaveCount(0);

    // B) ACT-12 grants active SEC-07 exception on CASE-01 for usr-rec-01 (ACT-04)
    const pmClient = await signInAs('ACT-12');
    const sec07Id = uniqueId('TEST-UI-SEC07');
    tracker.track('access_policies', sec07Id);
    const grant = await callRpc<{ ok: boolean }>(pmClient, 'rpc_create_access_exception', {
      p_action: 'CREATE',
      p_payload: {
        access_policy_id: sec07Id,
        user_id: 'usr-rec-01',
        resource: 'support_cases',
        object_id: 'CASE-01',
        reason: 'TEST-UI SEC-07 grant for ACT-04',
      },
    });
    expect(grant.data?.ok).toBe(true);

    try {
      await page.reload();
      await assertNoLoadErrorBanner(page, 'ACT-04 /employment/support WITH SEC-07');

      // Sidebar now reveals "Hỗ trợ người lao động", 403 disappears, and CASE-01 renders cleanly!
      await expect(page.getByText(/403 · Không có quyền truy cập/i)).toHaveCount(0);
      await expect(sidebar.getByRole('link', { name: 'Hỗ trợ người lao động' })).toBeVisible();
      await expect(page.getByText(/HT-DHP-2027-001|CASE-01/).first()).toBeVisible({ timeout: 20_000 });
    } finally {
      // C) Expire SEC-07 exception -> reload immediately blocks with 403 again
      await callRpc(pmClient, 'rpc_create_access_exception', {
        p_action: 'EXPIRE',
        p_payload: { access_policy_id: sec07Id },
      });
    }

    await page.reload();
    await assertNoLoadErrorBanner(page, 'ACT-04 /employment/support AFTER SEC-07 EXPIRE');
    await expect(page.getByText(/403 · Không có quyền truy cập/i)).toBeVisible();
    await expect(sidebar.getByRole('link', { name: 'Hỗ trợ người lao động' })).toHaveCount(0);
  });

  test('2. Step 4 UI: Sign in as EVERY interactive role (13 roles), open ALL allowed screens with zero load errors & verify 403 on unauthorized route', async ({
    page,
  }) => {
    test.setTimeout(360_000);

    const roleAccounts: Array<{ actorKey: keyof typeof UAT_ACCOUNTS; roleId: ActorRoleId }> = [
      { actorKey: 'ACT-01', roleId: 'ACT-01' },
      { actorKey: 'ACT-02-DHP', roleId: 'ACT-02' },
      { actorKey: 'ACT-03', roleId: 'ACT-03' },
      { actorKey: 'ACT-04', roleId: 'ACT-04' },
      { actorKey: 'ACT-05', roleId: 'ACT-05' },
      { actorKey: 'ACT-06', roleId: 'ACT-06' },
      { actorKey: 'ACT-09', roleId: 'ACT-09' },
      { actorKey: 'ACT-10', roleId: 'ACT-10' },
      { actorKey: 'ACT-11', roleId: 'ACT-11' },
      { actorKey: 'ACT-12', roleId: 'ACT-12' },
      { actorKey: 'ACT-13', roleId: 'ACT-13' },
      { actorKey: 'ACT-14', roleId: 'ACT-14' },
      { actorKey: 'ACT-17', roleId: 'ACT-17' },
    ];

    const allRoutes = Object.keys(ROUTE_ALLOWED_ROLES);

    for (const { actorKey, roleId } of roleAccounts) {
      const acct = UAT_ACCOUNTS[actorKey];
      await loginWithCredentials(page, acct.email);
      await assertNoLoadErrorBanner(page, `${actorKey} initial /ops`);

      const allowedRoutes = allRoutes.filter((r) => canAccessRoute(r, roleId));
      const deniedRoutes = allRoutes.filter((r) => !canAccessRoute(r, roleId));

      for (const route of allowedRoutes) {
        await page.goto(route);
        const main = page.locator('main');
        await expect(main).toBeVisible();
        await expect(
          page.getByText(/403 · Không có quyền truy cập/i),
          `${actorKey} unexpectedly got 403 on allowed route ${route}`
        ).toHaveCount(0);
        await assertNoLoadErrorBanner(page, `${actorKey} -> ${route}`);

        // Verify the screen renders at least one sample data row / content item (not a blank RLS-starved screen)
        const tableRows = main.locator('tbody tr');
        const rowCount = await tableRows.count();
        if (rowCount > 0) {
          await expect(
            tableRows.first(),
            `${actorKey} -> ${route} table row should be visible`
          ).toBeVisible();
          const firstRowText = (await tableRows.first().innerText()).trim();
          expect(
            firstRowText.length,
            `${actorKey} -> ${route} has an empty first table row`
          ).toBeGreaterThan(0);
        } else {
          const mainText = (await main.innerText()).trim();
          expect(
            mainText.length,
            `${actorKey} -> ${route} rendered empty content`
          ).toBeGreaterThan(20);
        }
      }

      // Also spot-check one unauthorized route (if any) to verify 403 screen renders cleanly without load errors
      if (deniedRoutes.length > 0) {
        await page.goto(deniedRoutes[0]);
        await expect(
          page.getByText(/403 · Không có quyền truy cập/i),
          `${actorKey} should get 403 on denied route ${deniedRoutes[0]}`
        ).toBeVisible();
        await assertNoLoadErrorBanner(page, `${actorKey} denied -> ${deniedRoutes[0]}`);
      }
    }
  });
});
