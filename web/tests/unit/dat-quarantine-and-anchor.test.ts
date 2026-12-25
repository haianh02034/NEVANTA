import { describe, it, expect, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  assertValidQuarantineTransition,
  createQuarantineUploadHandler,
  type QuarantineStatus,
} from '../../../supabase/functions/quarantine-upload/handler';
import {
  createAuditHashAnchorHandler,
  createS3AnchorPersister,
  type AuditChainEntry,
} from '../../../supabase/functions/audit-hash-anchor/handler';

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function makeUploadReq(body: Record<string, unknown>): Request {
  return new Request('http://127.0.0.1:54321/functions/v1/quarantine-upload', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

function makeAnchorReq(entries: AuditChainEntry[]): Request {
  return new Request('http://127.0.0.1:54321/functions/v1/audit-hash-anchor', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ entries }),
  });
}

async function buildValidChain(count: number): Promise<AuditChainEntry[]> {
  const entries: AuditChainEntry[] = [];
  let prevHash = 'GENESIS_00000000';
  for (let i = 1; i <= count; i++) {
    const payload = `LOG-${i}|EVENT|ALLOW`;
    const recordHash = await sha256Hex(`${prevHash}|${payload}`);
    entries.push({
      log_id: `LOG-${i}`,
      prev_hash: prevHash,
      record_hash: recordHash,
      created_at: `2026-12-25T00:0${i}:00.000Z`,
      canonical_payload: payload,
    });
    prevHash = recordHash;
  }
  return entries;
}

describe('quarantine-upload handler (PLAN-DAT-08)', () => {
  it('accepts valid PDF magic bytes and moves QUARANTINED -> CLEAN (never straight to SYNCED)', async () => {
    const transitions: Array<[QuarantineStatus, QuarantineStatus]> = [];
    const stored: QuarantineStatus[] = [];
    const handler = createQuarantineUploadHandler({
      storeDocument: async (doc) => {
        stored.push(doc.status);
      },
      transitionStatus: async (_id, from, to) => {
        transitions.push([from, to]);
      },
    });

    const pdfBytes = new TextEncoder().encode('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF');
    const resp = await handler(
      makeUploadReq({
        fileName: 'cv.pdf',
        declaredMime: 'application/pdf',
        contentBase64: toBase64(pdfBytes),
      })
    );
    const data = (await resp.json()) as { ok: boolean; status: string; detectedMime: string };

    expect(resp.status).toBe(200);
    expect(data.ok).toBe(true);
    expect(data.status).toBe('CLEAN');
    expect(data.detectedMime).toBe('application/pdf');
    expect(stored).toEqual(['QUARANTINED']);
    expect(transitions).toEqual([['QUARANTINED', 'CLEAN']]);
  });

  it('accepts valid PNG magic bytes', async () => {
    const pngHeader = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
    const handler = createQuarantineUploadHandler();
    const resp = await handler(
      makeUploadReq({
        fileName: 'id-front.png',
        declaredMime: 'image/png',
        contentBase64: toBase64(pngHeader),
      })
    );
    const data = (await resp.json()) as { ok: boolean; status: string };
    expect(resp.status).toBe(200);
    expect(data.status).toBe('CLEAN');
  });

  it('rejects spoofed PDF extension carrying MZ executable header', async () => {
    const mzBytes = new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00]);
    const handler = createQuarantineUploadHandler();
    const resp = await handler(
      makeUploadReq({
        fileName: 'resume.pdf',
        declaredMime: 'application/pdf',
        contentBase64: toBase64(mzBytes),
      })
    );
    const data = (await resp.json()) as { ok: boolean; status: string; error_code: string };
    expect(resp.status).toBe(422);
    expect(data.ok).toBe(false);
    expect(data.status).toBe('REJECTED');
    expect(data.error_code).toBe('DANGEROUS_CONTENT');
  });

  it('rejects spoofed MIME carrying inline <script> or mismatched magic bytes', async () => {
    const scriptBytes = new TextEncoder().encode('<script>alert(1)</script>');
    const handler = createQuarantineUploadHandler();
    const resp = await handler(
      makeUploadReq({
        fileName: 'cv.pdf',
        declaredMime: 'application/pdf',
        contentBase64: toBase64(scriptBytes),
      })
    );
    expect(resp.status).toBe(422);
    const data = (await resp.json()) as { error_code: string; status: string };
    expect(data.status).toBe('REJECTED');
    expect(data.error_code).toBe('DANGEROUS_CONTENT');

    const plainBytes = new TextEncoder().encode('just plain text pretending to be png');
    const resp2 = await handler(
      makeUploadReq({
        fileName: 'photo.png',
        declaredMime: 'image/png',
        contentBase64: toBase64(plainBytes),
      })
    );
    expect(resp2.status).toBe(422);
    expect(((await resp2.json()) as { error_code: string }).error_code).toBe('MIME_MISMATCH');
  });

  it('rejects oversized files (413)', async () => {
    const handler = createQuarantineUploadHandler({ maxBytes: 16 });
    const bytes = new Uint8Array(32);
    bytes.set(new TextEncoder().encode('%PDF-1.7'));
    const resp = await handler(
      makeUploadReq({
        fileName: 'big.pdf',
        declaredMime: 'application/pdf',
        contentBase64: toBase64(bytes),
      })
    );
    expect(resp.status).toBe(413);
    expect(((await resp.json()) as { error_code: string }).error_code).toBe('FILE_SIZE_INVALID');
  });

  it('forbids jumping straight from QUARANTINED -> SYNCED', () => {
    expect(() => assertValidQuarantineTransition('QUARANTINED', 'SYNCED')).toThrow(
      /Invalid quarantine state transition/
    );
    expect(() => assertValidQuarantineTransition('QUARANTINED', 'CLEAN')).not.toThrow();
    expect(() => assertValidQuarantineTransition('CLEAN', 'SYNCED')).not.toThrow();
  });

  it('fails closed (keeps QUARANTINED) when malware scanner throws', async () => {
    const handler = createQuarantineUploadHandler({
      scanMalware: vi.fn(async () => {
        throw new Error('scanner offline');
      }),
    });
    const pdfBytes = new TextEncoder().encode('%PDF-1.7\nok');
    const resp = await handler(
      makeUploadReq({
        fileName: 'cv.pdf',
        declaredMime: 'application/pdf',
        contentBase64: toBase64(pdfBytes),
      })
    );
    const data = (await resp.json()) as { ok: boolean; status: string; error_code: string };
    expect(resp.status).toBe(503);
    expect(data.status).toBe('QUARANTINED');
    expect(data.error_code).toBe('SCANNER_UNAVAILABLE');
  });
});

