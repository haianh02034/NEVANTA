-- ============================================================================
-- Migration 0009: Production Notifications System (L3-compliant)
-- Covers:
--   - Extended notifications schema + notification_preferences
--   - Fan-out safe & archive-safe unique index (recipient_id, dedupe_key)
--   - Keyset 2-column index (created_at DESC, notification_id DESC)
--   - support_cases.due_at DEFAULT (NOW() + INTERVAL '3 days') + safe backfill
--   - Strict RLS (SEC-01, SEC-03, HC-04, multi-role, ACT-14 tech whitelist)
--   - Internal _fn_* helpers with REVOKE ALL from PUBLIC, anon, authenticated
--   - PII redaction guard + metadata whitelist + fixed non-PII templates
--   - Workflow triggers: CRM-04, D1, Disputes, Exceptions, VL-04, I18, Export
--   - Separated _fn_run_scheduler_scan (for pg_cron) & rpc_run_scheduler_scan
--     (SECURITY DEFINER, blocks future dates, Asia/Ho_Chi_Minh, L1/L2/L3)
--   - Checkpoint status update separated from escalation scan (L1->L2->L3)
--   - rpc_list_notifications as SECURITY INVOKER (always enforces RLS)
--   - Client mutation RPCs (read, mark all read, archive, preferences)
--   - Supabase Realtime publication
--   - Optional pg_cron snippet (commented out, UTC 01:00 = 08:00 VN)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Schema Completion
-- ----------------------------------------------------------------------------
ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS severity    TEXT NOT NULL DEFAULT 'INFO'
    CHECK (severity IN ('INFO', 'WARNING', 'CRITICAL')),
  ADD COLUMN IF NOT EXISTS hub_id      TEXT,
  ADD COLUMN IF NOT EXISTS action_url  TEXT,
  ADD COLUMN IF NOT EXISTS actor_id    TEXT,
  ADD COLUMN IF NOT EXISTS dedupe_key  TEXT,
  ADD COLUMN IF NOT EXISTS read_at     TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS expires_at  TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS metadata    JSONB NOT NULL DEFAULT '{}'::jsonb;

-- VL-04: per-case SLA deadline with 3-day default
ALTER TABLE public.support_cases
  ADD COLUMN IF NOT EXISTS due_at TIMESTAMPTZ;

ALTER TABLE public.support_cases
  ALTER COLUMN due_at SET DEFAULT (NOW() + INTERVAL '3 days');

-- Backfill open cases relative to deployment time so we don't trigger an L3 burst
UPDATE public.support_cases
   SET due_at = NOW() + INTERVAL '3 days'
 WHERE due_at IS NULL
   AND status NOT IN ('RESOLVED', 'CLOSED');

-- Indexes
CREATE INDEX IF NOT EXISTS idx_notifications_inbox_keyset
  ON public.notifications (recipient_id, archived_at, created_at DESC, notification_id DESC);

CREATE INDEX IF NOT EXISTS idx_notifications_unread
  ON public.notifications (recipient_id, is_read)
  WHERE archived_at IS NULL AND is_read = FALSE;

-- Fan-out safe (per recipient) AND archive safe (no archived_at IS NULL predicate)
CREATE UNIQUE INDEX IF NOT EXISTS idx_notifications_recipient_dedupe
  ON public.notifications (recipient_id, dedupe_key)
  WHERE dedupe_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_notifications_system_keyset
  ON public.notifications (created_at DESC, notification_id DESC);

