import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  createRecoveryGatewayHandler,
  extractTrustedClientIp,
  isAllowedAction,
  isAllowedOrigin,
  readCookieValue,
  sanitizeSetCookieHeader,
  type GatewayRequest,
  type GatewayResponse,
} from '../../api/auth/recovery/[action]';
import {
  SESSION_REVOKED_PENDING_MESSAGE,
  UNIFORM_RECOVERY_MESSAGE,
  cancelPasswordRecovery,
  completePasswordRecovery,
  isValidEmail,
  isValidNewPassword,
  isValidOtp,
  isValidTotp,
  requestPasswordRecovery,
  sanitizeOtpInput,
  sanitizeTotpInput,
  verifyRecoveryMfa,
  verifyRecoveryOtp,
} from '../../src/lib/recovery';

function createMockRes() {
  const headers = new Map<string, string | string[]>();
  let statusCode = 200;
  let jsonBody: unknown;

  const res: GatewayResponse = {
    status(code: number) {
      statusCode = code;
      return res;
    },
    setHeader(name: string, value: string | string[]) {
      headers.set(name.toLowerCase(), value);
      return res;
    },
    json(body: unknown) {
      jsonBody = body;
    },
  };

  return {
    res,
    getStatus: () => statusCode,
    getBody: () => jsonBody as Record<string, unknown>,
    getHeader: (name: string) => headers.get(name.toLowerCase()),
  };
}

