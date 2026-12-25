// Framework-agnostic handler for the `auth-recovery` Edge Function.
// Shared between Deno runtime (`index.ts`) and Node/Vitest unit tests.
// Called ONLY via Vercel gateway `web/api/auth/recovery/[action].ts`.
//
// Security invariants:
// - Constant-time check of `x-internal-recovery-secret` (403 on missing/mismatch; 503 if unconfigured).
// - Strict allowlist check on `x-original-origin` (`RECOVERY_ALLOWED_ORIGINS`).
// - Never returns or logs passwords, OTPs, access/refresh tokens, secrets, or raw DB/provider errors.
// - Uniform HTTP 202 response for `request` whenever email format and Turnstile are valid.
// - New OTP never invalidates old OTP until Resend accepts the new email (handled by recovery-worker).
// - All sensitive tokens/email payloads are encrypted with AES-256-GCM + `key_version`.

import {
  computeHmacSha256Hex,
  decryptPayload,
  encryptPayload,
  generateNumericOtp,
  generateOpaqueSessionId,
  isOriginAllowed,
  parseAllowlistedOrigins,
  resolveRecoveryEncryptionKey,
  verifyInternalSecret,
} from '../_shared/recoveryCrypto.ts';

export type RecoveryAction = 'request' | 'verify' | 'mfa' | 'complete' | 'cancel';

export const ALLOWED_RECOVERY_ACTIONS: ReadonlySet<RecoveryAction> = new Set([
  'request',
  'verify',
  'mfa',
  'complete',
  'cancel',
]);

export const INTERNAL_SECRET_HEADER = 'x-internal-recovery-secret';
export const ORIGINAL_ORIGIN_HEADER = 'x-original-origin';
export const CLIENT_IP_HEADER = 'x-client-ip';
export const RECOVERY_SESSION_HEADER = 'x-recovery-session-id';
export const RECOVERY_COOKIE_NAME = 'nevanta_recovery_sid';
export const RECOVERY_COOKIE_PATH = '/api/auth/recovery';
export const RECOVERY_SESSION_TTL_SECONDS = 600;
export const OTP_TTL_SECONDS = 600;
export const OTP_DIGITS = 8;

export const UNIFORM_REQUEST_MESSAGE =
  'Nếu địa chỉ email đủ điều kiện, chúng tôi đã gửi mã xác minh 8 chữ số. Vui lòng kiểm tra hộp thư hoặc thư rác.';

export const GENERIC_IT_CONTACT_MESSAGE =
  'Tài khoản này chưa thể tự khôi phục mật khẩu. Vui lòng liên hệ bộ phận IT để được hỗ trợ.';

export const REVOCATION_PENDING_MESSAGE =
  'Mật khẩu đã được thay đổi. Hệ thống đang xử lý đăng xuất các thiết bị khác.';

export const REVOCATION_COMPLETE_MESSAGE =
  'Mật khẩu đã được thay đổi và các thiết bị khác đã được đăng xuất.';

const DEFAULT_SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const DEFAULT_VERIFY_TIMEOUT_MS = 5000;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export interface QuotaReserveResult {
  allowed: boolean;
  reason?: string;
}

export interface EligibilityResult {
  eligible: boolean;
  user_id?: string | null;
  mfa_required?: boolean;
  reason?: string;
}

export interface VerifyOtpAtomicResult {
  ok: boolean;
  challenge_id?: string;
  user_id?: string | null;
  rate_limited?: boolean;
  error_code?: string;
}

export interface TotpFactor {
  id: string;
  status: string;
  friendly_name?: string;
}

export interface RecoverySessionRecord {
  id: string;
  sid_hmac: string;
  user_id: string;
  email_hmac: string;
  key_version: string;
  auth_access_token_enc: string | null;
  auth_refresh_token_enc: string | null;
  aal: string;
  mfa_required: boolean;
  status: string;
  expires_at: string;
}

export interface AuthAdminClient {
  generateRecoveryLink: (
    email: string
  ) => Promise<{ ok: boolean; hashedToken?: string; userId?: string; error_code?: string }>;
  verifyRecoveryOtp: (
    hashedToken: string
  ) => Promise<{
    ok: boolean;
    accessToken?: string;
    refreshToken?: string;
    userId?: string;
    error_code?: string;
  }>;
  listFactors: (
    accessToken: string
  ) => Promise<{ ok: boolean; totpFactors: TotpFactor[]; error_code?: string }>;
  challengeAndVerifyTotp: (
    accessToken: string,
    factorId: string,
    code: string
  ) => Promise<{
    ok: boolean;
    accessToken?: string;
    refreshToken?: string;
    aal?: string;
    error_code?: string;
  }>;
  updateUserPassword: (
    accessToken: string,
    newPassword: string
  ) => Promise<{ ok: boolean; error_code?: string }>;
  signOutGlobal: (accessToken: string) => Promise<{ ok: boolean; error_code?: string }>;
}