-- Personal notification preferences
CREATE TABLE IF NOT EXISTS public.notification_preferences (
  user_id                  TEXT PRIMARY KEY REFERENCES public.nevanta_users(user_id) ON DELETE CASCADE,
  muted_categories         TEXT[] NOT NULL DEFAULT '{}',
  realtime_toast_enabled   BOOLEAN NOT NULL DEFAULT TRUE,
  escalation_sound_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_notification_prefs_own ON public.notification_preferences;
CREATE POLICY rls_notification_prefs_own ON public.notification_preferences
  FOR ALL
  USING (user_id = auth_nevanta_user_id())
  WITH CHECK (user_id = auth_nevanta_user_id());

-- Enable Supabase Realtime for notifications (idempotent)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
    EXCEPTION WHEN duplicate_object THEN
      NULL;
    END;
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 2. Strict RLS (SEC-01, SEC-03, HC-04, Multi-role, ACT-14 Tech Whitelist)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS rls_notifications_select ON public.notifications;
CREATE POLICY rls_notifications_select ON public.notifications
  FOR SELECT USING (
    auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED')
    AND (
      -- 1. Personal inbox: exact recipient + target role still ACTIVE (multi-role safe) + hub scope + HC-04
      (
        recipient_id = auth_nevanta_user_id()
        AND (
          recipient_role IS NULL
          OR EXISTS (
            SELECT 1
              FROM public.role_assignments ra
             WHERE ra.user_id = auth_nevanta_user_id()
               AND ra.role_id = notifications.recipient_role
               AND ra.assignment_status = 'ACTIVE'
               AND CURRENT_DATE BETWEEN ra.effective_from AND COALESCE(ra.effective_to, DATE '9999-12-31')
          )
        )
        AND (hub_id IS NULL OR is_hub_allowed(hub_id))
        AND (
          object_type <> 'SUPPORT_CASE'
          OR auth_nevanta_role() IN ('ACT-02', 'ACT-03', 'ACT-05', 'ACT-11', 'ACT-12', 'ACT-13')
          OR has_active_support_exception(object_id)
        )
      )
      -- 2. System monitoring for ACT-03 / ACT-12 within hub scope
      OR (
        auth_nevanta_role() IN ('ACT-03', 'ACT-12')
        AND (hub_id IS NULL OR is_hub_allowed(hub_id))
      )
      -- 3. Technical monitoring for ACT-14 (NO DATA_REQUEST / SUPPORT_CASE / K03_RECONCILIATION)
      OR (
        auth_nevanta_role() = 'ACT-14'
        AND (
          object_type IN ('WORKSPACE_DOCUMENT', 'INTEGRATION_BATCH', 'EVENT_INBOX', 'EVENT_OUTBOX', 'SYSTEM')
          OR (
            object_type = 'EXCEPTION_QUEUE'
            AND COALESCE(metadata->>'source_code', '') IN ('WORKSPACE_SYNC', 'BATCH_IMPORT', 'EVENT_CONFLICT')
          )
        )
      )
    )
  );

-- ----------------------------------------------------------------------------
-- 3. Internal Helpers (SECURITY DEFINER, locked search_path, REVOKED from client)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public._fn_redact_pii(p_text TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
DECLARE
  v_out TEXT := COALESCE(p_text, '');
BEGIN
  -- Redact email addresses
  v_out := regexp_replace(v_out, '[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}', '[REDACTED_EMAIL]', 'g');
  -- Redact 12-digit CCCD FIRST (before phone regex so e.g. 031098000101 is not partially matched as a 10-digit phone)
  v_out := regexp_replace(v_out, '\m[0-9]{3}[\s.\-]*[0-9]{3}[\s.\-]*[0-9]{3}[\s.\-]*[0-9]{3}\M', '[REDACTED_ID]', 'g');
  -- Redact Vietnamese phone numbers (+84 / 84 / 0 with optional spaces/dots/hyphens)
  v_out := regexp_replace(v_out, '(\+?84|0)[\s.\-]*[35789]([\s.\-]*[0-9]){8}', '[REDACTED_PHONE]', 'g');
  RETURN v_out;
END;
$$;

CREATE OR REPLACE FUNCTION public._fn_sanitize_ntf_metadata(p_meta JSONB)
RETURNS JSONB
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
DECLARE
  v_result JSONB := '{}'::jsonb;
  v_key    TEXT;
  v_allow  TEXT[] := ARRAY[
    'object_code', 'milestone', 'escalation_level',
    'version_number', 'requisition_status', 'source_code'
  ];
BEGIN
  IF p_meta IS NULL OR jsonb_typeof(p_meta) <> 'object' THEN
    RETURN '{}'::jsonb;
  END IF;

  FOREACH v_key IN ARRAY v_allow LOOP
    IF p_meta ? v_key THEN
      v_result := v_result || jsonb_build_object(v_key, p_meta -> v_key);
    END IF;
  END LOOP;

  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION public._fn_emit_notification(
  p_recipient_id   TEXT,
  p_recipient_role TEXT,
  p_category       TEXT,
  p_object_type    TEXT,
  p_object_id      TEXT,
  p_title          TEXT,
  p_body           TEXT,
  p_severity       TEXT DEFAULT 'INFO',
  p_is_escalation  BOOLEAN DEFAULT FALSE,
  p_hub_id         TEXT DEFAULT NULL,
  p_action_url     TEXT DEFAULT NULL,
  p_actor_id       TEXT DEFAULT NULL,
  p_dedupe_key     TEXT DEFAULT NULL,
  p_metadata       JSONB DEFAULT '{}'::jsonb
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_sev TEXT := CASE WHEN p_severity IN ('INFO', 'WARNING', 'CRITICAL') THEN p_severity ELSE 'INFO' END;
  v_cnt INTEGER := 0;
BEGIN
  IF p_recipient_id IS NULL OR trim(p_recipient_id) = '' THEN
    RETURN FALSE;
  END IF;

  INSERT INTO public.notifications (
    notification_id, recipient_id, recipient_role, category, object_type, object_id,
    title, body, severity, is_escalation, hub_id, action_url, actor_id, dedupe_key, metadata
  ) VALUES (
    _fn_gen_id('NTF'),
    p_recipient_id,
    p_recipient_role,
    COALESCE(NULLIF(p_category, ''), 'SLA_REMINDER'),
    COALESCE(NULLIF(p_object_type, ''), 'SYSTEM'),
    COALESCE(NULLIF(p_object_id, ''), 'SYSTEM'),
    public._fn_redact_pii(p_title),
    public._fn_redact_pii(p_body),
    v_sev,
    COALESCE(p_is_escalation, FALSE),
    p_hub_id,
    p_action_url,
    p_actor_id,
    p_dedupe_key,
    public._fn_sanitize_ntf_metadata(p_metadata)
  )
  ON CONFLICT (recipient_id, dedupe_key) WHERE dedupe_key IS NOT NULL DO NOTHING;

  GET DIAGNOSTICS v_cnt = ROW_COUNT;
  RETURN v_cnt > 0;
END;
$$;

CREATE OR REPLACE FUNCTION public._fn_notify_role_hub(
  p_role_ids      TEXT[],
  p_hub_id        TEXT,
  p_category      TEXT,
  p_object_type   TEXT,
  p_object_id     TEXT,
  p_title         TEXT,
  p_body          TEXT,
  p_severity      TEXT DEFAULT 'INFO',
  p_is_escalation BOOLEAN DEFAULT FALSE,
  p_action_url    TEXT DEFAULT NULL,
  p_actor_id      TEXT DEFAULT NULL,
  p_dedupe_key    TEXT DEFAULT NULL,
  p_metadata      JSONB DEFAULT '{}'::jsonb
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  r_rec  RECORD;
  v_sent INTEGER := 0;
BEGIN
  IF p_role_ids IS NULL OR cardinality(p_role_ids) = 0 THEN
    RETURN 0;
  END IF;

  FOR r_rec IN
    SELECT DISTINCT ON (ra.user_id) ra.user_id, ra.role_id
      FROM public.role_assignments ra
     WHERE ra.role_id = ANY(p_role_ids)
       AND ra.assignment_status = 'ACTIVE'
       AND CURRENT_DATE BETWEEN ra.effective_from AND COALESCE(ra.effective_to, DATE '9999-12-31')
       AND (
         p_hub_id IS NULL
         OR EXISTS (
           SELECT 1
             FROM public.scope_grants sg
            WHERE sg.user_id = ra.user_id
              AND sg.scope_type = 'HUB'
              AND sg.grant_status = 'ACTIVE'
              AND sg.scope_id IN ('ALL', p_hub_id)
              AND CURRENT_DATE BETWEEN sg.effective_from AND COALESCE(sg.effective_to, DATE '9999-12-31')
         )
       )
       AND (p_actor_id IS NULL OR ra.user_id <> p_actor_id)
     ORDER BY ra.user_id, ra.is_concurrent ASC, ra.created_at DESC
  LOOP
    IF public._fn_emit_notification(
      r_rec.user_id, r_rec.role_id, p_category, p_object_type, p_object_id,
      p_title, p_body, p_severity, p_is_escalation, p_hub_id, p_action_url,
      p_actor_id, p_dedupe_key, p_metadata
    ) THEN
      v_sent := v_sent + 1;
    END IF;
  END LOOP;

  RETURN v_sent;
END;
$$;

-- ----------------------------------------------------------------------------
-- 4. Internal Scheduler Scan (_fn_run_scheduler_scan) + Wrapper RPC
--    - Separated from auth so pg_cron can call _fn_run_scheduler_scan directly
--    - L1 (1..2d): WARNING, is_escalation=FALSE -> owner / ACT-02
--    - L2 (3..6d): CRITICAL, is_escalation=TRUE -> owner + ACT-03
--    - L3 (>=7d):  CRITICAL, is_escalation=TRUE -> owner + ACT-03 + ACT-12
--    - Checkpoint status update separated from escalation scan!
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public._fn_run_scheduler_scan(p_as_of_date DATE)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_exp_ev        INTEGER := 0;
  v_exp_as        INTEGER := 0;
  v_ntf_cnt       INTEGER := 0;
  v_vl02_cnt      INTEGER := 0;
  v_overdue_items INTEGER := 0;
  v_days          INTEGER;
  v_level         TEXT;
  v_sev           TEXT;
  v_esc           BOOLEAN;
  v_url           TEXT;
  v_roles         TEXT[];
  r_task          RECORD;
  r_exc           RECORD;
  r_dr            RECORD;
  r_cp            RECORD;
  r_sc            RECORD;
BEGIN
  -- Expire evidences & web_assets
  UPDATE public.evidences
     SET verification_status = 'EXPIRED', updated_at = NOW()
   WHERE valid_to IS NOT NULL AND valid_to < p_as_of_date AND verification_status <> 'EXPIRED';
  GET DIAGNOSTICS v_exp_ev = ROW_COUNT;

  UPDATE public.web_assets
     SET status = 'EXPIRED', updated_at = NOW()
   WHERE rights_expire_at IS NOT NULL AND rights_expire_at < p_as_of_date AND status = 'ACTIVE';
  GET DIAGNOSTICS v_exp_as = ROW_COUNT;

  -- 4.1 Tasks overdue (skip checkpoint-linked tasks because VL-02 handles them)
  FOR r_task IN
    SELECT task_id, assigned_to, hub_id, due_at, checkpoint_id
      FROM public.tasks
     WHERE task_status IN ('OPEN', 'IN_PROGRESS', 'OVERDUE')
       AND due_at IS NOT NULL
       AND (due_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date < p_as_of_date
  LOOP
    UPDATE public.tasks
       SET task_status = 'OVERDUE', updated_at = NOW()
     WHERE task_id = r_task.task_id AND task_status IN ('OPEN', 'IN_PROGRESS');

    v_days := p_as_of_date - (r_task.due_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date;
    IF v_days >= 1 AND r_task.checkpoint_id IS NULL THEN
      v_overdue_items := v_overdue_items + 1;
      v_level := CASE WHEN v_days >= 7 THEN 'L3_BREACH' WHEN v_days >= 3 THEN 'L2_ESCALATED' ELSE 'L1_OVERDUE' END;
      v_sev   := CASE WHEN v_days >= 3 THEN 'CRITICAL' ELSE 'WARNING' END;
      v_esc   := (v_days >= 3);

      IF r_task.assigned_to IS NOT NULL THEN
        IF public._fn_emit_notification(
          r_task.assigned_to,
          NULL, 'OVERDUE_TASK', 'TASK', r_task.task_id,
          'Quá hạn nhiệm vụ ' || r_task.task_id,
          'Nhiệm vụ quá hạn ' || v_days || ' ngày (' || v_level || ', không chứa PII).',
          v_sev, v_esc, r_task.hub_id, '/ops', NULL,
          'SLA:TASK:' || r_task.task_id || ':' || (r_task.due_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date::text || ':' || v_level,
          jsonb_build_object('escalation_level', v_level, 'object_code', r_task.task_id)
        ) THEN
          v_ntf_cnt := v_ntf_cnt + 1;
        END IF;
      ELSE
        v_ntf_cnt := v_ntf_cnt + public._fn_notify_role_hub(
          ARRAY['ACT-02'], r_task.hub_id, 'OVERDUE_TASK', 'TASK', r_task.task_id,
          'Quá hạn nhiệm vụ ' || r_task.task_id,
          'Nhiệm vụ quá hạn ' || v_days || ' ngày (' || v_level || ', không chứa PII).',
          v_sev, v_esc, '/ops', NULL,
          'SLA:TASK:' || r_task.task_id || ':' || (r_task.due_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date::text || ':' || v_level,
          jsonb_build_object('escalation_level', v_level, 'object_code', r_task.task_id)
        );
      END IF;

      IF v_days >= 3 THEN
        v_roles := CASE WHEN v_days >= 7 THEN ARRAY['ACT-03', 'ACT-12'] ELSE ARRAY['ACT-03'] END;
        v_ntf_cnt := v_ntf_cnt + public._fn_notify_role_hub(
          v_roles, r_task.hub_id, 'OVERDUE_TASK', 'TASK', r_task.task_id,
          'Leo thang quá hạn nhiệm vụ ' || r_task.task_id,
          'Nhiệm vụ quá hạn ' || v_days || ' ngày (' || v_level || ', không chứa PII).',
          'CRITICAL', TRUE, '/ops', NULL,
          'SLA:TASK:' || r_task.task_id || ':' || (r_task.due_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date::text || ':' || v_level,
          jsonb_build_object('escalation_level', v_level, 'object_code', r_task.task_id)
        );
      END IF;
    END IF;
  END LOOP;

  -- 4.2 Exception Queue overdue (MUST include metadata.source_code for ACT-14 whitelist)
  FOR r_exc IN
    SELECT exception_id, owner_id, hub_id, source, due_at
      FROM public.exception_queue
     WHERE status = 'OPEN'
       AND due_at IS NOT NULL
       AND (due_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date < p_as_of_date
  LOOP
    v_days := p_as_of_date - (r_exc.due_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date;
    IF v_days >= 1 THEN
      v_overdue_items := v_overdue_items + 1;
      v_level := CASE WHEN v_days >= 7 THEN 'L3_BREACH' WHEN v_days >= 3 THEN 'L2_ESCALATED' ELSE 'L1_OVERDUE' END;
      v_sev   := CASE WHEN v_days >= 3 THEN 'CRITICAL' ELSE 'WARNING' END;
      v_esc   := (v_days >= 3);
      v_url   := CASE
        WHEN r_exc.source = 'K03_RECONCILIATION' THEN '/employment/k03'
        WHEN r_exc.source = 'VMS_DISPUTE' THEN '/vms/disputes'
        ELSE '/admin/integrations'
      END;

      IF r_exc.owner_id IS NOT NULL THEN
        IF public._fn_emit_notification(
          r_exc.owner_id,
          NULL,
          'OVERDUE_EXCEPTION', 'EXCEPTION_QUEUE', r_exc.exception_id,
          'Leo thang ngoại lệ quá hạn ' || r_exc.exception_id,
          'Hàng chờ ngoại lệ quá hạn SLA ' || v_days || ' ngày (' || v_level || ').',
          v_sev, v_esc, r_exc.hub_id, v_url, NULL,
          'SLA:EXCEPTION_QUEUE:' || r_exc.exception_id || ':' || (r_exc.due_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date::text || ':' || v_level,
          jsonb_build_object('escalation_level', v_level, 'source_code', r_exc.source, 'object_code', r_exc.exception_id)
        ) THEN
          v_ntf_cnt := v_ntf_cnt + 1;
        END IF;
      ELSE
        v_ntf_cnt := v_ntf_cnt + public._fn_notify_role_hub(
          CASE WHEN r_exc.source = 'K03_RECONCILIATION' THEN ARRAY['ACT-02'] ELSE ARRAY['ACT-14'] END,
          r_exc.hub_id, 'OVERDUE_EXCEPTION', 'EXCEPTION_QUEUE', r_exc.exception_id,
          'Leo thang ngoại lệ quá hạn ' || r_exc.exception_id,
          'Hàng chờ ngoại lệ quá hạn SLA ' || v_days || ' ngày (' || v_level || ').',
          v_sev, v_esc, v_url, NULL,
          'SLA:EXCEPTION_QUEUE:' || r_exc.exception_id || ':' || (r_exc.due_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date::text || ':' || v_level,
          jsonb_build_object('escalation_level', v_level, 'source_code', r_exc.source, 'object_code', r_exc.exception_id)
        );
      END IF;

      IF v_days >= 3 THEN
        v_roles := CASE WHEN v_days >= 7 THEN ARRAY['ACT-03', 'ACT-12'] ELSE ARRAY['ACT-03'] END;
        v_ntf_cnt := v_ntf_cnt + public._fn_notify_role_hub(
          v_roles, r_exc.hub_id, 'OVERDUE_EXCEPTION', 'EXCEPTION_QUEUE', r_exc.exception_id,
          'Leo thang ngoại lệ quá hạn ' || r_exc.exception_id,
          'Ngoại lệ quá hạn SLA ' || v_days || ' ngày (' || v_level || ').',
          'CRITICAL', TRUE, v_url, NULL,
          'SLA:EXCEPTION_QUEUE:' || r_exc.exception_id || ':' || (r_exc.due_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date::text || ':' || v_level,
          jsonb_build_object('escalation_level', v_level, 'source_code', r_exc.source, 'object_code', r_exc.exception_id)
        );
      END IF;
    END IF;
  END LOOP;

  -- 4.3 Data Requests (I18) overdue
  FOR r_dr IN
    SELECT request_id, handled_by, due_at
      FROM public.data_requests
     WHERE status IN ('NEW', 'OPEN', 'IN_PROGRESS', 'OVERDUE')
       AND due_at IS NOT NULL
       AND (due_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date < p_as_of_date
  LOOP
    UPDATE public.data_requests
       SET status = 'OVERDUE', updated_at = NOW()
     WHERE request_id = r_dr.request_id AND status IN ('NEW', 'OPEN', 'IN_PROGRESS');

    v_days := p_as_of_date - (r_dr.due_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date;
    IF v_days >= 1 THEN
      v_overdue_items := v_overdue_items + 1;
      v_level := CASE WHEN v_days >= 7 THEN 'L3_BREACH' WHEN v_days >= 3 THEN 'L2_ESCALATED' ELSE 'L1_OVERDUE' END;
      v_sev   := CASE WHEN v_days >= 3 THEN 'CRITICAL' ELSE 'WARNING' END;
      v_esc   := (v_days >= 3);

      IF r_dr.handled_by IS NOT NULL THEN
        IF public._fn_emit_notification(
          r_dr.handled_by,
          NULL, 'OVERDUE_I18_REQUEST', 'DATA_REQUEST', r_dr.request_id,
          'Quá hạn yêu cầu dữ liệu ' || r_dr.request_id,
          'Yêu cầu I18 quá hạn SLA ' || v_days || ' ngày (' || v_level || ', không chứa PII).',
          v_sev, v_esc, NULL, '/admin/pii', NULL,
          'SLA:DATA_REQUEST:' || r_dr.request_id || ':' || (r_dr.due_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date::text || ':' || v_level,
          jsonb_build_object('escalation_level', v_level, 'object_code', r_dr.request_id)
        ) THEN
          v_ntf_cnt := v_ntf_cnt + 1;
        END IF;
      ELSE
        v_ntf_cnt := v_ntf_cnt + public._fn_notify_role_hub(
          ARRAY['ACT-11'], NULL, 'OVERDUE_I18_REQUEST', 'DATA_REQUEST', r_dr.request_id,
          'Quá hạn yêu cầu dữ liệu ' || r_dr.request_id,
          'Yêu cầu I18 quá hạn SLA ' || v_days || ' ngày (' || v_level || ', không chứa PII).',
          v_sev, v_esc, '/admin/pii', NULL,
          'SLA:DATA_REQUEST:' || r_dr.request_id || ':' || (r_dr.due_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date::text || ':' || v_level,
          jsonb_build_object('escalation_level', v_level, 'object_code', r_dr.request_id)
        );
      END IF;

      IF v_days >= 3 THEN
        v_roles := CASE WHEN v_days >= 7 THEN ARRAY['ACT-03', 'ACT-12'] ELSE ARRAY['ACT-03'] END;
        v_ntf_cnt := v_ntf_cnt + public._fn_notify_role_hub(
          v_roles, NULL, 'OVERDUE_I18_REQUEST', 'DATA_REQUEST', r_dr.request_id,
          'Leo thang yêu cầu I18 quá hạn ' || r_dr.request_id,
          'Yêu cầu I18 quá hạn SLA ' || v_days || ' ngày (' || v_level || ', không chứa PII).',
          'CRITICAL', TRUE, '/admin/pii', NULL,
          'SLA:DATA_REQUEST:' || r_dr.request_id || ':' || (r_dr.due_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date::text || ':' || v_level,
          jsonb_build_object('escalation_level', v_level, 'object_code', r_dr.request_id)
        );
      END IF;
    END IF;
  END LOOP;

  -- 4.4 VL-02 Checkpoints (D7/D30/D60/D90)
  -- Upcoming due within 2 days
  FOR r_cp IN
    SELECT checkpoint_id, hub_id, milestone, due_date
      FROM public.checkpoints
     WHERE checkpoint_status IN ('SCHEDULED', 'DUE')
       AND due_date BETWEEN p_as_of_date AND (p_as_of_date + 2)
  LOOP
    v_url := CASE WHEN r_cp.milestone = 'D30' THEN '/employment/k03' ELSE '/employment/dx' END;
    v_vl02_cnt := v_vl02_cnt + public._fn_notify_role_hub(
      ARRAY['ACT-02', 'ACT-05'], r_cp.hub_id, 'VL02_CHECKPOINT_DUE', 'CHECKPOINT', r_cp.checkpoint_id,
      'Sắp đến hạn mốc ' || r_cp.milestone || ' (' || r_cp.checkpoint_id || ')',
      'Mốc theo dõi ' || r_cp.milestone || ' mã ' || r_cp.checkpoint_id || ' sắp đến hạn.',
      'INFO', FALSE, v_url, NULL,
      'VL02:CHECKPOINT:' || r_cp.checkpoint_id || ':DUE',
      jsonb_build_object('milestone', r_cp.milestone, 'object_code', r_cp.checkpoint_id)
    );
  END LOOP;

  -- Step A: Update status ONLY for pending checkpoints (never overwrite OBSERVED/CONCLUDED)
  UPDATE public.checkpoints
     SET checkpoint_status = 'OVERDUE'
   WHERE checkpoint_status IN ('SCHEDULED', 'DUE')
     AND due_date < p_as_of_date;

  -- Step B: Escalation scan includes OVERDUE and one-sided OBSERVED (still PENDING reconciliation)
  FOR r_cp IN
    SELECT checkpoint_id, hub_id, milestone, due_date
      FROM public.checkpoints
     WHERE due_date < p_as_of_date
       AND (
         checkpoint_status IN ('SCHEDULED', 'DUE', 'OVERDUE')
         OR (checkpoint_status = 'OBSERVED' AND reconciliation_mode = 'PENDING')
       )
  LOOP
    v_days := p_as_of_date - r_cp.due_date;
    IF v_days >= 1 THEN
      v_overdue_items := v_overdue_items + 1;
      v_level := CASE WHEN v_days >= 7 THEN 'L3_BREACH' WHEN v_days >= 3 THEN 'L2_ESCALATED' ELSE 'L1_OVERDUE' END;
      v_sev   := CASE WHEN v_days >= 3 THEN 'CRITICAL' ELSE 'WARNING' END;
      v_esc   := (v_days >= 3);
      v_url   := CASE WHEN r_cp.milestone = 'D30' THEN '/employment/k03' ELSE '/employment/dx' END;
      v_roles := CASE
        WHEN v_days >= 7 THEN ARRAY['ACT-02', 'ACT-03', 'ACT-12']
        WHEN v_days >= 3 THEN ARRAY['ACT-02', 'ACT-03']
        ELSE ARRAY['ACT-02']
      END;

      v_vl02_cnt := v_vl02_cnt + public._fn_notify_role_hub(
        v_roles, r_cp.hub_id, 'SLA_REMINDER', 'CHECKPOINT', r_cp.checkpoint_id,
        'Quá hạn mốc ' || r_cp.milestone || ' (' || r_cp.checkpoint_id || ')',
        'Mốc theo dõi ' || r_cp.milestone || ' quá hạn ' || v_days || ' ngày (' || v_level || ').',
        v_sev, v_esc, v_url, NULL,
        'SLA:CHECKPOINT:' || r_cp.checkpoint_id || ':' || r_cp.due_date::text || ':' || v_level,
        jsonb_build_object('milestone', r_cp.milestone, 'escalation_level', v_level, 'object_code', r_cp.checkpoint_id)
      );
      v_ntf_cnt := v_ntf_cnt + 0;
    END IF;
  END LOOP;

  -- 4.5 VL-04 Support Cases overdue (uses due_at column, minimal non-PII text)
  FOR r_sc IN
    SELECT case_id, hub_id, assigned_to, due_at
      FROM public.support_cases
     WHERE status NOT IN ('RESOLVED', 'CLOSED')
       AND due_at IS NOT NULL
       AND (due_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date < p_as_of_date
  LOOP
    v_days := p_as_of_date - (r_sc.due_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date;
    IF v_days >= 1 THEN
      v_overdue_items := v_overdue_items + 1;
      v_level := CASE WHEN v_days >= 7 THEN 'L3_BREACH' WHEN v_days >= 3 THEN 'L2_ESCALATED' ELSE 'L1_OVERDUE' END;
      v_sev   := CASE WHEN v_days >= 3 THEN 'CRITICAL' ELSE 'WARNING' END;
      v_esc   := (v_days >= 3);

      IF r_sc.assigned_to IS NOT NULL THEN
        IF public._fn_emit_notification(
          r_sc.assigned_to, NULL, 'VL04_SUPPORT_OVERDUE', 'SUPPORT_CASE', r_sc.case_id,
          'Quá hạn vụ việc hỗ trợ ' || r_sc.case_id,
          'Vụ việc hỗ trợ mã ' || r_sc.case_id || ' quá hạn xử lý ' || v_days || ' ngày (' || v_level || ').',
          v_sev, v_esc, r_sc.hub_id, '/employment/support', NULL,
          'SLA:SUPPORT_CASE:' || r_sc.case_id || ':' || (r_sc.due_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date::text || ':' || v_level,
          jsonb_build_object('escalation_level', v_level, 'object_code', r_sc.case_id)
        ) THEN
          v_ntf_cnt := v_ntf_cnt + 1;
        END IF;
      END IF;

      IF v_days >= 3 THEN
        v_roles := CASE WHEN v_days >= 7 THEN ARRAY['ACT-03', 'ACT-12'] ELSE ARRAY['ACT-03'] END;
        v_ntf_cnt := v_ntf_cnt + public._fn_notify_role_hub(
          v_roles, r_sc.hub_id, 'VL04_SUPPORT_OVERDUE', 'SUPPORT_CASE', r_sc.case_id,
          'Leo thang vụ việc hỗ trợ ' || r_sc.case_id,
          'Vụ việc hỗ trợ mã ' || r_sc.case_id || ' quá hạn ' || v_days || ' ngày (' || v_level || ').',
          'CRITICAL', TRUE, '/employment/support', NULL,
          'SLA:SUPPORT_CASE:' || r_sc.case_id || ':' || (r_sc.due_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date::text || ':' || v_level,
          jsonb_build_object('escalation_level', v_level, 'object_code', r_sc.case_id)
        );
      END IF;
    END IF;
  END LOOP;

  PERFORM _fn_append_audit(
    'SYSTEM', 'sys-scheduler', 'ACT-15', 'SCHEDULER_SLA_SCAN', 'SYSTEM', p_as_of_date::text, 'ALLOW',
    'Quét hạn UC-31/VL-02/VL-04: ' || v_exp_ev || ' chứng cứ hết hạn, ' || v_exp_as || ' tài sản hết hạn, ' ||
    v_ntf_cnt || ' thông báo quá hạn mới, ' || v_vl02_cnt || ' thông báo VL-02.'
  );

  RETURN jsonb_build_object(
    'ok', true,
    'as_of_date', p_as_of_date,
    'expired_evidences', v_exp_ev,
    'expired_assets', v_exp_as,
    'overdue_notifications', v_ntf_cnt,
    'vl02_notifications', v_vl02_cnt,
    'overdue_items_count', v_overdue_items
  );
END;
$$;

-- Client-callable SECURITY DEFINER wrapper (checks role & rejects future dates)
CREATE OR REPLACE FUNCTION public.rpc_run_scheduler_scan(
  p_as_of_date DATE DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_role     TEXT := COALESCE(auth_nevanta_role(), 'ANON');
  v_today_vn DATE := (NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date;
  v_as_of    DATE := COALESCE(p_as_of_date, v_today_vn);
BEGIN
  IF v_role NOT IN ('ACT-14', 'ACT-12', 'ACT-03', 'ACT-15') THEN
    RETURN _fn_deny_and_log('SCHEDULER_SCAN', 'SYSTEM', 'SCHEDULER', 'Không có quyền chạy tác vụ quét hạn Scheduler (UC-31).');
  END IF;

  IF v_as_of > v_today_vn THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error_code', 'FUTURE_DATE_NOT_ALLOWED',
      'message', 'Không được phép truyền ngày tương lai khi quét hạn SLA.'
    );
  END IF;

  RETURN public._fn_run_scheduler_scan(v_as_of);
END;
$$;

-- REVOKE internal functions from PUBLIC, anon, authenticated
REVOKE ALL ON FUNCTION public._fn_redact_pii(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._fn_sanitize_ntf_metadata(JSONB) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._fn_emit_notification(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN, TEXT, TEXT, TEXT, TEXT, JSONB) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._fn_notify_role_hub(TEXT[], TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN, TEXT, TEXT, TEXT, JSONB) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._fn_run_scheduler_scan(DATE) FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.rpc_run_scheduler_scan(DATE) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rpc_run_scheduler_scan(DATE) TO authenticated;

-- ----------------------------------------------------------------------------
-- 5. Workflow Triggers (Fixed non-PII templates, tx_token dedupe keys)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public._fn_trg_ntf_requisition()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_tx TEXT := txid_current()::text || ':' || floor(extract(epoch from clock_timestamp()) * 1000)::bigint::text;
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.status IS DISTINCT FROM NEW.status AND NEW.status IN ('PAUSED', 'CLOSED') THEN
    PERFORM public._fn_notify_role_hub(
      ARRAY['ACT-04', 'ACT-02', 'ACT-06'],
      NEW.hub_id,
      'CRM_REQUISITION_STATUS',
      'REQUISITION',
      NEW.requisition_id,
      'Đơn tuyển ' || COALESCE(NEW.code, NEW.requisition_id) || ' đã ' || NEW.status,
      'Đơn tuyển mã ' || COALESCE(NEW.code, NEW.requisition_id) || ' đã chuyển sang trạng thái ' || NEW.status || '.',
      'WARNING',
      FALSE,
      '/crm/jds',
      auth_nevanta_user_id(),
      'REQ:' || NEW.requisition_id || ':' || NEW.status || ':' || v_tx,
      jsonb_build_object('object_code', COALESCE(NEW.code, NEW.requisition_id), 'requisition_status', NEW.status)
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_ntf_requisition ON public.requisitions;
CREATE TRIGGER trg_ntf_requisition
  AFTER UPDATE OF status ON public.requisitions
  FOR EACH ROW EXECUTE FUNCTION public._fn_trg_ntf_requisition();

CREATE OR REPLACE FUNCTION public._fn_trg_ntf_jd_version()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_hub_id TEXT;
  v_absent BOOLEAN := FALSE;
  v_tx     TEXT := txid_current()::text || ':' || floor(extract(epoch from clock_timestamp()) * 1000)::bigint::text;
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.lifecycle_status IS NOT DISTINCT FROM NEW.lifecycle_status THEN
    RETURN NEW;
  END IF;

  SELECT hub_id INTO v_hub_id FROM public.requisitions WHERE requisition_id = NEW.requisition_id;

  IF NEW.lifecycle_status = 'PENDING_CONFIRMATION' THEN
    SELECT COALESCE((setting_value ->> 'enabled')::boolean, FALSE)
      INTO v_absent
      FROM public.app_settings
     WHERE setting_key = 'act03_absent';

    PERFORM public._fn_notify_role_hub(
      CASE WHEN v_absent THEN ARRAY['ACT-12'] ELSE ARRAY['ACT-03'] END,
      v_hub_id,
      'JD_PENDING_CONFIRMATION',
      'JD_VERSION',
      NEW.jd_version_id,
      'JD ' || NEW.jd_version_id || ' chờ xác nhận',
      'Phiên bản JD v' || NEW.version_number || ' của đơn ' || NEW.requisition_id || ' đang chờ xác nhận.',
      'INFO',
      FALSE,
      '/crm/jds',
      auth_nevanta_user_id(),
      'JD:' || NEW.jd_version_id || ':PENDING:' || v_tx,
      jsonb_build_object('object_code', NEW.jd_version_id, 'version_number', NEW.version_number)
    );
  ELSIF NEW.lifecycle_status = 'CONFIRMED' AND NEW.version_number > 1 THEN
    PERFORM public._fn_notify_role_hub(
      ARRAY['ACT-04', 'ACT-02', 'ACT-06'],
      v_hub_id,
      'CRM_JD_UPDATED',
      'JD_VERSION',
      NEW.jd_version_id,
      'JD mới v' || NEW.version_number || ' có hiệu lực (' || NEW.jd_version_id || ')',
      'Đơn ' || NEW.requisition_id || ' đã xác nhận phiên bản JD v' || NEW.version_number || ' thay thế bản cũ.',
      'INFO',
      FALSE,
      '/crm/jds',
      auth_nevanta_user_id(),
      'JD:' || NEW.jd_version_id || ':CONFIRMED:' || v_tx,
      jsonb_build_object('object_code', NEW.jd_version_id, 'version_number', NEW.version_number)
    );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_ntf_jd_version ON public.jd_versions;
CREATE TRIGGER trg_ntf_jd_version
  AFTER INSERT OR UPDATE OF lifecycle_status ON public.jd_versions
  FOR EACH ROW EXECUTE FUNCTION public._fn_trg_ntf_jd_version();

CREATE OR REPLACE FUNCTION public._fn_trg_ntf_support_case()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_tx TEXT := txid_current()::text || ':' || floor(extract(epoch from clock_timestamp()) * 1000)::bigint::text;
BEGIN
  -- Minimal content only (HC-04 / SUPPORT_ONLY protection)
  IF (TG_OP = 'INSERT' AND NEW.assigned_to IS NOT NULL)
     OR (TG_OP = 'UPDATE' AND OLD.assigned_to IS DISTINCT FROM NEW.assigned_to AND NEW.assigned_to IS NOT NULL) THEN
    PERFORM public._fn_emit_notification(
      NEW.assigned_to, NULL, 'VL04_SUPPORT_ASSIGNED', 'SUPPORT_CASE', NEW.case_id,
      'Được giao vụ việc hỗ trợ ' || NEW.case_id,
      'Vụ việc hỗ trợ mã ' || NEW.case_id || ' đã được giao cho bạn (xem chi tiết trong phạm vi quyền).',
      'INFO', FALSE, NEW.hub_id, '/employment/support', auth_nevanta_user_id(),
      'CASE:' || NEW.case_id || ':ASSIGN:' || NEW.assigned_to || ':' || v_tx,
      jsonb_build_object('object_code', NEW.case_id)
    );
  END IF;

  IF TG_OP = 'UPDATE' AND OLD.status IS DISTINCT FROM NEW.status AND NEW.status = 'REOPENED' THEN
    IF NEW.assigned_to IS NOT NULL THEN
      PERFORM public._fn_emit_notification(
        NEW.assigned_to, NULL, 'VL04_SUPPORT_REOPENED', 'SUPPORT_CASE', NEW.case_id,
        'Mở lại vụ việc hỗ trợ ' || NEW.case_id,
        'Vụ việc hỗ trợ mã ' || NEW.case_id || ' vừa được mở lại, cần rà soát.',
        'WARNING', FALSE, NEW.hub_id, '/employment/support', auth_nevanta_user_id(),
        'CASE:' || NEW.case_id || ':REOPEN:' || v_tx,
        jsonb_build_object('object_code', NEW.case_id)
      );
    END IF;
    PERFORM public._fn_notify_role_hub(
      ARRAY['ACT-03'], NEW.hub_id, 'VL04_SUPPORT_REOPENED', 'SUPPORT_CASE', NEW.case_id,
      'Mở lại vụ việc hỗ trợ ' || NEW.case_id,
      'Vụ việc hỗ trợ mã ' || NEW.case_id || ' vừa được mở lại, cần rà soát.',
      'WARNING', FALSE, '/employment/support', auth_nevanta_user_id(),
      'CASE:' || NEW.case_id || ':REOPEN:' || v_tx,
      jsonb_build_object('object_code', NEW.case_id)
    );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_ntf_support_case ON public.support_cases;
CREATE TRIGGER trg_ntf_support_case
  AFTER INSERT OR UPDATE OF assigned_to, status ON public.support_cases
  FOR EACH ROW EXECUTE FUNCTION public._fn_trg_ntf_support_case();

-- Reset support_cases.due_at on REOPENED if caller did not supply a new deadline
CREATE OR REPLACE FUNCTION public._fn_trg_reset_case_due()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.status = 'REOPENED'
     AND OLD.status IS DISTINCT FROM NEW.status
     AND NEW.due_at IS NOT DISTINCT FROM OLD.due_at THEN
    NEW.due_at := NOW() + INTERVAL '3 days';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public._fn_trg_reset_case_due() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_reset_case_due ON public.support_cases;
CREATE TRIGGER trg_reset_case_due
  BEFORE UPDATE OF status ON public.support_cases
  FOR EACH ROW EXECUTE FUNCTION public._fn_trg_reset_case_due();

CREATE OR REPLACE FUNCTION public._fn_trg_ntf_exception_queue()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_url  TEXT := CASE
    WHEN NEW.source = 'K03_RECONCILIATION' THEN '/employment/k03'
    WHEN NEW.source = 'VMS_DISPUTE' THEN '/vms/disputes'
    ELSE '/admin/integrations'
  END;
  v_role TEXT := CASE WHEN NEW.source = 'K03_RECONCILIATION' THEN 'ACT-02' ELSE 'ACT-14' END;
  v_tx   TEXT := txid_current()::text || ':' || floor(extract(epoch from clock_timestamp()) * 1000)::bigint::text;
BEGIN
  IF TG_OP = 'INSERT' AND NEW.status = 'OPEN' THEN
    IF NEW.owner_id IS NOT NULL THEN
      PERFORM public._fn_emit_notification(
        NEW.owner_id, NULL, 'EXCEPTION_OPEN', 'EXCEPTION_QUEUE', NEW.exception_id,
        'Ngoại lệ mới ' || NEW.exception_id,
        'Phát sinh ngoại lệ mã ' || NEW.exception_id || ' cần xử lý.',
        CASE WHEN NEW.severity = 'HIGH' THEN 'WARNING' ELSE 'INFO' END,
        FALSE, NEW.hub_id, v_url, auth_nevanta_user_id(),
        'EXC:' || NEW.exception_id || ':OPEN:' || v_tx,
        jsonb_build_object('object_code', NEW.exception_id, 'source_code', NEW.source)
      );
    ELSE
      PERFORM public._fn_notify_role_hub(
        ARRAY[v_role], NEW.hub_id, 'EXCEPTION_OPEN', 'EXCEPTION_QUEUE', NEW.exception_id,
        'Ngoại lệ mới ' || NEW.exception_id,
        'Phát sinh ngoại lệ mã ' || NEW.exception_id || ' cần xử lý.',
        CASE WHEN NEW.severity = 'HIGH' THEN 'WARNING' ELSE 'INFO' END,
        FALSE, v_url, auth_nevanta_user_id(),
        'EXC:' || NEW.exception_id || ':OPEN:' || v_tx,
        jsonb_build_object('object_code', NEW.exception_id, 'source_code', NEW.source)
      );
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_ntf_exception_queue ON public.exception_queue;
CREATE TRIGGER trg_ntf_exception_queue
  AFTER INSERT ON public.exception_queue
  FOR EACH ROW EXECUTE FUNCTION public._fn_trg_ntf_exception_queue();

CREATE OR REPLACE FUNCTION public._fn_trg_ntf_data_request()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_tx TEXT := txid_current()::text || ':' || floor(extract(epoch from clock_timestamp()) * 1000)::bigint::text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM public._fn_notify_role_hub(
      ARRAY['ACT-11'], NULL, 'I18_DATA_REQUEST', 'DATA_REQUEST', NEW.request_id,
      'Yêu cầu dữ liệu I18 mới ' || NEW.request_id,
      'Có yêu cầu dữ liệu cá nhân mã ' || NEW.request_id || ' cần xử lý (không chứa PII).',
      'WARNING', FALSE, '/admin/pii', auth_nevanta_user_id(),
      'DR:' || NEW.request_id || ':NEW:' || v_tx,
      jsonb_build_object('object_code', NEW.request_id)
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_ntf_data_request ON public.data_requests;
CREATE TRIGGER trg_ntf_data_request
  AFTER INSERT ON public.data_requests
  FOR EACH ROW EXECUTE FUNCTION public._fn_trg_ntf_data_request();

CREATE OR REPLACE FUNCTION public._fn_trg_ntf_export_request()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_tx TEXT := txid_current()::text || ':' || floor(extract(epoch from clock_timestamp()) * 1000)::bigint::text;
BEGIN
  IF TG_OP = 'INSERT' AND NEW.status IN ('PENDING', 'PENDING_ACT12') THEN
    PERFORM public._fn_notify_role_hub(
      ARRAY['ACT-12'], NULL, 'EXPORT_REQUEST_PENDING', 'DATA_EXPORT_REQUEST', NEW.export_id,
      'Yêu cầu xuất dữ liệu ' || NEW.export_id,
      'Có yêu cầu xuất dữ liệu mã ' || NEW.export_id || ' đang chờ duyệt.',
      'INFO', FALSE, '/admin/pii', NEW.requested_by,
      'EXP:' || NEW.export_id || ':PENDING:' || v_tx,
      jsonb_build_object('object_code', NEW.export_id)
    );
  ELSIF TG_OP = 'UPDATE' AND OLD.status IS DISTINCT FROM NEW.status AND NEW.status IN ('APPROVED', 'REJECTED') THEN
    PERFORM public._fn_emit_notification(
      NEW.requested_by, NEW.requested_role, 'EXPORT_REQUEST_DECIDED', 'DATA_EXPORT_REQUEST', NEW.export_id,
      'Kết quả yêu cầu xuất dữ liệu ' || NEW.export_id,
      'Yêu cầu xuất dữ liệu mã ' || NEW.export_id || ' đã chuyển sang trạng thái ' || NEW.status || '.',
      'INFO', FALSE, NULL, '/admin/pii', auth_nevanta_user_id(),
      'EXP:' || NEW.export_id || ':' || NEW.status || ':' || v_tx,
      jsonb_build_object('object_code', NEW.export_id)
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_ntf_export_request ON public.data_export_requests;
CREATE TRIGGER trg_ntf_export_request
  AFTER INSERT OR UPDATE OF status ON public.data_export_requests
  FOR EACH ROW EXECUTE FUNCTION public._fn_trg_ntf_export_request();

-- Revoke trigger helper functions from client roles
REVOKE ALL ON FUNCTION public._fn_trg_ntf_requisition() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._fn_trg_ntf_jd_version() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._fn_trg_ntf_support_case() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._fn_trg_ntf_exception_queue() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._fn_trg_ntf_data_request() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._fn_trg_ntf_export_request() FROM PUBLIC, anon, authenticated;

-- Missing triggers: D1 Proposals & Source Disputes
CREATE OR REPLACE FUNCTION public._fn_trg_ntf_d1_proposal()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_tx TEXT := txid_current()::text || ':' || floor(extract(epoch from clock_timestamp()) * 1000)::bigint::text;
BEGIN
  IF (TG_OP = 'INSERT' AND NEW.proposal_status = 'PENDING_CHECK')
     OR (TG_OP = 'UPDATE' AND OLD.proposal_status IS DISTINCT FROM NEW.proposal_status AND NEW.proposal_status = 'PENDING_CHECK') THEN
    PERFORM public._fn_notify_role_hub(
      ARRAY['ACT-02'], NEW.hub_id, 'D1_PROPOSAL', 'D1_PROPOSAL', NEW.proposal_id,
      'Đề nghị xác nhận đi làm ' || NEW.proposal_id,
      'Có đề nghị xác nhận ngày đầu đi làm mã ' || NEW.proposal_id || ' chờ kiểm tra.',
      'INFO', FALSE, '/ats/d1', NEW.recorded_by,
      'D1:' || NEW.proposal_id || ':PENDING:' || v_tx,
      jsonb_build_object('object_code', NEW.proposal_id)
    );
  ELSIF TG_OP = 'UPDATE' AND OLD.proposal_status IS DISTINCT FROM NEW.proposal_status
        AND NEW.proposal_status IN ('APPROVED', 'REJECTED')
        AND NEW.recorded_by IS NOT NULL THEN
    PERFORM public._fn_emit_notification(
      NEW.recorded_by, NULL, 'D1_PROPOSAL', 'D1_PROPOSAL', NEW.proposal_id,
      'Kết quả xác nhận D1 ' || NEW.proposal_id,
      'Đề nghị D1 mã ' || NEW.proposal_id || ' đã chuyển sang trạng thái ' || NEW.proposal_status || '.',
      'INFO', FALSE, NEW.hub_id, '/ats/d1', auth_nevanta_user_id(),
      'D1:' || NEW.proposal_id || ':' || NEW.proposal_status || ':' || v_tx,
      jsonb_build_object('object_code', NEW.proposal_id)
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_ntf_d1_proposal ON public.d1_proposals;
CREATE TRIGGER trg_ntf_d1_proposal
  AFTER INSERT OR UPDATE OF proposal_status ON public.d1_proposals
  FOR EACH ROW EXECUTE FUNCTION public._fn_trg_ntf_d1_proposal();

CREATE OR REPLACE FUNCTION public._fn_trg_ntf_source_dispute()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_tx TEXT := txid_current()::text || ':' || floor(extract(epoch from clock_timestamp()) * 1000)::bigint::text;
BEGIN
  IF (TG_OP = 'INSERT' AND NEW.dispute_status IN ('OPENED', 'REOPENED'))
     OR (TG_OP = 'UPDATE' AND OLD.dispute_status IS DISTINCT FROM NEW.dispute_status AND NEW.dispute_status IN ('OPENED', 'REOPENED')) THEN
    PERFORM public._fn_notify_role_hub(
      ARRAY['ACT-03', 'ACT-12'], NEW.hub_id, 'SOURCE_DISPUTE', 'SOURCE_DISPUTE', NEW.dispute_id,
      'Tranh chấp nguồn mới ' || NEW.dispute_id,
      'Có tranh chấp nguồn mã ' || NEW.dispute_id || ' cần thẩm định.',
      'WARNING', FALSE, '/vms/disputes', auth_nevanta_user_id(),
      'DSP:' || NEW.dispute_id || ':' || NEW.dispute_status || ':' || v_tx,
      jsonb_build_object('object_code', NEW.dispute_id)
    );
  ELSIF TG_OP = 'UPDATE' AND OLD.dispute_status IS DISTINCT FROM NEW.dispute_status AND NEW.dispute_status = 'DECIDED' THEN
    PERFORM public._fn_notify_role_hub(
      ARRAY['ACT-06'], NEW.hub_id, 'SOURCE_DISPUTE', 'SOURCE_DISPUTE', NEW.dispute_id,
      'Kết quả tranh chấp nguồn ' || NEW.dispute_id,
      'Tranh chấp nguồn mã ' || NEW.dispute_id || ' đã được ra quyết định.',
      'INFO', FALSE, '/vms/disputes', auth_nevanta_user_id(),
      'DSP:' || NEW.dispute_id || ':DECIDED:' || v_tx,
      jsonb_build_object('object_code', NEW.dispute_id)
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_ntf_source_dispute ON public.source_disputes;
CREATE TRIGGER trg_ntf_source_dispute
  AFTER INSERT OR UPDATE OF dispute_status ON public.source_disputes
  FOR EACH ROW EXECUTE FUNCTION public._fn_trg_ntf_source_dispute();

REVOKE ALL ON FUNCTION public._fn_trg_ntf_d1_proposal() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._fn_trg_ntf_source_dispute() FROM PUBLIC, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 6. Client RPCs
--    - rpc_list_notifications is SECURITY INVOKER so RLS is ALWAYS enforced
--    - Mutation RPCs are SECURITY DEFINER locked to auth_nevanta_user_id()
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.rpc_list_notifications(
  p_scope             TEXT DEFAULT 'MINE',
  p_status            TEXT DEFAULT 'ALL',
  p_category          TEXT DEFAULT NULL,
  p_severity          TEXT DEFAULT NULL,
  p_search            TEXT DEFAULT NULL,
  p_limit             INTEGER DEFAULT 30,
  p_cursor_created_at TIMESTAMPTZ DEFAULT NULL,
  p_cursor_id         TEXT DEFAULT NULL
)
RETURNS TABLE (
  notification_id TEXT,
  recipient_id    TEXT,
  recipient_name  TEXT,
  recipient_role  TEXT,
  category        TEXT,
  object_type     TEXT,
  object_id       TEXT,
  title           TEXT,
  body            TEXT,
  severity        TEXT,
  is_escalation   BOOLEAN,
  is_read         BOOLEAN,
  read_at         TIMESTAMPTZ,
  archived_at     TIMESTAMPTZ,
  hub_id          TEXT,
  action_url      TEXT,
  actor_id        TEXT,
  dedupe_key      TEXT,
  metadata        JSONB,
  created_at      TIMESTAMPTZ
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_role  TEXT := auth_nevanta_role();
  v_uid   TEXT := auth_nevanta_user_id();
  v_scope TEXT := upper(COALESCE(NULLIF(p_scope, ''), 'MINE'));
  v_stat  TEXT := upper(COALESCE(NULLIF(p_status, ''), 'ALL'));
  v_lim   INTEGER := LEAST(GREATEST(COALESCE(p_limit, 30), 1), 100);
  v_q     TEXT := NULLIF(trim(COALESCE(p_search, '')), '');
BEGIN
  IF v_role IN ('ANON', 'REVOKED', 'UNMAPPED') THEN
    RETURN;
  END IF;

  IF v_scope = 'SYSTEM' AND v_role NOT IN ('ACT-03', 'ACT-12', 'ACT-14') THEN
    RAISE EXCEPTION 'Không có quyền xem thông báo toàn hệ thống.' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    n.notification_id,
    n.recipient_id,
    u.full_name AS recipient_name,
    n.recipient_role,
    n.category,
    n.object_type,
    n.object_id,
    n.title,
    n.body,
    n.severity,
    n.is_escalation,
    n.is_read,
    n.read_at,
    n.archived_at,
    n.hub_id,
    n.action_url,
    n.actor_id,
    n.dedupe_key,
    n.metadata,
    n.created_at
  FROM public.notifications n
  LEFT JOIN public.nevanta_users u ON u.user_id = n.recipient_id
  WHERE (v_scope = 'SYSTEM' OR n.recipient_id = v_uid)
    AND (
      (v_stat = 'ALL' AND n.archived_at IS NULL)
      OR (v_stat = 'UNREAD' AND n.archived_at IS NULL AND n.is_read = FALSE)
      OR (v_stat = 'READ' AND n.archived_at IS NULL AND n.is_read = TRUE)
      OR (v_stat = 'ARCHIVED' AND n.archived_at IS NOT NULL)
    )
    AND (p_category IS NULL OR p_category = '' OR n.category = p_category)
    AND (p_severity IS NULL OR p_severity = '' OR n.severity = p_severity)
    AND (
      v_q IS NULL
      OR n.title ILIKE '%' || v_q || '%'
      OR n.object_id ILIKE '%' || v_q || '%'
      OR n.body ILIKE '%' || v_q || '%'
    )
    AND (
      p_cursor_created_at IS NULL
      OR (n.created_at, n.notification_id) < (p_cursor_created_at, COALESCE(p_cursor_id, ''))
    )
  ORDER BY n.created_at DESC, n.notification_id DESC
  LIMIT v_lim;
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_mark_notification_read(
  p_notification_id TEXT,
  p_is_read         BOOLEAN DEFAULT TRUE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid TEXT := auth_nevanta_user_id();
  v_row public.notifications%ROWTYPE;
BEGIN
  IF auth_nevanta_role() IN ('ANON', 'REVOKED', 'UNMAPPED') THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Chưa xác thực.');
  END IF;

  UPDATE public.notifications
     SET is_read = COALESCE(p_is_read, TRUE),
         read_at = CASE WHEN COALESCE(p_is_read, TRUE) THEN COALESCE(read_at, NOW()) ELSE NULL END
   WHERE notification_id = p_notification_id
     AND recipient_id = v_uid
  RETURNING * INTO v_row;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'NOT_FOUND_OR_FORBIDDEN', 'message', 'Không tìm thấy hoặc không có quyền thao tác thông báo này.');
  END IF;

  RETURN jsonb_build_object('ok', true, 'notification_id', v_row.notification_id, 'is_read', v_row.is_read, 'read_at', v_row.read_at);
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_mark_all_notifications_read(
  p_category TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid TEXT := auth_nevanta_user_id();
  v_cnt INTEGER := 0;
BEGIN
  IF auth_nevanta_role() IN ('ANON', 'REVOKED', 'UNMAPPED') THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Chưa xác thực.');
  END IF;

  UPDATE public.notifications
     SET is_read = TRUE,
         read_at = COALESCE(read_at, NOW())
   WHERE recipient_id = v_uid
     AND archived_at IS NULL
     AND is_read = FALSE
     AND (p_category IS NULL OR p_category = '' OR category = p_category);

  GET DIAGNOSTICS v_cnt = ROW_COUNT;
  RETURN jsonb_build_object('ok', true, 'updated_count', v_cnt);
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_archive_notification(
  p_notification_id TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid TEXT := auth_nevanta_user_id();
  v_row public.notifications%ROWTYPE;
BEGIN
  IF auth_nevanta_role() IN ('ANON', 'REVOKED', 'UNMAPPED') THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Chưa xác thực.');
  END IF;

  UPDATE public.notifications
     SET archived_at = COALESCE(archived_at, NOW()),
         is_read = TRUE,
         read_at = COALESCE(read_at, NOW())
   WHERE notification_id = p_notification_id
     AND recipient_id = v_uid
  RETURNING * INTO v_row;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'NOT_FOUND_OR_FORBIDDEN', 'message', 'Không tìm thấy hoặc không có quyền lưu trữ thông báo này.');
  END IF;

  RETURN jsonb_build_object('ok', true, 'notification_id', v_row.notification_id, 'archived_at', v_row.archived_at);
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_upsert_notification_preferences(
  p_muted_categories         TEXT[] DEFAULT '{}',
  p_realtime_toast_enabled   BOOLEAN DEFAULT TRUE,
  p_escalation_sound_enabled BOOLEAN DEFAULT FALSE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid TEXT := auth_nevanta_user_id();
BEGIN
  IF auth_nevanta_role() IN ('ANON', 'REVOKED', 'UNMAPPED') THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Chưa xác thực.');
  END IF;

  INSERT INTO public.notification_preferences (
    user_id, muted_categories, realtime_toast_enabled, escalation_sound_enabled, updated_at
  ) VALUES (
    v_uid,
    COALESCE(p_muted_categories, '{}'),
    COALESCE(p_realtime_toast_enabled, TRUE),
    COALESCE(p_escalation_sound_enabled, FALSE),
    NOW()
  )
  ON CONFLICT (user_id) DO UPDATE
    SET muted_categories = EXCLUDED.muted_categories,
        realtime_toast_enabled = EXCLUDED.realtime_toast_enabled,
        escalation_sound_enabled = EXCLUDED.escalation_sound_enabled,
        updated_at = NOW();

  RETURN jsonb_build_object('ok', true, 'user_id', v_uid);
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_list_notifications(TEXT, TEXT, TEXT, TEXT, TEXT, INTEGER, TIMESTAMPTZ, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.rpc_mark_notification_read(TEXT, BOOLEAN) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.rpc_mark_all_notifications_read(TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.rpc_archive_notification(TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.rpc_upsert_notification_preferences(TEXT[], BOOLEAN, BOOLEAN) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.rpc_list_notifications(TEXT, TEXT, TEXT, TEXT, TEXT, INTEGER, TIMESTAMPTZ, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_mark_notification_read(TEXT, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_mark_all_notifications_read(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_archive_notification(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_upsert_notification_preferences(TEXT[], BOOLEAN, BOOLEAN) TO authenticated;

-- ----------------------------------------------------------------------------
-- 7. Optional pg_cron Schedule (DISABLED by default)
--    Enable only after staging verification:
--      01:00 UTC = 08:00 Asia/Ho_Chi_Minh
-- ----------------------------------------------------------------------------
-- SELECT cron.schedule(
--   'nevanta_sla_scan_daily',
--   '0 1 * * *',
--   $$SELECT public._fn_run_scheduler_scan((NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date);$$
-- );
