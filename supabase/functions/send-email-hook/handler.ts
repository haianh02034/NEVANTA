// Framework-agnostic handler for the `send-email-hook` Supabase Auth Hook Edge Function.
// Shared between Deno runtime (`index.ts`) and Node/Vitest unit tests.
//
// Security guarantees:
// - Fail-closed (503) if `SEND_EMAIL_HOOK_SECRET` is not configured.
// - Verifies Standard Webhooks HMAC-SHA256 signature (`webhook-id`, `webhook-timestamp`, `webhook-signature`).
// - Blocks native `/auth/v1/recover` (`email_action_type === 'recovery'`) from sending Supabase tokens/links externally.
// - Routes allowed Auth emails through `rpc_recovery_check_and_reserve_quota` (shared 80/24h, 2400/month budget).
// - Dispatches via Resend Send Email API with `Idempotency-Key` and records `x-resend-daily-quota` / `x-resend-monthly-quota`.
// - Never logs or returns passwords, OTPs, token_hash, tokens, email addresses, or email content.

import {
  computeHmacSha256Hex,
  verifyStandardWebhookSignature,
} from '../_shared/recoveryCrypto.ts';

export const DEFAULT_RESEND_API_URL = 'https://api.resend.com/emails';
export const DEFAULT_RESEND_TIMEOUT_MS = 8000;

export interface SendEmailHookPayload {
  user?: {
    id?: string;
    email?: string;
  };
  email_data?: {
    token?: string;
    token_hash?: string;
    redirect_to?: string;
    email_action_type?: string;
    site_url?: string;
    token_new?: string;
    token_hash_new?: string;
  };
}

export interface QuotaReserveResult {
  allowed: boolean;
  reason?: string;
}

export interface SendEmailHookDeps {
  getEnv: (name: string) => string | undefined;
  fetchImpl: typeof fetch;
  callRpc: <T>(fnName: string, body: Record<string, unknown>) => Promise<T>;
  now?: () => number;
  maxSkewSeconds?: number;
  resendApiUrl?: string;
  resendTimeoutMs?: number;
}

