// Framework-agnostic handler for the `nevantis-lifecycle-webhook` Edge Function (`PLAN-INT-03`).
// Shared between Deno runtime (`index.ts`) and Node/Vitest unit tests.
// Contract: docs/sad/nevantis-lifecycle-sync-contract.md
//
// Security guarantees:
// - Fail-closed (503) if `NEVANTIS_WEBHOOK_SECRET` is missing.
// - HMAC-SHA256 verification over `${timestamp}.${rawBody}` with constant-time compare.
// - Timestamp skew window enforcement (default 300 seconds) to mitigate replay attacks.
// - Strict event schema validation against the 4 approved event types.
// - `event_id` idempotency via injected callback.
// - Never logs or returns raw PII (`full_name`, `email`, `phone`, `cccd`) or secrets.

export type LifecycleEventType =
  | 'STAFF_ONBOARDING'
  | 'HUB_TRANSFER'
  | 'DUAL_ROLE_ASSIGNMENT'
  | 'STAFF_OFFBOARDING';

export const ALLOWED_LIFECYCLE_EVENT_TYPES: ReadonlySet<LifecycleEventType> = new Set([
  'STAFF_ONBOARDING',
  'HUB_TRANSFER',
  'DUAL_ROLE_ASSIGNMENT',
  'STAFF_OFFBOARDING',
]);

export const DEFAULT_MAX_SKEW_SECONDS = 300;
export const SIGNATURE_HEADER = 'x-nevantis-signature';
export const TIMESTAMP_HEADER = 'x-nevantis-timestamp';

export interface LifecycleWebhookEventData {
  global_staff_id: string;
  hub_id?: string;
  department_id?: string;
  position?: string;
  effective_date?: string;
  start_date?: string;
  expiry_date?: string;
  status?: string;
  [key: string]: unknown;
}

export interface LifecycleWebhookEvent {
  event_id: string;
  event_type: LifecycleEventType;
  timestamp: string;
  data: LifecycleWebhookEventData;
}

export interface IdempotencyCheckResult {
  duplicate: boolean;
}

export interface LifecycleProcessResult {
  ok: boolean;
  status?: 'PROCESSED' | 'QUEUED';
  error_code?: string;
}

