-- ============================================================================
-- Migration 0019: Password Recovery v2 + Resend Free Pilot
-- ============================================================================
-- Scope:
--   - Dedicated default-deny tables (RLS enabled, no anon/authenticated policies)
--     for OTP recovery challenges, server-held recovery sessions, sliding-window
--     rate limits/quotas, encrypted auth email queue, session revocation queue,
--     and fail-closed service account exclusion allowlist.
--   - Atomic SECURITY DEFINER RPCs (locked search_path = public, pg_temp;
--     EXECUTE revoked from PUBLIC/anon/authenticated, granted only to service_role).
--   - Uses existing schema conventions verified against migrations 0003/0005/0006/0009:
--     * `exception_queue.source` CHECK extended to include `'AUTH_RECOVERY'`
--     * `exception_queue.severity = 'CRITICAL'`
--     * `exception_queue.hub_id` resolved from `public.hubs`
--     * `notifications` via `public._fn_emit_notification(...)` with `object_type = 'SYSTEM'` (matches ACT-14 RLS in 0009)
--     * `nevanta_users.auth_uid` + active `role_assignments` (`CURRENT_DATE` range)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 0. Schema Compatibility Extension (exception_queue.source)
-- ----------------------------------------------------------------------------
ALTER TABLE public.exception_queue
  DROP CONSTRAINT IF EXISTS chk_exception_queue_source;

ALTER TABLE public.exception_queue
  ADD CONSTRAINT chk_exception_queue_source
  CHECK (source IN ('K03_RECONCILIATION', 'WORKSPACE_SYNC', 'BATCH_IMPORT', 'VMS_DISPUTE', 'EVENT_CONFLICT', 'AUTH_RECOVERY'));

