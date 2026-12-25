// Supabase Edge Function entrypoint (Deno runtime) for `nevantis-ops-telemetry`.
// Rejects any PII/secret keys fail-closed (`RULE-DAT-11`), formats payload per
// `docs/sad/nevantis-ops-telemetry-contract.md`, and requires `NEVANTIS_TELEMETRY_ENDPOINT`
// for live delivery.
//
// Required secrets (set via Supabase Dashboard / CLI secrets, never committed):
//   - NEVANTIS_TELEMETRY_ENDPOINT

import { createNevantisOpsTelemetryHandler } from './handler.ts';

declare const Deno: {
  env: { get: (key: string) => string | undefined };
  serve: (handler: (req: Request) => Promise<Response>) => void;
};

const handler = createNevantisOpsTelemetryHandler({
  getEnv: (name) => Deno.env.get(name),
  fetchImpl: fetch,
});

Deno.serve(handler);
