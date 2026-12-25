// Shared cryptographic and request-validation utilities for password recovery Edge Functions.
// Uses only standard Web Crypto API (compatible with both Deno and Node 20+/Vitest).
// Never logs keys, plaintexts, OTPs, tokens, or secrets.

export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function hexToBytes(hex: string): Uint8Array {
  if (hex.length % 2 !== 0 || !/^[0-9a-fA-F]*$/.test(hex)) {
    throw new Error('Invalid hex string');
  }
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export function bytesToBase64Url(bytes: Uint8Array): string {
  return bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export function timingSafeEqualString(a: string, b: string): boolean {
  const enc = new TextEncoder();
  return timingSafeEqualBytes(enc.encode(a), enc.encode(b));
}

/**
 * Generates a CSPRNG numeric OTP of exact length `digits` (default 8)
 * using rejection sampling to eliminate modulo bias.
 */
export function generateNumericOtp(digits = 8): string {
  if (!Number.isInteger(digits) || digits < 4 || digits > 12) {
    throw new Error('OTP digits must be an integer between 4 and 12');
  }
  const result: string[] = [];
  const buf = new Uint8Array(16);
  while (result.length < digits) {
    crypto.getRandomValues(buf);
    for (let i = 0; i < buf.length && result.length < digits; i += 1) {
      // Reject values >= 250 so 0..249 maps uniformly onto 0..9.
      if (buf[i] < 250) {
        result.push(String(buf[i] % 10));
      }
    }
  }
  return result.join('');
}

/**
 * Generates a CSPRNG opaque session identifier (base64url encoded).
 */
export function generateOpaqueSessionId(byteLength = 32): string {
  const buf = new Uint8Array(byteLength);
  crypto.getRandomValues(buf);
  return bytesToBase64Url(buf);
}

export async function computeHmacSha256Bytes(
  keyBytes: Uint8Array,
  message: string
): Promise<Uint8Array> {
  const normalizedKey = new Uint8Array(keyBytes);
  const key = await crypto.subtle.importKey(
    'raw',
    normalizedKey,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message));
  return new Uint8Array(sig);
}

export async function computeHmacSha256Hex(secret: string, message: string): Promise<string> {
  const sig = await computeHmacSha256Bytes(new TextEncoder().encode(secret), message);
  return bytesToHex(sig);
}

async function deriveAesGcmKey(keyMaterial: string): Promise<CryptoKey> {
  if (!keyMaterial || keyMaterial.trim().length === 0) {
    throw new Error('Missing AES-GCM key material');
  }
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(keyMaterial));
  return crypto.subtle.importKey('raw', digest, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

/**
 * Encrypts a UTF-8 string with AES-256-GCM and tags it with `keyVersion`.
 * Envelope format: `v<keyVersion>:<iv_b64>:<ciphertext_b64>`.
 */
export async function encryptPayload(
  plaintext: string,
  keyVersion: string,
  keyMaterial: string
): Promise<string> {
  const version = keyVersion.trim();
  if (!version || version.includes(':')) {
    throw new Error('Invalid key version');
  }
  const key = await deriveAesGcmKey(keyMaterial);
  const iv = new Uint8Array(12);
  crypto.getRandomValues(iv);
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    new TextEncoder().encode(plaintext)
  );
  return `v${version}:${bytesToBase64(iv)}:${bytesToBase64(new Uint8Array(ciphertext))}`;
}

/**
 * Decrypts a versioned AES-256-GCM envelope using the key resolved for its `keyVersion`.
 */
export async function decryptPayload(
  envelope: string,
  getKeyByVersion: (version: string) => string | undefined
): Promise<{ plaintext: string; keyVersion: string }> {
  const parts = envelope.split(':');
  if (parts.length !== 3 || !parts[0].startsWith('v')) {
    throw new Error('Malformed ciphertext envelope');
  }
  const keyVersion = parts[0].slice(1);
  if (!keyVersion) {
    throw new Error('Missing key version in envelope');
  }
  const keyMaterial = getKeyByVersion(keyVersion);
  if (!keyMaterial) {
    throw new Error('Encryption key version unavailable');
  }
  const iv = new Uint8Array(base64ToBytes(parts[1]));
  const ciphertext = new Uint8Array(base64ToBytes(parts[2]));
  const key = await deriveAesGcmKey(keyMaterial);
  const plaintextBuf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext);
  return {
    plaintext: new TextDecoder().decode(plaintextBuf),
    keyVersion,
  };
}

