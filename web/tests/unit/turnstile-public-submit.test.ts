import { describe, it, expect, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  createSubmitPublicApplicationHandler,
  sha256Hex,
  type HandlerDeps,
} from '../../../supabase/functions/submit-public-application/handler';

// Cloudflare official dummy test secret (never a real secret)
const TEST_SECRET = '1x0000000000000000000000000000000AA';

function makeRequest(body: Record<string, unknown>, method = 'POST'): Request {
  return new Request('http://127.0.0.1:54321/functions/v1/submit-public-application', {
    method,
    headers: {
      'Content-Type': 'application/json',
      'x-forwarded-for': '203.0.113.10',
    },
    body: JSON.stringify(body),
  });
}

function makeBaseBody(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    publicationId: 'PUB-01',
    fullName: 'Nguyen Van Test',
    phone: '0912345678',
    consentGranted: true,
    idempotencyKey: 'idem-test-001',
    turnstileToken: 'XXXX.DUMMY.TOKEN.XXXX',
    locale: 'vi',
    noticeVersion: 'I18-v1.0',
    ...overrides,
  };
}

function createMockEnv(secret: string | null = TEST_SECRET) {
  return (name: string) => (name === 'TURNSTILE_SECRET_KEY' ? secret ?? undefined : undefined);
}

function createInMemoryTokenGuard() {
  const seen = new Map<string, string | null>();
  return {
    seen,
    consume: vi.fn(async (tokenHash: string, idempotencyKey: string | null) => {
      if (!seen.has(tokenHash)) {
        seen.set(tokenHash, idempotencyKey);
        return { ok: true, replay: false, same_idempotency_key: false };
      }
      const existing = seen.get(tokenHash);
      if (idempotencyKey && existing && existing === idempotencyKey) {
        return { ok: true, replay: true, same_idempotency_key: true };
      }
      return { ok: false, error_code: 'TURNSTILE_TOKEN_REUSED' };
    }),
  };
}

function createInMemorySubmitter() {
  const rows = new Map<string, { submission_id: string; receipt_id: string; consent_id: string; correlation_id: string }>();
  return {
    rows,
    submit: vi.fn(async (payload: Parameters<HandlerDeps['submitApplication']>[0]) => {
      const existing = rows.get(payload.p_idempotency_key);
      if (existing) {
        return { ok: true, ...existing, duplicate: true };
      }
      const created = {
        submission_id: `SUB-${rows.size + 1}`,
        receipt_id: `NVT-20261225-00000${rows.size + 1}`,
        consent_id: `CNS-${rows.size + 1}`,
        correlation_id: `CORR-${rows.size + 1}`,
      };
      rows.set(payload.p_idempotency_key, created);
      return { ok: true, ...created, duplicate: false };
    }),
  };
}

