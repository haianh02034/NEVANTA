// Supabase Edge Function entrypoint (Deno runtime) for `audit-hash-anchor`.
import {
  createAuditHashAnchorHandler,
  createS3AnchorPersister,
} from './handler.ts';

declare const Deno: {
  env: { get: (key: string) => string | undefined };
  serve: (handler: (req: Request) => Promise<Response>) => void;
};

const getEnv = (name: string) => Deno.env.get(name);
const persistAnchor = createS3AnchorPersister({ getEnv });

const handler = createAuditHashAnchorHandler({
  getEnv,
  persistAnchor: async (manifest) => {
    await persistAnchor(manifest);
  },
  requireStorage: true,
});

Deno.serve(handler);