/**
 * Resolves the encryption key for a given key version from env getter.
 * Supports `RECOVERY_ENCRYPTION_KEY_V<n>` and falls back to `RECOVERY_ENCRYPTION_KEY` for active version.
 */
export function resolveRecoveryEncryptionKey(
  getEnv: (name: string) => string | undefined,
  version: string
): string | undefined {
  const versioned = (getEnv(`RECOVERY_ENCRYPTION_KEY_V${version}`) ?? '').trim();
  if (versioned) {
    return versioned;
  }
  const activeVersion = (getEnv('RECOVERY_ENCRYPTION_KEY_VERSION') ?? '1').trim() || '1';
  if (version === activeVersion) {
    const fallback = (getEnv('RECOVERY_ENCRYPTION_KEY') ?? '').trim();
    if (fallback) {
      return fallback;
    }
  }
  return undefined;
}

export function normalizeOrigin(origin: string): string {
  return origin.trim().toLowerCase().replace(/\/+$/, '');
}

export function parseAllowlistedOrigins(raw: string | undefined): Set<string> {
  const set = new Set<string>();
  if (!raw) {
    return set;
  }
  for (const part of raw.split(',')) {
    const normalized = normalizeOrigin(part);
    if (normalized) {
      set.add(normalized);
    }
  }
  return set;
}

export function isOriginAllowed(
  origin: string | null | undefined,
  allowlist: Set<string>
): boolean {
  if (!origin || allowlist.size === 0) {
    return false;
  }
  return allowlist.has(normalizeOrigin(origin));
}

/**
 * Constant-time internal secret validation. Fail-closed when `expected` is empty.
 */
export function verifyInternalSecret(
  provided: string | null | undefined,
  expected: string | undefined
): boolean {
  const exp = (expected ?? '').trim();
  const prov = (provided ?? '').trim();
  if (!exp || !prov) {
    return false;
  }
  return timingSafeEqualString(prov, exp);
}

/**
 * Verifies a Standard Webhooks HMAC-SHA256 signature (used by Supabase Auth Send Email Hook).
 * Supports `whsec_<base64>` and `v1,whsec_<base64>` secret formats.
 */
export async function verifyStandardWebhookSignature(params: {
  secret: string;
  webhookId: string;
  webhookTimestamp: string;
  webhookSignature: string;
  rawBody: string;
  nowMs?: number;
  maxSkewSeconds?: number;
}): Promise<{ ok: boolean; error_code?: string }> {
  const {
    secret,
    webhookId,
    webhookTimestamp,
    webhookSignature,
    rawBody,
    nowMs = Date.now(),
    maxSkewSeconds = 300,
  } = params;

  if (!webhookId.trim() || !webhookTimestamp.trim() || !webhookSignature.trim()) {
    return { ok: false, error_code: 'WEBHOOK_HEADERS_MISSING' };
  }

  if (!/^\d+$/.test(webhookTimestamp.trim())) {
    return { ok: false, error_code: 'WEBHOOK_TIMESTAMP_INVALID' };
  }

  const tsSeconds = Number(webhookTimestamp.trim());
  const nowSeconds = Math.floor(nowMs / 1000);
  if (!Number.isFinite(tsSeconds) || Math.abs(nowSeconds - tsSeconds) > maxSkewSeconds) {
    return { ok: false, error_code: 'WEBHOOK_TIMESTAMP_OUT_OF_WINDOW' };
  }

  const normalizedSecret = secret.trim().replace(/^v1,/, '').replace(/^whsec_/, '');
  let keyBytes: Uint8Array;
  try {
    keyBytes = base64ToBytes(normalizedSecret);
  } catch {
    return { ok: false, error_code: 'WEBHOOK_SECRET_MALFORMED' };
  }

  const signedContent = `${webhookId.trim()}.${webhookTimestamp.trim()}.${rawBody}`;
  const expectedSigBytes = await computeHmacSha256Bytes(keyBytes, signedContent);

  const candidates = webhookSignature.trim().split(/\s+/);
  for (const candidate of candidates) {
    const commaIdx = candidate.indexOf(',');
    if (commaIdx <= 0) {
      continue;
    }
    const version = candidate.slice(0, commaIdx);
    const sigB64 = candidate.slice(commaIdx + 1);
    if (version !== 'v1' || !sigB64) {
      continue;
    }
    try {
      const providedBytes = base64ToBytes(sigB64);
      if (timingSafeEqualBytes(expectedSigBytes, providedBytes)) {
        return { ok: true };
      }
    } catch {
      continue;
    }
  }

  return { ok: false, error_code: 'WEBHOOK_SIGNATURE_INVALID' };
}
