// Framework-agnostic handler for the `submit-public-application` Edge Function.
// Shared between Deno runtime (`index.ts`) and Node/Vitest unit tests.
// Never logs or returns raw Turnstile tokens, secrets, or stack traces.

export interface PublicApplicationRequest {
  publicationId: string;
  fullName: string;
  phone: string;
  consentGranted: boolean;
  idempotencyKey?: string;
  turnstileToken?: string;
  locale?: string;
  noticeVersion?: string;
  fileMeta?: Record<string, unknown>;
}

export interface TurnstileConsumeResult {
  ok: boolean;
  replay?: boolean;
  same_idempotency_key?: boolean;
  error_code?: string;
  message?: string;
}

export interface SubmitApplicationRpcResult {
  ok: boolean;
  submission_id?: string;
  receipt_id?: string;
  consent_id?: string;
  correlation_id?: string;
  duplicate?: boolean;
  error_code?: string;
  message?: string;
}

export interface HandlerDeps {
  getEnv: (name: string) => string | undefined;
  fetchImpl: typeof fetch;
  consumeTurnstileToken: (
    tokenHash: string,
    idempotencyKey: string | null
  ) => Promise<TurnstileConsumeResult>;
  submitApplication: (payload: {
    p_publication_id: string;
    p_full_name: string;
    p_phone: string;
    p_consent_accepted: boolean;
    p_idempotency_key: string;
    p_locale: string;
    p_notice_version: string;
    p_file_meta: Record<string, unknown>;
  }) => Promise<SubmitApplicationRpcResult>;
  siteverifyUrl?: string;
  verifyTimeoutMs?: number;
}

