// Supabase Edge Function entrypoint (Deno runtime).
// Verifies Cloudflare Turnstile server-side before invoking
// `public.rpc_submit_public_application` using `service_role`.
//
// Required secrets (set via Supabase Dashboard / CLI secrets, never committed):
//   - TURNSTILE_SECRET_KEY
//   - SUPABASE_URL
//   - SUPABASE_SERVICE_ROLE_KEY

import {
  createSubmitPublicApplicationHandler,
  type SubmitApplicationRpcResult,
  type TurnstileConsumeResult,
} from './handler.ts';

declare const Deno: {
  env: { get: (key: string) => string | undefined };
  serve: (handler: (req: Request) => Promise<Response>) => void;
};

async function callServiceRoleRpc<T>(fnName: string, body: Record<string, unknown>): Promise<T> {
  const supabaseUrl = (Deno.env.get('SUPABASE_URL') ?? '').trim().replace(/\/+$/, '');
  const serviceRoleKey = (Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '').trim();
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('Missing server Supabase configuration.');
  }

  const resp = await fetch(`${supabaseUrl}/rest/v1/rpc/${fnName}`, {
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

const handler = createSubmitPublicApplicationHandler({
  getEnv: (name) => Deno.env.get(name),
  fetchImpl: fetch,
  consumeTurnstileToken: (tokenHash, idempotencyKey) =>
    callServiceRoleRpc<TurnstileConsumeResult>('rpc_consume_turnstile_token', {
      p_token_hash: tokenHash,
      p_idempotency_key: idempotencyKey,
    }),
  submitApplication: (payload) =>
    callServiceRoleRpc<SubmitApplicationRpcResult>('rpc_submit_public_application', payload),
});

Deno.serve(handler);