describe('Password recovery gateway (web/api/auth/recovery/[action].ts)', () => {
  it('allowlists only request, verify, mfa, complete, cancel', () => {
    for (const action of ['request', 'verify', 'mfa', 'complete', 'cancel']) {
      expect(isAllowedAction(action)).toBe(true);
    }
    for (const bad of ['reset', 'admin', '../secret', '', undefined, null]) {
      expect(isAllowedAction(bad)).toBe(false);
    }
  });

  it('extracts trusted client IP from x-vercel-forwarded-for or x-real-ip only', () => {
    expect(
      extractTrustedClientIp({
        'x-vercel-forwarded-for': '203.0.113.10, 10.0.0.1',
        'x-real-ip': '198.51.100.2',
        'x-forwarded-for': '1.2.3.4',
      })
    ).toBe('203.0.113.10');

    expect(
      extractTrustedClientIp({
        'x-real-ip': '198.51.100.2',
        'x-forwarded-for': '1.2.3.4',
      })
    ).toBe('198.51.100.2');

    // Must ignore arbitrary spoofed x-forwarded-for
    expect(
      extractTrustedClientIp({
        'x-forwarded-for': '1.2.3.4',
      })
    ).toBe('');
  });

  it('validates Origin against VERCEL_URL, RECOVERY_ALLOWED_ORIGINS, and host', () => {
    const env = {
      VERCEL_URL: 'nevanta-app.vercel.app',
      RECOVERY_ALLOWED_ORIGINS: 'https://ops.nevanta.vn, https://staging.nevanta.vn',
    };

    expect(
      isAllowedOrigin({ origin: 'https://nevanta-app.vercel.app', host: 'other.example' }, env)
    ).toEqual({ ok: true, origin: 'https://nevanta-app.vercel.app' });

    expect(
      isAllowedOrigin({ origin: 'https://ops.nevanta.vn', host: 'other.example' }, env)
    ).toEqual({ ok: true, origin: 'https://ops.nevanta.vn' });

    expect(
      isAllowedOrigin({ origin: 'https://evil.example', host: 'ops.nevanta.vn' }, env)
    ).toEqual({ ok: false, origin: 'https://evil.example' });

    expect(isAllowedOrigin({ host: 'ops.nevanta.vn' }, env)).toEqual({ ok: false, origin: '' });
  });

  it('reads nevanta_recovery_sid cookie and sanitizes Set-Cookie attributes', () => {
    expect(
      readCookieValue('other=1; nevanta_recovery_sid=abc-123; theme=light')
    ).toBe('abc-123');
    expect(readCookieValue('other=1')).toBe('');

    const sanitized = sanitizeSetCookieHeader(
      'nevanta_recovery_sid=xyz; Max-Age=600; Path=/; SameSite=Lax'
    );
    expect(sanitized).toContain('nevanta_recovery_sid=xyz');
    expect(sanitized).toContain('Max-Age=600');
    expect(sanitized).toContain('Path=/api/auth/recovery');
    expect(sanitized).toContain('HttpOnly');
    expect(sanitized).toContain('Secure');
    expect(sanitized).toContain('SameSite=Strict');
    expect(sanitized).not.toContain('SameSite=Lax');
  });

  it('returns 404 for unknown action and 405 for non-POST', async () => {
    const handler = createRecoveryGatewayHandler(() => ({
      SUPABASE_URL: 'https://example.supabase.co',
      RECOVERY_INTERNAL_SECRET: 'internal-secret',
    }));

    const r404 = createMockRes();
    await handler(
      { method: 'POST', query: { action: 'unknown' }, headers: {} },
      r404.res
    );
    expect(r404.getStatus()).toBe(404);

    const r405 = createMockRes();
    await handler(
      { method: 'GET', query: { action: 'request' }, headers: {} },
      r405.res
    );
    expect(r405.getStatus()).toBe(405);
    expect(r405.getHeader('allow')).toBe('POST');
  });

  it('returns generic 500 without leaking env names when secrets are missing', async () => {
    const handler = createRecoveryGatewayHandler(() => ({
      SUPABASE_URL: '',
      RECOVERY_INTERNAL_SECRET: '',
    }));

    const mockRes = createMockRes();
    await handler(
      {
        method: 'POST',
        query: { action: 'request' },
        headers: { origin: 'https://ops.nevanta.vn', host: 'ops.nevanta.vn' },
      },
      mockRes.res
    );
    expect(mockRes.getStatus()).toBe(500);
    const bodyText = JSON.stringify(mockRes.getBody());
    expect(bodyText).not.toContain('RECOVERY_INTERNAL_SECRET');
    expect(bodyText).not.toContain('SUPABASE_URL');
  });

  it('returns 403 when Origin is disallowed', async () => {
    const mockFetch = vi.fn();
    const handler = createRecoveryGatewayHandler(
      () => ({
        SUPABASE_URL: 'https://example.supabase.co',
        RECOVERY_INTERNAL_SECRET: 'internal-secret',
        RECOVERY_ALLOWED_ORIGINS: 'https://ops.nevanta.vn',
      }),
      mockFetch as unknown as typeof fetch
    );

    const mockRes = createMockRes();
    await handler(
      {
        method: 'POST',
        query: { action: 'request' },
        headers: { origin: 'https://attacker.example', host: 'ops.nevanta.vn' },
        body: { email: 'user@nevanta.vn' },
      },
      mockRes.res
    );
    expect(mockRes.getStatus()).toBe(403);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('forwards secret, trusted IP, original origin, cookie, and sanitizes Set-Cookie', async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true, mfaRequired: false }), {
        status: 200,
        headers: {
          'content-type': 'application/json',
          'set-cookie': 'nevanta_recovery_sid=sid-999; Max-Age=600; Path=/',
        },
      })
    );

    const handler = createRecoveryGatewayHandler(
      () => ({
        SUPABASE_URL: 'https://example.supabase.co',
        RECOVERY_INTERNAL_SECRET: 'super-secret-value',
        RECOVERY_ALLOWED_ORIGINS: 'https://ops.nevanta.vn',
      }),
      mockFetch as unknown as typeof fetch
    );

    const req: GatewayRequest = {
      method: 'POST',
      query: { action: 'verify' },
      headers: {
        origin: 'https://ops.nevanta.vn',
        host: 'ops.nevanta.vn',
        'x-vercel-forwarded-for': '203.0.113.5, 10.0.0.2',
        cookie: 'other=1; nevanta_recovery_sid=existing-sid',
      },
      body: { email: 'user@nevanta.vn', otp: '12345678' },
    };

    const mockRes = createMockRes();
    await handler(req, mockRes.res);

    expect(mockRes.getStatus()).toBe(200);
    expect(mockRes.getBody()).toEqual({ ok: true, mfaRequired: false });
    expect(mockRes.getHeader('cache-control')).toBe('no-store');

    const [url, init] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://example.supabase.co/functions/v1/auth-recovery/verify');
    const sentHeaders = init.headers as Record<string, string>;
    expect(sentHeaders['x-internal-recovery-secret']).toBe('super-secret-value');
    expect(sentHeaders['x-client-ip']).toBe('203.0.113.5');
    expect(sentHeaders['x-original-origin']).toBe('https://ops.nevanta.vn');
    expect(sentHeaders['cookie']).toBe('nevanta_recovery_sid=existing-sid');

    const outCookies = mockRes.getHeader('set-cookie') as string[];
    expect(outCookies).toHaveLength(1);
    expect(outCookies[0]).toContain('Path=/api/auth/recovery');
    expect(outCookies[0]).toContain('HttpOnly');
    expect(outCookies[0]).toContain('Secure');
    expect(outCookies[0]).toContain('SameSite=Strict');
  });
});