export interface LifecycleWebhookHandlerDeps {
  getEnv: (name: string) => string | undefined;
  checkAndRecordEventId: (
    eventId: string,
    eventType: LifecycleEventType
  ) => Promise<IdempotencyCheckResult>;
  processEvent?: (event: LifecycleWebhookEvent) => Promise<LifecycleProcessResult>;
  enqueueException?: (event: LifecycleWebhookEvent, errorCode: string) => Promise<void>;
  now?: () => number;
  maxSkewSeconds?: number;
}

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type, x-nevantis-signature, x-nevantis-timestamp',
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

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function timingSafeEqualString(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function computeHmacSha256Hex(secret: string, message: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
  return bytesToHex(new Uint8Array(sig));
}

export async function signWebhookPayload(
  secret: string,
  timestamp: string,
  rawBody: string
): Promise<string> {
  const hex = await computeHmacSha256Hex(secret, `${timestamp}.${rawBody}`);
  return `sha256=${hex}`;
}

export function parseTimestampToSeconds(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  if (/^\d+$/.test(trimmed)) {
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }
  const ms = Date.parse(trimmed);
  if (Number.isNaN(ms) || ms <= 0) {
    return null;
  }
  return Math.floor(ms / 1000);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

export function validateLifecycleEvent(
  parsed: unknown
): { ok: true; event: LifecycleWebhookEvent } | { ok: false; error_code: string; message: string } {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      ok: false,
      error_code: 'SCHEMA_VALIDATION_ERROR',
      message: 'Event payload must be a JSON object.',
    };
  }

  const obj = parsed as Record<string, unknown>;
  if (!isNonEmptyString(obj.event_id)) {
    return {
      ok: false,
      error_code: 'SCHEMA_VALIDATION_ERROR',
      message: 'Field event_id is required and must be a non-empty string.',
    };
  }

  if (
    !isNonEmptyString(obj.event_type) ||
    !ALLOWED_LIFECYCLE_EVENT_TYPES.has(obj.event_type as LifecycleEventType)
  ) {
    return {
      ok: false,
      error_code: 'INVALID_EVENT_TYPE',
      message: 'Field event_type is missing or not supported.',
    };
  }

  if (!isNonEmptyString(obj.timestamp) || parseTimestampToSeconds(obj.timestamp) === null) {
    return {
      ok: false,
      error_code: 'SCHEMA_VALIDATION_ERROR',
      message: 'Field timestamp is required and must be a valid timestamp.',
    };
  }

  if (!obj.data || typeof obj.data !== 'object' || Array.isArray(obj.data)) {
    return {
      ok: false,
      error_code: 'SCHEMA_VALIDATION_ERROR',
      message: 'Field data is required and must be a JSON object.',
    };
  }

  const data = obj.data as Record<string, unknown>;
  if (!isNonEmptyString(data.global_staff_id)) {
    return {
      ok: false,
      error_code: 'SCHEMA_VALIDATION_ERROR',
      message: 'Field data.global_staff_id is required.',
    };
  }

  const eventType = obj.event_type as LifecycleEventType;
  if (
    (eventType === 'STAFF_ONBOARDING' ||
      eventType === 'HUB_TRANSFER' ||
      eventType === 'DUAL_ROLE_ASSIGNMENT') &&
    !isNonEmptyString(data.hub_id)
  ) {
    return {
      ok: false,
      error_code: 'SCHEMA_VALIDATION_ERROR',
      message: `Field data.hub_id is required for ${eventType}.`,
    };
  }

  if (eventType === 'DUAL_ROLE_ASSIGNMENT') {
    if (!isNonEmptyString(data.start_date) || !isNonEmptyString(data.expiry_date)) {
      return {
        ok: false,
        error_code: 'SCHEMA_VALIDATION_ERROR',
        message: 'Fields data.start_date and data.expiry_date are required for DUAL_ROLE_ASSIGNMENT.',
      };
    }
  }

  return {
    ok: true,
    event: {
      event_id: obj.event_id.trim(),
      event_type: eventType,
      timestamp: obj.timestamp.trim(),
      data: {
        ...data,
        global_staff_id: data.global_staff_id.trim(),
      },
    },
  };
}

