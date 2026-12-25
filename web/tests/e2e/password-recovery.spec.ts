import { expect, test } from '@playwright/test';

const UNIFORM_MSG =
  'Nếu địa chỉ email đủ điều kiện, chúng tôi đã gửi mã xác minh 8 chữ số. Vui lòng kiểm tra hộp thư hoặc thư rác.';

const PENDING_REVOKE_MSG =
  'Mật khẩu đã được thay đổi. Hệ thống đang xử lý đăng xuất các thiết bị khác.';

/**
 * Intercept Cloudflare Turnstile script so headless tests can deterministically
 * exercise the Step 1 request flow without external network access.
 */
async function mockTurnstile(page: import('@playwright/test').Page) {
  await page.route('https://challenges.cloudflare.com/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/javascript',
      body: `
        window.turnstile = {
          render: function(el, opts) {
            el.setAttribute('data-testid', 'mock-turnstile');
            setTimeout(function() {
              if (opts && typeof opts.callback === 'function') {
                opts.callback('mock-turnstile-token');
              }
            }, 20);
            return 'mock-widget-id';
          },
          remove: function() {}
        };
      `,
    });
  });
}

test.describe('Password Recovery v2 (Resend Free OTP flow)', () => {
  test('Login link -> uniform 202 -> OTP -> TOTP MFA -> complete (pending revoke banner)', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const url = msg.location()?.url || '';
        // Ignore expected 401 from dummy local anon key on initial / login gate fetch
        if (url.startsWith('http://127.0.0.1:54321') && msg.text().includes('401')) return;
        consoleErrors.push(msg.text());
      }
    });

    await mockTurnstile(page);

    const seenActions: string[] = [];
    await page.route('**/api/auth/recovery/*', async (route) => {
      const action = route.request().url().split('/').pop() || '';
      seenActions.push(action);

      if (action === 'request') {
        await route.fulfill({
          status: 202,
          contentType: 'application/json',
          body: JSON.stringify({ ok: true, message: UNIFORM_MSG }),
        });
        return;
      }

      if (action === 'verify') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            ok: true,
            mfaRequired: true,
            factors: [{ id: 'factor-totp-1', type: 'totp', friendlyName: 'Authenticator' }],
            expiresAt: new Date(Date.now() + 600_000).toISOString(),
          }),
        });
        return;
      }

      if (action === 'mfa') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ ok: true, aal: 'aal2' }),
        });
        return;
      }

      if (action === 'complete') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            ok: true,
            passwordChanged: true,
            sessionRevoked: false,
            message: PENDING_REVOKE_MSG,
          }),
        });
        return;
      }

      await route.fulfill({ status: 404, body: JSON.stringify({ ok: false }) });
    });

    // Entry from LoginGate
    await page.goto('/');
    const forgotLink = page.getByRole('link', { name: /Quên mật khẩu\?/i });
    await expect(forgotLink).toBeVisible();
    await forgotLink.click();

    await expect(page).toHaveURL(/\/auth\/reset-password$/);
    await expect(page.getByRole('heading', { name: /Khôi phục mật khẩu/i })).toBeVisible();

    // Step 1: Request OTP -> uniform 202
    await page.getByLabel(/Email công việc/i).fill('synthetic-user@nevanta.local');
    await page.getByRole('button', { name: /Gửi mã xác minh/i }).click();

    await expect(page.getByText(UNIFORM_MSG)).toBeVisible();
    expect(page.url()).not.toContain('synthetic-user');
    expect(page.url()).not.toContain('?');

    // Step 2: Enter 8-digit OTP
    await page.getByLabel(/Mã xác minh 8 chữ số/i).fill('12345678');
    await page.getByRole('button', { name: /Xác minh mã/i }).click();

    // Step 3: Enter 6-digit TOTP
    await expect(page.getByLabel(/Mã TOTP 6 chữ số/i)).toBeVisible();
    await page.getByLabel(/Mã TOTP 6 chữ số/i).fill('654321');
    await page.getByRole('button', { name: /Xác nhận MFA/i }).click();

    // Step 4: New password
    await expect(page.getByLabel(/^Mật khẩu mới$/i)).toBeVisible();
    await page.getByLabel(/^Mật khẩu mới$/i).fill('StrongPass#2026');
    await page.getByLabel(/Xác nhận mật khẩu mới/i).fill('StrongPass#2026');
    await page.getByRole('button', { name: /Đổi mật khẩu/i }).click();

    // Step 5: Done with pending session revocation notice
    await expect(page.getByRole('heading', { name: /Mật khẩu đã được thay đổi/i })).toBeVisible();
    await expect(page.getByText(/Việc đăng xuất các thiết bị khác đang được hệ thống xử lý nền/i)).toBeVisible();

    expect(seenActions).toEqual(['request', 'verify', 'mfa', 'complete']);
    expect(page.url()).not.toContain('12345678');
    expect(page.url()).not.toContain('synthetic-user');
    expect(consoleErrors).toEqual([]);
  });

  test('Cross-device "Tôi đã có mã" flow & Cancel invalidates recovery session', async ({
    page,
  }) => {
    await mockTurnstile(page);

    let cancelCalled = false;
    await page.route('**/api/auth/recovery/*', async (route) => {
      const action = route.request().url().split('/').pop() || '';
      if (action === 'verify') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            ok: true,
            mfaRequired: false,
            factors: [],
            expiresAt: new Date(Date.now() + 600_000).toISOString(),
          }),
        });
        return;
      }
      if (action === 'cancel') {
        cancelCalled = true;
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ ok: true }),
        });
        return;
      }
      await route.fulfill({ status: 404, body: JSON.stringify({ ok: false }) });
    });

    await page.goto('/auth/reset-password');
    await page.getByRole('button', { name: /Tôi đã có mã/i }).click();

    await page.getByLabel(/Email công việc/i).fill('device2@nevanta.local');
    await page.getByLabel(/Mã xác minh 8 chữ số/i).fill('87654321');
    await page.getByRole('button', { name: /Xác minh mã/i }).click();

    await expect(page.getByLabel(/^Mật khẩu mới$/i)).toBeVisible();
    await page.getByRole('button', { name: /^Hủy$/i }).click();

    await expect(page.getByRole('button', { name: /Tôi đã có mã/i })).toBeVisible();
    expect(cancelCalled).toBe(true);
    expect(page.url()).not.toContain('87654321');
  });
});