export interface AuthRecoveryDeps {
  getEnv: (name: string) => string | undefined;
  fetchImpl: typeof fetch;
  callRpc: <T>(fnName: string, body: Record<string, unknown>) => Promise<T>;
  restRequest: (path: string, init: RequestInit) => Promise<Response>;
  authAdmin: AuthAdminClient;
  now?: () => number;
  siteverifyUrl?: string;
  verifyTimeoutMs?: number;
}

function jsonResponse(
  status: number,
  body: Record<string, unknown>,
  extraHeaders?: Record<string, string>
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...(extraHeaders ?? {}),
    },
  });
}

export function buildRecoveryCookie(sid: string, maxAgeSeconds = RECOVERY_SESSION_TTL_SECONDS): string {
  return `${RECOVERY_COOKIE_NAME}=${sid}; HttpOnly; Secure; SameSite=Strict; Path=${RECOVERY_COOKIE_PATH}; Max-Age=${maxAgeSeconds}`;
}

export function buildClearRecoveryCookie(): string {
  return `${RECOVERY_COOKIE_NAME}=; HttpOnly; Secure; SameSite=Strict; Path=${RECOVERY_COOKIE_PATH}; Max-Age=0`;
}

export function parseRecoverySessionId(req: Request): string | null {
  const headerVal = (req.headers.get(RECOVERY_SESSION_HEADER) ?? '').trim();
  if (headerVal) {
    return headerVal;
  }
  const cookieHeader = req.headers.get('cookie') ?? '';
  for (const pair of cookieHeader.split(';')) {
    const trimmed = pair.trim();
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx <= 0) {
      continue;
    }
    const name = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim();
    if (name === RECOVERY_COOKIE_NAME && val) {
      return decodeURIComponent(val);
    }
  }
  return null;
}

export function extractAction(req: Request, body: Record<string, unknown>): RecoveryAction | null {
  try {
    const url = new URL(req.url);
    const segments = url.pathname.split('/').filter(Boolean);
    const last = segments[segments.length - 1]?.toLowerCase() ?? '';
    if (ALLOWED_RECOVERY_ACTIONS.has(last as RecoveryAction)) {
      return last as RecoveryAction;
    }
  } catch {
    // Ignore malformed URL and fall back to body.action.
  }
  const fromBody = String(body.action ?? '').trim().toLowerCase();
  if (ALLOWED_RECOVERY_ACTIONS.has(fromBody as RecoveryAction)) {
    return fromBody as RecoveryAction;
  }
  return null;
}

function normalizeEmail(raw: unknown): string {
  return String(raw ?? '').trim().toLowerCase();
}

function isValidEmailFormat(email: string): boolean {
  return email.length > 0 && email.length <= 254 && EMAIL_REGEX.test(email);
}

function isValidPasswordPolicy(password: string): boolean {
  return password.length >= 10 && password.length <= 128 && password.trim().length > 0;
}

async function verifyTurnstile(params: {
  fetchImpl: typeof fetch;
  siteverifyUrl: string;
  secretKey: string;
  token: string;
  clientIp: string;
  timeoutMs: number;
}): Promise<boolean> {
  const form = new URLSearchParams();
  form.set('secret', params.secretKey);
  form.set('response', params.token);
  if (params.clientIp) {
    form.set('remoteip', params.clientIp);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), params.timeoutMs);
  try {
    const resp = await params.fetchImpl(params.siteverifyUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
      signal: controller.signal,
    });
    if (!resp.ok) {
      return false;
    }
    const data = (await resp.json()) as { success?: boolean };
    return Boolean(data.success);
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

function getClientIp(req: Request): string {
  return (
    req.headers.get(CLIENT_IP_HEADER) ??
    req.headers.get('x-real-ip') ??
    req.headers.get('cf-connecting-ip') ??
    ''
  )
    .split(',')[0]
    .trim();
}

