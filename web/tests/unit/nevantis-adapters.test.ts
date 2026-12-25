import { describe, it, expect, vi } from 'vitest';
import {
  createNevantisLifecycleWebhookHandler,
  signWebhookPayload,
  SIGNATURE_HEADER,
  TIMESTAMP_HEADER,
} from '../../../supabase/functions/nevantis-lifecycle-webhook/handler';
import {
  createNevantisOpsTelemetryHandler,
  findPiiKeys,
  formatTelemetryPayload,
} from '../../../supabase/functions/nevantis-ops-telemetry/handler';

const TEST_WEBHOOK_SECRET = 'whsec_synthetic_unit_test_secret_0001';
const TEST_TELEMETRY_ENDPOINT = 'https://telemetry.nevantis.invalid/api/v1/ingest';
const FIXED_NOW_MS = Date.parse('2026-12-25T10:00:00Z');
const FIXED_NOW_SEC = Math.floor(FIXED_NOW_MS / 1000);

function makeLifecycleBody(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    event_id: 'evt_test_0001',
    event_type: 'STAFF_ONBOARDING',
    timestamp: '2026-12-25T10:00:00Z',
    data: {
      global_staff_id: 'NV-EMP-TEST-01',
      full_name: 'Sample User',
      email: 'sample.user@nevantis.invalid',
      hub_id: 'HUB-HN-01',
      department_id: 'DEP-TECH-02',
      position: 'Chuyen vien',
      effective_date: '2026-12-26',
      status: 'ACTIVE',
    },
    ...overrides,
  };
}

async function makeSignedWebhookRequest(
  body: Record<string, unknown>,
  options: {
    secret?: string;
    timestamp?: string;
    signature?: string;
  } = {}
): Promise<Request> {
  const rawBody = JSON.stringify(body);
  const ts = options.timestamp ?? String(FIXED_NOW_SEC);
  const sig =
    options.signature ??
    (await signWebhookPayload(options.secret ?? TEST_WEBHOOK_SECRET, ts, rawBody));

  return new Request('http://127.0.0.1:54321/functions/v1/nevantis-lifecycle-webhook', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      [TIMESTAMP_HEADER]: ts,
      [SIGNATURE_HEADER]: sig,
    },
    body: rawBody,
  });
}

function createIdempotencyStore() {
  const seen = new Set<string>();
  return {
    seen,
    checkAndRecordEventId: vi.fn(async (eventId: string) => {
      if (seen.has(eventId)) {
        return { duplicate: true };
      }
      seen.add(eventId);
      return { duplicate: false };
    }),
  };
}

function makeTelemetryBody(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    timestamp: '2026-12-25T10:00:00Z',
    environment: 'staging',
    node_id: 'nevanta-app-cluster-01',
    uptime_seconds: 1254300,
    metrics: {
      availability_percentage: 99.99,
      p50_read_latency_ms: 45,
      p95_read_latency_ms: 180,
      p50_write_latency_ms: 95,
      p95_write_latency_ms: 420,
      error_rate_5xx_percentage: 0.01,
      exception_queue_depth: 3,
      period_lock_status: 'LOCKED_PERIOD_2026_12',
    },
    security_status: {
      audit_hash_chain_valid: true,
      unresolved_security_alerts_count: 0,
    },
    ...overrides,
  };
}

