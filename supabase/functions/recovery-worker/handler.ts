// Framework-agnostic handler for the `recovery-worker` Edge Function.
// Shared between Deno runtime (`index.ts`) and Node/Vitest unit tests.
//
// Responsibilities:
// 1. Authenticated strictly by `x-internal-recovery-secret` or `x-cron-secret`.
// 2. Processes `auth_email_queue`: sends via Resend API with idempotency key,
//    records `x-resend-daily-quota` / `x-resend-monthly-quota`, purges ciphertext on SENT,
//    and for `RECOVERY_OTP` marks older PENDING challenges as REPLACED only AFTER Resend accepts!
// 3. Processes `auth_session_revocation_queue`: retries global sign-out up to 3x in 10 minutes;
//    on exhaustion calls `rpc_recovery_alert_it_admin` (ACT-14) and purges encrypted token.
// 4. Calls `rpc_recovery_purge_expired` to wipe expired ciphertext.
// Never logs passwords, OTPs, tokens, email addresses, or email content.

import {
  decryptPayload,
  resolveRecoveryEncryptionKey,
  verifyInternalSecret,
} from '../_shared/recoveryCrypto.ts';

export const INTERNAL_SECRET_HEADER = 'x-internal-recovery-secret';
export const CRON_SECRET_HEADER = 'x-cron-secret';
export const DEFAULT_RESEND_API_URL = 'https://api.resend.com/emails';
export const DEFAULT_RESEND_TIMEOUT_MS = 8000;
export const DEFAULT_BATCH_SIZE = 20;
export const RETRY_BACKOFF_MS = 120_000; // 2 minutes between retries within 10-minute window

export interface EmailQueueRow {
  id: string;
  kind: 'RECOVERY_OTP' | 'PASSWORD_CHANGED' | 'AUTH_HOOK_PASSTHROUGH';
  idempotency_key: string;
  to_email_enc: string | null;
  subject_enc: string | null;
  payload_enc: string | null;
  key_version: string;
  challenge_id: string | null;
  status: string;
  attempts: number;
  max_attempts: number;
  expires_at: string;
}

export interface RevocationQueueRow {
  id: string;
  user_id: string;
  recovery_session_id: string | null;
  access_token_enc: string | null;
  key_version: string;
  status: string;
  attempts: number;
  max_attempts: number;
  expires_at: string;
  next_attempt_at: string;
}