function jsonResponse(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function parseQuotaHeader(headers: Headers, name: string): number | null {
  const raw = headers.get(name);
  if (!raw) {
    return null;
  }
  const parsed = Number(raw.trim());
  return Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : null;
}

function buildAuthHookEmailContent(actionType: string, payload: SendEmailHookPayload): {
  subject: string;
  html: string;
  text: string;
} {
  const emailData = payload.email_data ?? {};
  const siteUrl = (emailData.site_url ?? '').trim();
  const redirectTo = (emailData.redirect_to ?? siteUrl).trim();
  const tokenHash = (emailData.token_hash ?? '').trim();
  const token = (emailData.token ?? '').trim();

  switch (actionType) {
    case 'invite': {
      const link = redirectTo || siteUrl || '#';
      return {
        subject: 'Lời mời kích hoạt tài khoản NEVANTA',
        text: `Bạn đã được mời tham gia hệ thống NEVANTA. Truy cập liên kết để hoàn tất kích hoạt: ${link}`,
        html: `<p>Bạn đã được mời tham gia hệ thống <strong>NEVANTA</strong>.</p><p><a href="${escapeHtml(link)}">Kích hoạt tài khoản</a></p>`,
      };
    }
    case 'signup': {
      return {
        subject: 'Xác nhận email tài khoản NEVANTA',
        text: token
          ? `Mã xác nhận email của bạn là: ${token}`
          : 'Vui lòng hoàn tất xác nhận email trên hệ thống NEVANTA.',
        html: token
          ? `<p>Mã xác nhận email của bạn là: <strong>${escapeHtml(token)}</strong></p>`
          : '<p>Vui lòng hoàn tất xác nhận email trên hệ thống NEVANTA.</p>',
      };
    }
    case 'email_change': {
      return {
        subject: 'Xác nhận thay đổi địa chỉ email NEVANTA',
        text: token
          ? `Mã xác nhận thay đổi email của bạn là: ${token}`
          : 'Vui lòng xác nhận yêu cầu thay đổi địa chỉ email trên NEVANTA.',
        html: token
          ? `<p>Mã xác nhận thay đổi email của bạn là: <strong>${escapeHtml(token)}</strong></p>`
          : '<p>Vui lòng xác nhận yêu cầu thay đổi địa chỉ email trên NEVANTA.</p>',
      };
    }
    case 'magiclink': {
      const link = redirectTo || siteUrl || '#';
      return {
        subject: 'Liên kết đăng nhập NEVANTA',
        text: tokenHash
          ? `Truy cập NEVANTA để hoàn tất đăng nhập: ${link}`
          : `Liên kết đăng nhập NEVANTA: ${link}`,
        html: `<p>Nhấn vào liên kết sau để đăng nhập hệ thống <strong>NEVANTA</strong>:</p><p><a href="${escapeHtml(link)}">Đăng nhập</a></p>`,
      };
    }
    default: {
      return {
        subject: 'Thông báo bảo mật tài khoản NEVANTA',
        text: 'Hệ thống NEVANTA đã ghi nhận một sự kiện liên quan đến tài khoản của bạn.',
        html: '<p>Hệ thống <strong>NEVANTA</strong> đã ghi nhận một sự kiện liên quan đến tài khoản của bạn.</p>',
      };
    }
  }
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function createSendEmailHookHandler(deps: SendEmailHookDeps) {
  const now = deps.now ?? (() => Date.now());
  const maxSkewSeconds = deps.maxSkewSeconds ?? 300;
  const resendApiUrl = deps.resendApiUrl ?? DEFAULT_RESEND_API_URL;
  const resendTimeoutMs = deps.resendTimeoutMs ?? DEFAULT_RESEND_TIMEOUT_MS;

  return async function handleRequest(req: Request): Promise<Response> {
    if (req.method !== 'POST') {
      return jsonResponse(405, {
        ok: false,
        error_code: 'METHOD_NOT_ALLOWED',
        message: 'Only POST is supported.',
      });
    }

    // 1. Fail-closed: require Standard Webhooks signing secret
    const hookSecret = (deps.getEnv('SEND_EMAIL_HOOK_SECRET') ?? '').trim();
    if (!hookSecret) {
      return jsonResponse(503, {
        ok: false,
        error_code: 'HOOK_SECRET_NOT_CONFIGURED',
        message: 'Hook verification secret is not configured.',
      });
    }

    const webhookId = req.headers.get('webhook-id') ?? '';
    const webhookTimestamp = req.headers.get('webhook-timestamp') ?? '';
    const webhookSignature = req.headers.get('webhook-signature') ?? '';
    const rawBody = await req.text();

    const sigCheck = await verifyStandardWebhookSignature({
      secret: hookSecret,
      webhookId,
      webhookTimestamp,
      webhookSignature,
      rawBody,
      nowMs: now(),
      maxSkewSeconds,
    });

    if (!sigCheck.ok) {
      return jsonResponse(401, {
        ok: false,
        error_code: sigCheck.error_code ?? 'WEBHOOK_SIGNATURE_INVALID',
        message: 'Invalid webhook signature.',
      });
    }

    let payload: SendEmailHookPayload;
    try {
      const parsed = JSON.parse(rawBody);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Invalid JSON object');
      }
      payload = parsed as SendEmailHookPayload;
    } catch {
      return jsonResponse(400, {
        ok: false,
        error_code: 'INVALID_JSON',
        message: 'Invalid webhook payload.',
      });
    }

    const actionType = String(payload.email_data?.email_action_type ?? '')
      .trim()
      .toLowerCase();

    // 2. Explicitly block native Supabase recovery emails (/auth/v1/recover)
    if (actionType === 'recovery') {
      return jsonResponse(200, {
        ok: true,
        blocked: true,
        event_code: 'NATIVE_RECOVERY_EMAIL_BLOCKED',
      });
    }

    const recipientEmail = String(payload.user?.email ?? '').trim().toLowerCase();
    if (!recipientEmail) {
      return jsonResponse(400, {
        ok: false,
        error_code: 'RECIPIENT_MISSING',
        message: 'Missing recipient email.',
      });
    }

    const hmacSecret = (deps.getEnv('RECOVERY_HMAC_SECRET') ?? '').trim();
    const resendApiKey = (deps.getEnv('RESEND_API_KEY') ?? '').trim();
    const resendFrom = (deps.getEnv('RESEND_FROM_EMAIL') ?? '').trim();

    if (!hmacSecret || !resendApiKey || !resendFrom) {
      return jsonResponse(503, {
        ok: false,
        error_code: 'EMAIL_SERVICE_NOT_CONFIGURED',
        message: 'Email dispatch service is not configured.',
      });
    }

    // 3. Reserve shared Auth email budget (80/24h, 2400/month; 20/24h & 600/month reserved from OTP)
    const emailHmac = await computeHmacSha256Hex(hmacSecret, recipientEmail);
    let quotaRes: QuotaReserveResult;
    try {
      quotaRes = await deps.callRpc<QuotaReserveResult>('rpc_recovery_check_and_reserve_quota', {
        p_email_hmac: emailHmac,
        p_ip_hmac: null,
        p_kind: 'AUTH_HOOK_PASSTHROUGH',
      });
    } catch {
      return jsonResponse(503, {
        ok: false,
        error_code: 'QUOTA_GUARD_UNAVAILABLE',
        message: 'Unable to verify email quota.',
      });
    }

    if (!quotaRes?.allowed) {
      return jsonResponse(429, {
        ok: false,
        error_code: 'AUTH_EMAIL_QUOTA_EXCEEDED',
        message: 'Email quota exceeded.',
      });
    }

    // 4. Send via Resend API with idempotency key and capture quota headers
    const content = buildAuthHookEmailContent(actionType, payload);
    const idempotencyKey = `hook-${webhookId.trim()}`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), resendTimeoutMs);
    let resendResp: Response;
    try {
      resendResp = await deps.fetchImpl(resendApiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${resendApiKey}`,
          'Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify({
          from: resendFrom,
          to: [recipientEmail],
          subject: content.subject,
          text: content.text,
          html: content.html,
        }),
        signal: controller.signal,
      });
    } catch {
      return jsonResponse(502, {
        ok: false,
        error_code: 'RESEND_REQUEST_FAILED',
        message: 'Email provider request failed.',
      });
    } finally {
      clearTimeout(timer);
    }

    const dailyQuota = parseQuotaHeader(resendResp.headers, 'x-resend-daily-quota');
    const monthlyQuota = parseQuotaHeader(resendResp.headers, 'x-resend-monthly-quota');

    let resendMessageId: string | null = null;
    if (resendResp.ok) {
      try {
        const respData = (await resendResp.json()) as { id?: string };
        resendMessageId = respData.id ?? null;
      } catch {
        resendMessageId = null;
      }
    }

    try {
      await deps.callRpc('rpc_recovery_record_resend_quota', {
        p_queue_id: null,
        p_status: resendResp.ok ? 'SENT' : 'FAILED',
        p_resend_message_id: resendMessageId,
        p_resend_daily_quota: dailyQuota,
        p_resend_monthly_quota: monthlyQuota,
        p_error_code: resendResp.ok ? null : `RESEND_${resendResp.status}`,
      });
    } catch {
      // Do not fail hook response solely because quota header logging failed.
    }

    if (!resendResp.ok) {
      return jsonResponse(502, {
        ok: false,
        error_code: `RESEND_${resendResp.status}`,
        message: 'Email provider rejected message.',
      });
    }

    return jsonResponse(200, {
      ok: true,
      event_code: 'AUTH_EMAIL_DISPATCHED',
    });
  };
}