function makeTelemetryRequest(body: Record<string, unknown>): Request {
  return new Request('http://127.0.0.1:54321/functions/v1/nevantis-ops-telemetry', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('nevantis-lifecycle-webhook adapter (PLAN-INT-03)', () => {
  it('fails closed (503) when NEVANTIS_WEBHOOK_SECRET is missing', async () => {
    const idem = createIdempotencyStore();
    const processEvent = vi.fn();
    const handler = createNevantisLifecycleWebhookHandler({
      getEnv: () => undefined,
      checkAndRecordEventId: idem.checkAndRecordEventId,
      processEvent,
      now: () => FIXED_NOW_MS,
    });

    const req = await makeSignedWebhookRequest(makeLifecycleBody());
    const resp = await handler(req);
    const data = (await resp.json()) as { ok: boolean; error_code: string };

    expect(resp.status).toBe(503);
    expect(data.ok).toBe(false);
    expect(data.error_code).toBe('WEBHOOK_SECRET_NOT_CONFIGURED');
    expect(idem.checkAndRecordEventId).not.toHaveBeenCalled();
    expect(processEvent).not.toHaveBeenCalled();
  });

  it('accepts a valid HMAC-SHA256 signed lifecycle webhook and omits PII from response', async () => {
    const idem = createIdempotencyStore();
    const processEvent = vi.fn(async () => ({ ok: true, status: 'PROCESSED' as const }));
    const handler = createNevantisLifecycleWebhookHandler({
      getEnv: (name) => (name === 'NEVANTIS_WEBHOOK_SECRET' ? TEST_WEBHOOK_SECRET : undefined),
      checkAndRecordEventId: idem.checkAndRecordEventId,
      processEvent,
      now: () => FIXED_NOW_MS,
    });

    const body = makeLifecycleBody();
    const req = await makeSignedWebhookRequest(body);
    const resp = await handler(req);
    const text = await resp.text();
    const data = JSON.parse(text) as {
      ok: boolean;
      event_id: string;
      event_type: string;
      duplicate: boolean;
      status: string;
    };

    expect(resp.status).toBe(200);
    expect(data).toEqual({
      ok: true,
      event_id: 'evt_test_0001',
      event_type: 'STAFF_ONBOARDING',
      duplicate: false,
      status: 'PROCESSED',
    });
    expect(text).not.toContain('Sample User');
    expect(text).not.toContain('sample.user@nevantis.invalid');
    expect(processEvent).toHaveBeenCalledTimes(1);
  });

  it('rejects an invalid HMAC signature (403) without invoking idempotency or processor', async () => {
    const idem = createIdempotencyStore();
    const processEvent = vi.fn();
    const handler = createNevantisLifecycleWebhookHandler({
      getEnv: (name) => (name === 'NEVANTIS_WEBHOOK_SECRET' ? TEST_WEBHOOK_SECRET : undefined),
      checkAndRecordEventId: idem.checkAndRecordEventId,
      processEvent,
      now: () => FIXED_NOW_MS,
    });

    const req = await makeSignedWebhookRequest(makeLifecycleBody(), {
      secret: 'wrong_secret_for_signature',
    });
    const resp = await handler(req);
    const data = (await resp.json()) as { ok: boolean; error_code: string };

    expect(resp.status).toBe(403);
    expect(data.ok).toBe(false);
    expect(data.error_code).toBe('SIGNATURE_INVALID');
    expect(idem.checkAndRecordEventId).not.toHaveBeenCalled();
    expect(processEvent).not.toHaveBeenCalled();
  });

  it('rejects expired timestamp outside skew window (401)', async () => {
    const idem = createIdempotencyStore();
    const processEvent = vi.fn();
    const handler = createNevantisLifecycleWebhookHandler({
      getEnv: (name) => (name === 'NEVANTIS_WEBHOOK_SECRET' ? TEST_WEBHOOK_SECRET : undefined),
      checkAndRecordEventId: idem.checkAndRecordEventId,
      processEvent,
      now: () => FIXED_NOW_MS,
    });

    const staleTimestamp = String(FIXED_NOW_SEC - 301);
    const req = await makeSignedWebhookRequest(makeLifecycleBody(), {
      timestamp: staleTimestamp,
    });
    const resp = await handler(req);
    const data = (await resp.json()) as { ok: boolean; error_code: string };

    expect(resp.status).toBe(401);
    expect(data.ok).toBe(false);
    expect(data.error_code).toBe('TIMESTAMP_OUT_OF_WINDOW');
    expect(idem.checkAndRecordEventId).not.toHaveBeenCalled();
    expect(processEvent).not.toHaveBeenCalled();
  });

  it('enforces event_id idempotency and skips reprocessing duplicate events', async () => {
    const idem = createIdempotencyStore();
    const processEvent = vi.fn(async () => ({ ok: true, status: 'PROCESSED' as const }));
    const handler = createNevantisLifecycleWebhookHandler({
      getEnv: (name) => (name === 'NEVANTIS_WEBHOOK_SECRET' ? TEST_WEBHOOK_SECRET : undefined),
      checkAndRecordEventId: idem.checkAndRecordEventId,
      processEvent,
      now: () => FIXED_NOW_MS,
    });

    const first = await handler(await makeSignedWebhookRequest(makeLifecycleBody()));
    expect(first.status).toBe(200);

    const dup = await handler(await makeSignedWebhookRequest(makeLifecycleBody()));
    const dupData = (await dup.json()) as {
      ok: boolean;
      event_id: string;
      duplicate: boolean;
      status: string;
    };

    expect(dup.status).toBe(200);
    expect(dupData.ok).toBe(true);
    expect(dupData.duplicate).toBe(true);
    expect(dupData.status).toBe('ALREADY_PROCESSED');
    expect(processEvent).toHaveBeenCalledTimes(1);
  });

  it('rejects unsupported event_type with 400 schema error', async () => {
    const idem = createIdempotencyStore();
    const handler = createNevantisLifecycleWebhookHandler({
      getEnv: (name) => (name === 'NEVANTIS_WEBHOOK_SECRET' ? TEST_WEBHOOK_SECRET : undefined),
      checkAndRecordEventId: idem.checkAndRecordEventId,
      now: () => FIXED_NOW_MS,
    });

    const req = await makeSignedWebhookRequest(makeLifecycleBody({ event_type: 'UNKNOWN_EVENT' }));
    const resp = await handler(req);
    const data = (await resp.json()) as { ok: boolean; error_code: string };

    expect(resp.status).toBe(400);
    expect(data.ok).toBe(false);
    expect(data.error_code).toBe('INVALID_EVENT_TYPE');
    expect(idem.checkAndRecordEventId).not.toHaveBeenCalled();
  });
});

describe('nevantis-ops-telemetry adapter (PLAN-INT-07)', () => {
  it('detects forbidden PII/secret keys recursively', () => {
    const hits = findPiiKeys({
      environment: 'staging',
      metrics: {
        cccd: '001234567890',
        nested: {
          phone: '0912345678',
          user_email: 'a@b.invalid',
          full_name: 'Test User',
          home_address: '123 Street',
          access_token: 'tok_dummy',
          password: 'secret',
        },
      },
    });

    expect(hits).toEqual([
      'metrics.cccd',
      'metrics.nested.phone',
      'metrics.nested.user_email',
      'metrics.nested.full_name',
      'metrics.nested.home_address',
      'metrics.nested.access_token',
      'metrics.nested.password',
    ]);
  });

  it('rejects telemetry payload containing PII keys (422) without calling upstream endpoint or leaking values', async () => {
    const fetchImpl = vi.fn();
    const handler = createNevantisOpsTelemetryHandler({
      getEnv: (name) =>
        name === 'NEVANTIS_TELEMETRY_ENDPOINT' ? TEST_TELEMETRY_ENDPOINT : undefined,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      now: () => FIXED_NOW_MS,
    });

    const payload = makeTelemetryBody({
      metrics: {
        ...(makeTelemetryBody().metrics as Record<string, unknown>),
        full_name: 'Sensitive Person Name',
        email: 'sensitive@example.invalid',
      },
    });

    const resp = await handler(makeTelemetryRequest(payload));
    const text = await resp.text();
    const data = JSON.parse(text) as {
      ok: boolean;
      error_code: string;
      rejected_keys: string[];
    };

    expect(resp.status).toBe(422);
    expect(data.ok).toBe(false);
    expect(data.error_code).toBe('PII_KEY_DETECTED');
    expect(data.rejected_keys).toEqual(['metrics.full_name', 'metrics.email']);
    expect(text).not.toContain('Sensitive Person Name');
    expect(text).not.toContain('sensitive@example.invalid');
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('fails closed (503) when NEVANTIS_TELEMETRY_ENDPOINT is missing on live send', async () => {
    const fetchImpl = vi.fn();
    const handler = createNevantisOpsTelemetryHandler({
      getEnv: () => undefined,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      now: () => FIXED_NOW_MS,
    });

    const resp = await handler(makeTelemetryRequest(makeTelemetryBody()));
    const data = (await resp.json()) as { ok: boolean; error_code: string };

    expect(resp.status).toBe(503);
    expect(data.ok).toBe(false);
    expect(data.error_code).toBe('TELEMETRY_ENDPOINT_NOT_CONFIGURED');
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('formats and forwards a valid non-PII telemetry payload', async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ accepted: true }), { status: 202 }));
    const handler = createNevantisOpsTelemetryHandler({
      getEnv: (name) =>
        name === 'NEVANTIS_TELEMETRY_ENDPOINT' ? TEST_TELEMETRY_ENDPOINT : undefined,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      now: () => FIXED_NOW_MS,
    });

    const input = makeTelemetryBody();
    const resp = await handler(makeTelemetryRequest(input));
    const data = (await resp.json()) as {
      ok: boolean;
      forwarded: boolean;
      upstream_status: number;
      payload: Record<string, unknown>;
    };

    expect(resp.status).toBe(200);
    expect(data.ok).toBe(true);
    expect(data.forwarded).toBe(true);
    expect(data.upstream_status).toBe(202);
    expect(data.payload).toEqual(formatTelemetryPayload(input, new Date(FIXED_NOW_MS).toISOString()));
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(fetchImpl).toHaveBeenCalledWith(
      TEST_TELEMETRY_ENDPOINT,
      expect.objectContaining({
        method: 'POST',
      })
    );
  });
});
