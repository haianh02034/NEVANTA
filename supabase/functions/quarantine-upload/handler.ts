// Framework-agnostic handler for `quarantine-upload` Edge Function (PLAN-DAT-08).
// Validates magic bytes / MIME allowlist, size limit, rejects spoofed extensions
// & executable headers (MZ, #!, <script), and enforces strict state machine:
// QUARANTINED -> CLEAN -> SYNCED (or REJECTED). Never jumps straight to SYNCED.

export type QuarantineStatus = 'QUARANTINED' | 'CLEAN' | 'SYNCED' | 'REJECTED';

export interface QuarantineDocument {
  docId: string;
  fileName: string;
  declaredMime: string;
  sizeBytes: number;
  status: QuarantineStatus;
  sha256: string;
  reason?: string;
}

export interface QuarantineDeps {
  maxBytes?: number;
  scanMalware?: (bytes: Uint8Array, fileName: string) => Promise<{ clean: boolean; reason?: string }>;
  storeDocument?: (doc: QuarantineDocument, bytes: Uint8Array) => Promise<void>;
  transitionStatus?: (
    docId: string,
    fromStatus: QuarantineStatus,
    toStatus: QuarantineStatus,
    reason?: string
  ) => Promise<void>;
}

const DEFAULT_MAX_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_TRANSITIONS: Record<QuarantineStatus, QuarantineStatus[]> = {
  QUARANTINED: ['CLEAN', 'REJECTED'],
  CLEAN: ['SYNCED', 'REJECTED'],
  SYNCED: [],
  REJECTED: [],
};

const EXTENSION_MIME_ALLOWLIST: Record<string, string[]> = {
  pdf: ['application/pdf'],
  png: ['image/png'],
  jpg: ['image/jpeg'],
  jpeg: ['image/jpeg'],
  docx: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
};

export function assertValidQuarantineTransition(
  from: QuarantineStatus,
  to: QuarantineStatus
): void {
  const allowed = ALLOWED_TRANSITIONS[from] ?? [];
  if (!allowed.includes(to)) {
    throw new Error(`Invalid quarantine state transition: ${from} -> ${to}`);
  }
}

export function detectFileKindFromMagicBytes(bytes: Uint8Array): {
  kind: 'pdf' | 'png' | 'jpeg' | 'docx' | 'executable' | 'script' | 'unknown';
  mime: string;
} {
  if (bytes.length >= 2 && bytes[0] === 0x4d && bytes[1] === 0x5a) {
    return { kind: 'executable', mime: 'application/x-msdownload' }; // MZ / PE
  }
  if (bytes.length >= 2 && bytes[0] === 0x23 && bytes[1] === 0x21) {
    return { kind: 'executable', mime: 'text/x-shellscript' }; // #!
  }
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x7f &&
    bytes[1] === 0x45 &&
    bytes[2] === 0x4c &&
    bytes[3] === 0x46
  ) {
    return { kind: 'executable', mime: 'application/x-elf' }; // ELF
  }

  // Inspect leading text (trimmed, lowercase) for inline script / HTML injection
  const preview = new TextDecoder('utf-8', { fatal: false })
    .decode(bytes.subarray(0, Math.min(bytes.length, 512)))
    .trimStart()
    .toLowerCase();
  if (
    preview.startsWith('<script') ||
    preview.startsWith('<!doctype html') ||
    preview.startsWith('<html') ||
    preview.includes('<script')
  ) {
    return { kind: 'script', mime: 'text/html' };
  }

  // PDF: %PDF-
  if (
    bytes.length >= 5 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  ) {
    return { kind: 'pdf', mime: 'application/pdf' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { kind: 'png', mime: 'image/png' };
  }

  // JPEG: FF D8 FF
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { kind: 'jpeg', mime: 'image/jpeg' };
  }

  // DOCX (ZIP local file header PK\x03\x04)
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    bytes[2] === 0x03 &&
    bytes[3] === 0x04
  ) {
    return {
      kind: 'docx',
      mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    };
  }

  return { kind: 'unknown', mime: 'application/octet-stream' };
}

