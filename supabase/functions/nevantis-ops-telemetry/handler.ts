// Framework-agnostic handler for the `nevantis-ops-telemetry` Edge Function (`PLAN-INT-07`).
// Shared between Deno runtime (`index.ts`) and Node/Vitest unit tests.
// Contract: docs/sad/nevantis-ops-telemetry-contract.md
//
// Security guarantees (`RULE-DAT-11`):
// - Fail-closed rejection (422) if any PII/secret key is present anywhere in payload
//   (checks `cccd`, `phone`, `email`, `full_name`, `address`, `token`, `password` and variants).
// - Reports only rejected key paths (never PII values).
// - Formats telemetry payload strictly per contract schema.
// - Fail-closed (503) if `NEVANTIS_TELEMETRY_ENDPOINT` is missing when live-sending.

export interface TelemetryMetrics {
  availability_percentage: number;
  p50_read_latency_ms: number;
  p95_read_latency_ms: number;
  p50_write_latency_ms: number;
  p95_write_latency_ms: number;
  error_rate_5xx_percentage: number;
  exception_queue_depth: number;
  period_lock_status: string;
}

export interface TelemetrySecurityStatus {
  audit_hash_chain_valid: boolean;
  unresolved_security_alerts_count: number;
}

export interface NevantisTelemetryPayload {
  timestamp: string;
  environment: string;
  node_id: string;
  uptime_seconds: number;
  metrics: TelemetryMetrics;
  security_status: TelemetrySecurityStatus;
}

export interface TelemetryHandlerDeps {
  getEnv: (name: string) => string | undefined;
  fetchImpl: typeof fetch;
  now?: () => number;
  sendTimeoutMs?: number;
}

export const FORBIDDEN_PII_KEY_TOKENS: readonly string[] = [
  'cccd',
  'phone',
  'email',
  'full_name',
  'fullname',
  'address',
  'token',
  'password',
];

const DEFAULT_SEND_TIMEOUT_MS = 5000;

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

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

function normalizeKey(key: string): string {
  return key.toLowerCase().trim();
}

export function isForbiddenPiiKey(key: string): boolean {
  const norm = normalizeKey(key);
  const compact = norm.replace(/[^a-z0-9]/g, '');
  return FORBIDDEN_PII_KEY_TOKENS.some((forbidden) => {
    const fCompact = forbidden.replace(/[^a-z0-9]/g, '');
    if (norm === forbidden || compact === fCompact) {
      return true;
    }
    // Catch prefixed/suffixed variants such as `user_email`, `phone_number`, `access_token`, `password_hash`
    const segments = norm.split(/[^a-z0-9]+/).filter(Boolean);
    if (segments.includes(forbidden)) {
      return true;
    }
    if (fCompact.length >= 5 && compact.includes(fCompact)) {
      return true;
    }
    return false;
  });
}

export function findPiiKeys(value: unknown, pathPrefix = ''): string[] {
  const found: string[] = [];
  if (value === null || typeof value !== 'object') {
    return found;
  }

  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      found.push(...findPiiKeys(value[i], `${pathPrefix}[${i}]`));
    }
    return found;
  }

  const record = value as Record<string, unknown>;
  for (const [key, child] of Object.entries(record)) {
    const currentPath = pathPrefix ? `${pathPrefix}.${key}` : key;
    if (isForbiddenPiiKey(key)) {
      found.push(currentPath);
    }
    if (child && typeof child === 'object') {
      found.push(...findPiiKeys(child, currentPath));
    }
  }

  return found;
}

function toFiniteNumber(value: unknown, fieldName: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new Error(`Field ${fieldName} must be a non-negative finite number.`);
  }
  return value;
}

function toNonEmptyString(value: unknown, fieldName: string): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`Field ${fieldName} must be a non-empty string.`);
  }
  return value.trim();
}