const DEFAULT_SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const DEFAULT_VERIFY_TIMEOUT_MS = 5000;

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function jsonResponse(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function mapErrorStatus(errorCode?: string): number {
  switch (errorCode) {
    case 'CONSENT_REQUIRED':
    case 'VALIDATION_ERROR':
    case 'INVALID_FILE_SIZE':
    case 'FILE_TOO_LARGE':
    case 'INVALID_FILE_TYPE':
    case 'MALWARE_DETECTED':
    case 'PUBLICATION_CLOSED':
      return 400;
    case 'RATE_LIMITED':
      return 429;
    case 'ENCRYPTION_UNAVAILABLE':
      return 503;
    default:
      return 400;
  }
}

export function createSubmitPublicApplicationHandler(deps: HandlerDeps) {
  const siteverifyUrl = deps.siteverifyUrl ?? DEFAULT_SITEVERIFY_URL;
  const verifyTimeoutMs = deps.verifyTimeoutMs ?? DEFAULT_VERIFY_TIMEOUT_MS;

  return async function handleRequest(req: Request): Promise<Response> {
    if (req.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (req.method !== 'POST') {
      return jsonResponse(405, {
        ok: false,
        error_code: 'METHOD_NOT_ALLOWED',
        message: 'Only POST is supported.',
      });
    }

    // Fail-closed: refuse submissions when server-side secret key is missing
    const secretKey = (deps.getEnv('TURNSTILE_SECRET_KEY') ?? '').trim();
    if (!secretKey) {
      return jsonResponse(503, {
        ok: false,
        error_code: 'TURNSTILE_NOT_CONFIGURED',
        message: 'Security verification is not configured on the server.',
      });
    }

    let body: Partial<PublicApplicationRequest>;
    try {
      const parsed = await req.json();
      if (!parsed || typeof parsed !== 'object') {
        throw new Error('Invalid JSON object');
      }
      body = parsed as Partial<PublicApplicationRequest>;
    } catch {
      return jsonResponse(400, {
        ok: false,
        error_code: 'INVALID_JSON',
        message: 'Invalid request payload.',
      });
    }

    const publicationId = String(body.publicationId ?? '').trim();
    const fullName = String(body.fullName ?? '').trim();
    const phone = String(body.phone ?? '').trim();
    const consentGranted = Boolean(body.consentGranted);
    const turnstileToken = String(body.turnstileToken ?? '').trim();
    const idempotencyKey =
      String(body.idempotencyKey ?? '').trim() || `idem-${crypto.randomUUID()}`;
    const locale = String(body.locale ?? 'vi').trim() || 'vi';
    const noticeVersion = String(body.noticeVersion ?? 'I18-v1.0').trim() || 'I18-v1.0';
    const fileMeta =
      body.fileMeta && typeof body.fileMeta === 'object' ? body.fileMeta : {};

    if (!turnstileToken) {
      return jsonResponse(400, {
        ok: false,
        error_code: 'TURNSTILE_TOKEN_MISSING',
        message: 'Security verification token is required.',
      });
    }

    if (!publicationId || !fullName || !phone) {
      return jsonResponse(400, {
        ok: false,
        error_code: 'VALIDATION_ERROR',
        message: 'Full name, phone number, and publicationId are required.',
      });
    }

    if (!consentGranted) {
      return jsonResponse(400, {
        ok: false,
        error_code: 'CONSENT_REQUIRED',
        message: 'Personal data consent (I18) is required.',
      });
    }

    // 1. Server-side Cloudflare Turnstile verification BEFORE any DB write
    const formData = new URLSearchParams();
    formData.set('secret', secretKey);
    formData.set('response', turnstileToken);
    const clientIp =
      req.headers.get('cf-connecting-ip') ??
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
    if (clientIp) {
      formData.set('remoteip', clientIp);
    }

    let verifyData: { success?: boolean; 'error-codes'?: string[] };
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), verifyTimeoutMs);
    try {
      const verifyResp = await deps.fetchImpl(siteverifyUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: formData.toString(),
        signal: controller.signal,
      });
      if (!verifyResp.ok) {
        return jsonResponse(502, {
          ok: false,
          error_code: 'TURNSTILE_VERIFY_FAILED',
          message: 'Unable to verify security token at this time.',
        });
      }
      verifyData = (await verifyResp.json()) as {
        success?: boolean;
        'error-codes'?: string[];
      };
    } catch {
      return jsonResponse(502, {
        ok: false,
        error_code: 'TURNSTILE_VERIFY_FAILED',
        message: 'Unable to verify security token at this time.',
      });
    } finally {
      clearTimeout(timer);
    }

    if (!verifyData.success) {
      const codes = Array.isArray(verifyData['error-codes'])
        ? verifyData['error-codes']
        : [];
      const isExpiredOrUsed = codes.includes('timeout-or-duplicate');
      return jsonResponse(403, {
        ok: false,
        error_code: isExpiredOrUsed
          ? 'TURNSTILE_TOKEN_EXPIRED_OR_USED'
          : 'TURNSTILE_TOKEN_INVALID',
        message: isExpiredOrUsed
          ? 'Security verification token has expired or was already used.'
          : 'Security verification failed.',
      });
    }

    // 2. Atomic single-use token guard (allows replay only for identical idempotencyKey)
    const tokenHash = await sha256Hex(turnstileToken);
    let consumeRes: TurnstileConsumeResult;
    try {
      consumeRes = await deps.consumeTurnstileToken(tokenHash, idempotencyKey);
    } catch {
      return jsonResponse(503, {
        ok: false,
        error_code: 'TURNSTILE_GUARD_UNAVAILABLE',
        message: 'Unable to complete security check.',
      });
    }

    if (!consumeRes.ok) {
      return jsonResponse(403, {
        ok: false,
        error_code: consumeRes.error_code ?? 'TURNSTILE_TOKEN_REUSED',
        message: 'Security verification token has already been used.',
      });
    }

    // 3. Submit via service_role RPC (idempotent by idempotency_key)
    let rpcRes: SubmitApplicationRpcResult;
    try {
      rpcRes = await deps.submitApplication({
        p_publication_id: publicationId,
        p_full_name: fullName,
        p_phone: phone,
        p_consent_accepted: consentGranted,
        p_idempotency_key: idempotencyKey,
        p_locale: locale,
        p_notice_version: noticeVersion,
        p_file_meta: fileMeta,
      });
    } catch {
      return jsonResponse(500, {
        ok: false,
        error_code: 'SUBMISSION_FAILED',
        message: 'Unable to submit application right now.',
      });
    }

    if (!rpcRes.ok) {
      return jsonResponse(mapErrorStatus(rpcRes.error_code), {
        ok: false,
        error_code: rpcRes.error_code ?? 'SUBMISSION_REJECTED',
        message: rpcRes.message ?? 'Application submission rejected.',
      });
    }

    return jsonResponse(200, {
      ok: true,
      submission_id: rpcRes.submission_id,
      receipt_id: rpcRes.receipt_id,
      consent_id: rpcRes.consent_id,
      correlation_id: rpcRes.correlation_id,
      duplicate: Boolean(rpcRes.duplicate),
    });
  };
}
