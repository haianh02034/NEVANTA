// Supabase Edge Function entrypoint (Deno runtime) for `recovery-worker`.
// Required secrets:
//   - SUPABASE_URL
//   - SUPABASE_SERVICE_ROLE_KEY
//   - SUPABASE_ANON_KEY
//   - RECOVERY_INTERNAL_SECRET (and/or RECOVERY_CRON_SECRET)
//   - RECOVERY_ENCRYPTION_KEY (or RECOVERY_ENCRYPTION_KEY_V1, etc.)
//   - RECOVERY_ENCRYPTION_KEY_VERSION (default "1")
//   - RESEND_API_KEY
//   - RESEND_FROM_EMAIL

import { createRecoveryWorkerHandler } from './handler.ts';

declare const Deno: {
  env: { get: (key: string) => string | undefined };
  serve: (handler: (req: Request) => Promise<Response>) => void;
};

function getSupabaseConfig() {
  const url = (Deno.env.get('SUPABASE_URL') ?? '').trim().replace(/\/+$/, '');
  const serviceRoleKey = (Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '').trim();
  const anonKey = (Deno.env.get('SUPABASE_ANON_KEY') ?? '').trim();
  if (!url || !serviceRoleKey) {
    throw new Error('Missing server Supabase configuration.');
  }
  return { url, serviceRoleKey, anonKey: anonKey || serviceRoleKey };
}

async function callServiceRoleRpc<T>(fnName: string, body: Record<string, unknown>): Promise<T> {
  const { url, serviceRoleKey } = getSupabaseConfig();
  const resp = await fetch(`${url}/rest/v1/rpc/${fnName}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
    },
    body: JSON.stringify(body),
  });
  if (!resp.ok) {
    throw new Error(`RPC ${fnName} failed with status ${resp.status}`);
  }
  return (await resp.json()) as T;
}

async function restRequest(path: string, init: RequestInit): Promise<Response> {
  const { url, serviceRoleKey } = getSupabaseConfig();
  const headers = new Headers(init.headers);
  headers.set('apikey', serviceRoleKey);
  headers.set('Authorization', `Bearer ${serviceRoleKey}`);
  return fetch(`${url}${path}`, {
    ...init,
    headers,
  });
}

async function signOutGlobal(accessToken: string): Promise<{ ok: boolean; error_code?: string }> {
  const { url, anonKey } = getSupabaseConfig();
  const resp = await fetch(`${url}/auth/v1/logout?scope=global`, {
    method: 'POST',
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${accessToken}`,
    },
  });
  if (!resp.ok && resp.status !== 204) {
    return { ok: false, error_code: `SIGNOUT_GLOBAL_${resp.status}` };
  }
  return { ok: true };
}

async function lookupUserEmailById(userId: string): Promise<string | null> {
  const { url, serviceRoleKey } = getSupabaseConfig();
  const resp = await fetch(`${url}/auth/v1/admin/users/${encodeURIComponent(userId)}`, {
    method: 'GET',
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
    },
  });
  if (!resp.ok) {
    return null;
  }
  const data = (await resp.json()) as { email?: string };
  return typeof data.email === 'string' && data.email.trim() ? data.email.trim() : null;
}

const handler = createRecoveryWorkerHandler({
  getEnv: (name) => Deno.env.get(name),
  fetchImpl: fetch,
  callRpc: callServiceRoleRpc,
  restRequest,
  signOutGlobal,
  lookupUserEmailById,
});

Deno.serve(handler);
