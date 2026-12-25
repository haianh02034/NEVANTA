// Supabase Edge Function entrypoint (Deno runtime) for `quarantine-upload`.
import { createQuarantineUploadHandler } from './handler.ts';

declare const Deno: {
  serve: (handler: (req: Request) => Promise<Response>) => void;
};

const handler = createQuarantineUploadHandler();
Deno.serve(handler);