describe('audit-hash-anchor handler (PLAN-DAT-11)', () => {
  it('fails closed (503) when AUDIT_ANCHOR_SIGNING_KEY is missing', async () => {
    const handler = createAuditHashAnchorHandler({ getEnv: () => undefined });
    const chain = await buildValidChain(2);
    const resp = await handler(makeAnchorReq(chain));
    expect(resp.status).toBe(503);
    expect(((await resp.json()) as { error_code: string }).error_code).toBe(
      'ANCHOR_SIGNING_KEY_MISSING'
    );
  });

  it('rejects broken prev_hash link (422)', async () => {
    const handler = createAuditHashAnchorHandler({
      getEnv: (k) => (k === 'AUDIT_ANCHOR_SIGNING_KEY' ? 'test-anchor-signing-key' : undefined),
    });
    const chain = await buildValidChain(3);
    chain[2].prev_hash = '0000000000000000';
    const resp = await handler(makeAnchorReq(chain));
    const data = (await resp.json()) as { ok: boolean; error_code: string; broken_at_log_id: string };
    expect(resp.status).toBe(422);
    expect(data.error_code).toBe('BROKEN_PREV_HASH');
    expect(data.broken_at_log_id).toBe('LOG-3');
  });

  it('rejects tampered canonical payload / record_hash mismatch (422)', async () => {
    const handler = createAuditHashAnchorHandler({
      getEnv: (k) => (k === 'AUDIT_ANCHOR_SIGNING_KEY' ? 'test-anchor-signing-key' : undefined),
    });
    const chain = await buildValidChain(2);
    chain[1].canonical_payload = 'LOG-2|EVENT|TAMPERED';
    const resp = await handler(makeAnchorReq(chain));
    const data = (await resp.json()) as { ok: boolean; error_code: string; broken_at_log_id: string };
    expect(resp.status).toBe(422);
    expect(data.error_code).toBe('TAMPERED_RECORD_HASH');
    expect(data.broken_at_log_id).toBe('LOG-2');
  });

  it('builds a signed verifiable anchor manifest for a valid chain', async () => {
    const persisted: unknown[] = [];
    const handler = createAuditHashAnchorHandler({
      getEnv: (k) => (k === 'AUDIT_ANCHOR_SIGNING_KEY' ? 'test-anchor-signing-key' : undefined),
      now: () => new Date('2026-12-25T10:00:00.000Z'),
      persistAnchor: async (m) => {
        persisted.push(m);
      },
    });
    const chain = await buildValidChain(3);
    const resp = await handler(makeAnchorReq(chain));
    const data = (await resp.json()) as {
      ok: boolean;
      manifest: {
        entry_count: number;
        first_log_id: string;
        last_log_id: string;
        segment_sha256: string;
        signature_hmac_sha256: string;
      };
    };
    expect(resp.status).toBe(200);
    expect(data.ok).toBe(true);
    expect(data.manifest.entry_count).toBe(3);
    expect(data.manifest.first_log_id).toBe('LOG-1');
    expect(data.manifest.last_log_id).toBe('LOG-3');
    expect(data.manifest.segment_sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(data.manifest.signature_hmac_sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(persisted).toHaveLength(1);
  });

  it('fails closed (503) when S3/R2 anchor storage env vars are missing', async () => {
    const persistAnchor = createS3AnchorPersister({ getEnv: () => undefined });
    const handler = createAuditHashAnchorHandler({
      getEnv: (k) => (k === 'AUDIT_ANCHOR_SIGNING_KEY' ? 'test-anchor-signing-key' : undefined),
      persistAnchor: async (m) => {
        await persistAnchor(m);
      },
      requireStorage: true,
    });
    const chain = await buildValidChain(2);
    const resp = await handler(makeAnchorReq(chain));
    expect(resp.status).toBe(503);
    expect(((await resp.json()) as { error_code: string }).error_code).toBe(
      'ANCHOR_STORAGE_NOT_CONFIGURED'
    );
  });

  it('signs a valid AWS SigV4 PUT request with If-None-Match: * for R2/S3 storage', async () => {
    const calls: Array<{ url: string; init: RequestInit }> = [];
    const env: Record<string, string> = {
      AUDIT_ANCHOR_SIGNING_KEY: 'test-anchor-signing-key',
      AUDIT_ANCHOR_S3_ENDPOINT: 'https://example.r2.cloudflarestorage.com',
      AUDIT_ANCHOR_S3_BUCKET: 'nevanta-audit-anchors',
      AUDIT_ANCHOR_S3_ACCESS_KEY_ID: 'TESTACCESSKEY',
      AUDIT_ANCHOR_S3_SECRET_ACCESS_KEY: 'test-secret-key',
      AUDIT_ANCHOR_S3_REGION: 'auto',
    };
    const persistAnchor = createS3AnchorPersister({
      getEnv: (k) => env[k],
      now: () => new Date('2026-12-25T10:00:00.000Z'),
      fetchImpl: async (input, init) => {
        calls.push({ url: String(input), init: init ?? {} });
        return new Response('', { status: 200 });
      },
    });
    const handler = createAuditHashAnchorHandler({
      getEnv: (k) => env[k],
      now: () => new Date('2026-12-25T10:00:00.000Z'),
      persistAnchor: async (m) => {
        await persistAnchor(m);
      },
      requireStorage: true,
    });
    const chain = await buildValidChain(2);
    const resp = await handler(makeAnchorReq(chain));
    expect(resp.status).toBe(200);
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toMatch(
      /^https:\/\/example\.r2\.cloudflarestorage\.com\/nevanta-audit-anchors\/audit-anchors\/2026\/12\/25\//
    );
    const headers = calls[0].init.headers as Record<string, string>;
    expect(headers['If-None-Match']).toBe('*');
    expect(headers['Authorization']).toMatch(
      /^AWS4-HMAC-SHA256 Credential=TESTACCESSKEY\/20261225\/auto\/s3\/aws4_request, SignedHeaders=.*Signature=[0-9a-f]{64}$/
    );
  });

  it('migration 0018 enforces guarded export and service_role-only key rotation', () => {
    const migPath = path.resolve(
      __dirname,
      '../../../supabase/migrations/202612250018_dat_export_guard_and_key_rotation.sql'
    );
    const sql = fs.readFileSync(migPath, 'utf-8');
    expect(sql).toMatch(/CREATE OR REPLACE FUNCTION public\.rpc_request_guarded_export/i);
    expect(sql).toMatch(/ACT12_APPROVAL_REQUIRED/i);
    expect(sql).toMatch(/EXPORT_LIMIT_EXCEEDED/i);
    expect(sql).toMatch(/CREATE OR REPLACE FUNCTION public\.rpc_rotate_pii_key_batch/i);
    expect(sql).toMatch(/FOR UPDATE SKIP LOCKED/i);
    expect(sql).toMatch(
      /REVOKE ALL ON FUNCTION public\.rpc_rotate_pii_key_batch\(INTEGER, INTEGER, BOOLEAN\) FROM PUBLIC, anon, authenticated;/i
    );
  });
});
