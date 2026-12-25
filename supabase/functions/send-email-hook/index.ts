// Supabase Edge Function entrypoint (Deno runtime) for `send-email-hook`.
// Required secrets:
//   - SUPABASE_URL
//   - SUPABASE_SERVICE_ROLE_KEY
//   - SEND_EMAIL_HOOK_SECRET
//   - RECOVERY_HMAC_SECRET
//   - RESEND_API_KEY
//   - RESEND_FROM_EMAIL

import { createSendEmailHookHandler } from './handler.ts';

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

const handler = createSendEmailHookHandler({
  getEnv: (name) => Deno.env.get(name),
  fetchImpl: fetch,
  callRpc: callServiceRoleRpc,
});

Deno.serve(handler);
