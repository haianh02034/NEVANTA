export type DbRow = Record<string, unknown>;

export function str(v: unknown, fallback = ''): string {
  return v === null || v === undefined ? fallback : String(v);
}

export function optStr(v: unknown): string | undefined {
  return v === null || v === undefined || v === '' ? undefined : String(v);
}

export function num(v: unknown, fallback = 0): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

export function bool(v: unknown, fallback = false): boolean {
  return typeof v === 'boolean' ? v : fallback;
}

export function strArr(v: unknown): string[] {
  return Array.isArray(v) ? v.map(String) : [];
}

export function obj(v: unknown): Record<string, unknown> {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

export function dateSlice(v: unknown, fallback = ''): string {
  const s = str(v, fallback);
  return s ? s.slice(0, 10) : fallback;
}

