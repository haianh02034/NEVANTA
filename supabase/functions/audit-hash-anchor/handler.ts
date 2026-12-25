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
      await deps.persistAnchor(manifest);
    }

    return jsonResponse(200, { ok: true, manifest });
  };
}
