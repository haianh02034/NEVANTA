// Framework-agnostic handler for `audit-hash-anchor` Edge Function (PLAN-DAT-11).
// Verifies a contiguous segment of `audit_logs` hash chain (prev_hash -> record_hash),
// detects broken links or tampered payloads, and signs a verifiable SHA-256 checkpoint
// anchor manifest. Fails closed (503) if `AUDIT_ANCHOR_SIGNING_KEY` is missing.

export interface AuditChainEntry {
  log_id: string;
  prev_hash: string;
  record_hash: string;
  created_at: string;
  event_type?: string;
  result?: string;
  /** Optional canonical payload string used to verify `record_hash` integrity. */
  canonical_payload?: string;
}

export interface AuditAnchorManifest {
  version: '1.0';
  anchored_at: string;
  entry_count: number;
  first_log_id: string;
  last_log_id: string;
  first_prev_hash: string;
  last_record_hash: string;
  segment_sha256: string;
  signature_hmac_sha256: string;
}

export interface AuditAnchorDeps {
  getEnv: (name: string) => string | undefined;
  now?: () => Date;
  persistAnchor?: (manifest: AuditAnchorManifest) => Promise<void>;
  requireStorage?: boolean;
}

export interface S3AnchorConfig {
  endpoint: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  region: string;
}

async function hmacSha256Bytes(key: ArrayBuffer | Uint8Array, value: string): Promise<ArrayBuffer> {
  const rawKey = key instanceof Uint8Array ? key : new Uint8Array(key);
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    rawKey as BufferSource,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  return crypto.subtle.sign('HMAC', cryptoKey, new TextEncoder().encode(value));
}

function bytesToHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function resolveS3AnchorConfig(
  getEnv: (name: string) => string | undefined
): S3AnchorConfig | null {
  const endpoint = (getEnv('AUDIT_ANCHOR_S3_ENDPOINT') ?? '').trim().replace(/\/+$/, '');
  const bucket = (getEnv('AUDIT_ANCHOR_S3_BUCKET') ?? '').trim();
  const accessKeyId = (getEnv('AUDIT_ANCHOR_S3_ACCESS_KEY_ID') ?? '').trim();
  const secretAccessKey = (getEnv('AUDIT_ANCHOR_S3_SECRET_ACCESS_KEY') ?? '').trim();
  const region = (getEnv('AUDIT_ANCHOR_S3_REGION') ?? 'auto').trim() || 'auto';
  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) {
    return null;
  }
  return { endpoint, bucket, accessKeyId, secretAccessKey, region };
}

export function buildAnchorObjectKey(manifest: AuditAnchorManifest): string {
  const datePart = manifest.anchored_at.slice(0, 10).replace(/-/g, '/');
  const safeTs = manifest.anchored_at.replace(/[:.]/g, '-');
  const safeFirst = manifest.first_log_id.replace(/[^a-zA-Z0-9_-]/g, '_');
  const safeLast = manifest.last_log_id.replace(/[^a-zA-Z0-9_-]/g, '_');
  return `audit-anchors/${datePart}/${safeTs}_${safeFirst}_${safeLast}.json`;
}

/**
 * Zero-dependency S3/Cloudflare R2 anchor writer using AWS Signature V4 (Web Crypto).
 * Sends `If-None-Match: *` to prevent overwriting existing manifests (WORM-style guard).
 */
export function createS3AnchorPersister(options: {
  getEnv: (name: string) => string | undefined;
  fetchImpl?: typeof fetch;
  now?: () => Date;
}) {
  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? (() => new Date());

  return async function persistAnchorToS3(manifest: AuditAnchorManifest): Promise<{ key: string }> {
    const cfg = resolveS3AnchorConfig(options.getEnv);
    if (!cfg) {
      const err = new Error('ANCHOR_STORAGE_NOT_CONFIGURED');
      err.name = 'AnchorStorageConfigError';
      throw err;
    }

    const key = buildAnchorObjectKey(manifest);
    const baseUrl = new URL(cfg.endpoint);
    const encodedPath = `/${cfg.bucket}/${key}`
      .split('/')
      .map((seg) => encodeURIComponent(seg))
      .join('/')
      .replace(/\/+/g, '/');
    const targetUrl = `${baseUrl.origin}${encodedPath}`;
    const bodyText = JSON.stringify(manifest);
    const payloadHash = await sha256Hex(bodyText);

    const amzDate = now().toISOString().replace(/[:-]|\.\d{3}/g, '');
    const dateStamp = amzDate.slice(0, 8);
    const canonicalHeaders =
      `content-type:application/json; charset=utf-8\n` +
      `host:${baseUrl.host}\n` +
      `if-none-match:*\n` +
      `x-amz-content-sha256:${payloadHash}\n` +
      `x-amz-date:${amzDate}\n`;
    const signedHeaders = 'content-type;host;if-none-match;x-amz-content-sha256;x-amz-date';
    const canonicalRequest = [
      'PUT',
      encodedPath,
      '',
      canonicalHeaders,
      signedHeaders,
      payloadHash,
    ].join('\n');

    const credentialScope = `${dateStamp}/${cfg.region}/s3/aws4_request`;
    const stringToSign = [
      'AWS4-HMAC-SHA256',
      amzDate,
      credentialScope,
      await sha256Hex(canonicalRequest),
    ].join('\n');

    const kDate = await hmacSha256Bytes(new TextEncoder().encode(`AWS4${cfg.secretAccessKey}`), dateStamp);
    const kRegion = await hmacSha256Bytes(kDate, cfg.region);
    const kService = await hmacSha256Bytes(kRegion, 's3');
    const kSigning = await hmacSha256Bytes(kService, 'aws4_request');
    const signature = bytesToHex(await hmacSha256Bytes(kSigning, stringToSign));

    const authorization =
      `AWS4-HMAC-SHA256 Credential=${cfg.accessKeyId}/${credentialScope}, ` +
      `SignedHeaders=${signedHeaders}, Signature=${signature}`;

    const resp = await fetchImpl(targetUrl, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'If-None-Match': '*',
        'x-amz-content-sha256': payloadHash,
        'x-amz-date': amzDate,
        Authorization: authorization,
      },
      body: bodyText,
    });

    if (!resp.ok) {
      throw new Error(`ANCHOR_STORAGE_HTTP_${resp.status}`);
    }

    return { key };
  };
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function hmacSha256Hex(key: string, value: string): Promise<string> {
  const enc = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(key),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', cryptoKey, enc.encode(value));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function verifyAuditChainSegment(
  entries: AuditChainEntry[]
): Promise<{ valid: boolean; error_code?: string; broken_at_log_id?: string }> {
  if (!Array.isArray(entries) || entries.length === 0) {
    return { valid: false, error_code: 'EMPTY_SEGMENT' };
  }

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    if (!entry.log_id || !entry.prev_hash || !entry.record_hash) {
      return { valid: false, error_code: 'MALFORMED_ENTRY', broken_at_log_id: entry.log_id };
    }
    if (i > 0 && entry.prev_hash !== entries[i - 1].record_hash) {
      return {
        valid: false,
        error_code: 'BROKEN_PREV_HASH',
        broken_at_log_id: entry.log_id,
      };
    }
    if (typeof entry.canonical_payload === 'string') {
      const expected = await sha256Hex(`${entry.prev_hash}|${entry.canonical_payload}`);
      if (expected !== entry.record_hash) {
        return {
          valid: false,
          error_code: 'TAMPERED_RECORD_HASH',
          broken_at_log_id: entry.log_id,
        };
      }
    }
  }

  return { valid: true };
}