export async function sha256HexBytes(bytes: Uint8Array): Promise<string> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await crypto.subtle.digest('SHA-256', copy.buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function getExtension(fileName: string): string {
  const idx = fileName.lastIndexOf('.');
  return idx >= 0 ? fileName.slice(idx + 1).toLowerCase() : '';
}

function decodeBase64(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

function jsonResponse(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

export function createQuarantineUploadHandler(deps: QuarantineDeps = {}) {
  const maxBytes = deps.maxBytes ?? DEFAULT_MAX_BYTES;

  return async function handleRequest(req: Request): Promise<Response> {
    if (req.method !== 'POST') {
      return jsonResponse(405, { ok: false, error_code: 'METHOD_NOT_ALLOWED' });
    }

    let body: {
      docId?: string;
      fileName?: string;
      declaredMime?: string;
      contentBase64?: string;
    };
    try {
      body = (await req.json()) as typeof body;
    } catch {
      return jsonResponse(400, { ok: false, error_code: 'INVALID_JSON' });
    }

    const fileName = String(body.fileName ?? '').trim();
    const declaredMime = String(body.declaredMime ?? '').trim().toLowerCase();
    const contentBase64 = String(body.contentBase64 ?? '').trim();
    const docId = String(body.docId ?? '').trim() || `WSD-${crypto.randomUUID().slice(0, 8)}`;

    if (!fileName || !declaredMime || !contentBase64) {
      return jsonResponse(400, { ok: false, error_code: 'VALIDATION_ERROR' });
    }

    const ext = getExtension(fileName);
    const allowedMimes = EXTENSION_MIME_ALLOWLIST[ext];
    if (!allowedMimes || !allowedMimes.includes(declaredMime)) {
      return jsonResponse(400, {
        ok: false,
        status: 'REJECTED',
        error_code: 'INVALID_FILE_TYPE',
        message: 'File extension or declared MIME type is not allowed.',
      });
    }

    let bytes: Uint8Array;
    try {
      bytes = decodeBase64(contentBase64);
    } catch {
      return jsonResponse(400, { ok: false, error_code: 'INVALID_BASE64' });
    }

    if (bytes.byteLength === 0 || bytes.byteLength > maxBytes) {
      return jsonResponse(413, {
        ok: false,
        status: 'REJECTED',
        error_code: 'FILE_SIZE_INVALID',
        message: `File size must be between 1 and ${maxBytes} bytes.`,
      });
    }

    const sha256 = await sha256HexBytes(bytes);

    // Every upload MUST enter QUARANTINED first (never jump straight to SYNCED).
    const doc: QuarantineDocument = {
      docId,
      fileName,
      declaredMime,
      sizeBytes: bytes.byteLength,
      status: 'QUARANTINED',
      sha256,
    };
    if (deps.storeDocument) {
      await deps.storeDocument(doc, bytes);
    }

    const detected = detectFileKindFromMagicBytes(bytes);
    if (detected.kind === 'executable' || detected.kind === 'script') {
      assertValidQuarantineTransition('QUARANTINED', 'REJECTED');
      if (deps.transitionStatus) {
        await deps.transitionStatus(docId, 'QUARANTINED', 'REJECTED', 'EXECUTABLE_OR_SCRIPT_DETECTED');
      }
      return jsonResponse(422, {
        ok: false,
        docId,
        status: 'REJECTED',
        error_code: 'DANGEROUS_CONTENT',
        message: 'Executable or script payload detected.',
      });
    }

    if (detected.mime !== declaredMime) {
      assertValidQuarantineTransition('QUARANTINED', 'REJECTED');
      if (deps.transitionStatus) {
        await deps.transitionStatus(docId, 'QUARANTINED', 'REJECTED', 'SPOOFED_EXTENSION_OR_MIME');
      }
      return jsonResponse(422, {
        ok: false,
        docId,
        status: 'REJECTED',
        error_code: 'MIME_MISMATCH',
        message: 'Actual file signature does not match declared MIME type.',
      });
    }

    // Fail-closed malware scan check (EICAR signature built-in + optional external scanner)
    const previewText = new TextDecoder('utf-8', { fatal: false }).decode(
      bytes.subarray(0, Math.min(bytes.length, 4096))
    );
    if (
      previewText.toUpperCase().includes('EICAR-STANDARD-ANTIVIRUS-TEST-FILE') ||
      fileName.toLowerCase().includes('eicar')
    ) {
      assertValidQuarantineTransition('QUARANTINED', 'REJECTED');
      if (deps.transitionStatus) {
        await deps.transitionStatus(docId, 'QUARANTINED', 'REJECTED', 'MALWARE_DETECTED');
      }
      return jsonResponse(422, {
        ok: false,
        docId,
        status: 'REJECTED',
        error_code: 'MALWARE_DETECTED',
        message: 'Malware signature detected.',
      });
    }

    if (deps.scanMalware) {
      try {
        const scan = await deps.scanMalware(bytes, fileName);
        if (!scan.clean) {
          assertValidQuarantineTransition('QUARANTINED', 'REJECTED');
          if (deps.transitionStatus) {
            await deps.transitionStatus(docId, 'QUARANTINED', 'REJECTED', scan.reason ?? 'SCAN_FAILED');
          }
          return jsonResponse(422, {
            ok: false,
            docId,
            status: 'REJECTED',
            error_code: 'MALWARE_DETECTED',
            message: scan.reason ?? 'File failed malware scan.',
          });
        }
      } catch {
        // Fail-closed: keep in QUARANTINED when scanner is unavailable
        return jsonResponse(503, {
          ok: false,
          docId,
          status: 'QUARANTINED',
          error_code: 'SCANNER_UNAVAILABLE',
          message: 'Malware scanner unavailable; file remains quarantined.',
        });
      }
    }

    // Valid transition: QUARANTINED -> CLEAN (caller/worker advances CLEAN -> SYNCED after vault move)
    assertValidQuarantineTransition('QUARANTINED', 'CLEAN');
    if (deps.transitionStatus) {
      await deps.transitionStatus(docId, 'QUARANTINED', 'CLEAN');
    }

    return jsonResponse(200, {
      ok: true,
      docId,
      status: 'CLEAN',
      detectedMime: detected.mime,
      sizeBytes: bytes.byteLength,
      sha256,
    });
  };
}