export function formatTelemetryPayload(
  input: unknown,
  defaultTimestampIso: string
): NevantisTelemetryPayload {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('Telemetry payload must be a JSON object.');
  }

  const obj = input as Record<string, unknown>;
  const metricsRaw = obj.metrics;
  const securityRaw = obj.security_status;

  if (!metricsRaw || typeof metricsRaw !== 'object' || Array.isArray(metricsRaw)) {
    throw new Error('Field metrics must be a JSON object.');
  }
  if (!securityRaw || typeof securityRaw !== 'object' || Array.isArray(securityRaw)) {
    throw new Error('Field security_status must be a JSON object.');
  }

  const metrics = metricsRaw as Record<string, unknown>;
  const security = securityRaw as Record<string, unknown>;

  if (typeof security.audit_hash_chain_valid !== 'boolean') {
    throw new Error('Field security_status.audit_hash_chain_valid must be a boolean.');
  }

  const timestamp =
    typeof obj.timestamp === 'string' && obj.timestamp.trim()
      ? obj.timestamp.trim()
      : defaultTimestampIso;
  if (Number.isNaN(Date.parse(timestamp))) {
    throw new Error('Field timestamp must be a valid ISO-8601 date string.');
  }

  return {
    timestamp,
    environment: toNonEmptyString(obj.environment, 'environment'),
    node_id: toNonEmptyString(obj.node_id, 'node_id'),
    uptime_seconds: toFiniteNumber(obj.uptime_seconds, 'uptime_seconds'),
    metrics: {
      availability_percentage: toFiniteNumber(
        metrics.availability_percentage,
        'metrics.availability_percentage'
      ),
      p50_read_latency_ms: toFiniteNumber(
        metrics.p50_read_latency_ms,
        'metrics.p50_read_latency_ms'
      ),
      p95_read_latency_ms: toFiniteNumber(
        metrics.p95_read_latency_ms,
        'metrics.p95_read_latency_ms'
      ),
      p50_write_latency_ms: toFiniteNumber(
        metrics.p50_write_latency_ms,
        'metrics.p50_write_latency_ms'
      ),
      p95_write_latency_ms: toFiniteNumber(
        metrics.p95_write_latency_ms,
        'metrics.p95_write_latency_ms'
      ),
      error_rate_5xx_percentage: toFiniteNumber(
        metrics.error_rate_5xx_percentage,
        'metrics.error_rate_5xx_percentage'
      ),
      exception_queue_depth: toFiniteNumber(
        metrics.exception_queue_depth,
        'metrics.exception_queue_depth'
      ),
      period_lock_status: toNonEmptyString(
        metrics.period_lock_status,
        'metrics.period_lock_status'
      ),
    },
    security_status: {
      audit_hash_chain_valid: security.audit_hash_chain_valid,
      unresolved_security_alerts_count: toFiniteNumber(
        security.unresolved_security_alerts_count,
        'security_status.unresolved_security_alerts_count'
      ),
    },
  };
}

function isAllowedEndpointUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'https:') {
      return true;
    }
    // Allow plain HTTP only for local loopback testing
    return (
      parsed.protocol === 'http:' &&
      (parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost')
    );
  } catch {
    return false;
  }
}

export function createNevantisOpsTelemetryHandler(deps: TelemetryHandlerDeps) {
  const now = deps.now ?? (() => Date.now());
  const sendTimeoutMs = deps.sendTimeoutMs ?? DEFAULT_SEND_TIMEOUT_MS;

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

    let parsed: unknown;
    try {
      parsed = await req.json();
    } catch {
      return jsonResponse(400, {
        ok: false,
        error_code: 'INVALID_JSON',
        message: 'Invalid JSON telemetry payload.',
      });
    }

    // Fail-closed PII check BEFORE formatting or transmitting anywhere (`RULE-DAT-11`).
    const piiKeys = findPiiKeys(parsed);
    if (piiKeys.length > 0) {
      return jsonResponse(422, {
        ok: false,
        error_code: 'PII_KEY_DETECTED',
        message: 'Telemetry payload rejected because forbidden PII/secret keys were detected.',
        rejected_keys: piiKeys,
      });
    }

    let formatted: NevantisTelemetryPayload;
    try {
      formatted = formatTelemetryPayload(parsed, new Date(now()).toISOString());
    } catch (err) {
      return jsonResponse(400, {
        ok: false,
        error_code: 'TELEMETRY_SCHEMA_INVALID',
        message: err instanceof Error ? err.message : 'Invalid telemetry payload schema.',
      });
    }

    const endpoint = (deps.getEnv('NEVANTIS_TELEMETRY_ENDPOINT') ?? '').trim();
    if (!endpoint) {
      return jsonResponse(503, {
        ok: false,
        error_code: 'TELEMETRY_ENDPOINT_NOT_CONFIGURED',
        message: 'NEVANTIS_TELEMETRY_ENDPOINT is not configured for live telemetry delivery.',
      });
    }

    if (!isAllowedEndpointUrl(endpoint)) {
      return jsonResponse(503, {
        ok: false,
        error_code: 'TELEMETRY_ENDPOINT_INVALID',
        message: 'NEVANTIS_TELEMETRY_ENDPOINT must use HTTPS.',
      });
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), sendTimeoutMs);
    try {
      const upstreamResp = await deps.fetchImpl(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
        },
        body: JSON.stringify(formatted),
        signal: controller.signal,
      });

      if (!upstreamResp.ok) {
        return jsonResponse(502, {
          ok: false,
          error_code: 'TELEMETRY_DELIVERY_FAILED',
          message: `Telemetry endpoint returned HTTP ${upstreamResp.status}.`,
        });
      }

      return jsonResponse(200, {
        ok: true,
        forwarded: true,
        upstream_status: upstreamResp.status,
        payload: formatted,
      });
    } catch {
      return jsonResponse(502, {
        ok: false,
        error_code: 'TELEMETRY_DELIVERY_FAILED',
        message: 'Unable to deliver telemetry payload to NEVANTIS endpoint.',
      });
    } finally {
      clearTimeout(timer);
    }
  };
}