export interface RecoveryWorkerDeps {
  getEnv: (name: string) => string | undefined;
  fetchImpl: typeof fetch;
  callRpc: <T>(fnName: string, body: Record<string, unknown>) => Promise<T>;
  restRequest: (path: string, init: RequestInit) => Promise<Response>;
  signOutGlobal: (accessToken: string) => Promise<{ ok: boolean; error_code?: string }>;
  lookupUserEmailById?: (userId: string) => Promise<string | null>;
  now?: () => number;
  resendApiUrl?: string;
  resendTimeoutMs?: number;
  batchSize?: number;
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

function renderEmailBody(parsed: Record<string, unknown>): { text: string; html: string } {
  const template = String(parsed.template ?? '');
  if (template === 'RECOVERY_OTP') {
    const otp = String(parsed.otp ?? '');
    const mins = Number(parsed.expiresInMinutes ?? 10);
    return {
      text: `Mã xác minh khôi phục mật khẩu NEVANTA của bạn là: ${otp}. Mã có hiệu lực trong ${mins} phút. Không chia sẻ mã này với bất kỳ ai.`,
      html: `<p>Mã xác minh khôi phục mật khẩu <strong>NEVANTA</strong> của bạn là:</p><p style="font-size:24px;font-weight:bold;letter-spacing:4px;">${otp}</p><p>Mã có hiệu lực trong ${mins} phút. Không chia sẻ mã này với bất kỳ ai.</p>`,
    };
  }
  if (template === 'PASSWORD_CHANGED') {
    return {
      text: 'Mật khẩu tài khoản NEVANTA của bạn vừa được thay đổi. Nếu bạn không thực hiện thao tác này, vui lòng liên hệ bộ phận IT ngay lập tức.',
      html: '<p>Mật khẩu tài khoản <strong>NEVANTA</strong> của bạn vừa được thay đổi.</p><p>Nếu bạn không thực hiện thao tác này, vui lòng liên hệ bộ phận IT ngay lập tức.</p>',
    };
  }
  return {
    text: 'Thông báo từ hệ thống NEVANTA.',
    html: '<p>Thông báo từ hệ thống <strong>NEVANTA</strong>.</p>',
  };
}

export function createRecoveryWorkerHandler(deps: RecoveryWorkerDeps) {
  const now = deps.now ?? (() => Date.now());
  const resendApiUrl = deps.resendApiUrl ?? DEFAULT_RESEND_API_URL;
  const resendTimeoutMs = deps.resendTimeoutMs ?? DEFAULT_RESEND_TIMEOUT_MS;
  const batchSize = deps.batchSize ?? DEFAULT_BATCH_SIZE;
  const getKeyByVersion = (version: string) => resolveRecoveryEncryptionKey(deps.getEnv, version);

  async function replaceOlderChallengesForAcceptedOtp(challengeId: string): Promise<void> {
    const lookupResp = await deps.restRequest(
      `/rest/v1/recovery_challenges?id=eq.${encodeURIComponent(challengeId)}&select=email_hmac&limit=1`,
      { method: 'GET' }
    );
    if (!lookupResp.ok) {
      return;
    }
    const rows = (await lookupResp.json()) as Array<{ email_hmac?: string }>;
    const emailHmac = rows[0]?.email_hmac;
    if (!emailHmac) {
      return;
    }
    await deps.restRequest(
      `/rest/v1/recovery_challenges?email_hmac=eq.${encodeURIComponent(emailHmac)}&status=eq.PENDING&id=neq.${encodeURIComponent(challengeId)}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify({ status: 'REPLACED' }),
      }
    );
  }

  async function processEmailQueue(): Promise<{ sent: number; failed: number; deadLetter: number }> {
    const stats = { sent: 0, failed: 0, deadLetter: 0 };
    const resendApiKey = (deps.getEnv('RESEND_API_KEY') ?? '').trim();
    const resendFrom = (deps.getEnv('RESEND_FROM_EMAIL') ?? '').trim();
    if (!resendApiKey || !resendFrom) {
      return stats;
    }

    const nowIso = new Date(now()).toISOString();
    const fetchResp = await deps.restRequest(
      `/rest/v1/auth_email_queue?status=eq.QUEUED&expires_at=gt.${encodeURIComponent(nowIso)}&order=created_at.asc&limit=${batchSize}`,
      { method: 'GET' }
    );
    if (!fetchResp.ok) {
      return stats;
    }

    const rows = (await fetchResp.json()) as EmailQueueRow[];
    for (const row of rows) {
      const nextAttempts = row.attempts + 1;
      try {
        if (!row.subject_enc || !row.payload_enc) {
          throw new Error('MISSING_CIPHERTEXT');
        }

        const [subjectDec, payloadDec] = await Promise.all([
          decryptPayload(row.subject_enc, getKeyByVersion),
          decryptPayload(row.payload_enc, getKeyByVersion),
        ]);

        const parsedPayload = JSON.parse(payloadDec.plaintext) as Record<string, unknown>;

        let toEmail: string | null = null;
        if (row.to_email_enc) {
          const toDec = await decryptPayload(row.to_email_enc, getKeyByVersion);
          toEmail = toDec.plaintext;
        } else if (
          row.kind === 'PASSWORD_CHANGED' &&
          typeof parsedPayload.userId === 'string' &&
          deps.lookupUserEmailById
        ) {
          toEmail = await deps.lookupUserEmailById(parsedPayload.userId);
        }

        if (!toEmail) {
          throw new Error('RECIPIENT_UNAVAILABLE');
        }

        const rendered = renderEmailBody(parsedPayload);
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), resendTimeoutMs);
        let resendResp: Response;
        try {
          resendResp = await deps.fetchImpl(resendApiUrl, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${resendApiKey}`,
              'Idempotency-Key': row.idempotency_key,
            },
            body: JSON.stringify({
              from: resendFrom,
              to: [toEmail],
              subject: subjectDec.plaintext,
              text: rendered.text,
              html: rendered.html,
            }),
            signal: controller.signal,
          });
        } finally {
          clearTimeout(timer);
        }

        const dailyQuota = parseQuotaHeader(resendResp.headers, 'x-resend-daily-quota');
        const monthlyQuota = parseQuotaHeader(resendResp.headers, 'x-resend-monthly-quota');

        if (resendResp.ok) {
          let resendMessageId: string | null = null;
          try {
            const respData = (await resendResp.json()) as { id?: string };
            resendMessageId = respData.id ?? null;
          } catch {
            resendMessageId = null;
          }

          // Atomically mark SENT, record Resend quota headers, and purge ciphertext
          await deps.callRpc('rpc_recovery_record_resend_quota', {
            p_queue_id: row.id,
            p_status: 'SENT',
            p_resend_message_id: resendMessageId,
            p_resend_daily_quota: dailyQuota,
            p_resend_monthly_quota: monthlyQuota,
            p_error_code: null,
          });

          // Only replace old OTP challenges AFTER Resend accepts the new OTP email!
          if (row.kind === 'RECOVERY_OTP' && row.challenge_id) {
            await replaceOlderChallengesForAcceptedOtp(row.challenge_id);
          }

          stats.sent += 1;
        } else {
          const errorCode = `RESEND_${resendResp.status}`;
          const isDead = nextAttempts >= row.max_attempts;

          await deps.callRpc('rpc_recovery_record_resend_quota', {
            p_queue_id: row.id,
            p_status: isDead ? 'DEAD_LETTER' : 'FAILED',
            p_resend_message_id: null,
            p_resend_daily_quota: dailyQuota,
            p_resend_monthly_quota: monthlyQuota,
            p_error_code: errorCode,
          });

          await deps.restRequest(`/rest/v1/auth_email_queue?id=eq.${encodeURIComponent(row.id)}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
            body: JSON.stringify({
              attempts: nextAttempts,
              status: isDead ? 'DEAD_LETTER' : 'QUEUED',
              last_error_code: errorCode,
              ...(isDead
                ? { to_email_enc: null, subject_enc: null, payload_enc: null }
                : {}),
            }),
          });

          if (isDead) {
            stats.deadLetter += 1;
          } else {
            stats.failed += 1;
          }
        }
      } catch (err) {
        const errorCode =
          err instanceof Error && /^[A-Z0-9_]+$/.test(err.message)
            ? err.message
            : 'EMAIL_DISPATCH_ERROR';
        const isDead = nextAttempts >= row.max_attempts;

        await deps.restRequest(`/rest/v1/auth_email_queue?id=eq.${encodeURIComponent(row.id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
          body: JSON.stringify({
            attempts: nextAttempts,
            status: isDead ? 'DEAD_LETTER' : 'QUEUED',
            last_error_code: errorCode,
            ...(isDead ? { to_email_enc: null, subject_enc: null, payload_enc: null } : {}),
          }),
        });

        if (isDead) {
          stats.deadLetter += 1;
        } else {
          stats.failed += 1;
        }
      }
    }

    return stats;
  }

  async function processRevocationQueue(): Promise<{
    succeeded: number;
    retried: number;
    alerted: number;
  }> {
    const stats = { succeeded: 0, retried: 0, alerted: 0 };
    const currentMs = now();
    const nowIso = new Date(currentMs).toISOString();

    const fetchResp = await deps.restRequest(
      `/rest/v1/auth_session_revocation_queue?status=eq.QUEUED&next_attempt_at=lte.${encodeURIComponent(nowIso)}&order=created_at.asc&limit=${batchSize}`,
      { method: 'GET' }
    );
    if (!fetchResp.ok) {
      return stats;
    }

    const rows = (await fetchResp.json()) as RevocationQueueRow[];
    for (const row of rows) {
      const expired = Date.parse(row.expires_at) <= currentMs;
      if (expired || row.attempts >= row.max_attempts || !row.access_token_enc) {
        const eventCode = expired ? 'REVOCATION_WINDOW_EXPIRED' : 'REVOCATION_RETRIES_EXHAUSTED';
        await deps.callRpc('rpc_recovery_alert_it_admin', {
          p_event_code: eventCode,
          p_object_id: row.id,
          p_summary: `Không thể thu hồi phiên sau khi đổi mật khẩu (user_id=${row.user_id}).`,
        });
        await deps.restRequest(
          `/rest/v1/auth_session_revocation_queue?id=eq.${encodeURIComponent(row.id)}`,
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
            body: JSON.stringify({
              status: 'ALERTED',
              access_token_enc: null,
              last_error_code: expired
                ? 'REVOCATION_WINDOW_EXPIRED'
                : 'REVOCATION_RETRIES_EXHAUSTED',
            }),
          }
        );
        stats.alerted += 1;
        continue;
      }

      const nextAttempts = row.attempts + 1;
      let revoked = false;
      let errorCode = 'SIGNOUT_RETRY_FAILED';

      try {
        const dec = await decryptPayload(row.access_token_enc, getKeyByVersion);
        const res = await deps.signOutGlobal(dec.plaintext);
        revoked = res.ok;
        if (!res.ok && res.error_code) {
          errorCode = res.error_code;
        }
      } catch {
        revoked = false;
        errorCode = 'REVOCATION_DECRYPT_OR_CALL_FAILED';
      }

      if (revoked) {
        await deps.restRequest(
          `/rest/v1/auth_session_revocation_queue?id=eq.${encodeURIComponent(row.id)}`,
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
            body: JSON.stringify({
              status: 'SUCCEEDED',
              attempts: nextAttempts,
              access_token_enc: null,
              last_error_code: null,
            }),
          }
        );
        stats.succeeded += 1;
      } else if (nextAttempts >= row.max_attempts || currentMs + RETRY_BACKOFF_MS >= Date.parse(row.expires_at)) {
        await deps.callRpc('rpc_recovery_alert_it_admin', {
          p_event_code: 'REVOCATION_RETRIES_EXHAUSTED',
          p_object_id: row.id,
          p_summary: `Không thể thu hồi phiên sau khi đổi mật khẩu (user_id=${row.user_id}).`,
        });
        await deps.restRequest(
          `/rest/v1/auth_session_revocation_queue?id=eq.${encodeURIComponent(row.id)}`,
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
            body: JSON.stringify({
              status: 'ALERTED',
              attempts: nextAttempts,
              access_token_enc: null,
              last_error_code: errorCode,
            }),
          }
        );
        stats.alerted += 1;
      } else {
        await deps.restRequest(
          `/rest/v1/auth_session_revocation_queue?id=eq.${encodeURIComponent(row.id)}`,
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
            body: JSON.stringify({
              attempts: nextAttempts,
              next_attempt_at: new Date(currentMs + RETRY_BACKOFF_MS).toISOString(),
              last_error_code: errorCode,
            }),
          }
        );
        stats.retried += 1;
      }
    }

    return stats;
  }

  return async function handleRequest(req: Request): Promise<Response> {
    if (req.method !== 'POST') {
      return jsonResponse(405, {
        ok: false,
        error_code: 'METHOD_NOT_ALLOWED',
        message: 'Only POST is supported.',
      });
    }

    // Fail-closed: require internal secret or cron secret
    const expectedInternal = (deps.getEnv('RECOVERY_INTERNAL_SECRET') ?? '').trim();
    const expectedCron = (deps.getEnv('RECOVERY_CRON_SECRET') ?? '').trim();
    if (!expectedInternal && !expectedCron) {
      return jsonResponse(503, {
        ok: false,
        error_code: 'WORKER_SECRET_NOT_CONFIGURED',
        message: 'Worker authentication secret is not configured.',
      });
    }

    const providedInternal = req.headers.get(INTERNAL_SECRET_HEADER);
    const providedCron = req.headers.get(CRON_SECRET_HEADER);
    const authorized =
      verifyInternalSecret(providedInternal, expectedInternal) ||
      verifyInternalSecret(providedCron, expectedCron);

    if (!authorized) {
      return jsonResponse(403, {
        ok: false,
        error_code: 'FORBIDDEN',
        message: 'Forbidden.',
      });
    }

    const emailStats = await processEmailQueue();
    const revocationStats = await processRevocationQueue();

    let purged = false;
    try {
      await deps.callRpc('rpc_recovery_purge_expired', {});
      purged = true;
    } catch {
      purged = false;
    }

    return jsonResponse(200, {
      ok: true,
      email: emailStats,
      revocation: revocationStats,
      purged,
    });
  };
}
