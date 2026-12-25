export type RecoveryAction = 'request' | 'verify' | 'mfa' | 'complete' | 'cancel';

export const ALLOWED_RECOVERY_ACTIONS: ReadonlySet<string> = new Set<RecoveryAction>([
  'request',
  'verify',
  'mfa',
  'complete',
  'cancel',
]);

export const RECOVERY_COOKIE_NAME = 'nevanta_recovery_sid';
const RECOVERY_COOKIE_PATH = '/api/auth/recovery';

export interface GatewayRequest {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
}

export interface GatewayResponse {
  status(code: number): GatewayResponse;
  setHeader(name: string, value: string | string[]): GatewayResponse;
  json(body: unknown): void;
}

export interface GatewayEnv {
  SUPABASE_URL?: string;
  RECOVERY_INTERNAL_SECRET?: string;
  RECOVERY_ALLOWED_ORIGINS?: string;
  VERCEL_URL?: string;
}

function getHeader(
  headers: Record<string, string | string[] | undefined>,
  name: string
): string {
  const lower = name.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === lower) {
      if (Array.isArray(v)) return v[0]?.trim() ?? '';
      return typeof v === 'string' ? v.trim() : '';
    }
  }
  return '';
}

export function isAllowedAction(action: unknown): action is RecoveryAction {
  return typeof action === 'string' && ALLOWED_RECOVERY_ACTIONS.has(action);
}

/**
 * Extract trusted client IP ONLY from platform-verified headers.
 * Never blindly trust arbitrary spoofed X-Forwarded-For headers.
 */
export function extractTrustedClientIp(
  headers: Record<string, string | string[] | undefined>
): string {
  const vercelForwarded = getHeader(headers, 'x-vercel-forwarded-for');
  if (vercelForwarded) {
    const firstHop = vercelForwarded.split(',')[0]?.trim() ?? '';
    if (firstHop) return firstHop;
  }
  const realIp = getHeader(headers, 'x-real-ip');
  if (realIp) return realIp.split(',')[0]?.trim() ?? '';
  return '';
}

function normalizeOrigin(raw: string): string | null {
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    return u.origin.toLowerCase();
  } catch {
    return null;
  }
}

export function buildAllowedOrigins(
  headers: Record<string, string | string[] | undefined>,
  env: GatewayEnv
): Set<string> {
  const allowed = new Set<string>();

  if (env.RECOVERY_ALLOWED_ORIGINS) {
    for (const part of env.RECOVERY_ALLOWED_ORIGINS.split(',')) {
      const normalized = normalizeOrigin(part.trim());
      if (normalized) allowed.add(normalized);
    }
  }

  if (env.VERCEL_URL) {
    const raw = env.VERCEL_URL.trim();
    const withProto = raw.startsWith('http://') || raw.startsWith('https://') ? raw : `https://${raw}`;
    const normalized = normalizeOrigin(withProto);
    if (normalized) allowed.add(normalized);
  }

  const host = getHeader(headers, 'host');
  if (host) {
    const httpsOrigin = normalizeOrigin(`https://${host}`);
    if (httpsOrigin) allowed.add(httpsOrigin);
    if (host.startsWith('localhost') || host.startsWith('127.0.0.1')) {
      const httpOrigin = normalizeOrigin(`http://${host}`);
      if (httpOrigin) allowed.add(httpOrigin);
    }
  }

  return allowed;
}

export function isAllowedOrigin(
  headers: Record<string, string | string[] | undefined>,
  env: GatewayEnv
): { ok: boolean; origin: string } {
  const rawOrigin = getHeader(headers, 'origin');
  if (!rawOrigin) return { ok: false, origin: '' };
  const normalized = normalizeOrigin(rawOrigin);
  if (!normalized) return { ok: false, origin: '' };
  const allowed = buildAllowedOrigins(headers, env);
  return { ok: allowed.has(normalized), origin: normalized };
}

export function readCookieValue(
  cookieHeader: string,
  name: string = RECOVERY_COOKIE_NAME
): string {
  if (!cookieHeader) return '';
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    if (key === name) {
      return pair.slice(idx + 1).trim();
    }
  }
  return '';
}

/**
 * Enforce HttpOnly; Secure; SameSite=Strict; Path=/api/auth/recovery on Set-Cookie.
 */
export function sanitizeSetCookieHeader(rawCookie: string): string {
  const parts = rawCookie
    .split(';')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return '';

  const nameValue = parts[0];
  const keptAttrs: string[] = [];

  for (let i = 1; i < parts.length; i++) {
    const attr = parts[i];
    const lower = attr.toLowerCase();
    if (
      lower === 'httponly' ||
      lower === 'secure' ||
      lower.startsWith('samesite=') ||
      lower.startsWith('path=')
    ) {
      continue;
    }
    keptAttrs.push(attr);
  }

  return [
    nameValue,
    ...keptAttrs,
    `Path=${RECOVERY_COOKIE_PATH}`,
    'HttpOnly',
    'Secure',
    'SameSite=Strict',
  ].join('; ');
}

