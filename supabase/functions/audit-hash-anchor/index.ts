// Supabase Edge Function entrypoint (Deno runtime) for `audit-hash-anchor`.
import { createAuditHashAnchorHandler } from './handler.ts';

declare const Deno: {
  env: { get: (key: string) => string | undefined };
  serve: (handler: (req: Request) => Promise<Response>) => void;
};

const handler = createAuditHashAnchorHandler({
  getEnv: (name) => Deno.env.get(name),
});

Deno.serve(handler);