export function createNevantisLifecycleWebhookHandler(deps: LifecycleWebhookHandlerDeps) {
  const now = deps.now ?? (() => Date.now());
  const maxSkewSeconds = deps.maxSkewSeconds ?? DEFAULT_MAX_SKEW_SECONDS;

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

    // Fail-closed: refuse requests when signing secret is not configured.
    const webhookSecret = (deps.getEnv('NEVANTIS_WEBHOOK_SECRET') ?? '').trim();
    if (!webhookSecret) {
      return jsonResponse(503, {
        ok: false,
        error_code: 'WEBHOOK_SECRET_NOT_CONFIGURED',
        message: 'Webhook verification secret is not configured on the server.',
      });
    }

    const signatureHeader = (req.headers.get(SIGNATURE_HEADER) ?? '').trim();
    const timestampHeader = (req.headers.get(TIMESTAMP_HEADER) ?? '').trim();

    if (!timestampHeader) {
      return jsonResponse(401, {
        ok: false,
        error_code: 'TIMESTAMP_MISSING',
        message: 'Missing X-Nevantis-Timestamp header.',
      });
    }

    const tsSeconds = parseTimestampToSeconds(timestampHeader);
    if (tsSeconds === null) {
      return jsonResponse(401, {
        ok: false,
        error_code: 'TIMESTAMP_INVALID',
        message: 'Invalid X-Nevantis-Timestamp header.',
      });
    }

    const nowSeconds = Math.floor(now() / 1000);
    if (Math.abs(nowSeconds - tsSeconds) > maxSkewSeconds) {
      return jsonResponse(401, {
        ok: false,
        error_code: 'TIMESTAMP_OUT_OF_WINDOW',
        message: 'Webhook timestamp is outside the allowed skew window.',
      });
    }

    if (!signatureHeader) {
      return jsonResponse(401, {
        ok: false,
        error_code: 'SIGNATURE_MISSING',
        message: 'Missing X-Nevantis-Signature header.',
      });
    }

    const sigMatch = /^sha256=([0-9a-f]{64})$/i.exec(signatureHeader);
    if (!sigMatch) {
      return jsonResponse(401, {
        ok: false,
        error_code: 'SIGNATURE_MALFORMED',
        message: 'Signature must match format sha256=<64-hex>.',
      });
    }

    const rawBody = await req.text();
    const expectedHex = await computeHmacSha256Hex(webhookSecret, `${timestampHeader}.${rawBody}`);
    const providedHex = sigMatch[1].toLowerCase();

    if (!timingSafeEqualString(expectedHex, providedHex)) {
      return jsonResponse(403, {
        ok: false,
        error_code: 'SIGNATURE_INVALID',
        message: 'Webhook signature verification failed.',
      });
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawBody);
    } catch {
      return jsonResponse(400, {
        ok: false,
        error_code: 'INVALID_JSON',
        message: 'Invalid JSON webhook payload.',
      });
    }

    const validation = validateLifecycleEvent(parsed);
    if (!validation.ok) {
      return jsonResponse(400, {
        ok: false,
        error_code: validation.error_code,
        message: validation.message,
      });
    }

    const { event } = validation;

    // Enforce idempotency on event_id (fail-closed if guard unavailable).
    let idemResult: IdempotencyCheckResult;
    try {
      idemResult = await deps.checkAndRecordEventId(event.event_id, event.event_type);
    } catch {
      return jsonResponse(503, {
        ok: false,
        error_code: 'IDEMPOTENCY_GUARD_UNAVAILABLE',
        message: 'Unable to verify event idempotency.',
      });
    }

    if (idemResult.duplicate) {
      return jsonResponse(200, {
        ok: true,
        event_id: event.event_id,
        event_type: event.event_type,
        duplicate: true,
        status: 'ALREADY_PROCESSED',
      });
    }

    if (deps.processEvent) {
      try {
        const result = await deps.processEvent(event);
        if (!result.ok) {
          if (deps.enqueueException) {
            await deps.enqueueException(event, result.error_code ?? 'SYNC_PROCESSING_FAILED');
            return jsonResponse(202, {
              ok: true,
              event_id: event.event_id,
              event_type: event.event_type,
              duplicate: false,
              status: 'QUEUED_FOR_EXCEPTION_HANDLING',
            });
          }
          return jsonResponse(500, {
            ok: false,
            event_id: event.event_id,
            error_code: result.error_code ?? 'SYNC_PROCESSING_FAILED',
            message: 'Lifecycle event processing failed.',
          });
        }
      } catch {
        if (deps.enqueueException) {
          await deps.enqueueException(event, 'SYNC_PROCESSING_ERROR');
          return jsonResponse(202, {
            ok: true,
            event_id: event.event_id,
            event_type: event.event_type,
            duplicate: false,
            status: 'QUEUED_FOR_EXCEPTION_HANDLING',
          });
        }
        return jsonResponse(500, {
          ok: false,
          event_id: event.event_id,
          error_code: 'SYNC_PROCESSING_ERROR',
          message: 'Lifecycle event processing failed.',
        });
      }
    }

    // Response intentionally excludes all PII fields.
    return jsonResponse(200, {
      ok: true,
      event_id: event.event_id,
      event_type: event.event_type,
      duplicate: false,
      status: 'PROCESSED',
    });
  };
}
