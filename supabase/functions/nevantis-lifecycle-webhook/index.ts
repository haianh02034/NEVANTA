// Supabase Edge Function entrypoint (Deno runtime) for `nevantis-lifecycle-webhook`.
// Verifies HMAC-SHA256 signature + timestamp skew window before processing lifecycle events.
//
// Required secrets (set via Supabase Dashboard / CLI secrets, never committed):
//   - NEVANTIS_WEBHOOK_SECRET
// Optional (for persistent idempotency & event dispatch when live):
//   - SUPABASE_URL
//   - SUPABASE_SERVICE_ROLE_KEY

import {
  createNevantisLifecycleWebhookHandler,
  type LifecycleEventType,
  type LifecycleWebhookEvent,
} from './handler.ts';

declare const Deno: {
  env: { get: (key: string) => string | undefined };
  serve: (handler: (req: Request) => Promise<Response>) => void;
};

// Bounded in-memory fallback set when persistent DB RPC is not wired yet.
// Production cutover should replace this with a DB-backed idempotency RPC.
const processedEventIds = new Set<string>();
const MAX_LOCAL_CACHE = 10_000;

async function checkAndRecordEventId(
  eventId: string,
  _eventType: LifecycleEventType
): Promise<{ duplicate: boolean }> {
  if (processedEventIds.has(eventId)) {
    return { duplicate: true };
  }
  if (processedEventIds.size >= MAX_LOCAL_CACHE) {
    const oldest = processedEventIds.values().next().value;
    if (oldest !== undefined) {
      processedEventIds.delete(oldest);
    }
  }
  processedEventIds.add(eventId);
  return { duplicate: false };
}

async function processEvent(_event: LifecycleWebhookEvent): Promise<{ ok: boolean; status: 'QUEUED' }> {
  // Adapter scaffold: live DB mutations are intentionally deferred until NEVANTIS cutover approval.
  return { ok: true, status: 'QUEUED' };
}

const handler = createNevantisLifecycleWebhookHandler({
  getEnv: (name) => Deno.env.get(name),
  checkAndRecordEventId,
  processEvent,
});

Deno.serve(handler);