-- ----------------------------------------------------------------------------
-- 1. Tables (Default-Deny RLS; service_role / SECURITY DEFINER RPCs only)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.recovery_challenges (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email_hmac   TEXT NOT NULL,
  user_id      UUID NULL,
  otp_hmac     TEXT NOT NULL,
  key_version  INTEGER NOT NULL DEFAULT 1,
  status       TEXT NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING', 'CONSUMED', 'REPLACED', 'EXPIRED', 'LOCKED')),
  attempts     INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  max_attempts INTEGER NOT NULL DEFAULT 5 CHECK (max_attempts > 0),
  expires_at   TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '10 minutes'),
  consumed_at  TIMESTAMPTZ NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_recovery_challenges_email_status
  ON public.recovery_challenges (email_hmac, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_recovery_challenges_expires
  ON public.recovery_challenges (expires_at)
  WHERE status IN ('PENDING', 'LOCKED');

ALTER TABLE public.recovery_challenges ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.recovery_challenges FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.recovery_challenges TO service_role;

-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.recovery_sessions (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sid_hmac               TEXT NOT NULL UNIQUE,
  user_id                UUID NOT NULL,
  email_hmac             TEXT NOT NULL,
  key_version            INTEGER NOT NULL DEFAULT 1,
  auth_access_token_enc  TEXT NULL,
  auth_refresh_token_enc TEXT NULL,
  aal                    TEXT NOT NULL DEFAULT 'aal1'
    CHECK (aal IN ('aal1', 'aal2')),
  mfa_required           BOOLEAN NOT NULL DEFAULT TRUE,
  status                 TEXT NOT NULL DEFAULT 'ACTIVE'
    CHECK (status IN ('ACTIVE', 'MFA_VERIFIED', 'COMPLETED', 'CANCELLED', 'EXPIRED')),
  expires_at             TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '10 minutes'),
  locked_at              TIMESTAMPTZ NULL,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_recovery_sessions_user_status
  ON public.recovery_sessions (user_id, status);

CREATE INDEX IF NOT EXISTS idx_recovery_sessions_purge
  ON public.recovery_sessions (expires_at)
  WHERE auth_access_token_enc IS NOT NULL OR auth_refresh_token_enc IS NOT NULL;

ALTER TABLE public.recovery_sessions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.recovery_sessions FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.recovery_sessions TO service_role;

-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.auth_email_rate_limits (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scope        TEXT NOT NULL,
  bucket_key   TEXT NOT NULL,
  window_start TIMESTAMPTZ NOT NULL,
  window_end   TIMESTAMPTZ NOT NULL,
  count        INTEGER NOT NULL DEFAULT 1 CHECK (count >= 0),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_auth_email_rate_limits_lookup
  ON public.auth_email_rate_limits (scope, bucket_key, window_end DESC);

CREATE INDEX IF NOT EXISTS idx_auth_email_rate_limits_window_end
  ON public.auth_email_rate_limits (window_end);

ALTER TABLE public.auth_email_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.auth_email_rate_limits FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.auth_email_rate_limits TO service_role;

-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.auth_email_queue (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kind                 TEXT NOT NULL
    CHECK (kind IN ('RECOVERY_OTP', 'PASSWORD_CHANGED', 'AUTH_HOOK_PASSTHROUGH')),
  idempotency_key      TEXT NOT NULL UNIQUE,
  to_email_enc         TEXT NULL,
  subject_enc          TEXT NULL,
  payload_enc          TEXT NULL,
  key_version          INTEGER NOT NULL DEFAULT 1,
  challenge_id         UUID NULL REFERENCES public.recovery_challenges(id) ON DELETE SET NULL,
  status               TEXT NOT NULL DEFAULT 'QUEUED'
    CHECK (status IN ('QUEUED', 'SENDING', 'SENT', 'FAILED', 'DEAD_LETTER', 'CANCELLED')),
  attempts             INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  max_attempts         INTEGER NOT NULL DEFAULT 3 CHECK (max_attempts > 0),
  last_error_code      TEXT NULL,
  resend_message_id    TEXT NULL,
  resend_daily_quota   INTEGER NULL,
  resend_monthly_quota INTEGER NULL,
  expires_at           TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '10 minutes'),
  sent_at              TIMESTAMPTZ NULL,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_auth_email_queue_pending
  ON public.auth_email_queue (status, expires_at, created_at)
  WHERE status IN ('QUEUED', 'FAILED');

CREATE INDEX IF NOT EXISTS idx_auth_email_queue_challenge
  ON public.auth_email_queue (challenge_id)
  WHERE challenge_id IS NOT NULL;

ALTER TABLE public.auth_email_queue ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.auth_email_queue FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.auth_email_queue TO service_role;

-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.auth_session_revocation_queue (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID NOT NULL,
  recovery_session_id UUID NULL REFERENCES public.recovery_sessions(id) ON DELETE SET NULL,
  access_token_enc    TEXT NULL,
  key_version         INTEGER NOT NULL DEFAULT 1,
  status              TEXT NOT NULL DEFAULT 'QUEUED'
    CHECK (status IN ('QUEUED', 'SUCCEEDED', 'FAILED', 'ALERTED')),
  attempts            INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  max_attempts        INTEGER NOT NULL DEFAULT 3 CHECK (max_attempts > 0),
  expires_at          TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '10 minutes'),
  next_attempt_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_error_code     TEXT NULL,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_auth_session_revocation_pending
  ON public.auth_session_revocation_queue (status, next_attempt_at)
  WHERE status IN ('QUEUED', 'FAILED');

ALTER TABLE public.auth_session_revocation_queue ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.auth_session_revocation_queue FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.auth_session_revocation_queue TO service_role;

-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.recovery_service_account_allowlist (
  user_id    UUID PRIMARY KEY,
  note       TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.recovery_service_account_allowlist ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.recovery_service_account_allowlist FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.recovery_service_account_allowlist TO service_role;

-- ----------------------------------------------------------------------------
-- 2. Atomic SECURITY DEFINER RPCs (service_role ONLY)
-- ----------------------------------------------------------------------------

-- 2.1 Quota & sliding-window rate limit check + atomic reservation
CREATE OR REPLACE FUNCTION public.rpc_recovery_check_and_reserve_quota(
  p_ip_hmac            TEXT,
  p_email_hmac         TEXT DEFAULT NULL,
  p_kind               TEXT DEFAULT 'RECOVERY_OTP',
  p_resend_daily_cap   INTEGER DEFAULT 100,
  p_resend_monthly_cap INTEGER DEFAULT 3000
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_now                   TIMESTAMPTZ := NOW();
  v_kind                  TEXT := upper(trim(COALESCE(p_kind, 'RECOVERY_OTP')));
  v_req_ip_15m            INTEGER := 0;
  v_otp_email_5m          INTEGER := 0;
  v_otp_email_24h         INTEGER := 0;
  v_otp_global_24h        INTEGER := 0;
  v_otp_global_month      INTEGER := 0;
  v_total_global_24h      INTEGER := 0;
  v_total_global_month    INTEGER := 0;
  v_obs_daily_quota       INTEGER := NULL;
  v_obs_monthly_quota     INTEGER := NULL;
BEGIN
  IF v_kind NOT IN ('RECOVERY_OTP', 'PASSWORD_CHANGED', 'AUTH_HOOK_PASSTHROUGH') THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'INVALID_KIND');
  END IF;

  -- Deterministic advisory locks to eliminate concurrent quota races
  PERFORM pg_advisory_xact_lock(hashtext('recovery_quota:GLOBAL'));
  IF NULLIF(trim(COALESCE(p_ip_hmac, '')), '') IS NOT NULL THEN
    PERFORM pg_advisory_xact_lock(hashtext('recovery_quota:IP:' || p_ip_hmac));
  END IF;
  IF NULLIF(trim(COALESCE(p_email_hmac, '')), '') IS NOT NULL THEN
    PERFORM pg_advisory_xact_lock(hashtext('recovery_quota:EMAIL:' || p_email_hmac));
  END IF;

  -- Check latest recorded Resend header quotas (stop issuing if cap reached)
  SELECT rl.count
    INTO v_obs_daily_quota
    FROM public.auth_email_rate_limits rl
   WHERE rl.scope = 'RESEND_QUOTA_HEADER'
     AND rl.bucket_key = 'daily'
     AND rl.window_end > v_now
   ORDER BY rl.updated_at DESC
   LIMIT 1;

  SELECT rl.count
    INTO v_obs_monthly_quota
    FROM public.auth_email_rate_limits rl
   WHERE rl.scope = 'RESEND_QUOTA_HEADER'
     AND rl.bucket_key = 'monthly'
     AND rl.window_end > v_now
   ORDER BY rl.updated_at DESC
   LIMIT 1;

  IF v_obs_daily_quota IS NOT NULL AND v_obs_daily_quota >= GREATEST(1, p_resend_daily_cap) THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'RESEND_DAILY_QUOTA_CAP');
  END IF;

  IF v_obs_monthly_quota IS NOT NULL AND v_obs_monthly_quota >= GREATEST(1, p_resend_monthly_cap) THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'RESEND_MONTHLY_QUOTA_CAP');
  END IF;

  -- 1) 10 req / IP / 15m (sliding)
  IF NULLIF(trim(COALESCE(p_ip_hmac, '')), '') IS NOT NULL THEN
    SELECT COALESCE(SUM(rl.count), 0)
      INTO v_req_ip_15m
      FROM public.auth_email_rate_limits rl
     WHERE rl.scope = 'REQ_IP_15M'
       AND rl.bucket_key = p_ip_hmac
       AND rl.window_end > v_now;

    IF v_req_ip_15m >= 10 THEN
      RETURN jsonb_build_object('allowed', false, 'reason', 'IP_RATE_LIMITED_15M');
    END IF;
  END IF;

  -- 2) Per-email and OTP-specific caps (reserving 20/24h & 600/month for non-OTP Auth emails)
  IF v_kind = 'RECOVERY_OTP' THEN
    IF NULLIF(trim(COALESCE(p_email_hmac, '')), '') IS NOT NULL THEN
      SELECT COALESCE(SUM(rl.count), 0)
        INTO v_otp_email_5m
        FROM public.auth_email_rate_limits rl
       WHERE rl.scope = 'OTP_EMAIL_5M'
         AND rl.bucket_key = p_email_hmac
         AND rl.window_end > v_now;

      IF v_otp_email_5m >= 1 THEN
        RETURN jsonb_build_object('allowed', false, 'reason', 'EMAIL_COOLDOWN_5M');
      END IF;

      SELECT COALESCE(SUM(rl.count), 0)
        INTO v_otp_email_24h
        FROM public.auth_email_rate_limits rl
       WHERE rl.scope = 'OTP_EMAIL_24H'
         AND rl.bucket_key = p_email_hmac
         AND rl.window_end > v_now;

      IF v_otp_email_24h >= 3 THEN
        RETURN jsonb_build_object('allowed', false, 'reason', 'EMAIL_DAILY_LIMIT_24H');
      END IF;
    END IF;

    SELECT COALESCE(SUM(rl.count), 0)
      INTO v_otp_global_24h
      FROM public.auth_email_rate_limits rl
     WHERE rl.scope = 'OTP_GLOBAL_24H'
       AND rl.bucket_key = 'global'
       AND rl.window_end > v_now;

    IF v_otp_global_24h >= 60 THEN
      RETURN jsonb_build_object('allowed', false, 'reason', 'OTP_GLOBAL_DAILY_LIMIT');
    END IF;

    SELECT COALESCE(SUM(rl.count), 0)
      INTO v_otp_global_month
      FROM public.auth_email_rate_limits rl
     WHERE rl.scope = 'OTP_GLOBAL_MONTH'
       AND rl.bucket_key = 'global'
       AND rl.window_end > v_now;

    IF v_otp_global_month >= 1800 THEN
      RETURN jsonb_build_object('allowed', false, 'reason', 'OTP_GLOBAL_MONTHLY_LIMIT');
    END IF;
  END IF;

  -- 3) Global Auth email caps: 80 / 24h (sliding), 2400 / 30d (sliding)
  SELECT COALESCE(SUM(rl.count), 0)
    INTO v_total_global_24h
    FROM public.auth_email_rate_limits rl
   WHERE rl.scope = 'AUTH_EMAIL_GLOBAL_24H'
     AND rl.bucket_key = 'global'
     AND rl.window_end > v_now;

  IF v_total_global_24h >= 80 THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'AUTH_EMAIL_GLOBAL_DAILY_LIMIT');
  END IF;

  SELECT COALESCE(SUM(rl.count), 0)
    INTO v_total_global_month
    FROM public.auth_email_rate_limits rl
   WHERE rl.scope = 'AUTH_EMAIL_GLOBAL_MONTH'
     AND rl.bucket_key = 'global'
     AND rl.window_end > v_now;

  IF v_total_global_month >= 2400 THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'AUTH_EMAIL_GLOBAL_MONTHLY_LIMIT');
  END IF;

  -- All checks passed: reserve quota atomically
  IF NULLIF(trim(COALESCE(p_ip_hmac, '')), '') IS NOT NULL THEN
    INSERT INTO public.auth_email_rate_limits (scope, bucket_key, window_start, window_end, count, updated_at)
    VALUES ('REQ_IP_15M', p_ip_hmac, v_now, v_now + INTERVAL '15 minutes', 1, v_now);
  END IF;

  IF v_kind = 'RECOVERY_OTP' THEN
    IF NULLIF(trim(COALESCE(p_email_hmac, '')), '') IS NOT NULL THEN
      INSERT INTO public.auth_email_rate_limits (scope, bucket_key, window_start, window_end, count, updated_at)
      VALUES
        ('OTP_EMAIL_5M', p_email_hmac, v_now, v_now + INTERVAL '5 minutes', 1, v_now),
        ('OTP_EMAIL_24H', p_email_hmac, v_now, v_now + INTERVAL '24 hours', 1, v_now);
    END IF;

    INSERT INTO public.auth_email_rate_limits (scope, bucket_key, window_start, window_end, count, updated_at)
    VALUES
      ('OTP_GLOBAL_24H', 'global', v_now, v_now + INTERVAL '24 hours', 1, v_now),
      ('OTP_GLOBAL_MONTH', 'global', v_now, v_now + INTERVAL '30 days', 1, v_now);
  END IF;

  INSERT INTO public.auth_email_rate_limits (scope, bucket_key, window_start, window_end, count, updated_at)
  VALUES
    ('AUTH_EMAIL_GLOBAL_24H', 'global', v_now, v_now + INTERVAL '24 hours', 1, v_now),
    ('AUTH_EMAIL_GLOBAL_MONTH', 'global', v_now, v_now + INTERVAL '30 days', 1, v_now);

  RETURN jsonb_build_object(
    'allowed', true,
    'reason', 'OK',
    'kind', v_kind,
    'reserved_at', v_now
  );
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_recovery_check_and_reserve_quota(TEXT, TEXT, TEXT, INTEGER, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_recovery_check_and_reserve_quota(TEXT, TEXT, TEXT, INTEGER, INTEGER) TO service_role;

-- ----------------------------------------------------------------------------

-- 2.2 Atomic OTP verification (5 wrong/code, 15/IP/15m, FOR UPDATE anti-double-spend)
CREATE OR REPLACE FUNCTION public.rpc_recovery_verify_otp_atomic(
  p_email_hmac      TEXT,
  p_otp_hmac        TEXT,
  p_ip_hmac         TEXT,
  p_max_ip_attempts INTEGER DEFAULT 15
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_now         TIMESTAMPTZ := NOW();
  v_ip_attempts INTEGER := 0;
  v_ch          public.recovery_challenges%ROWTYPE;
BEGIN
  IF NULLIF(trim(COALESCE(p_email_hmac, '')), '') IS NULL
     OR NULLIF(trim(COALESCE(p_otp_hmac, '')), '') IS NULL
     OR NULLIF(trim(COALESCE(p_ip_hmac, '')), '') IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'INVALID_INPUT');
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('recovery_verify:IP:' || p_ip_hmac));

  SELECT COALESCE(SUM(rl.count), 0)
    INTO v_ip_attempts
    FROM public.auth_email_rate_limits rl
   WHERE rl.scope = 'VERIFY_IP_15M'
     AND rl.bucket_key = p_ip_hmac
     AND rl.window_end > v_now;

  IF v_ip_attempts >= GREATEST(1, p_max_ip_attempts) THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'IP_RATE_LIMITED');
  END IF;

  INSERT INTO public.auth_email_rate_limits (scope, bucket_key, window_start, window_end, count, updated_at)
  VALUES ('VERIFY_IP_15M', p_ip_hmac, v_now, v_now + INTERVAL '15 minutes', 1, v_now);

  -- Lock latest PENDING challenge row for this email_hmac
  SELECT *
    INTO v_ch
    FROM public.recovery_challenges rc
   WHERE rc.email_hmac = p_email_hmac
     AND rc.status = 'PENDING'
   ORDER BY rc.created_at DESC
   LIMIT 1
   FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'INVALID_OR_EXPIRED');
  END IF;

  IF v_ch.expires_at <= v_now THEN
    UPDATE public.recovery_challenges
       SET status = 'EXPIRED'
     WHERE id = v_ch.id
       AND status = 'PENDING';
    RETURN jsonb_build_object('ok', false, 'error_code', 'INVALID_OR_EXPIRED');
  END IF;

  IF v_ch.attempts >= v_ch.max_attempts THEN
    UPDATE public.recovery_challenges
       SET status = 'LOCKED'
     WHERE id = v_ch.id
       AND status = 'PENDING';
    RETURN jsonb_build_object('ok', false, 'error_code', 'CHALLENGE_LOCKED');
  END IF;

  IF v_ch.otp_hmac <> p_otp_hmac THEN
    UPDATE public.recovery_challenges
       SET attempts = v_ch.attempts + 1,
           status = CASE WHEN v_ch.attempts + 1 >= v_ch.max_attempts THEN 'LOCKED' ELSE 'PENDING' END
     WHERE id = v_ch.id
       AND status = 'PENDING';

    RETURN jsonb_build_object(
      'ok', false,
      'error_code', CASE WHEN v_ch.attempts + 1 >= v_ch.max_attempts THEN 'CHALLENGE_LOCKED' ELSE 'INVALID_OTP' END,
      'attempts_remaining', GREATEST(0, v_ch.max_attempts - (v_ch.attempts + 1))
    );
  END IF;

  -- Consume atomically (prevents concurrent double-spend)
  UPDATE public.recovery_challenges
     SET status = 'CONSUMED',
         consumed_at = v_now,
         attempts = v_ch.attempts + 1
   WHERE id = v_ch.id
     AND status = 'PENDING'
     AND expires_at > v_now;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'ALREADY_CONSUMED');
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'challenge_id', v_ch.id,
    'user_id', v_ch.user_id,
    'key_version', v_ch.key_version
  );
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_recovery_verify_otp_atomic(TEXT, TEXT, TEXT, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_recovery_verify_otp_atomic(TEXT, TEXT, TEXT, INTEGER) TO service_role;

-- ----------------------------------------------------------------------------

-- 2.3 Check user eligibility (auth.users + active internal role_assignments + allowlist exclusion)
CREATE OR REPLACE FUNCTION public.rpc_recovery_check_user_eligibility(
  p_email   TEXT DEFAULT NULL,
  p_user_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_email          TEXT := lower(trim(COALESCE(p_email, '')));
  v_auth_id        UUID;
  v_email_conf     TIMESTAMPTZ;
  v_enc_pw         TEXT;
  v_deleted_at     TIMESTAMPTZ;
  v_banned_until   TIMESTAMPTZ;
  v_nev_user_id    TEXT;
  v_account_type   TEXT;
  v_account_status TEXT;
  v_mfa_enabled    BOOLEAN;
  v_roles          TEXT[];
BEGIN
  IF v_email = '' AND p_user_id IS NULL THEN
    RETURN jsonb_build_object('eligible', false, 'reason', 'INVALID_INPUT');
  END IF;

  SELECT u.id, u.email_confirmed_at, u.encrypted_password, u.deleted_at, u.banned_until
    INTO v_auth_id, v_email_conf, v_enc_pw, v_deleted_at, v_banned_until
    FROM auth.users u
   WHERE (p_user_id IS NOT NULL AND u.id = p_user_id)
      OR (p_user_id IS NULL AND lower(u.email) = v_email)
   LIMIT 1;

  IF v_auth_id IS NULL THEN
    RETURN jsonb_build_object('eligible', false, 'reason', 'USER_NOT_FOUND');
  END IF;

  IF v_deleted_at IS NOT NULL THEN
    RETURN jsonb_build_object('eligible', false, 'reason', 'USER_DELETED');
  END IF;

  IF v_banned_until IS NOT NULL AND v_banned_until > NOW() THEN
    RETURN jsonb_build_object('eligible', false, 'reason', 'USER_BANNED');
  END IF;

  IF v_email_conf IS NULL THEN
    RETURN jsonb_build_object('eligible', false, 'reason', 'EMAIL_NOT_VERIFIED');
  END IF;

  IF NULLIF(v_enc_pw, '') IS NULL THEN
    RETURN jsonb_build_object('eligible', false, 'reason', 'NO_PASSWORD_CREDENTIAL');
  END IF;

  -- Fail-closed exclusion of service accounts
  IF EXISTS (
    SELECT 1 FROM public.recovery_service_account_allowlist a WHERE a.user_id = v_auth_id
  ) THEN
    RETURN jsonb_build_object('eligible', false, 'reason', 'SERVICE_ACCOUNT_EXCLUDED');
  END IF;

  SELECT nu.user_id, nu.account_type, nu.account_status, nu.mfa_enabled
    INTO v_nev_user_id, v_account_type, v_account_status, v_mfa_enabled
    FROM public.nevanta_users nu
   WHERE nu.auth_uid = v_auth_id
   LIMIT 1;

  IF v_nev_user_id IS NULL THEN
    RETURN jsonb_build_object('eligible', false, 'reason', 'NO_INTERNAL_PROFILE');
  END IF;

  IF v_account_status <> 'ACTIVE' THEN
    RETURN jsonb_build_object('eligible', false, 'reason', 'INTERNAL_ACCOUNT_INACTIVE');
  END IF;

  IF v_account_type <> 'HUMAN' THEN
    RETURN jsonb_build_object('eligible', false, 'reason', 'NON_HUMAN_ACCOUNT');
  END IF;

  SELECT ARRAY_AGG(DISTINCT ra.role_id)
    INTO v_roles
    FROM public.role_assignments ra
   WHERE ra.user_id = v_nev_user_id
     AND ra.assignment_status = 'ACTIVE'
     AND CURRENT_DATE BETWEEN ra.effective_from AND COALESCE(ra.effective_to, DATE '9999-12-31');

  IF v_roles IS NULL OR cardinality(v_roles) = 0 THEN
    RETURN jsonb_build_object('eligible', false, 'reason', 'NO_ACTIVE_ROLE');
  END IF;

  RETURN jsonb_build_object(
    'eligible', true,
    'user_id', v_auth_id,
    'nevanta_user_id', v_nev_user_id,
    'active_roles', v_roles,
    'mfa_required', COALESCE(v_mfa_enabled, TRUE)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_recovery_check_user_eligibility(TEXT, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_recovery_check_user_eligibility(TEXT, UUID) TO service_role;

-- ----------------------------------------------------------------------------

-- 2.4 Record Resend quota headers & clear ciphertext immediately on SENT/terminal status
CREATE OR REPLACE FUNCTION public.rpc_recovery_record_resend_quota(
  p_queue_id             UUID DEFAULT NULL,
  p_status               TEXT DEFAULT 'SENT',
  p_resend_message_id    TEXT DEFAULT NULL,
  p_resend_daily_quota   INTEGER DEFAULT NULL,
  p_resend_monthly_quota INTEGER DEFAULT NULL,
  p_error_code           TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_now    TIMESTAMPTZ := NOW();
  v_status TEXT := upper(trim(COALESCE(p_status, 'SENT')));
  v_final  TEXT;
BEGIN
  IF v_status NOT IN ('SENT', 'FAILED', 'DEAD_LETTER', 'CANCELLED') THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'INVALID_STATUS');
  END IF;

  IF p_queue_id IS NOT NULL THEN
    UPDATE public.auth_email_queue q
       SET status = CASE
             WHEN v_status = 'FAILED' AND q.attempts + 1 >= q.max_attempts THEN 'DEAD_LETTER'
             ELSE v_status
           END,
           attempts = CASE WHEN v_status = 'FAILED' THEN q.attempts + 1 ELSE q.attempts END,
           resend_message_id = COALESCE(p_resend_message_id, q.resend_message_id),
           resend_daily_quota = COALESCE(p_resend_daily_quota, q.resend_daily_quota),
           resend_monthly_quota = COALESCE(p_resend_monthly_quota, q.resend_monthly_quota),
           last_error_code = p_error_code,
           sent_at = CASE WHEN v_status = 'SENT' THEN COALESCE(q.sent_at, v_now) ELSE q.sent_at END,
           to_email_enc = CASE
             WHEN v_status IN ('SENT', 'DEAD_LETTER', 'CANCELLED')
               OR (v_status = 'FAILED' AND q.attempts + 1 >= q.max_attempts)
             THEN NULL ELSE q.to_email_enc END,
           subject_enc = CASE
             WHEN v_status IN ('SENT', 'DEAD_LETTER', 'CANCELLED')
               OR (v_status = 'FAILED' AND q.attempts + 1 >= q.max_attempts)
             THEN NULL ELSE q.subject_enc END,
           payload_enc = CASE
             WHEN v_status IN ('SENT', 'DEAD_LETTER', 'CANCELLED')
               OR (v_status = 'FAILED' AND q.attempts + 1 >= q.max_attempts)
             THEN NULL ELSE q.payload_enc END,
           updated_at = v_now
     WHERE q.id = p_queue_id
     RETURNING q.status INTO v_final;
  ELSE
    v_final := v_status;
  END IF;

  -- Record latest observed Resend header quota snapshot for fast admission checks
  IF p_resend_daily_quota IS NOT NULL THEN
    DELETE FROM public.auth_email_rate_limits
     WHERE scope = 'RESEND_QUOTA_HEADER' AND bucket_key = 'daily';
    INSERT INTO public.auth_email_rate_limits (scope, bucket_key, window_start, window_end, count, updated_at)
    VALUES ('RESEND_QUOTA_HEADER', 'daily', v_now, v_now + INTERVAL '24 hours', GREATEST(0, p_resend_daily_quota), v_now);
  END IF;

  IF p_resend_monthly_quota IS NOT NULL THEN
    DELETE FROM public.auth_email_rate_limits
     WHERE scope = 'RESEND_QUOTA_HEADER' AND bucket_key = 'monthly';
    INSERT INTO public.auth_email_rate_limits (scope, bucket_key, window_start, window_end, count, updated_at)
    VALUES ('RESEND_QUOTA_HEADER', 'monthly', v_now, v_now + INTERVAL '30 days', GREATEST(0, p_resend_monthly_quota), v_now);
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'queue_id', p_queue_id,
    'status', v_final,
    'daily_quota_recorded', p_resend_daily_quota,
    'monthly_quota_recorded', p_resend_monthly_quota
  );
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_recovery_record_resend_quota(UUID, TEXT, TEXT, INTEGER, INTEGER, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_recovery_record_resend_quota(UUID, TEXT, TEXT, INTEGER, INTEGER, TEXT) TO service_role;

-- ----------------------------------------------------------------------------

-- 2.5 Purge ciphertext from expired / sent / max-10m rows
CREATE OR REPLACE FUNCTION public.rpc_recovery_purge_expired()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_now         TIMESTAMPTZ := NOW();
  v_email_cnt   INTEGER := 0;
  v_sess_cnt    INTEGER := 0;
  v_revoke_cnt  INTEGER := 0;
  v_chal_cnt    INTEGER := 0;
  v_rl_cnt      INTEGER := 0;
BEGIN
  -- 1) Clear ciphertext on sent, terminal, expired, or >10m auth_email_queue rows
  UPDATE public.auth_email_queue
     SET to_email_enc = NULL,
         subject_enc = NULL,
         payload_enc = NULL,
         status = CASE
           WHEN status IN ('QUEUED', 'SENDING', 'FAILED')
                AND (expires_at <= v_now OR created_at <= v_now - INTERVAL '10 minutes')
           THEN 'CANCELLED'
           ELSE status
         END,
         last_error_code = CASE
           WHEN status IN ('QUEUED', 'SENDING', 'FAILED')
                AND (expires_at <= v_now OR created_at <= v_now - INTERVAL '10 minutes')
           THEN COALESCE(last_error_code, 'EXPIRED_PURGED')
           ELSE last_error_code
         END,
         updated_at = v_now
   WHERE (to_email_enc IS NOT NULL OR subject_enc IS NOT NULL OR payload_enc IS NOT NULL)
     AND (
       status IN ('SENT', 'DEAD_LETTER', 'CANCELLED')
       OR expires_at <= v_now
       OR created_at <= v_now - INTERVAL '10 minutes'
     );
  GET DIAGNOSTICS v_email_cnt = ROW_COUNT;

  -- 2) Clear tokens on completed, cancelled, expired, or >10m recovery_sessions
  UPDATE public.recovery_sessions
     SET auth_access_token_enc = NULL,
         auth_refresh_token_enc = NULL,
         status = CASE
           WHEN status IN ('ACTIVE', 'MFA_VERIFIED')
                AND (expires_at <= v_now OR created_at <= v_now - INTERVAL '10 minutes')
           THEN 'EXPIRED'
           ELSE status
         END,
         locked_at = CASE
           WHEN status IN ('ACTIVE', 'MFA_VERIFIED')
                AND (expires_at <= v_now OR created_at <= v_now - INTERVAL '10 minutes')
           THEN COALESCE(locked_at, v_now)
           ELSE locked_at
         END
   WHERE (auth_access_token_enc IS NOT NULL OR auth_refresh_token_enc IS NOT NULL)
     AND (
       status IN ('COMPLETED', 'CANCELLED', 'EXPIRED')
       OR expires_at <= v_now
       OR created_at <= v_now - INTERVAL '10 minutes'
     );
  GET DIAGNOSTICS v_sess_cnt = ROW_COUNT;

  -- 3) Clear access_token_enc on succeeded, alerted, expired, or >10m revocation queue rows
  UPDATE public.auth_session_revocation_queue
     SET access_token_enc = NULL,
         updated_at = v_now
   WHERE access_token_enc IS NOT NULL
     AND (
       status IN ('SUCCEEDED', 'ALERTED')
       OR expires_at <= v_now
       OR created_at <= v_now - INTERVAL '10 minutes'
     );
  GET DIAGNOSTICS v_revoke_cnt = ROW_COUNT;

  -- 4) Mark expired pending challenges
  UPDATE public.recovery_challenges
     SET status = 'EXPIRED'
   WHERE status = 'PENDING'
     AND expires_at <= v_now;
  GET DIAGNOSTICS v_chal_cnt = ROW_COUNT;

  -- 5) Clean up old expired rate limit windows (retain 2 days past expiry)
  DELETE FROM public.auth_email_rate_limits
   WHERE window_end < v_now - INTERVAL '2 days';
  GET DIAGNOSTICS v_rl_cnt = ROW_COUNT;

  RETURN jsonb_build_object(
    'ok', true,
    'purged_email_rows', v_email_cnt,
    'purged_session_rows', v_sess_cnt,
    'purged_revocation_rows', v_revoke_cnt,
    'expired_challenges', v_chal_cnt,
    'deleted_rate_limits', v_rl_cnt
  );
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_recovery_purge_expired() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_recovery_purge_expired() TO service_role;

