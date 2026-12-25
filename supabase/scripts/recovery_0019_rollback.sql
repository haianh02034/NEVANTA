-- ============================================================================
-- Safe Operational Rollback for Migration 0019 (Password Recovery v2 + Resend)
-- ============================================================================
-- Run as the migration operator / service_role inside a maintenance window.
-- Purpose:
--   1. Safely disable/cancel all pending OTP challenges, active recovery
--      sessions, and queued outbound auth emails.
--   2. Immediately wipe all encrypted secrets/tokens/email ciphertext.
--   3. Preserve ALL already-changed user passwords in `auth.users`.
--   4. Revoke execution rights on recovery RPCs if emergency cut-off is needed.
-- NOTE: This script does NOT drop tables or delete audit history, and does
--       NOT revert any password changes already committed in Supabase Auth.
-- ============================================================================

BEGIN;

-- 1. Cancel all pending OTP challenges so no unconsumed codes can be verified
UPDATE public.recovery_challenges
   SET status = 'EXPIRED'
 WHERE status = 'PENDING';

-- 2. Cancel/lock all active or MFA-verified recovery sessions and wipe tokens
UPDATE public.recovery_sessions
   SET status = 'CANCELLED',
       auth_access_token_enc = NULL,
       auth_refresh_token_enc = NULL,
       locked_at = COALESCE(locked_at, NOW())
 WHERE status IN ('ACTIVE', 'MFA_VERIFIED')
    OR auth_access_token_enc IS NOT NULL
    OR auth_refresh_token_enc IS NOT NULL;

-- 3. Cancel queued/sending/failed outbound auth emails and wipe ciphertext
UPDATE public.auth_email_queue
   SET status = 'CANCELLED',
       to_email_enc = NULL,
       subject_enc = NULL,
       payload_enc = NULL,
       last_error_code = COALESCE(last_error_code, 'ROLLBACK_CANCELLED'),
       updated_at = NOW()
 WHERE status IN ('QUEUED', 'SENDING', 'FAILED')
    OR to_email_enc IS NOT NULL
    OR subject_enc IS NOT NULL
    OR payload_enc IS NOT NULL;

-- 4. Alert/wipe unexecuted session revocation tokens (do NOT leave ciphertext behind)
--    NOTE: Operators should review any ALERTED/QUEUED user_ids manually if global
--    sign-out still needs to be completed.
UPDATE public.auth_session_revocation_queue
   SET status = CASE WHEN status IN ('QUEUED', 'FAILED') THEN 'ALERTED' ELSE status END,
       access_token_enc = NULL,
       last_error_code = COALESCE(last_error_code, 'ROLLBACK_CANCELLED'),
       updated_at = NOW()
 WHERE status IN ('QUEUED', 'FAILED')
    OR access_token_enc IS NOT NULL;

-- 5. Emergency cut-off: revoke execute on recovery RPCs from service_role
--    (Re-grant via migration operator if re-enabling after incident resolution)
REVOKE EXECUTE ON FUNCTION public.rpc_recovery_check_and_reserve_quota(TEXT, TEXT, TEXT, INTEGER, INTEGER) FROM service_role;
REVOKE EXECUTE ON FUNCTION public.rpc_recovery_verify_otp_atomic(TEXT, TEXT, TEXT, INTEGER) FROM service_role;
REVOKE EXECUTE ON FUNCTION public.rpc_recovery_check_user_eligibility(TEXT, UUID) FROM service_role;
REVOKE EXECUTE ON FUNCTION public.rpc_recovery_record_resend_quota(UUID, TEXT, TEXT, INTEGER, INTEGER, TEXT) FROM service_role;
REVOKE EXECUTE ON FUNCTION public.rpc_recovery_purge_expired() FROM service_role;
REVOKE EXECUTE ON FUNCTION public.rpc_recovery_alert_it_admin(TEXT, TEXT, TEXT) FROM service_role;

COMMIT;