function jsonResponse(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

export function createAuditHashAnchorHandler(deps: AuditAnchorDeps) {
  const now = deps.now ?? (() => new Date());

  return async function handleRequest(req: Request): Promise<Response> {
    if (req.method !== 'POST') {
      return jsonResponse(405, { ok: false, error_code: 'METHOD_NOT_ALLOWED' });
    }

    const signingKey = (deps.getEnv('AUDIT_ANCHOR_SIGNING_KEY') ?? '').trim();
    if (!signingKey) {
      return jsonResponse(503, {
        ok: false,
        error_code: 'ANCHOR_SIGNING_KEY_MISSING',
        message: 'AUDIT_ANCHOR_SIGNING_KEY is not configured (fail-closed).',
      });
    }

    let body: { entries?: AuditChainEntry[] };
    try {
      body = (await req.json()) as { entries?: AuditChainEntry[] };
    } catch {
      return jsonResponse(400, { ok: false, error_code: 'INVALID_JSON' });
    }

    const entries = body.entries ?? [];
    const check = await verifyAuditChainSegment(entries);
    if (!check.valid) {
      return jsonResponse(422, {
        ok: false,
        error_code: check.error_code ?? 'INVALID_CHAIN',
        broken_at_log_id: check.broken_at_log_id,
        message: 'Audit log hash chain verification failed.',
      });
    }

    const first = entries[0];
    const last = entries[entries.length - 1];
    const canonicalSegment = entries
      .map((e) => `${e.log_id}:${e.prev_hash}:${e.record_hash}`)
      .join('\n');
    const segmentSha256 = await sha256Hex(canonicalSegment);
    const anchoredAt = now().toISOString();

    const signingInput = [
      '1.0',
      anchoredAt,
      String(entries.length),
      first.log_id,
      last.log_id,
      first.prev_hash,
      last.record_hash,
      segmentSha256,
    ].join('|');

    const signature = await hmacSha256Hex(signingKey, signingInput);
    const manifest: AuditAnchorManifest = {
      version: '1.0',
      anchored_at: anchoredAt,
      entry_count: entries.length,
      first_log_id: first.log_id,
      last_log_id: last.log_id,
      first_prev_hash: first.prev_hash,
      last_record_hash: last.record_hash,
      segment_sha256: segmentSha256,
      signature_hmac_sha256: signature,
    };

    if (deps.persistAnchor) {
      try {
        await deps.persistAnchor(manifest);
      } catch (err) {
        const isConfigMissing =
          err instanceof Error && err.message === 'ANCHOR_STORAGE_NOT_CONFIGURED';
        return jsonResponse(isConfigMissing ? 503 : 502, {
          ok: false,
          error_code: isConfigMissing
            ? 'ANCHOR_STORAGE_NOT_CONFIGURED'
            : 'ANCHOR_STORAGE_WRITE_FAILED',
          message: isConfigMissing
            ? 'External WORM/R2/S3 anchor storage is not configured (fail-closed).'
            : 'Failed to persist anchor manifest to external storage.',
        });
      }
    } else if (deps.requireStorage) {
      return jsonResponse(503, {
        ok: false,
        error_code: 'ANCHOR_STORAGE_NOT_CONFIGURED',
        message: 'External WORM/R2/S3 anchor storage is not configured (fail-closed).',
      });
    }

    return jsonResponse(200, { ok: true, manifest });
  };
}