describe('submit-public-application Turnstile guard (WEB-03, INT-01, SEC-04)', () => {
  it('fails closed (503) when TURNSTILE_SECRET_KEY is missing', async () => {
    const fetchImpl = vi.fn();
    const tokenGuard = createInMemoryTokenGuard();
    const submitter = createInMemorySubmitter();
    const handler = createSubmitPublicApplicationHandler({
      getEnv: createMockEnv(null),
      fetchImpl: fetchImpl as unknown as typeof fetch,
      consumeTurnstileToken: tokenGuard.consume,
      submitApplication: submitter.submit,
    });

    const resp = await handler(makeRequest(makeBaseBody()));
    const data = (await resp.json()) as { ok: boolean; error_code: string };

    expect(resp.status).toBe(503);
    expect(data.ok).toBe(false);
    expect(data.error_code).toBe('TURNSTILE_NOT_CONFIGURED');
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(submitter.submit).not.toHaveBeenCalled();
  });

  it('rejects missing turnstileToken (400) before calling siteverify or DB', async () => {
    const fetchImpl = vi.fn();
    const tokenGuard = createInMemoryTokenGuard();
    const submitter = createInMemorySubmitter();
    const handler = createSubmitPublicApplicationHandler({
      getEnv: createMockEnv(),
      fetchImpl: fetchImpl as unknown as typeof fetch,
      consumeTurnstileToken: tokenGuard.consume,
      submitApplication: submitter.submit,
    });

    const resp = await handler(makeRequest(makeBaseBody({ turnstileToken: '   ' })));
    const data = (await resp.json()) as { ok: boolean; error_code: string };

    expect(resp.status).toBe(400);
    expect(data.ok).toBe(false);
    expect(data.error_code).toBe('TURNSTILE_TOKEN_MISSING');
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(submitter.submit).not.toHaveBeenCalled();
  });

  it('rejects invalid Turnstile token (403) with zero DB writes', async () => {
    const fetchImpl = vi.fn(async () =>
      new Response(JSON.stringify({ success: false, 'error-codes': ['invalid-input-response'] }), {
        status: 200,
      })
    );
    const tokenGuard = createInMemoryTokenGuard();
    const submitter = createInMemorySubmitter();
    const handler = createSubmitPublicApplicationHandler({
      getEnv: createMockEnv(),
      fetchImpl: fetchImpl as unknown as typeof fetch,
      consumeTurnstileToken: tokenGuard.consume,
      submitApplication: submitter.submit,
    });

    const resp = await handler(makeRequest(makeBaseBody({ turnstileToken: 'bad-token' })));
    const data = (await resp.json()) as { ok: boolean; error_code: string };

    expect(resp.status).toBe(403);
    expect(data.ok).toBe(false);
    expect(data.error_code).toBe('TURNSTILE_TOKEN_INVALID');
    expect(submitter.submit).not.toHaveBeenCalled();
    expect(submitter.rows.size).toBe(0);
  });

  it('rejects expired or Cloudflare-duplicate token (403) with zero DB writes', async () => {
    const fetchImpl = vi.fn(async () =>
      new Response(JSON.stringify({ success: false, 'error-codes': ['timeout-or-duplicate'] }), {
        status: 200,
      })
    );
    const tokenGuard = createInMemoryTokenGuard();
    const submitter = createInMemorySubmitter();
    const handler = createSubmitPublicApplicationHandler({
      getEnv: createMockEnv(),
      fetchImpl: fetchImpl as unknown as typeof fetch,
      consumeTurnstileToken: tokenGuard.consume,
      submitApplication: submitter.submit,
    });

    const resp = await handler(makeRequest(makeBaseBody({ turnstileToken: 'expired-token' })));
    const data = (await resp.json()) as { ok: boolean; error_code: string };

    expect(resp.status).toBe(403);
    expect(data.ok).toBe(false);
    expect(data.error_code).toBe('TURNSTILE_TOKEN_EXPIRED_OR_USED');
    expect(submitter.submit).not.toHaveBeenCalled();
  });

  it('rejects reused token on a different idempotencyKey (403) and never stores raw token', async () => {
    const fetchImpl = vi.fn(async () =>
      new Response(JSON.stringify({ success: true }), { status: 200 })
    );
    const tokenGuard = createInMemoryTokenGuard();
    const submitter = createInMemorySubmitter();
    const handler = createSubmitPublicApplicationHandler({
      getEnv: createMockEnv(),
      fetchImpl: fetchImpl as unknown as typeof fetch,
      consumeTurnstileToken: tokenGuard.consume,
      submitApplication: submitter.submit,
    });

    const rawToken = 'unique-token-abc-123';
    const first = await handler(
      makeRequest(makeBaseBody({ turnstileToken: rawToken, idempotencyKey: 'idem-A' }))
    );
    expect(first.status).toBe(200);

    // Raw token must never be stored — only its SHA-256 hash
    const expectedHash = await sha256Hex(rawToken);
    expect(tokenGuard.seen.has(rawToken)).toBe(false);
    expect(tokenGuard.seen.has(expectedHash)).toBe(true);

    // Replay same token with a different idempotencyKey -> REJECTED
    const second = await handler(
      makeRequest(makeBaseBody({ turnstileToken: rawToken, idempotencyKey: 'idem-B' }))
    );
    const secondData = (await second.json()) as { ok: boolean; error_code: string };
    expect(second.status).toBe(403);
    expect(secondData.ok).toBe(false);
    expect(secondData.error_code).toBe('TURNSTILE_TOKEN_REUSED');
    expect(submitter.rows.size).toBe(1);
  });

  it('returns the same receipt without duplicating when replaying same idempotencyKey', async () => {
    const fetchImpl = vi.fn(async () =>
      new Response(JSON.stringify({ success: true }), { status: 200 })
    );
    const tokenGuard = createInMemoryTokenGuard();
    const submitter = createInMemorySubmitter();
    const handler = createSubmitPublicApplicationHandler({
      getEnv: createMockEnv(),
      fetchImpl: fetchImpl as unknown as typeof fetch,
      consumeTurnstileToken: tokenGuard.consume,
      submitApplication: submitter.submit,
    });

    const rawToken = 'retry-token-xyz-789';
    const first = await handler(
      makeRequest(makeBaseBody({ turnstileToken: rawToken, idempotencyKey: 'idem-SAME' }))
    );
    const firstData = (await first.json()) as {
      ok: boolean;
      receipt_id: string;
      submission_id: string;
      duplicate: boolean;
    };
    expect(first.status).toBe(200);
    expect(firstData.duplicate).toBe(false);

    const replay = await handler(
      makeRequest(makeBaseBody({ turnstileToken: rawToken, idempotencyKey: 'idem-SAME' }))
    );
    const replayData = (await replay.json()) as {
      ok: boolean;
      receipt_id: string;
      submission_id: string;
      duplicate: boolean;
    };
    expect(replay.status).toBe(200);
    expect(replayData.ok).toBe(true);
    expect(replayData.duplicate).toBe(true);
    expect(replayData.receipt_id).toBe(firstData.receipt_id);
    expect(replayData.submission_id).toBe(firstData.submission_id);
    expect(submitter.rows.size).toBe(1);
  });

  it('migration 0017 revokes direct anon/authenticated execute on rpc_submit_public_application', () => {
    const migPath = path.resolve(
      __dirname,
      '../../../supabase/migrations/202612250017_turnstile_public_submit_guard.sql'
    );
    const sql = fs.readFileSync(migPath, 'utf-8');
    expect(sql).toMatch(
      /REVOKE ALL ON FUNCTION public\.rpc_submit_public_application\([\s\S]*?\)\s*FROM PUBLIC, anon, authenticated;/i
    );
    expect(sql).toMatch(
      /GRANT EXECUTE ON FUNCTION public\.rpc_submit_public_application\([\s\S]*?\)\s*TO service_role;/i
    );
    expect(sql).toMatch(/REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE/i);
    expect(sql).toMatch(/FROM anon;/i);
    expect(sql).toMatch(/turnstile_consumed_tokens/i);
  });
});