function getSetCookies(headers: Headers): string[] {
  const maybeGetSetCookie = (headers as unknown as { getSetCookie?: () => string[] }).getSetCookie;
  if (typeof maybeGetSetCookie === 'function') {
    return maybeGetSetCookie.call(headers);
  }
  const single = headers.get('set-cookie');
  return single ? [single] : [];
}

export function createRecoveryGatewayHandler(
  getEnv: () => GatewayEnv = () => ({
    SUPABASE_URL: process.env.SUPABASE_URL,
    RECOVERY_INTERNAL_SECRET: process.env.RECOVERY_INTERNAL_SECRET,
    RECOVERY_ALLOWED_ORIGINS: process.env.RECOVERY_ALLOWED_ORIGINS,
    VERCEL_URL: process.env.VERCEL_URL,
  }),
  fetchImpl: typeof fetch = fetch
) {
  return async function handler(req: GatewayRequest, res: GatewayResponse): Promise<void> {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');

    const rawAction = req.query?.action;
    const action = Array.isArray(rawAction) ? rawAction[0] : rawAction;

    if (!isAllowedAction(action)) {
      res.status(404).json({ ok: false, message: 'Không tìm thấy endpoint.' });
      return;
    }

    if ((req.method ?? '').toUpperCase() !== 'POST') {
      res.setHeader('Allow', 'POST');
      res.status(405).json({ ok: false, message: 'Phương thức không được hỗ trợ.' });
      return;
    }

    const env = getEnv();
    const supabaseUrl = env.SUPABASE_URL?.trim().replace(/\/+$/, '') ?? '';
    const internalSecret = env.RECOVERY_INTERNAL_SECRET?.trim() ?? '';

    if (!supabaseUrl || !internalSecret) {
      res.status(500).json({
        ok: false,
        message: 'Dịch vụ tạm thời không khả dụng. Vui lòng thử lại sau.',
      });
      return;
    }

    const originCheck = isAllowedOrigin(req.headers, env);
    if (!originCheck.ok) {
      res.status(403).json({ ok: false, message: 'Nguồn yêu cầu không hợp lệ.' });
      return;
    }

    const clientIp = extractTrustedClientIp(req.headers);
    const cookieHeader = getHeader(req.headers, 'cookie');
    const recoverySid = readCookieValue(cookieHeader, RECOVERY_COOKIE_NAME);

    const upstreamHeaders: Record<string, string> = {
      'content-type': 'application/json',
      'x-internal-recovery-secret': internalSecret,
      'x-original-origin': originCheck.origin,
    };

    if (clientIp) {
      upstreamHeaders['x-client-ip'] = clientIp;
    }
    if (recoverySid) {
      upstreamHeaders['cookie'] = `${RECOVERY_COOKIE_NAME}=${recoverySid}`;
    }

    const targetUrl = `${supabaseUrl}/functions/v1/auth-recovery/${action}`;

    let bodyStr = '{}';
    if (typeof req.body === 'string') {
      bodyStr = req.body;
    } else if (req.body && typeof req.body === 'object') {
      try {
        bodyStr = JSON.stringify(req.body);
      } catch {
        res.status(400).json({ ok: false, message: 'Dữ liệu yêu cầu không hợp lệ.' });
        return;
      }
    }

    try {
      const upstreamRes = await fetchImpl(targetUrl, {
        method: 'POST',
        headers: upstreamHeaders,
        body: bodyStr,
      });

      const setCookies = getSetCookies(upstreamRes.headers)
        .map(sanitizeSetCookieHeader)
        .filter(Boolean);
      if (setCookies.length > 0) {
        res.setHeader('Set-Cookie', setCookies);
      }

      const contentType = upstreamRes.headers.get('content-type') ?? '';
      if (contentType.includes('application/json')) {
        const data = await upstreamRes.json();
        res.status(upstreamRes.status).json(data);
        return;
      }

      res.status(upstreamRes.status).json({
        ok: upstreamRes.ok,
        message: upstreamRes.ok
          ? 'Yêu cầu đã được tiếp nhận.'
          : 'Không thể xử lý yêu cầu lúc này. Vui lòng thử lại sau.',
      });
    } catch {
      res.status(502).json({
        ok: false,
        message: 'Không thể kết nối dịch vụ khôi phục. Vui lòng thử lại sau.',
      });
    }
  };
}

export default createRecoveryGatewayHandler();