export function createAuthRecoveryHandler(deps: AuthRecoveryDeps) {
  const now = deps.now ?? (() => Date.now());
  const siteverifyUrl = deps.siteverifyUrl ?? DEFAULT_SITEVERIFY_URL;
  const verifyTimeoutMs = deps.verifyTimeoutMs ?? DEFAULT_VERIFY_TIMEOUT_MS;

  const getKeyByVersion = (version: string) => resolveRecoveryEncryptionKey(deps.getEnv, version);

  function getActiveEncryptionConfig(): { version: string; key: string } | null {
    const version = (deps.getEnv('RECOVERY_ENCRYPTION_KEY_VERSION') ?? '1').trim() || '1';
    const key = getKeyByVersion(version);
    if (!key) {
      return null;
    }
    return { version, key };
  }

  function getHmacSecret(): string | null {
    const secret = (deps.getEnv('RECOVERY_HMAC_SECRET') ?? '').trim();
    return secret || null;
  }

  async function findSessionBySidHmac(sidHmac: string): Promise<RecoverySessionRecord | null> {
    const resp = await deps.restRequest(
      `/rest/v1/recovery_sessions?sid_hmac=eq.${encodeURIComponent(sidHmac)}&select=*&limit=1`,
      { method: 'GET' }
    );
    if (!resp.ok) {
      return null;
    }
    const rows = (await resp.json()) as RecoverySessionRecord[];
    return Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
  }

  async function updateSession(
    sessionId: string,
    patch: Record<string, unknown>
  ): Promise<boolean> {
    const resp = await deps.restRequest(
      `/rest/v1/recovery_sessions?id=eq.${encodeURIComponent(sessionId)}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify(patch),
      }
    );
    return resp.ok;
  }

  async function handleRequestAction(
    body: Record<string, unknown>,
    clientIp: string
  ): Promise<Response> {
    const email = normalizeEmail(body.email);
    const turnstileToken = String(body.turnstileToken ?? '').trim();

    if (!isValidEmailFormat(email)) {
      return jsonResponse(400, {
        ok: false,
        error_code: 'INVALID_EMAIL',
        message: 'Vui lòng nhập địa chỉ email hợp lệ.',
      });
    }

    if (!turnstileToken) {
      return jsonResponse(400, {
        ok: false,
        error_code: 'TURNSTILE_TOKEN_MISSING',
        message: 'Vui lòng hoàn tất xác minh bảo mật.',
      });
    }

    const turnstileSecret = (deps.getEnv('TURNSTILE_SECRET_KEY') ?? '').trim();
    if (!turnstileSecret) {
      return jsonResponse(503, {
        ok: false,
        error_code: 'TURNSTILE_NOT_CONFIGURED',
        message: 'Hệ thống xác minh bảo mật chưa sẵn sàng.',
      });
    }

    const turnstileOk = await verifyTurnstile({
      fetchImpl: deps.fetchImpl,
      siteverifyUrl,
      secretKey: turnstileSecret,
      token: turnstileToken,
      clientIp,
      timeoutMs: verifyTimeoutMs,
    });

    if (!turnstileOk) {
      return jsonResponse(403, {
        ok: false,
        error_code: 'TURNSTILE_INVALID',
        message: 'Xác minh bảo mật không hợp lệ hoặc đã hết hạn.',
      });
    }

    // From this point onward, ALWAYS return identical HTTP 202 regardless of outcome.
    const uniformResponse = () =>
      jsonResponse(202, {
        ok: true,
        message: UNIFORM_REQUEST_MESSAGE,
      });

    try {
      const hmacSecret = getHmacSecret();
      const encConfig = getActiveEncryptionConfig();
      if (!hmacSecret || !encConfig) {
        return uniformResponse();
      }

      const emailHmac = await computeHmacSha256Hex(hmacSecret, email);
      const ipHmac = await computeHmacSha256Hex(hmacSecret, clientIp || 'unknown');

      // 1. Atomic rate-limit & Resend budget reservation
      const quota = await deps.callRpc<QuotaReserveResult>('rpc_recovery_check_and_reserve_quota', {
        p_email_hmac: emailHmac,
        p_ip_hmac: ipHmac,
        p_kind: 'RECOVERY_OTP',
      });
      if (!quota?.allowed) {
        return uniformResponse();
      }

      // 2. Check internal user eligibility (fail-closed)
      const eligibility = await deps.callRpc<EligibilityResult>(
        'rpc_recovery_check_user_eligibility',
        { p_email: email }
      );
      if (!eligibility?.eligible || !eligibility.user_id) {
        return uniformResponse();
      }

      // 3. Generate CSPRNG 8-digit OTP & insert as PENDING (do NOT replace old OTP until Resend accepts)
      const otp = generateNumericOtp(OTP_DIGITS);
      const otpHmac = await computeHmacSha256Hex(hmacSecret, `${emailHmac}:${otp}`);
      const challengeId = crypto.randomUUID();
      const expiresAtIso = new Date(now() + OTP_TTL_SECONDS * 1000).toISOString();

      const insertChallengeResp = await deps.restRequest('/rest/v1/recovery_challenges', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify({
          id: challengeId,
          email_hmac: emailHmac,
          user_id: eligibility.user_id,
          otp_hmac: otpHmac,
          key_version: encConfig.version,
          status: 'PENDING',
          attempts: 0,
          max_attempts: 5,
          expires_at: expiresAtIso,
        }),
      });
      if (!insertChallengeResp.ok) {
        return uniformResponse();
      }

      // 4. Encrypt email payload and enqueue for recovery-worker
      const subject = 'Mã xác minh khôi phục mật khẩu NEVANTA';
      const emailPayload = JSON.stringify({
        template: 'RECOVERY_OTP',
        otp,
        expiresInMinutes: Math.floor(OTP_TTL_SECONDS / 60),
      });

      const [toEmailEnc, subjectEnc, payloadEnc] = await Promise.all([
        encryptPayload(email, encConfig.version, encConfig.key),
        encryptPayload(subject, encConfig.version, encConfig.key),
        encryptPayload(emailPayload, encConfig.version, encConfig.key),
      ]);

      await deps.restRequest('/rest/v1/auth_email_queue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify({
          kind: 'RECOVERY_OTP',
          idempotency_key: `rec-otp-${challengeId}`,
          to_email_enc: toEmailEnc,
          subject_enc: subjectEnc,
          payload_enc: payloadEnc,
          key_version: encConfig.version,
          challenge_id: challengeId,
          status: 'QUEUED',
          attempts: 0,
          max_attempts: 3,
          expires_at: expiresAtIso,
        }),
      });
    } catch {
      // Suppress internal error details to preserve uniform 202 and prevent enumeration.
    }

    return uniformResponse();
  }

  async function handleVerifyAction(
    body: Record<string, unknown>,
    clientIp: string
  ): Promise<Response> {
    const email = normalizeEmail(body.email);
    const otp = String(body.otp ?? '').trim();

    if (!isValidEmailFormat(email) || !/^\d{8}$/.test(otp)) {
      return jsonResponse(400, {
        ok: false,
        error_code: 'INVALID_OTP_INPUT',
        message: 'Vui lòng nhập email hợp lệ và mã xác minh 8 chữ số.',
      });
    }

    const hmacSecret = getHmacSecret();
    const encConfig = getActiveEncryptionConfig();
    if (!hmacSecret || !encConfig) {
      return jsonResponse(503, {
        ok: false,
        error_code: 'RECOVERY_NOT_CONFIGURED',
        message: 'Hệ thống khôi phục mật khẩu chưa sẵn sàng.',
      });
    }

    const emailHmac = await computeHmacSha256Hex(hmacSecret, email);
    const otpHmac = await computeHmacSha256Hex(hmacSecret, `${emailHmac}:${otp}`);
    const ipHmac = await computeHmacSha256Hex(hmacSecret, clientIp || 'unknown');

    let verifyResult: VerifyOtpAtomicResult;
    try {
      verifyResult = await deps.callRpc<VerifyOtpAtomicResult>('rpc_recovery_verify_otp_atomic', {
        p_email_hmac: emailHmac,
        p_otp_hmac: otpHmac,
        p_ip_hmac: ipHmac,
        p_max_code_attempts: 5,
        p_max_ip_attempts: 15,
      });
    } catch {
      return jsonResponse(503, {
        ok: false,
        error_code: 'VERIFY_UNAVAILABLE',
        message: 'Không thể xác minh mã lúc này. Vui lòng thử lại sau.',
      });
    }

    if (!verifyResult?.ok) {
      if (verifyResult?.rate_limited || verifyResult?.error_code === 'RATE_LIMITED') {
        return jsonResponse(429, {
          ok: false,
          error_code: 'RATE_LIMITED',
          message: 'Bạn đã thử quá nhiều lần. Vui lòng thử lại sau.',
        });
      }
      return jsonResponse(401, {
        ok: false,
        error_code: 'OTP_INVALID',
        message: 'Mã xác minh không hợp lệ hoặc đã hết hạn.',
      });
    }

    // Re-check eligibility fail-closed
    let eligibility: EligibilityResult;
    try {
      eligibility = await deps.callRpc<EligibilityResult>('rpc_recovery_check_user_eligibility', {
        p_email: email,
      });
    } catch {
      return jsonResponse(503, {
        ok: false,
        error_code: 'ELIGIBILITY_UNAVAILABLE',
        message: 'Không thể kiểm tra trạng thái tài khoản lúc này.',
      });
    }

    if (!eligibility?.eligible || !eligibility.user_id) {
      return jsonResponse(403, {
        ok: false,
        error_code: 'RECOVERY_BLOCKED',
        message: GENERIC_IT_CONTACT_MESSAGE,
      });
    }

    // Generate & verify official Supabase recovery link server-side
    const linkRes = await deps.authAdmin.generateRecoveryLink(email);
    if (!linkRes.ok || !linkRes.hashedToken) {
      return jsonResponse(502, {
        ok: false,
        error_code: 'RECOVERY_SESSION_INIT_FAILED',
        message: 'Không thể khởi tạo phiên khôi phục mật khẩu.',
      });
    }

    const sessionRes = await deps.authAdmin.verifyRecoveryOtp(linkRes.hashedToken);
    if (!sessionRes.ok || !sessionRes.accessToken) {
      return jsonResponse(502, {
        ok: false,
        error_code: 'RECOVERY_SESSION_VERIFY_FAILED',
        message: 'Không thể xác thực phiên khôi phục mật khẩu.',
      });
    }

    // Inspect real Supabase MFA factors (TOTP only)
    const factorsRes = await deps.authAdmin.listFactors(sessionRes.accessToken);
    if (!factorsRes.ok) {
      return jsonResponse(502, {
        ok: false,
        error_code: 'MFA_LOOKUP_FAILED',
        message: 'Không thể kiểm tra trạng thái MFA của tài khoản.',
      });
    }

    const verifiedTotpFactors = factorsRes.totpFactors.filter(
      (f) => f && f.status === 'verified'
    );
    const mfaRequired = Boolean(eligibility.mfa_required);

    if (mfaRequired && verifiedTotpFactors.length === 0) {
      return jsonResponse(403, {
        ok: false,
        error_code: 'MFA_ENROLLMENT_REQUIRED',
        message: GENERIC_IT_CONTACT_MESSAGE,
      });
    }

    // Encrypt tokens server-side and create opaque recovery session
    const sid = generateOpaqueSessionId(32);
    const sidHmac = await computeHmacSha256Hex(hmacSecret, sid);
    const expiresAtIso = new Date(now() + RECOVERY_SESSION_TTL_SECONDS * 1000).toISOString();

    const accessTokenEnc = await encryptPayload(
      sessionRes.accessToken,
      encConfig.version,
      encConfig.key
    );
    const refreshTokenEnc = sessionRes.refreshToken
      ? await encryptPayload(sessionRes.refreshToken, encConfig.version, encConfig.key)
      : null;

    const insertResp = await deps.restRequest('/rest/v1/recovery_sessions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify({
        sid_hmac: sidHmac,
        user_id: eligibility.user_id,
        email_hmac: emailHmac,
        key_version: encConfig.version,
        auth_access_token_enc: accessTokenEnc,
        auth_refresh_token_enc: refreshTokenEnc,
        aal: 'aal1',
        mfa_required: mfaRequired,
        status: 'ACTIVE',
        expires_at: expiresAtIso,
      }),
    });

    if (!insertResp.ok) {
      return jsonResponse(500, {
        ok: false,
        error_code: 'SESSION_PERSIST_FAILED',
        message: 'Không thể tạo phiên khôi phục mật khẩu.',
      });
    }

    return jsonResponse(
      200,
      {
        ok: true,
        mfaRequired,
        totpFactors: verifiedTotpFactors.map((f) => ({
          id: f.id,
          friendlyName: f.friendly_name ?? 'TOTP',
        })),
        expiresInSeconds: RECOVERY_SESSION_TTL_SECONDS,
      },
      { 'Set-Cookie': buildRecoveryCookie(sid, RECOVERY_SESSION_TTL_SECONDS) }
    );
  }

  async function handleMfaAction(req: Request, body: Record<string, unknown>): Promise<Response> {
    const sid = parseRecoverySessionId(req);
    if (!sid) {
      return jsonResponse(401, {
        ok: false,
        error_code: 'SESSION_MISSING',
        message: 'Phiên khôi phục không tồn tại hoặc đã hết hạn.',
      });
    }

    const factorId = String(body.factorId ?? '').trim();
    const code = String(body.code ?? '').trim();
    if (!factorId || !/^\d{6}$/.test(code)) {
      return jsonResponse(400, {
        ok: false,
        error_code: 'INVALID_MFA_INPUT',
        message: 'Vui lòng nhập mã MFA gồm 6 chữ số.',
      });
    }

    const hmacSecret = getHmacSecret();
    const encConfig = getActiveEncryptionConfig();
    if (!hmacSecret || !encConfig) {
      return jsonResponse(503, {
        ok: false,
        error_code: 'RECOVERY_NOT_CONFIGURED',
        message: 'Hệ thống khôi phục mật khẩu chưa sẵn sàng.',
      });
    }

    const sidHmac = await computeHmacSha256Hex(hmacSecret, sid);
    const session = await findSessionBySidHmac(sidHmac);
    if (
      !session ||
      session.status !== 'ACTIVE' ||
      !session.auth_access_token_enc ||
      Date.parse(session.expires_at) <= now()
    ) {
      return jsonResponse(401, {
        ok: false,
        error_code: 'SESSION_INVALID',
        message: 'Phiên khôi phục không tồn tại hoặc đã hết hạn.',
      });
    }

    let accessToken: string;
    try {
      const dec = await decryptPayload(session.auth_access_token_enc, getKeyByVersion);
      accessToken = dec.plaintext;
    } catch {
      return jsonResponse(500, {
        ok: false,
        error_code: 'SESSION_DECRYPT_FAILED',
        message: 'Không thể xử lý phiên khôi phục.',
      });
    }

    const mfaRes = await deps.authAdmin.challengeAndVerifyTotp(accessToken, factorId, code);
    if (!mfaRes.ok || mfaRes.aal !== 'aal2') {
      return jsonResponse(401, {
        ok: false,
        error_code: 'MFA_INVALID',
        message: 'Mã MFA không chính xác hoặc đã hết hạn.',
      });
    }

    const updatedAccessEnc = mfaRes.accessToken
      ? await encryptPayload(mfaRes.accessToken, encConfig.version, encConfig.key)
      : session.auth_access_token_enc;
    const updatedRefreshEnc = mfaRes.refreshToken
      ? await encryptPayload(mfaRes.refreshToken, encConfig.version, encConfig.key)
      : session.auth_refresh_token_enc;

    const updated = await updateSession(session.id, {
      auth_access_token_enc: updatedAccessEnc,
      auth_refresh_token_enc: updatedRefreshEnc,
      key_version: encConfig.version,
      aal: 'aal2',
      status: 'MFA_VERIFIED',
    });

    if (!updated) {
      return jsonResponse(500, {
        ok: false,
        error_code: 'SESSION_UPDATE_FAILED',
        message: 'Không thể cập nhật trạng thái xác thực MFA.',
      });
    }

    return jsonResponse(200, {
      ok: true,
      aal: 'aal2',
      mfaVerified: true,
    });
  }

  async function handleCompleteAction(
    req: Request,
    body: Record<string, unknown>
  ): Promise<Response> {
    const sid = parseRecoverySessionId(req);
    if (!sid) {
      return jsonResponse(401, {
        ok: false,
        error_code: 'SESSION_MISSING',
        message: 'Phiên khôi phục không tồn tại hoặc đã hết hạn.',
      });
    }

    const newPassword = String(body.newPassword ?? '');
    if (!isValidPasswordPolicy(newPassword)) {
      return jsonResponse(400, {
        ok: false,
        error_code: 'WEAK_PASSWORD',
        message: 'Mật khẩu mới phải có độ dài từ 10 đến 128 ký tự.',
      });
    }

    const hmacSecret = getHmacSecret();
    const encConfig = getActiveEncryptionConfig();
    if (!hmacSecret || !encConfig) {
      return jsonResponse(503, {
        ok: false,
        error_code: 'RECOVERY_NOT_CONFIGURED',
        message: 'Hệ thống khôi phục mật khẩu chưa sẵn sàng.',
      });
    }

    const sidHmac = await computeHmacSha256Hex(hmacSecret, sid);
    const session = await findSessionBySidHmac(sidHmac);
    if (
      !session ||
      (session.status !== 'ACTIVE' && session.status !== 'MFA_VERIFIED') ||
      !session.auth_access_token_enc ||
      Date.parse(session.expires_at) <= now()
    ) {
      return jsonResponse(
        401,
        {
          ok: false,
          error_code: 'SESSION_INVALID',
          message: 'Phiên khôi phục không tồn tại hoặc đã hết hạn.',
        },
        { 'Set-Cookie': buildClearRecoveryCookie() }
      );
    }

    // Re-check eligibility before changing password (fail-closed)
    let eligibility: EligibilityResult;
    try {
      eligibility = await deps.callRpc<EligibilityResult>('rpc_recovery_check_user_eligibility', {
        p_user_id: session.user_id,
      });
    } catch {
      return jsonResponse(503, {
        ok: false,
        error_code: 'ELIGIBILITY_UNAVAILABLE',
        message: 'Không thể kiểm tra trạng thái tài khoản lúc này.',
      });
    }

    if (!eligibility?.eligible) {
      await updateSession(session.id, {
        status: 'CANCELLED',
        locked_at: new Date(now()).toISOString(),
        auth_access_token_enc: null,
        auth_refresh_token_enc: null,
      });
      return jsonResponse(
        403,
        {
          ok: false,
          error_code: 'RECOVERY_BLOCKED',
          message: GENERIC_IT_CONTACT_MESSAGE,
        },
        { 'Set-Cookie': buildClearRecoveryCookie() }
      );
    }

    const mfaRequired = session.mfa_required || Boolean(eligibility.mfa_required);
    if (mfaRequired && session.aal !== 'aal2') {
      return jsonResponse(403, {
        ok: false,
        error_code: 'MFA_REQUIRED',
        message: 'Vui lòng hoàn tất xác thực MFA trước khi đổi mật khẩu.',
      });
    }

    let accessToken: string;
    try {
      const dec = await decryptPayload(session.auth_access_token_enc, getKeyByVersion);
      accessToken = dec.plaintext;
    } catch {
      return jsonResponse(500, {
        ok: false,
        error_code: 'SESSION_DECRYPT_FAILED',
        message: 'Không thể xử lý phiên khôi phục.',
      });
    }

    // Update password using server-held recovery session token
    const updateRes = await deps.authAdmin.updateUserPassword(accessToken, newPassword);
    if (!updateRes.ok) {
      return jsonResponse(400, {
        ok: false,
        error_code: updateRes.error_code ?? 'PASSWORD_UPDATE_FAILED',
        message: 'Không thể cập nhật mật khẩu. Vui lòng thử mật khẩu khác.',
      });
    }

    const nowIso = new Date(now()).toISOString();

    // Lock recovery session immediately and wipe stored tokens
    await updateSession(session.id, {
      status: 'COMPLETED',
      locked_at: nowIso,
      auth_access_token_enc: null,
      auth_refresh_token_enc: null,
    });

    // Enqueue PASSWORD_CHANGED notification email (best-effort; never block completion response)
    try {
      const subjectEnc = await encryptPayload(
        'Mật khẩu tài khoản NEVANTA đã được thay đổi',
        encConfig.version,
        encConfig.key
      );
      const payloadEnc = await encryptPayload(
        JSON.stringify({
          template: 'PASSWORD_CHANGED',
          userId: session.user_id,
          changedAt: nowIso,
        }),
        encConfig.version,
        encConfig.key
      );
      await deps.restRequest('/rest/v1/auth_email_queue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify({
          kind: 'PASSWORD_CHANGED',
          idempotency_key: `pwd-chg-${session.id}`,
          to_email_enc: null,
          subject_enc: subjectEnc,
          payload_enc: payloadEnc,
          key_version: encConfig.version,
          status: 'QUEUED',
          attempts: 0,
          max_attempts: 3,
          expires_at: new Date(now() + 24 * 60 * 60 * 1000).toISOString(),
        }),
      });
    } catch {
      // Do not fail password completion if notification enqueue fails.
    }

    // Attempt global session revocation synchronously; enqueue retry on failure.
    let sessionRevoked = false;
    try {
      const signOutRes = await deps.authAdmin.signOutGlobal(accessToken);
      sessionRevoked = signOutRes.ok;
    } catch {
      sessionRevoked = false;
    }

    if (sessionRevoked) {
      await deps.restRequest('/rest/v1/auth_session_revocation_queue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify({
          user_id: session.user_id,
          recovery_session_id: session.id,
          access_token_enc: null,
          key_version: encConfig.version,
          status: 'SUCCEEDED',
          attempts: 1,
          max_attempts: 3,
          expires_at: new Date(now() + 600_000).toISOString(),
          next_attempt_at: nowIso,
        }),
      });

      return jsonResponse(
        200,
        {
          ok: true,
          passwordChanged: true,
          sessionRevoked: true,
          message: REVOCATION_COMPLETE_MESSAGE,
        },
        { 'Set-Cookie': buildClearRecoveryCookie() }
      );
    }

    // Synchronous revocation failed: enqueue encrypted token for worker retry (3x in 10m -> ACT-14 alert)
    const tokenEncForRetry = await encryptPayload(accessToken, encConfig.version, encConfig.key);
    await deps.restRequest('/rest/v1/auth_session_revocation_queue', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify({
        user_id: session.user_id,
        recovery_session_id: session.id,
        access_token_enc: tokenEncForRetry,
        key_version: encConfig.version,
        status: 'QUEUED',
        attempts: 1,
        max_attempts: 3,
        expires_at: new Date(now() + 600_000).toISOString(),
        next_attempt_at: new Date(now() + 60_000).toISOString(),
        last_error_code: 'SYNC_SIGNOUT_FAILED',
      }),
    });

    return jsonResponse(
      200,
      {
        ok: true,
        passwordChanged: true,
        sessionRevoked: false,
        message: REVOCATION_PENDING_MESSAGE,
      },
      { 'Set-Cookie': buildClearRecoveryCookie() }
    );
  }

  async function handleCancelAction(req: Request): Promise<Response> {
    const sid = parseRecoverySessionId(req);
    const hmacSecret = getHmacSecret();
    if (sid && hmacSecret) {
      try {
        const sidHmac = await computeHmacSha256Hex(hmacSecret, sid);
        const session = await findSessionBySidHmac(sidHmac);
        if (session && session.status !== 'COMPLETED') {
          await updateSession(session.id, {
            status: 'CANCELLED',
            locked_at: new Date(now()).toISOString(),
            auth_access_token_enc: null,
            auth_refresh_token_enc: null,
          });
        }
      } catch {
        // Always clear cookie even if session lookup fails.
      }
    }

    return jsonResponse(
      200,
      {
        ok: true,
        message: 'Đã hủy phiên khôi phục mật khẩu.',
      },
      { 'Set-Cookie': buildClearRecoveryCookie() }
    );
  }

  return async function handleRequest(req: Request): Promise<Response> {
    if (req.method !== 'POST') {
      return jsonResponse(405, {
        ok: false,
        error_code: 'METHOD_NOT_ALLOWED',
        message: 'Only POST is supported.',
      });
    }

    // 1. Fail-closed internal secret gate
    const expectedSecret = (deps.getEnv('RECOVERY_INTERNAL_SECRET') ?? '').trim();
    if (!expectedSecret) {
      return jsonResponse(503, {
        ok: false,
        error_code: 'INTERNAL_SECRET_NOT_CONFIGURED',
        message: 'Service temporarily unavailable.',
      });
    }

    const providedSecret = req.headers.get(INTERNAL_SECRET_HEADER);
    if (!verifyInternalSecret(providedSecret, expectedSecret)) {
      return jsonResponse(403, {
        ok: false,
        error_code: 'FORBIDDEN',
        message: 'Forbidden.',
      });
    }

    // 2. Allowlisted original origin gate
    const allowlist = parseAllowlistedOrigins(deps.getEnv('RECOVERY_ALLOWED_ORIGINS'));
    const originalOrigin = req.headers.get(ORIGINAL_ORIGIN_HEADER);
    if (!isOriginAllowed(originalOrigin, allowlist)) {
      return jsonResponse(403, {
        ok: false,
        error_code: 'ORIGIN_NOT_ALLOWED',
        message: 'Origin not allowed.',
      });
    }

    let body: Record<string, unknown> = {};
    try {
      const raw = await req.text();
      if (raw.trim().length > 0) {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          throw new Error('Invalid JSON object');
        }
        body = parsed as Record<string, unknown>;
      }
    } catch {
      return jsonResponse(400, {
        ok: false,
        error_code: 'INVALID_JSON',
        message: 'Dữ liệu yêu cầu không hợp lệ.',
      });
    }

    const action = extractAction(req, body);
    if (!action) {
      return jsonResponse(404, {
        ok: false,
        error_code: 'UNKNOWN_ACTION',
        message: 'Unknown recovery action.',
      });
    }

    const clientIp = getClientIp(req);

    switch (action) {
      case 'request':
        return handleRequestAction(body, clientIp);
      case 'verify':
        return handleVerifyAction(body, clientIp);
      case 'mfa':
        return handleMfaAction(req, body);
      case 'complete':
        return handleCompleteAction(req, body);
      case 'cancel':
        return handleCancelAction(req);
    }
  };
}
