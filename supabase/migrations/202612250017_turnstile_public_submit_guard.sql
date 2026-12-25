-- ============================================================================
-- MIGRATION 0017: Server-side Turnstile Guard for Public Application Submit
-- Requirements: WEB-03, INT-01, SEC-04 (GAP-02)
-- STATUS: LOCAL ONLY — DO NOT APPLY TO PRODUCTION WITHOUT HUMAN APPROVAL
--
-- 1. Revoke direct EXECUTE on `rpc_submit_public_application` from PUBLIC, anon,
--    and authenticated so anonymous callers cannot bypass server-side Turnstile
--    verification. Only `service_role` (the `submit-public-application` Edge
--    Function after verifying Cloudflare Turnstile) may execute it.
-- 2. Revoke direct INSERT/UPDATE/DELETE privileges from `anon` on tables
--    written by public submission (`application_submissions`, `consents`,
--    `workspace_documents`, `event_outbox`).
-- 3. Add `private_secrets.turnstile_consumed_tokens` and `service_role`-only
--    RPC `public.rpc_consume_turnstile_token` to prevent replay of a Turnstile
--    token across distinct submissions while allowing idempotent retries with
--    the same `idempotency_key`. Only the SHA-256 hash of the token is stored.
-- ============================================================================

BEGIN;

-- 1. Close direct anon/authenticated bypass on public submit RPC
REVOKE ALL ON FUNCTION public.rpc_submit_public_application(
  TEXT, TEXT, TEXT, BOOLEAN, TEXT, TEXT, TEXT, JSONB
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.rpc_submit_public_application(
  TEXT, TEXT, TEXT, BOOLEAN, TEXT, TEXT, TEXT, JSONB
) TO service_role;

-- 2. Ensure anon has no direct write privilege on public submission tables
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE
  public.application_submissions,
  public.consents,
  public.workspace_documents,
  public.event_outbox
FROM anon;

-- 3. Token replay guard (stores SHA-256 hash only — never raw token)
CREATE TABLE IF NOT EXISTS private_secrets.turnstile_consumed_tokens (
  token_hash      TEXT PRIMARY KEY,
  idempotency_key TEXT,
  consumed_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at      TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_turnstile_consumed_tokens_expires_at
  ON private_secrets.turnstile_consumed_tokens (expires_at);

REVOKE ALL ON TABLE private_secrets.turnstile_consumed_tokens FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON TABLE private_secrets.turnstile_consumed_tokens TO service_role;

-- 4. Atomic token consumption RPC (service_role only)
CREATE OR REPLACE FUNCTION public.rpc_consume_turnstile_token(
  p_token_hash      TEXT,
  p_idempotency_key TEXT DEFAULT NULL,
  p_ttl_seconds     INTEGER DEFAULT 600
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_secrets, pg_temp
AS $$
DECLARE
  v_hash       TEXT := NULLIF(lower(btrim(COALESCE(p_token_hash, ''))), '');
  v_idem       TEXT := NULLIF(btrim(COALESCE(p_idempotency_key, '')), '');
  v_ttl        INTEGER := GREATEST(60, LEAST(COALESCE(p_ttl_seconds, 600), 3600));
  v_existing   private_secrets.turnstile_consumed_tokens%ROWTYPE;
BEGIN
  IF v_hash IS NULL OR v_hash !~ '^[0-9a-f]{64}$' THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error_code', 'INVALID_TOKEN_HASH',
      'message', 'Invalid Turnstile token hash.'
    );
  END IF;

  -- Opportunistic cleanup of expired hashes
  DELETE FROM private_secrets.turnstile_consumed_tokens
   WHERE expires_at < NOW();

  INSERT INTO private_secrets.turnstile_consumed_tokens (
    token_hash, idempotency_key, consumed_at, expires_at
  ) VALUES (
    v_hash, v_idem, NOW(), NOW() + make_interval(secs => v_ttl)
  )
  ON CONFLICT (token_hash) DO NOTHING;

  IF FOUND THEN
    RETURN jsonb_build_object('ok', true, 'replay', false, 'same_idempotency_key', false);
  END IF;

  SELECT * INTO v_existing
    FROM private_secrets.turnstile_consumed_tokens
   WHERE token_hash = v_hash;

  IF v_idem IS NOT NULL AND v_existing.idempotency_key IS NOT NULL AND v_existing.idempotency_key = v_idem THEN
    RETURN jsonb_build_object('ok', true, 'replay', true, 'same_idempotency_key', true);
  END IF;

  RETURN jsonb_build_object(
    'ok', false,
    'error_code', 'TURNSTILE_TOKEN_REUSED',
    'message', 'Security verification token has already been used.'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_consume_turnstile_token(TEXT, TEXT, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_consume_turnstile_token(TEXT, TEXT, INTEGER) TO service_role;

COMMIT;
