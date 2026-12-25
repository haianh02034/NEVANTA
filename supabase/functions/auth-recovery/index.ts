// Supabase Edge Function entrypoint (Deno runtime) for `auth-recovery`.
// Required secrets:
//   - SUPABASE_URL
//   - SUPABASE_SERVICE_ROLE_KEY
//   - SUPABASE_ANON_KEY
//   - RECOVERY_INTERNAL_SECRET
//   - RECOVERY_ALLOWED_ORIGINS (comma-separated allowlist)
//   - RECOVERY_HMAC_SECRET
//   - RECOVERY_ENCRYPTION_KEY (or RECOVERY_ENCRYPTION_KEY_V1, etc.)
//   - RECOVERY_ENCRYPTION_KEY_VERSION (default "1")
//   - TURNSTILE_SECRET_KEY

import {
  createAuthRecoveryHandler,
  type AuthAdminClient,
  type TotpFactor,
} from './handler.ts';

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

const authAdmin: AuthAdminClient = {
  async generateRecoveryLink(email: string) {
    const { url, serviceRoleKey } = getSupabaseConfig();
    const resp = await fetch(`${url}/auth/v1/admin/generate_link`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
      },
      body: JSON.stringify({ type: 'recovery', email }),
    });
    if (!resp.ok) {
      return { ok: false, error_code: `GENERATE_LINK_${resp.status}` };
    }
    const data = (await resp.json()) as {
      hashed_token?: string;
      properties?: { hashed_token?: string };
      id?: string;
      user?: { id?: string };
    };
    const hashedToken = data.properties?.hashed_token ?? data.hashed_token;
    if (!hashedToken) {
      return { ok: false, error_code: 'HASHED_TOKEN_MISSING' };
    }
    return { ok: true, hashedToken, userId: data.user?.id ?? data.id };
  },

  async verifyRecoveryOtp(hashedToken: string) {
    const { url, anonKey } = getSupabaseConfig();
    const resp = await fetch(`${url}/auth/v1/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: anonKey,
      },
      body: JSON.stringify({ type: 'recovery', token_hash: hashedToken }),
    });
    if (!resp.ok) {
      return { ok: false, error_code: `VERIFY_OTP_${resp.status}` };
    }
    const data = (await resp.json()) as {
      access_token?: string;
      refresh_token?: string;
      user?: { id?: string };
    };
    if (!data.access_token) {
      return { ok: false, error_code: 'ACCESS_TOKEN_MISSING' };
    }
    return {
      ok: true,
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      userId: data.user?.id,
    };
  },

  async listFactors(accessToken: string) {
    const { url, anonKey } = getSupabaseConfig();
    const resp = await fetch(`${url}/auth/v1/user`, {
      method: 'GET',
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${accessToken}`,
      },
    });
    if (!resp.ok) {
      return { ok: false, totpFactors: [], error_code: `LIST_FACTORS_${resp.status}` };
    }
    const data = (await resp.json()) as {
      factors?: Array<{ id?: string; factor_type?: string; status?: string; friendly_name?: string }>;
    };
    const totpFactors: TotpFactor[] = (data.factors ?? [])
      .filter((f) => f.factor_type === 'totp' && typeof f.id === 'string' && typeof f.status === 'string')
      .map((f) => ({
        id: f.id as string,
        status: f.status as string,
        friendly_name: f.friendly_name,
      }));
    return { ok: true, totpFactors };
  },

  async challengeAndVerifyTotp(accessToken: string, factorId: string, code: string) {
    const { url, anonKey } = getSupabaseConfig();
    const challengeResp = await fetch(
      `${url}/auth/v1/factors/${encodeURIComponent(factorId)}/challenge`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: anonKey,
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({}),
      }
    );
    if (!challengeResp.ok) {
      return { ok: false, error_code: `MFA_CHALLENGE_${challengeResp.status}` };
    }
    const challengeData = (await challengeResp.json()) as { id?: string };
    if (!challengeData.id) {
      return { ok: false, error_code: 'MFA_CHALLENGE_ID_MISSING' };
    }

    const verifyResp = await fetch(
      `${url}/auth/v1/factors/${encodeURIComponent(factorId)}/verify`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: anonKey,
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ challenge_id: challengeData.id, code }),
      }
    );
    if (!verifyResp.ok) {
      return { ok: false, error_code: `MFA_VERIFY_${verifyResp.status}` };
    }
    const verifyData = (await verifyResp.json()) as {
      access_token?: string;
      refresh_token?: string;
    };
    return {
      ok: true,
      accessToken: verifyData.access_token,
      refreshToken: verifyData.refresh_token,
      aal: 'aal2',
    };
  },

  async updateUserPassword(accessToken: string, newPassword: string) {
    const { url, anonKey } = getSupabaseConfig();
    const resp = await fetch(`${url}/auth/v1/user`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        apikey: anonKey,
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ password: newPassword }),
    });
    if (!resp.ok) {
      return { ok: false, error_code: `UPDATE_PASSWORD_${resp.status}` };
    }
    return { ok: true };
  },

  async signOutGlobal(accessToken: string) {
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
  },
};

const handler = createAuthRecoveryHandler({
  getEnv: (name) => Deno.env.get(name),
  fetchImpl: fetch,
  callRpc: callServiceRoleRpc,
  restRequest,
  authAdmin,
});

Deno.serve(handler);