-- ----------------------------------------------------------------------------

-- 2.6 Alert IT Admin (ACT-14) via exception_queue + in-app notifications (NO email)
CREATE OR REPLACE FUNCTION public.rpc_recovery_alert_it_admin(
  p_event_code TEXT,
  p_object_id  TEXT DEFAULT 'AUTH_RECOVERY',
  p_summary    TEXT DEFAULT 'Cảnh báo sự cố khôi phục mật khẩu'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_event_code    TEXT := COALESCE(NULLIF(trim(p_event_code), ''), 'RECOVERY_UNKNOWN_ALERT');
  v_obj_id        TEXT := COALESCE(NULLIF(trim(p_object_id), ''), 'AUTH_RECOVERY');
  v_safe_summary  TEXT := public._fn_redact_pii(COALESCE(NULLIF(trim(p_summary), ''), 'Sự cố khôi phục mật khẩu: ' || v_event_code));
  v_exc_id        TEXT := public._fn_gen_id('EXC');
  v_hub_id        TEXT;
  v_first_act14   TEXT;
  v_sent          INTEGER := 0;
  r_user          RECORD;
BEGIN
  -- Resolve a valid hub_id (required NOT NULL FK on exception_queue)
  SELECT h.hub_id
    INTO v_hub_id
    FROM public.hubs h
   ORDER BY CASE WHEN h.hub_id = 'ALL' THEN 0 ELSE 1 END, h.hub_id ASC
   LIMIT 1;

  -- Locate first active HUMAN ACT-14 user for exception_queue ownership
  SELECT ra.user_id
    INTO v_first_act14
    FROM public.role_assignments ra
    JOIN public.nevanta_users nu ON nu.user_id = ra.user_id
   WHERE ra.role_id = 'ACT-14'
     AND ra.assignment_status = 'ACTIVE'
     AND CURRENT_DATE BETWEEN ra.effective_from AND COALESCE(ra.effective_to, DATE '9999-12-31')
     AND nu.account_status = 'ACTIVE'
     AND nu.account_type = 'HUMAN'
   ORDER BY ra.is_concurrent ASC, ra.created_at DESC
   LIMIT 1;

  -- Persist CRITICAL exception_queue row (source = 'AUTH_RECOVERY' added to chk_exception_queue_source)
  IF v_hub_id IS NOT NULL THEN
    INSERT INTO public.exception_queue (
      exception_id, source, object_id, hub_id, severity, message, status,
      owner_id, entity_type, error_code, due_at
    ) VALUES (
      v_exc_id,
      'AUTH_RECOVERY',
      v_obj_id,
      v_hub_id,
      'CRITICAL',
      v_safe_summary,
      'OPEN',
      COALESCE(v_first_act14, 'ACT-14'),
      'AUTH_RECOVERY',
      v_event_code,
      NOW() + INTERVAL '2 hours'
    );
  END IF;

  -- Emit high-severity in-app notifications to all active HUMAN ACT-14 users
  -- Uses object_type = 'SYSTEM' so it is visible under ACT-14 RLS in migration 0009
  FOR r_user IN
    SELECT DISTINCT ra.user_id
      FROM public.role_assignments ra
      JOIN public.nevanta_users nu ON nu.user_id = ra.user_id
     WHERE ra.role_id = 'ACT-14'
       AND ra.assignment_status = 'ACTIVE'
       AND CURRENT_DATE BETWEEN ra.effective_from AND COALESCE(ra.effective_to, DATE '9999-12-31')
       AND nu.account_status = 'ACTIVE'
       AND nu.account_type = 'HUMAN'
  LOOP
    IF public._fn_emit_notification(
      r_user.user_id,
      'ACT-14',
      'SYSTEM_ALERT',
      'SYSTEM',
      v_exc_id,
      '[CRITICAL] Sự cố khôi phục mật khẩu: ' || v_event_code,
      v_safe_summary,
      'CRITICAL',
      TRUE,
      v_hub_id,
      '/admin/integrations',
      NULL,
      'RECOVERY_ALERT:' || v_event_code || ':' || v_exc_id,
      jsonb_build_object(
        'source_code', 'AUTH_RECOVERY',
        'object_code', v_exc_id,
        'escalation_level', 'L3_BREACH'
      )
    ) THEN
      v_sent := v_sent + 1;
    END IF;
  END LOOP;

  -- Fallback: durably log event code if no active ACT-14 user exists (never sends email)
  IF v_sent = 0 THEN
    PERFORM public._fn_append_audit(
      'SYSTEM',
      'recovery-worker',
      'SYSTEM',
      'RECOVERY_ALERT_NO_ACT14_USER',
      'AUTH_RECOVERY',
      v_obj_id,
      'DENY',
      'Fallback alert logged (no active ACT-14 user): ' || v_event_code,
      jsonb_build_object('event_code', v_event_code, 'exception_id', v_exc_id)
    );
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'exception_id', CASE WHEN v_hub_id IS NOT NULL THEN v_exc_id ELSE NULL END,
    'notifications_sent', v_sent,
    'fallback_logged', (v_sent = 0),
    'event_code', v_event_code
  );
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_recovery_alert_it_admin(TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_recovery_alert_it_admin(TEXT, TEXT, TEXT) TO service_role;
