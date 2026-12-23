-- ============================================================================
-- PHASE 04 PERFORMANCE ENGINEERING: PLAN-PER-06 Targeted Composite Indexes
-- Branch: task/PLAN-SEC-04-09
-- STATUS: STAGED FOR HUMAN REVIEW — VERIFY WITH EXPLAIN (ANALYZE, BUFFERS) ON STAGING
--
-- Targeted indexes aligned with real RLS Hub checks, server-side pagination,
-- and hot-path lookups (RULE-DB-05, RULE-DB-10).
-- ============================================================================

-- ATS hot paths & Hub-scoped pagination
CREATE INDEX IF NOT EXISTS idx_applications_hub_status_created
  ON public.applications (hub_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_application_submissions_pub_status_submitted
  ON public.application_submissions (publication_id, status, submitted_at DESC);

CREATE INDEX IF NOT EXISTS idx_persons_hub_phone_hash
  ON public.persons (hub_id, phone_hash);

-- Public recruitment portal active listing lookup (VN timezone)
CREATE INDEX IF NOT EXISTS idx_web_publications_status_valid_window
  ON public.web_publications (status, valid_from, valid_to)
  WHERE revoked_at IS NULL;

-- Employment Dx checkpoints & Commercial reconciliation
CREATE INDEX IF NOT EXISTS idx_checkpoints_status_due
  ON public.checkpoints (checkpoint_status, due_date);

CREATE INDEX IF NOT EXISTS idx_charges_status_created
  ON public.charges (charge_status, created_at DESC);

-- Audit log reverse-chronological pagination
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_desc
  ON public.audit_logs (created_at DESC);

-- Notification inbox fast unread lookup
CREATE INDEX IF NOT EXISTS idx_notifications_recipient_unread_created
  ON public.notifications (recipient_id, is_read, created_at DESC);