describe('Recovery client & input rules (web/src/lib/recovery.ts)', () => {
  it('enforces 8-digit numeric OTP and 6-digit numeric TOTP rules', () => {
    expect(sanitizeOtpInput('12a34-567890')).toBe('12345678');
    expect(isValidOtp('12345678')).toBe(true);
    expect(isValidOtp('1234567')).toBe(false);
    expect(isValidOtp('1234abcd')).toBe(false);

    expect(sanitizeTotpInput('12-34 567')).toBe('123456');
    expect(isValidTotp('123456')).toBe(true);
    expect(isValidTotp('12345')).toBe(false);

    expect(isValidEmail('user@nevanta.vn')).toBe(true);
    expect(isValidEmail('not-an-email')).toBe(false);

    expect(isValidNewPassword('short')).toBe(false);
    expect(isValidNewPassword('StrongPass123!')).toBe(true);
  });

  it('calls gateway endpoints via POST without putting email/OTP in URL query params', async () => {
    const calls: Array<{ url: string; body: string }> = [];
    const mockFetch = vi.fn(async (url: string | URL, init?: RequestInit) => {
      calls.push({ url: String(url), body: String(init?.body ?? '') });
      return new Response(
        JSON.stringify({ ok: true, message: UNIFORM_RECOVERY_MESSAGE }),
        { status: 202, headers: { 'content-type': 'application/json' } }
      );
    }) as unknown as typeof fetch;

    const reqRes = await requestPasswordRecovery(
      { email: 'USER@NEVANTA.VN', turnstileToken: 'tok-1' },
      mockFetch
    );
    expect(reqRes.status).toBe(202);
    expect(reqRes.data.message).toBe(UNIFORM_RECOVERY_MESSAGE);
    expect(calls[0].url).toBe('/api/auth/recovery/request');
    expect(calls[0].url).not.toContain('?');
    expect(JSON.parse(calls[0].body)).toEqual({
      email: 'user@nevanta.vn',
      turnstileToken: 'tok-1',
    });

    await verifyRecoveryOtp({ email: 'USER@NEVANTA.VN', otp: '12a345678' }, mockFetch);
    expect(calls[1].url).toBe('/api/auth/recovery/verify');
    expect(calls[1].url).not.toContain('12345678');
    expect(JSON.parse(calls[1].body)).toEqual({
      email: 'user@nevanta.vn',
      otp: '12345678',
    });

    await verifyRecoveryMfa({ factorId: 'fac-1', code: '654321' }, mockFetch);
    expect(calls[2].url).toBe('/api/auth/recovery/mfa');

    await completePasswordRecovery({ newPassword: 'NewPassword123!' }, mockFetch);
    expect(calls[3].url).toBe('/api/auth/recovery/complete');

    await cancelPasswordRecovery(mockFetch);
    expect(calls[4].url).toBe('/api/auth/recovery/cancel');
  });

  it('provides distinct uniform guidance and pending revocation messages', () => {
    expect(UNIFORM_RECOVERY_MESSAGE).toContain('8 chữ số');
    expect(SESSION_REVOKED_PENDING_MESSAGE).toContain('đang xử lý đăng xuất');
  });
});

describe('Vercel CSP & rewrite configuration (web/vercel.json)', () => {
  const vercelPath = path.resolve(__dirname, '../../vercel.json');
  const vercel = JSON.parse(fs.readFileSync(vercelPath, 'utf8')) as {
    headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
    rewrites: Array<{ source: string; destination: string }>;
  };

  it('allows challenges.cloudflare.com in script-src and frame-src CSP directives', () => {
    const rootHeaders = vercel.headers.find((h) => h.source === '/(.*)')?.headers ?? [];
    const csp = rootHeaders.find((h) => h.key === 'Content-Security-Policy')?.value ?? '';
    expect(csp).toMatch(/script-src[^;]*https:\/\/challenges\.cloudflare\.com/);
    expect(csp).toMatch(/frame-src[^;]*https:\/\/challenges\.cloudflare\.com/);
  });

  it('does NOT rewrite /api/* routes to /index.html', () => {
    const spaRewrite = vercel.rewrites.find((r) => r.destination === '/index.html');
    expect(spaRewrite).toBeDefined();
    const re = new RegExp(`^${spaRewrite!.source}$`);
    expect(re.test('/api/auth/recovery/request')).toBe(false);
    expect(re.test('/api')).toBe(false);
    expect(re.test('/auth/reset-password')).toBe(true);
    expect(re.test('/careers')).toBe(true);
  });
});
