-- ============================================================================
-- NEVANTA Database Migration 0005: Schema Completion, Constraints, Encryption & Triggers
-- ============================================================================
-- Aligns 100% with SPEC.md §3.3, docs/erd/01..08, docs/use-cases/00..06,
-- docs/traceability/bo-test-case-nghiem-thu.md, and web/src/types/domain.ts.
-- Key rule: ALL new PKs, FKs, and polymorphic object_id/entity_id columns use TEXT.
-- ============================================================================

SET search_path TO public, extensions;

CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS "btree_gist" WITH SCHEMA extensions;

-- ----------------------------------------------------------------------------
-- 0. Server-Side Encryption Key Vault (DB-only, inaccessible to anon/authenticated)
-- ----------------------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS private_secrets;
REVOKE ALL ON SCHEMA private_secrets FROM PUBLIC, anon, authenticated;

CREATE TABLE IF NOT EXISTS private_secrets.app_keys (
  key_name    TEXT PRIMARY KEY,
  key_value   TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
REVOKE ALL ON TABLE private_secrets.app_keys FROM PUBLIC, anon, authenticated;

INSERT INTO private_secrets.app_keys (key_name, key_value)
VALUES ('person_pii_sym_key', encode(extensions.gen_random_bytes(32), 'hex'))
ON CONFLICT (key_name) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 1. Dynamically Drop Auto-Named Inline Enum CHECK Constraints on 0001..0003 Tables
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT c.conrelid::regclass AS tbl, c.conname
    FROM pg_constraint c
    JOIN pg_class cl ON cl.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = cl.relnamespace
    WHERE n.nspname = 'public'
      AND c.contype = 'c'
      AND cl.relname IN (
        'customers', 'requisitions', 'jd_versions', 'web_publications',
        'persons', 'application_submissions', 'applications', 'duplicate_candidates',
        'd1_proposals', 'partners', 'allocations', 'referrals', 'source_disputes',
        'evidences', 'job_rubrics', 'job_fit_results',
        'placements', 'checkpoints', 'checkpoint_observations', 'support_cases',
        'contract_policies', 'charges', 'period_snapshots', 'audit_logs',
        'data_requests', 'data_export_requests', 'workspace_documents', 'exception_queue'
      )
      AND pg_get_constraintdef(c.oid) LIKE '%ANY (ARRAY[%'
  LOOP
    EXECUTE format('ALTER TABLE %s DROP CONSTRAINT IF EXISTS %I', r.tbl, r.conname);
  END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- 2. New Core Governance, Org, RBAC, Catalog & Rule Registry Tables (TEXT keys)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS app_settings (
  setting_key   TEXT PRIMARY KEY,
  setting_value JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by    TEXT,
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS departments (
  department_id  TEXT PRIMARY KEY,
  dept_code      TEXT NOT NULL UNIQUE,
  dept_name      TEXT NOT NULL,
  parent_dept_id TEXT REFERENCES departments(department_id),
  status         TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE', 'DEPRECATED')),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS positions (
  position_id    TEXT PRIMARY KEY,
  position_code  TEXT NOT NULL UNIQUE,
  position_name  TEXT NOT NULL,
  status         TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE', 'DEPRECATED')),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS classification_levels (
  level_id       TEXT PRIMARY KEY,
  level_code     TEXT NOT NULL UNIQUE,
  level_name     TEXT NOT NULL,
  rank_order     INTEGER NOT NULL DEFAULT 1,
  status         TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE', 'DEPRECATED')),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS nevanta_users (
  user_id        TEXT PRIMARY KEY,
  auth_uid       UUID UNIQUE,
  department_id  TEXT REFERENCES departments(department_id),
  position_id    TEXT REFERENCES positions(position_id),
  username       TEXT NOT NULL UNIQUE,
  email          TEXT NOT NULL UNIQUE,
  full_name      TEXT NOT NULL,
  account_type   TEXT NOT NULL DEFAULT 'HUMAN' CHECK (account_type IN ('HUMAN', 'SERVICE', 'SYSTEM')),
  mfa_enabled    BOOLEAN NOT NULL DEFAULT TRUE,
  mfa_method     TEXT DEFAULT 'TOTP',
  account_status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (account_status IN ('ACTIVE', 'LOCKED', 'REVOKED')),
  last_login_at  TIMESTAMPTZ,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS api_clients (
  client_id      TEXT PRIMARY KEY,
  user_id        TEXT NOT NULL REFERENCES nevanta_users(user_id),
  client_code    TEXT NOT NULL UNIQUE,
  client_name    TEXT NOT NULL,
  allowed_scopes JSONB NOT NULL DEFAULT '[]'::jsonb,
  status         TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'REVOKED', 'EXPIRED')),
  expires_at     TIMESTAMPTZ,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS roles (
  role_id        TEXT PRIMARY KEY,
  role_code      TEXT NOT NULL UNIQUE,
  role_name      TEXT NOT NULL,
  role_name_en   TEXT NOT NULL DEFAULT '',
  department     TEXT NOT NULL DEFAULT '',
  is_read_only   BOOLEAN NOT NULL DEFAULT FALSE,
  description    TEXT NOT NULL DEFAULT '',
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS permissions (
  permission_id   TEXT PRIMARY KEY,
  permission_code TEXT NOT NULL UNIQUE,
  resource        TEXT NOT NULL,
  action          TEXT NOT NULL CHECK (action IN ('VIEW', 'CREATE', 'UPDATE', 'CONFIRM', 'APPROVE', 'LOCK', 'EXPORT'))
);

CREATE TABLE IF NOT EXISTS role_permissions (
  role_permission_id TEXT PRIMARY KEY,
  role_id            TEXT NOT NULL REFERENCES roles(role_id) ON DELETE CASCADE,
  permission_id      TEXT NOT NULL REFERENCES permissions(permission_id) ON DELETE CASCADE,
  UNIQUE (role_id, permission_id)
);

CREATE TABLE IF NOT EXISTS approvals (
  approval_id      TEXT PRIMARY KEY,
  object_type      TEXT NOT NULL,
  object_id        TEXT NOT NULL,
  object_version   INTEGER NOT NULL DEFAULT 1,
  requested_by     TEXT NOT NULL,
  approval_status  TEXT NOT NULL DEFAULT 'PENDING' CHECK (approval_status IN ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED')),
  approval_purpose TEXT NOT NULL DEFAULT '',
  requested_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at     TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS approval_steps (
  approval_step_id TEXT PRIMARY KEY,
  approval_id      TEXT NOT NULL REFERENCES approvals(approval_id) ON DELETE CASCADE,
  step_order       INTEGER NOT NULL DEFAULT 1,
  approver_id      TEXT NOT NULL,
  decision         TEXT NOT NULL DEFAULT 'PENDING' CHECK (decision IN ('PENDING', 'APPROVED', 'REJECTED')),
  decision_reason  TEXT NOT NULL DEFAULT '',
  decided_at       TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS role_assignments (
  role_assignment_id TEXT PRIMARY KEY,
  user_id            TEXT NOT NULL REFERENCES nevanta_users(user_id) ON DELETE CASCADE,
  role_id            TEXT NOT NULL REFERENCES roles(role_id),
  effective_from     DATE NOT NULL DEFAULT CURRENT_DATE,
  effective_to       DATE,
  assignment_status  TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (assignment_status IN ('PENDING_APPROVAL', 'ACTIVE', 'REVOKED', 'EXPIRED')),
  is_concurrent      BOOLEAN NOT NULL DEFAULT FALSE,
  justification      TEXT,
  approval_id        TEXT REFERENCES approvals(approval_id),
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS scope_grants (
  scope_grant_id TEXT PRIMARY KEY,
  user_id        TEXT NOT NULL REFERENCES nevanta_users(user_id) ON DELETE CASCADE,
  scope_type     TEXT NOT NULL CHECK (scope_type IN ('HUB', 'CUSTOMER', 'SITE', 'CASE', 'APPLICATION')),
  scope_id       TEXT NOT NULL,
  purpose        TEXT NOT NULL DEFAULT 'OPERATIONS',
  effective_from DATE NOT NULL DEFAULT CURRENT_DATE,
  effective_to   DATE,
  grant_status   TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (grant_status IN ('PENDING_APPROVAL', 'ACTIVE', 'REVOKED', 'EXPIRED')),
  approval_id    TEXT REFERENCES approvals(approval_id),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS access_policies (
  access_policy_id        TEXT PRIMARY KEY,
  classification_level_id TEXT REFERENCES classification_levels(level_id),
  department_id           TEXT REFERENCES departments(department_id),
  position_id             TEXT REFERENCES positions(position_id),
  user_id                 TEXT REFERENCES nevanta_users(user_id),
  policy_code             TEXT NOT NULL UNIQUE,
  resource                TEXT NOT NULL,
  object_id               TEXT,
  policy_expression       TEXT NOT NULL DEFAULT 'ALLOW',
  policy_status           TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (policy_status IN ('ACTIVE', 'EXPIRED', 'REVOKED')),
  reason                  TEXT,
  approved_by             TEXT,
  approval_id             TEXT REFERENCES approvals(approval_id),
  expires_at              TIMESTAMPTZ,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS rule_versions (
  rule_version_id TEXT PRIMARY KEY,
  rule_code       TEXT NOT NULL,
  rule_type       TEXT NOT NULL CHECK (rule_type IN ('SOURCE_PRIORITY', 'RUBRIC', 'JOB_FIT', 'QUALITY', 'FEE', 'COST_ALLOC', 'CHECKPOINT', 'RETENTION')),
  version_no      INTEGER NOT NULL DEFAULT 1,
  approval_id     TEXT REFERENCES approvals(approval_id),
  rule_content    JSONB NOT NULL DEFAULT '{}'::jsonb,
  rule_status     TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (rule_status IN ('DRAFT', 'ACTIVE', 'SUPERSEDED')),
  effective_from  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  effective_to    TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 3. Catalogs & KPI Targets (UC-27, UC-36)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS job_catalog (
  job_id           TEXT PRIMARY KEY,
  job_code         TEXT NOT NULL UNIQUE,
  job_name         TEXT NOT NULL,
  occupation_group TEXT NOT NULL,
  service_line     TEXT NOT NULL DEFAULT 'RPO_PRODUCTION',
  status           TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'DEPRECATED')),
  approval_id      TEXT REFERENCES approvals(approval_id),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS skills_catalog (
  skill_id       TEXT PRIMARY KEY,
  skill_code     TEXT NOT NULL UNIQUE,
  skill_name     TEXT NOT NULL,
  skill_category TEXT NOT NULL DEFAULT 'TECHNICAL',
  status         TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'DEPRECATED')),
  approval_id    TEXT REFERENCES approvals(approval_id),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS kpi_targets (
  target_id    TEXT PRIMARY KEY,
  hub_id       TEXT NOT NULL REFERENCES hubs(hub_id),
  customer_id  TEXT REFERENCES customers(customer_id),
  kpi_code     TEXT NOT NULL,
  target_value NUMERIC NOT NULL,
  period_code  TEXT NOT NULL,
  status       TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'SUPERSEDED')),
  approval_id  TEXT REFERENCES approvals(approval_id),
  created_by   TEXT,
  approved_by  TEXT,
  effective_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 4. Alter Existing 0001..0003 Tables (Nullable or Explicit DEFAULT Only)
-- ----------------------------------------------------------------------------

-- hubs
ALTER TABLE hubs
  ADD COLUMN IF NOT EXISTS coordinator_user_id TEXT;

-- customers
ALTER TABLE customers
  ADD COLUMN IF NOT EXISTS tax_code TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS account_owner_id TEXT DEFAULT 'usr-bd-01',
  ADD COLUMN IF NOT EXISTS pilot_status TEXT DEFAULT 'PILOT',
  ADD COLUMN IF NOT EXISTS data_sharing_scope TEXT DEFAULT 'HUB_ISOLATED',
  ADD COLUMN IF NOT EXISTS primary_contact TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS verification_source TEXT DEFAULT 'INTERNAL_KYB';

ALTER TABLE customers
  ADD CONSTRAINT chk_customers_status
  CHECK (status IN ('ACTIVE', 'PAUSED', 'CLOSED', 'INACTIVE'));

-- customer_contacts
ALTER TABLE customer_contacts
  ADD COLUMN IF NOT EXISTS site_id TEXT REFERENCES sites(site_id),
  ADD COLUMN IF NOT EXISTS can_confirm_d1 BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS can_confirm_dx BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- sites
ALTER TABLE sites
  ADD COLUMN IF NOT EXISTS code TEXT,
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- campaigns
ALTER TABLE campaigns
  ADD COLUMN IF NOT EXISTS code TEXT,
  ADD COLUMN IF NOT EXISTS target_headcount INTEGER NOT NULL DEFAULT 50,
  ADD COLUMN IF NOT EXISTS start_date DATE NOT NULL DEFAULT DATE '2027-02-01',
  ADD COLUMN IF NOT EXISTS end_date DATE NOT NULL DEFAULT DATE '2027-06-30',
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE campaigns
  ADD CONSTRAINT chk_campaigns_status
  CHECK (status IN ('ACTIVE', 'PAUSED', 'CLOSED'));

-- requisitions
ALTER TABLE requisitions
  ADD COLUMN IF NOT EXISTS job_catalog_id TEXT,
  ADD COLUMN IF NOT EXISTS hiring_type TEXT DEFAULT 'NEW',
  ADD COLUMN IF NOT EXISTS needed_by DATE,
  ADD COLUMN IF NOT EXISTS created_by TEXT DEFAULT 'usr-bd-01',
  ADD COLUMN IF NOT EXISTS closed_at TIMESTAMPTZ;

ALTER TABLE requisitions
  ADD CONSTRAINT chk_requisitions_status
  CHECK (status IN ('OPEN', 'PAUSED', 'CLOSED'));

-- jd_versions
ALTER TABLE jd_versions
  ADD COLUMN IF NOT EXISTS requirements TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS benefits TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS source_doc_id TEXT,
  ADD COLUMN IF NOT EXISTS superseded_by TEXT REFERENCES jd_versions(jd_version_id),
  ADD COLUMN IF NOT EXISTS approval_id TEXT REFERENCES approvals(approval_id),
  ADD COLUMN IF NOT EXISTS effective_at TIMESTAMPTZ DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS effective_to TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE jd_versions
  ADD CONSTRAINT chk_jd_versions_lifecycle_status
  CHECK (lifecycle_status IN ('DRAFT', 'PENDING_CONFIRMATION', 'CONFIRMED', 'SUPERSEDED', 'EXPIRED'));

-- web_publications
ALTER TABLE web_publications
  ADD COLUMN IF NOT EXISTS content_id TEXT,
  ADD COLUMN IF NOT EXISTS content_group_id TEXT,
  ADD COLUMN IF NOT EXISTS slug TEXT,
  ADD COLUMN IF NOT EXISTS locale TEXT NOT NULL DEFAULT 'vi',
  ADD COLUMN IF NOT EXISTS hub_name TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS location_vi TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS location_en TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS requirements_vi TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS requirements_en TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS benefits_vi TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS benefits_en TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS salary_display_vi TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS salary_display_en TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS shift_vi TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS shift_en TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS published_by TEXT,
  ADD COLUMN IF NOT EXISTS revoked_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE web_publications
  ADD CONSTRAINT chk_web_publications_status
  CHECK (status IN ('DRAFT', 'IN_REVIEW', 'APPROVED', 'PUBLISHED', 'SUPERSEDED', 'REVOKED', 'EXPIRED', 'PUBLISH_FAILED'));

-- persons (allow NULL date_of_birth for UC-24 anonymization)
ALTER TABLE persons
  ALTER COLUMN date_of_birth DROP NOT NULL;

ALTER TABLE persons
  ADD COLUMN IF NOT EXISTS source_channel TEXT NOT NULL DEFAULT 'INTERNAL_RECRUITER',
  ADD COLUMN IF NOT EXISTS is_anonymized BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE persons
  ADD CONSTRAINT chk_persons_gender CHECK (gender IN ('Nam', 'Nữ', 'Khác')),
  ADD CONSTRAINT chk_persons_verification_status CHECK (verification_status IN ('PENDING_VERIFICATION', 'PENDING', 'VERIFIED', 'MERGED'));

-- person_pii
ALTER TABLE person_pii
  ADD COLUMN IF NOT EXISTS full_name_enc TEXT,
  ADD COLUMN IF NOT EXISTS dob_enc TEXT,
  ADD COLUMN IF NOT EXISTS key_version INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS anonymized_at TIMESTAMPTZ;

-- application_submissions
ALTER TABLE application_submissions
  ADD COLUMN IF NOT EXISTS idempotency_key TEXT,
  ADD COLUMN IF NOT EXISTS publication_id TEXT REFERENCES web_publications(publication_id),
  ADD COLUMN IF NOT EXISTS full_name TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS phone_masked TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'RECEIVED',
  ADD COLUMN IF NOT EXISTS linked_application_id TEXT,
  ADD COLUMN IF NOT EXISTS consent_id TEXT,
  ADD COLUMN IF NOT EXISTS correlation_id TEXT,
  ADD COLUMN IF NOT EXISTS submitted_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS locale TEXT NOT NULL DEFAULT 'vi',
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE UNIQUE INDEX IF NOT EXISTS uq_application_submissions_idempotency_key
  ON application_submissions (idempotency_key)
  WHERE idempotency_key IS NOT NULL;

ALTER TABLE application_submissions
  ADD CONSTRAINT chk_application_submissions_channel
  CHECK (source_channel IN ('WEB_DIRECT', 'INTERNAL_RECRUITER', 'PARTNER_VMS'));

ALTER TABLE application_submissions
  ADD CONSTRAINT chk_application_submissions_status
  CHECK (status IN ('RECEIVED', 'DUPLICATE_FLAGGED', 'LINKED', 'REJECTED'));

-- applications (sync status & application_status)
ALTER TABLE applications
  ADD COLUMN IF NOT EXISTS application_status TEXT,
  ADD COLUMN IF NOT EXISTS customer_id TEXT REFERENCES customers(customer_id),
  ADD COLUMN IF NOT EXISTS site_id TEXT REFERENCES sites(site_id),
  ADD COLUMN IF NOT EXISTS interview_date DATE,
  ADD COLUMN IF NOT EXISTS offer_salary BIGINT;

UPDATE applications
   SET application_status = status
 WHERE application_status IS NULL;

ALTER TABLE applications
  ADD CONSTRAINT chk_applications_channel CHECK (source_channel IN ('WEB_DIRECT', 'INTERNAL_RECRUITER', 'PARTNER_VMS')),
  ADD CONSTRAINT chk_applications_status CHECK (status IN (
    'PENDING_VERIFICATION', 'RECEIVED', 'SCREENING', 'INTERVIEWING', 'NO_SHOW',
    'OFFERED', 'OFFER_ACCEPTED', 'D1_CONFIRMED',
    'REJECTED', 'WITHDRAWN', 'OFFER_EXPIRED', 'MERGED'
  )),
  ADD CONSTRAINT chk_applications_application_status CHECK (application_status IS NULL OR application_status IN (
    'PENDING_VERIFICATION', 'RECEIVED', 'SCREENING', 'INTERVIEWING', 'NO_SHOW',
    'OFFERED', 'OFFER_ACCEPTED', 'D1_CONFIRMED',
    'REJECTED', 'WITHDRAWN', 'OFFER_EXPIRED', 'MERGED'
  ));

-- duplicate_candidates
ALTER TABLE duplicate_candidates
  ADD COLUMN IF NOT EXISTS submission_id TEXT REFERENCES application_submissions(submission_id),
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE duplicate_candidates
  ADD CONSTRAINT chk_duplicate_candidates_status
  CHECK (status IN ('OPEN', 'MERGED', 'DISMISSED'));

-- d1_proposals
ALTER TABLE d1_proposals
  ADD COLUMN IF NOT EXISTS requisition_id TEXT REFERENCES requisitions(requisition_id),
  ADD COLUMN IF NOT EXISTS shift TEXT NOT NULL DEFAULT 'Ca ngày',
  ADD COLUMN IF NOT EXISTS customer_contact_id TEXT REFERENCES customer_contacts(contact_id),
  ADD COLUMN IF NOT EXISTS approval_id TEXT REFERENCES approvals(approval_id),
  ADD COLUMN IF NOT EXISTS idempotency_key TEXT,
  ADD COLUMN IF NOT EXISTS proposal_version INTEGER NOT NULL DEFAULT 1;

CREATE UNIQUE INDEX IF NOT EXISTS uq_d1_proposals_idempotency_key
  ON d1_proposals (idempotency_key)
  WHERE idempotency_key IS NOT NULL;

ALTER TABLE d1_proposals
  ADD CONSTRAINT chk_d1_proposals_mode CHECK (mode IN ('SINGLE', 'BATCH')),
  ADD CONSTRAINT chk_d1_proposals_intake_channel CHECK (intake_channel IN ('email', 'zalo', 'phone', 'paper_timesheet', 'onsite_direct', 'web_portal')),
  ADD CONSTRAINT chk_d1_proposals_status CHECK (proposal_status IN ('DRAFT', 'CUSTOMER_CONFIRMED', 'PENDING_CHECK', 'APPROVED', 'CONFIRMED', 'REJECTED'));

-- partners
ALTER TABLE partners
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE partners
  ADD CONSTRAINT chk_partners_tier CHECK (tier IN ('STRATEGIC', 'STANDARD')),
  ADD CONSTRAINT chk_partners_status CHECK (status IN ('ACTIVE', 'PAUSED', 'SUSPENDED', 'INACTIVE'));

-- allocations
ALTER TABLE allocations
  ADD COLUMN IF NOT EXISTS partner_term_id TEXT,
  ADD COLUMN IF NOT EXISTS allocated_by TEXT,
  ADD COLUMN IF NOT EXISTS due_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE allocations
  ADD CONSTRAINT chk_allocations_status CHECK (status IN ('OPEN', 'ACTIVE', 'PAUSED', 'CLOSED'));

-- referrals
ALTER TABLE referrals
  ADD COLUMN IF NOT EXISTS jd_version_id TEXT REFERENCES jd_versions(jd_version_id),
  ADD COLUMN IF NOT EXISTS submission_id TEXT REFERENCES application_submissions(submission_id),
  ADD COLUMN IF NOT EXISTS application_id TEXT REFERENCES applications(application_id),
  ADD COLUMN IF NOT EXISTS evidence_id TEXT REFERENCES evidences(evidence_id),
  ADD COLUMN IF NOT EXISTS intake_point TEXT NOT NULL DEFAULT 'VMS_INTERNAL',
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE referrals
  ADD CONSTRAINT chk_referrals_status CHECK (status IN ('PENDING', 'ACTIVE', 'DISPUTED', 'WON', 'LOST'));

-- source_disputes
ALTER TABLE source_disputes
  ADD COLUMN IF NOT EXISTS referral_ids TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS opened_by TEXT,
  ADD COLUMN IF NOT EXISTS dispute_reason TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS rule_version TEXT NOT NULL DEFAULT 'VMS-ATTR-v1.0',
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE source_disputes
  ADD CONSTRAINT chk_source_disputes_status CHECK (dispute_status IN ('OPENED', 'PENDING_EVIDENCE', 'DECIDED', 'REOPENED'));

-- evidences
ALTER TABLE evidences
  ADD COLUMN IF NOT EXISTS workspace_document_id TEXT REFERENCES workspace_documents(doc_id),
  ADD COLUMN IF NOT EXISTS valid_from DATE NOT NULL DEFAULT CURRENT_DATE,
  ADD COLUMN IF NOT EXISTS valid_to DATE,
  ADD COLUMN IF NOT EXISTS verified_by TEXT,
  ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS classification TEXT NOT NULL DEFAULT 'INTERNAL',
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE evidences
  ADD CONSTRAINT chk_evidences_allowed_use CHECK (allowed_use IN ('JOB_FIT_ELIGIBLE', 'SUPPORT_ONLY', 'RESTRICTED', 'UNCLASSIFIED')),
  ADD CONSTRAINT chk_evidences_verification_status CHECK (verification_status IN ('VERIFIED', 'SELF_DECLARED', 'PENDING_VERIFICATION', 'PENDING', 'EXPIRED', 'REVOKED')),
  ADD CONSTRAINT chk_evidences_category CHECK (category IN (
    'SKILL_CERT', 'D1_TIMESHEET', 'DX_CONFIRMATION', 'SUPPORT_COMPLAINT',
    'DISPUTE_PROOF', 'INVOICE_DOC', 'D1_PROOF', 'ID_CARD', 'CV', 'EMPLOYMENT_CONTRACT', 'OTHER'
  ));

-- worker_passports
ALTER TABLE worker_passports
  ADD COLUMN IF NOT EXISTS passport_version INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS years_experience INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS preferred_shift TEXT NOT NULL DEFAULT '2 ca luân phiên',
  ADD COLUMN IF NOT EXISTS passport_status TEXT NOT NULL DEFAULT 'ACTIVE';

-- job_rubrics
ALTER TABLE job_rubrics
  ADD COLUMN IF NOT EXISTS job_catalog_code TEXT,
  ADD COLUMN IF NOT EXISTS occupation_group TEXT DEFAULT 'PRODUCTION',
  ADD COLUMN IF NOT EXISTS version_no INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS skill_weight NUMERIC NOT NULL DEFAULT 25,
  ADD COLUMN IF NOT EXISTS effort_weight NUMERIC NOT NULL DEFAULT 25,
  ADD COLUMN IF NOT EXISTS responsibility_weight NUMERIC NOT NULL DEFAULT 25,
  ADD COLUMN IF NOT EXISTS condition_weight NUMERIC NOT NULL DEFAULT 25,
  ADD COLUMN IF NOT EXISTS skill_score NUMERIC NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS effort_score NUMERIC NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS responsibility_score NUMERIC NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS condition_score NUMERIC NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_score NUMERIC NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS rule_version_id TEXT REFERENCES rule_versions(rule_version_id),
  ADD COLUMN IF NOT EXISTS approval_id TEXT REFERENCES approvals(approval_id),
  ADD COLUMN IF NOT EXISTS effective_from DATE NOT NULL DEFAULT DATE '2027-01-01',
  ADD COLUMN IF NOT EXISTS effective_to DATE,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE job_rubrics
  ADD CONSTRAINT chk_job_rubrics_status CHECK (status IN ('DRAFT', 'SANDBOX_TESTED', 'PENDING_APPROVAL', 'ACTIVE', 'APPROVED', 'SUPERSEDED', 'EXPIRED'));

-- job_fit_results
ALTER TABLE job_fit_results
  ADD COLUMN IF NOT EXISTS jd_version_id TEXT REFERENCES jd_versions(jd_version_id),
  ADD COLUMN IF NOT EXISTS rule_set_id TEXT,
  ADD COLUMN IF NOT EXISTS rule_version_id TEXT REFERENCES rule_versions(rule_version_id),
  ADD COLUMN IF NOT EXISTS passport_id TEXT REFERENCES worker_passports(passport_id),
  ADD COLUMN IF NOT EXISTS whitelisted_evidence_ids TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS excluded_evidence_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS reviewed_by TEXT,
  ADD COLUMN IF NOT EXISTS review_override_note TEXT;

ALTER TABLE job_fit_results
  ADD CONSTRAINT chk_job_fit_results_level CHECK (fit_level IN ('FIT', 'CONDITIONAL', 'NOT_FIT', 'INSUFFICIENT_EVIDENCE'));

-- cohorts & cohort_members
ALTER TABLE cohorts
  ADD COLUMN IF NOT EXISTS requisition_id TEXT REFERENCES requisitions(requisition_id),
  ADD COLUMN IF NOT EXISTS rule_version_id TEXT REFERENCES rule_versions(rule_version_id),
  ADD COLUMN IF NOT EXISTS cohort_name TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS d1_window_start DATE,
  ADD COLUMN IF NOT EXISTS d1_window_end DATE,
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE TABLE IF NOT EXISTS cohort_members (
  cohort_member_id    TEXT PRIMARY KEY,
  cohort_id           TEXT NOT NULL REFERENCES cohorts(cohort_id) ON DELETE CASCADE,
  person_id           TEXT NOT NULL REFERENCES persons(person_id),
  origin_placement_id TEXT,
  origin_d1_date      DATE NOT NULL,
  member_status       TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (member_status IN ('ACTIVE', 'TRANSFERRED_INTERNAL', 'LEFT', 'COMPLETED')),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_cohort_members_cohort_person UNIQUE (cohort_id, person_id)
);

-- placements
ALTER TABLE placements
  ADD COLUMN IF NOT EXISTS d1_proposal_id TEXT REFERENCES d1_proposals(proposal_id),
  ADD COLUMN IF NOT EXISTS requisition_id TEXT REFERENCES requisitions(requisition_id),
  ADD COLUMN IF NOT EXISTS old_placement_id TEXT REFERENCES placements(placement_id),
  ADD COLUMN IF NOT EXISTS cohort_member_id TEXT REFERENCES cohort_members(cohort_member_id),
  ADD COLUMN IF NOT EXISTS left_date DATE,
  ADD COLUMN IF NOT EXISTS external_employer_confirmed BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS external_start_date DATE,
  ADD COLUMN IF NOT EXISTS idempotency_key TEXT,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE UNIQUE INDEX IF NOT EXISTS uq_placements_idempotency_key
  ON placements (idempotency_key)
  WHERE idempotency_key IS NOT NULL;

ALTER TABLE placements
  ADD CONSTRAINT chk_placements_status
  CHECK (status IN ('ACTIVE', 'ON_LEAVE', 'TRANSFERRED', 'TRANSFERRED_INTERNAL', 'ENDED', 'LEFT_BEFORE_WARRANTY', 'LEFT_AFTER_WARRANTY'));

-- checkpoints
ALTER TABLE checkpoints
  ADD COLUMN IF NOT EXISTS cohort_id TEXT REFERENCES cohorts(cohort_id),
  ADD COLUMN IF NOT EXISTS cohort_member_id TEXT REFERENCES cohort_members(cohort_member_id),
  ADD COLUMN IF NOT EXISTS checkpoint_type TEXT NOT NULL DEFAULT 'RETENTION_DX',
  ADD COLUMN IF NOT EXISTS age_day INTEGER,
  ADD COLUMN IF NOT EXISTS concluded_by TEXT,
  ADD COLUMN IF NOT EXISTS conclusion_version INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

UPDATE checkpoints cp
   SET cohort_id = pl.cohort_id,
       cohort_member_id = COALESCE(cp.cohort_member_id, pl.cohort_member_id),
       age_day = COALESCE(cp.age_day, CASE cp.milestone WHEN 'D7' THEN 7 WHEN 'D30' THEN 30 WHEN 'D60' THEN 60 WHEN 'D90' THEN 90 END)
  FROM placements pl
 WHERE cp.placement_id = pl.placement_id
   AND (cp.cohort_id IS NULL OR cp.cohort_member_id IS NULL OR cp.age_day IS NULL);

ALTER TABLE checkpoints
  ADD CONSTRAINT chk_checkpoints_milestone CHECK (milestone IN ('D7', 'D30', 'D60', 'D90')),
  ADD CONSTRAINT chk_checkpoints_status CHECK (checkpoint_status IN ('SCHEDULED', 'DUE', 'OBSERVED', 'CONCLUDED', 'OVERDUE', 'NOT_MATURE', 'PENDING_VERIFICATION', 'NOT_APPLICABLE')),
  ADD CONSTRAINT chk_checkpoints_reconciliation CHECK (reconciliation_mode IN ('PENDING', 'AUTO_CONFIRMED', 'EXCEPTION_QUEUE', 'PM_APPROVED')),
  ADD CONSTRAINT chk_checkpoints_k03a CHECK (k03a_status IN ('NOT_MATURE', 'PENDING_VERIFICATION', 'DISCREPANCY', 'ACHIEVED', 'NOT_ACHIEVED', 'NOT_APPLICABLE')),
  ADD CONSTRAINT chk_checkpoints_k03b CHECK (k03b_status IN ('NOT_MATURE', 'PENDING_VERIFICATION', 'DISCREPANCY', 'ACHIEVED', 'NOT_ACHIEVED', 'NOT_APPLICABLE'));

CREATE UNIQUE INDEX IF NOT EXISTS uq_checkpoints_member_type_age
  ON checkpoints (cohort_member_id, milestone)
  WHERE cohort_member_id IS NOT NULL;

-- checkpoint_observations
ALTER TABLE checkpoint_observations
  ADD COLUMN IF NOT EXISTS person_id TEXT REFERENCES persons(person_id),
  ADD COLUMN IF NOT EXISTS working_at_original_customer BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS working_anywhere BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS has_verified_evidence BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS evidence_id TEXT REFERENCES evidences(evidence_id),
  ADD COLUMN IF NOT EXISTS employment_effective_date DATE,
  ADD COLUMN IF NOT EXISTS employment_end_date DATE,
  ADD COLUMN IF NOT EXISTS is_self_reported_unverified BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS observation_source TEXT DEFAULT 'ONSITE_PORTAL',
  ADD COLUMN IF NOT EXISTS received_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE checkpoint_observations
  ADD CONSTRAINT chk_checkpoint_obs_side CHECK (side IN ('EMPLOYER', 'CUSTOMER', 'WORKER')),
  ADD CONSTRAINT chk_checkpoint_obs_status CHECK (observed_status IN ('WORKING', 'RESIGNED', 'ABSENT', 'UNKNOWN')),
  ADD CONSTRAINT chk_checkpoint_obs_channel CHECK (intake_channel IN (
    'email', 'zalo', 'phone', 'paper_timesheet', 'onsite_direct', 'web_portal',
    'EMAIL', 'ZALO_OA', 'PHONE_CALL', 'ONSITE_VISIT', 'PARTNER_PORTAL_IMPORT'
  ));

-- support_cases
ALTER TABLE support_cases
  ADD COLUMN IF NOT EXISTS code TEXT,
  ADD COLUMN IF NOT EXISTS checkpoint_id TEXT REFERENCES checkpoints(checkpoint_id),
  ADD COLUMN IF NOT EXISTS severity TEXT NOT NULL DEFAULT 'MEDIUM',
  ADD COLUMN IF NOT EXISTS evidence_id TEXT REFERENCES evidences(evidence_id),
  ADD COLUMN IF NOT EXISTS service_purchase_amount BIGINT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS service_purchase_status TEXT NOT NULL DEFAULT 'NONE',
  ADD COLUMN IF NOT EXISTS service_approval_voucher TEXT,
  ADD COLUMN IF NOT EXISTS recorded_by TEXT,
  ADD COLUMN IF NOT EXISTS on_behalf_of TEXT,
  ADD COLUMN IF NOT EXISTS intake_channel TEXT DEFAULT 'onsite_direct',
  ADD COLUMN IF NOT EXISTS closed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE support_cases
  ADD CONSTRAINT chk_support_cases_priority CHECK (priority IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
  ADD CONSTRAINT chk_support_cases_status CHECK (status IN ('NEW', 'OPEN', 'ASSIGNED', 'IN_PROGRESS', 'PENDING_FEEDBACK', 'RESOLVED', 'CLOSED', 'REOPENED')),
  ADD CONSTRAINT chk_support_cases_purchase_status CHECK (service_purchase_status IN ('NONE', 'PENDING_ACT03', 'PENDING_ACT12', 'APPROVED', 'REJECTED'));

-- contract_policies
ALTER TABLE contract_policies
  ADD COLUMN IF NOT EXISTS policy_type TEXT NOT NULL DEFAULT 'STANDARD_RPO',
  ADD COLUMN IF NOT EXISTS version_no INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS approval_id TEXT REFERENCES approvals(approval_id),
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE contract_policies
  ADD CONSTRAINT chk_contract_policies_status CHECK (status IN ('DRAFT', 'ACTIVE', 'SUPERSEDED', 'EXPIRED'));

-- charges
ALTER TABLE charges
  ADD COLUMN IF NOT EXISTS person_id TEXT REFERENCES persons(person_id),
  ADD COLUMN IF NOT EXISTS placement_id TEXT REFERENCES placements(placement_id),
  ADD COLUMN IF NOT EXISTS customer_id TEXT REFERENCES customers(customer_id),
  ADD COLUMN IF NOT EXISTS partner_id TEXT REFERENCES partners(partner_id),
  ADD COLUMN IF NOT EXISTS campaign_id TEXT REFERENCES campaigns(campaign_id),
  ADD COLUMN IF NOT EXISTS requisition_id TEXT REFERENCES requisitions(requisition_id),
  ADD COLUMN IF NOT EXISTS hold_reason TEXT,
  ADD COLUMN IF NOT EXISTS superseded_by_charge_id TEXT REFERENCES charges(charge_id),
  ADD COLUMN IF NOT EXISTS fee_rule_id TEXT,
  ADD COLUMN IF NOT EXISTS partner_term_id TEXT,
  ADD COLUMN IF NOT EXISTS rule_version_id TEXT REFERENCES rule_versions(rule_version_id),
  ADD COLUMN IF NOT EXISTS approval_id TEXT REFERENCES approvals(approval_id),
  ADD COLUMN IF NOT EXISTS idempotency_key TEXT,
  ADD COLUMN IF NOT EXISTS currency TEXT NOT NULL DEFAULT 'VND',
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE charges
  ADD CONSTRAINT chk_charges_direction CHECK (direction IN ('RECEIVABLE_CUSTOMER', 'PAYABLE_PARTNER')),
  ADD CONSTRAINT chk_charges_object_type CHECK (object_type IN ('PLACEMENT', 'PERSON_REFERRAL', 'REFERRAL')),
  ADD CONSTRAINT chk_charges_fee_type CHECK (fee_type IN (
    'START_FEE', 'BONUS_D30_K03A', 'BONUS_D60_K03A', 'BONUS_D90_K03A', 'PARTNER_SOURCE_FEE',
    'START', 'BONUS_D30', 'BONUS_D60', 'BONUS_D90', 'SOURCE_FEE'
  )),
  ADD CONSTRAINT chk_charges_milestone CHECK (milestone IN ('D1', 'D30', 'D60', 'D90')),
  ADD CONSTRAINT chk_charges_status CHECK (charge_status IN (
    'DRAFT', 'ON_HOLD', 'DOCUMENT_REVIEW', 'APPROVED',
    'PAYMENT_ORDERED', 'INVOICED', 'SETTLED', 'CANCELLED'
  ));

-- cost_records
ALTER TABLE cost_records
  ADD COLUMN IF NOT EXISTS case_id TEXT REFERENCES support_cases(case_id),
  ADD COLUMN IF NOT EXISTS partner_id TEXT REFERENCES partners(partner_id),
  ADD COLUMN IF NOT EXISTS voucher_code TEXT,
  ADD COLUMN IF NOT EXISTS borne_by TEXT NOT NULL DEFAULT 'NEVANTA' CHECK (borne_by IN ('NEVANTA', 'CUSTOMER')),
  ADD COLUMN IF NOT EXISTS evidence_id TEXT REFERENCES evidences(evidence_id),
  ADD COLUMN IF NOT EXISTS campaign_id TEXT REFERENCES campaigns(campaign_id),
  ADD COLUMN IF NOT EXISTS requisition_id TEXT REFERENCES requisitions(requisition_id),
  ADD COLUMN IF NOT EXISTS cost_rule_id TEXT,
  ADD COLUMN IF NOT EXISTS period_code TEXT DEFAULT 'Q1/2027',
  ADD COLUMN IF NOT EXISTS approval_id TEXT REFERENCES approvals(approval_id),
  ADD COLUMN IF NOT EXISTS currency TEXT NOT NULL DEFAULT 'VND',
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- period_snapshots & snapshot_lines
ALTER TABLE period_snapshots
  ADD COLUMN IF NOT EXISTS customer_id TEXT REFERENCES customers(customer_id),
  ADD COLUMN IF NOT EXISTS requested_by TEXT,
  ADD COLUMN IF NOT EXISTS parent_snapshot_id TEXT REFERENCES period_snapshots(snapshot_id),
  ADD COLUMN IF NOT EXISTS adjustment_reason TEXT,
  ADD COLUMN IF NOT EXISTS rule_version_id TEXT REFERENCES rule_versions(rule_version_id),
  ADD COLUMN IF NOT EXISTS approval_id TEXT REFERENCES approvals(approval_id),
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE period_snapshots
  ADD CONSTRAINT chk_period_snapshots_type CHECK (snapshot_type IN ('QUARTERLY_KPI', 'CUSTOMER_BILLING', 'COMMERCIAL')),
  ADD CONSTRAINT chk_period_snapshots_status CHECK (status IN ('DRAFT', 'PENDING_LOCK', 'LOCKED', 'SUPERSEDED'));

ALTER TABLE snapshot_lines
  ADD COLUMN IF NOT EXISTS numeric_value NUMERIC NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS source_object_type TEXT DEFAULT 'CHECKPOINT',
  ADD COLUMN IF NOT EXISTS numerator NUMERIC,
  ADD COLUMN IF NOT EXISTS denominator NUMERIC,
  ADD COLUMN IF NOT EXISTS not_mature_count INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS achieved_count INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS not_achieved_count INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS unverified_count INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS hub_id TEXT REFERENCES hubs(hub_id),
  ADD COLUMN IF NOT EXISTS customer_id TEXT REFERENCES customers(customer_id),
  ADD COLUMN IF NOT EXISTS partner_id TEXT REFERENCES partners(partner_id),
  ADD COLUMN IF NOT EXISTS campaign_id TEXT REFERENCES campaigns(campaign_id),
  ADD COLUMN IF NOT EXISTS cohort_id TEXT REFERENCES cohorts(cohort_id),
  ADD COLUMN IF NOT EXISTS rule_version_id TEXT REFERENCES rule_versions(rule_version_id),
  ADD COLUMN IF NOT EXISTS currency TEXT DEFAULT 'VND',
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- audit_logs
ALTER TABLE audit_logs
  ADD COLUMN IF NOT EXISTS seq INTEGER,
  ADD COLUMN IF NOT EXISTS masked_diff JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS payload_hash TEXT,
  ADD COLUMN IF NOT EXISTS rule_version_id TEXT,
  ADD COLUMN IF NOT EXISTS scope_summary TEXT,
  ADD COLUMN IF NOT EXISTS request_id TEXT;

ALTER TABLE audit_logs
  ADD CONSTRAINT chk_audit_logs_actor_type CHECK (actor_type IN ('HUMAN', 'SERVICE', 'SYSTEM')),
  ADD CONSTRAINT chk_audit_logs_result CHECK (result IN ('ALLOW', 'DENY'));

-- data_requests
ALTER TABLE data_requests
  ADD COLUMN IF NOT EXISTS handled_by TEXT,
  ADD COLUMN IF NOT EXISTS evidence_id TEXT REFERENCES evidences(evidence_id),
  ADD COLUMN IF NOT EXISTS verification_status TEXT DEFAULT 'PENDING',
  ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE data_requests
  ADD CONSTRAINT chk_data_requests_type CHECK (request_type IN ('ACCESS', 'CORRECTION', 'RECTIFY', 'DELETE', 'ERASE', 'ERASURE', 'REVOKE_CONSENT', 'WITHDRAW_CONSENT')),
  ADD CONSTRAINT chk_data_requests_status CHECK (status IN ('NEW', 'OPEN', 'VERIFIED', 'IN_PROGRESS', 'PROCESSING', 'RESOLVED', 'COMPLETED', 'OVERDUE', 'REJECTED'));

-- data_export_requests
ALTER TABLE data_export_requests
  ADD COLUMN IF NOT EXISTS purpose TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS hub_scope TEXT[] DEFAULT ARRAY['ALL']::TEXT[],
  ADD COLUMN IF NOT EXISTS row_count INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS approval_id TEXT REFERENCES approvals(approval_id),
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE data_export_requests
  ADD CONSTRAINT chk_data_export_requests_status CHECK (status IN ('PENDING', 'PENDING_ACT12', 'APPROVED', 'REJECTED'));

-- workspace_documents
ALTER TABLE workspace_documents
  ADD COLUMN IF NOT EXISTS object_type TEXT NOT NULL DEFAULT 'EVIDENCE',
  ADD COLUMN IF NOT EXISTS source_system TEXT NOT NULL DEFAULT 'GOOGLE_WORKSPACE',
  ADD COLUMN IF NOT EXISTS external_document_id TEXT,
  ADD COLUMN IF NOT EXISTS classification TEXT NOT NULL DEFAULT 'INTERNAL',
  ADD COLUMN IF NOT EXISTS owner TEXT DEFAULT 'ops@nevanta.vn',
  ADD COLUMN IF NOT EXISTS doc_version TEXT DEFAULT '1.0',
  ADD COLUMN IF NOT EXISTS last_checked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE workspace_documents
  ADD CONSTRAINT chk_workspace_docs_sync_status CHECK (sync_status IN ('SYNCED', 'PERMISSION_LOST', 'PENDING_SYNC', 'REVOKED', 'MOVED', 'NOT_FOUND'));

-- exception_queue
ALTER TABLE exception_queue
  ADD COLUMN IF NOT EXISTS batch_id TEXT,
  ADD COLUMN IF NOT EXISTS inbox_id TEXT,
  ADD COLUMN IF NOT EXISTS owner_id TEXT,
  ADD COLUMN IF NOT EXISTS entity_type TEXT DEFAULT 'GENERAL',
  ADD COLUMN IF NOT EXISTS error_code TEXT,
  ADD COLUMN IF NOT EXISTS due_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS resolved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS resolved_by TEXT,
  ADD COLUMN IF NOT EXISTS resolution_note TEXT,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE exception_queue
  ADD CONSTRAINT chk_exception_queue_source CHECK (source IN ('K03_RECONCILIATION', 'WORKSPACE_SYNC', 'BATCH_IMPORT', 'VMS_DISPUTE', 'EVENT_CONFLICT')),
  ADD CONSTRAINT chk_exception_queue_severity CHECK (severity IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
  ADD CONSTRAINT chk_exception_queue_status CHECK (status IN ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'IGNORED'));

-- ----------------------------------------------------------------------------
-- 5. Remaining ERD Tables (All PKs & FKs = TEXT)
-- ----------------------------------------------------------------------------

-- Subsystem 1 & 2: CRM & Web VI-EN
CREATE TABLE IF NOT EXISTS jd_change_history (
  change_id      TEXT PRIMARY KEY,
  requisition_id TEXT NOT NULL REFERENCES requisitions(requisition_id) ON DELETE CASCADE,
  jd_version_id  TEXT NOT NULL REFERENCES jd_versions(jd_version_id) ON DELETE CASCADE,
  changed_by     TEXT NOT NULL,
  change_type    TEXT NOT NULL CHECK (change_type IN ('CREATE', 'UPDATE', 'CONFIRM', 'SUPERSEDE', 'EXPIRE')),
  old_value      JSONB DEFAULT '{}'::jsonb,
  new_value      JSONB DEFAULT '{}'::jsonb,
  reason         TEXT NOT NULL DEFAULT '',
  changed_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS publication_drafts (
  draft_id       TEXT PRIMARY KEY,
  jd_version_id  TEXT NOT NULL REFERENCES jd_versions(jd_version_id) ON DELETE CASCADE,
  created_by     TEXT NOT NULL,
  draft_status   TEXT NOT NULL DEFAULT 'DRAFT' CHECK (draft_status IN ('DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED')),
  allowed_fields TEXT[] NOT NULL DEFAULT ARRAY['title', 'salaryRange', 'shiftPattern', 'requirements', 'benefits', 'location'],
  payload        JSONB NOT NULL DEFAULT '{}'::jsonb,
  submitted_at   TIMESTAMPTZ,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS web_contents (
  content_id       TEXT PRIMARY KEY,
  draft_id         TEXT REFERENCES publication_drafts(draft_id),
  content_group_id TEXT NOT NULL,
  locale           TEXT NOT NULL CHECK (locale IN ('vi', 'en')),
  title            TEXT NOT NULL,
  body             TEXT NOT NULL DEFAULT '',
  status           TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'IN_REVIEW', 'APPROVED', 'PUBLISHED', 'SUPERSEDED', 'REVOKED', 'EXPIRED', 'PUBLISH_FAILED')),
  content_version  INTEGER NOT NULL DEFAULT 1,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS web_assets (
  asset_id         TEXT PRIMARY KEY,
  content_id       TEXT NOT NULL REFERENCES web_contents(content_id) ON DELETE CASCADE,
  asset_url        TEXT NOT NULL,
  asset_type       TEXT NOT NULL DEFAULT 'IMAGE' CHECK (asset_type IN ('IMAGE', 'BANNER', 'VIDEO', 'DOC')),
  usage_rights     TEXT NOT NULL DEFAULT 'NEVANTA_OWNED',
  rights_expire_at DATE,
  status           TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'EXPIRED', 'REVOKED')),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS publication_events (
  publication_event_id TEXT PRIMARY KEY,
  publication_id       TEXT NOT NULL REFERENCES web_publications(publication_id) ON DELETE CASCADE,
  actor_id             TEXT NOT NULL,
  event_type           TEXT NOT NULL CHECK (event_type IN ('DRAFT', 'SUBMIT_REVIEW', 'LEGAL_APPROVE', 'PUBLISH', 'REVOKE', 'REPLACE', 'EXPIRE', 'FAIL')),
  reason               TEXT NOT NULL DEFAULT '',
  occurred_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Subsystem 3: ATS & Consents
CREATE TABLE IF NOT EXISTS consents (
  consent_id     TEXT PRIMARY KEY,
  person_id      TEXT REFERENCES persons(person_id),
  consent_type   TEXT NOT NULL DEFAULT 'RECRUITMENT_PROCESSING',
  notice_version TEXT NOT NULL DEFAULT 'I18-v1.0',
  purpose        TEXT NOT NULL DEFAULT 'RECRUITMENT',
  consent_status TEXT NOT NULL DEFAULT 'GRANTED' CHECK (consent_status IN ('GRANTED', 'WITHDRAWN')),
  granted_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  withdrawn_at   TIMESTAMPTZ,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS person_external_ids (
  external_id    TEXT PRIMARY KEY,
  person_id      TEXT NOT NULL REFERENCES persons(person_id) ON DELETE CASCADE,
  provider       TEXT NOT NULL,
  external_value TEXT NOT NULL,
  verified_at    TIMESTAMPTZ,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (provider, external_value)
);

CREATE TABLE IF NOT EXISTS person_merge_history (
  merge_id                TEXT PRIMARY KEY,
  target_person_id        TEXT NOT NULL REFERENCES persons(person_id),
  old_person_id           TEXT NOT NULL REFERENCES persons(person_id),
  approval_id             TEXT REFERENCES approvals(approval_id),
  merge_reason            TEXT NOT NULL DEFAULT '',
  is_reverted             BOOLEAN NOT NULL DEFAULT FALSE,
  reverted_by_approval_id TEXT REFERENCES approvals(approval_id),
  merged_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reverted_at             TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS person_merge_items (
  merge_item_id TEXT PRIMARY KEY,
  merge_id      TEXT NOT NULL REFERENCES person_merge_history(merge_id) ON DELETE CASCADE,
  entity_type   TEXT NOT NULL,
  entity_id     TEXT NOT NULL,
  moved_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS application_screenings (
  screening_id     TEXT PRIMARY KEY,
  application_id   TEXT NOT NULL REFERENCES applications(application_id) ON DELETE CASCADE,
  screened_by      TEXT NOT NULL,
  screening_result TEXT NOT NULL CHECK (screening_result IN ('PASS', 'FAIL', 'HOLD')),
  notes            TEXT NOT NULL DEFAULT '',
  screened_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS application_status_history (
  status_history_id TEXT PRIMARY KEY,
  application_id    TEXT NOT NULL REFERENCES applications(application_id) ON DELETE CASCADE,
  jd_version_id     TEXT NOT NULL REFERENCES jd_versions(jd_version_id),
  old_status        TEXT NOT NULL,
  new_status        TEXT NOT NULL,
  changed_by        TEXT NOT NULL,
  reason            TEXT NOT NULL DEFAULT '',
  effective_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS application_jd_migrations (
  migration_id       TEXT PRIMARY KEY,
  application_id     TEXT NOT NULL REFERENCES applications(application_id) ON DELETE CASCADE,
  from_jd_version_id TEXT NOT NULL REFERENCES jd_versions(jd_version_id),
  to_jd_version_id   TEXT NOT NULL REFERENCES jd_versions(jd_version_id),
  decided_by         TEXT NOT NULL,
  approval_id        TEXT REFERENCES approvals(approval_id),
  reason             TEXT NOT NULL DEFAULT '',
  migrated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS interview_appointments (
  appointment_id      TEXT PRIMARY KEY,
  application_id      TEXT NOT NULL REFERENCES applications(application_id) ON DELETE CASCADE,
  jd_version_id       TEXT NOT NULL REFERENCES jd_versions(jd_version_id),
  rescheduled_from_id TEXT REFERENCES interview_appointments(appointment_id),
  appointment_no      INTEGER NOT NULL DEFAULT 1,
  scheduled_at        TIMESTAMPTZ NOT NULL,
  location            TEXT NOT NULL DEFAULT 'Nhà máy / Hub',
  appointment_status  TEXT NOT NULL DEFAULT 'SCHEDULED' CHECK (appointment_status IN ('SCHEDULED', 'RESCHEDULED', 'COMPLETED', 'CANCELLED')),
  attendance_status   TEXT NOT NULL DEFAULT 'PENDING' CHECK (attendance_status IN ('PENDING', 'ATTENDED', 'NO_SHOW')),
  attended_at         TIMESTAMPTZ,
  created_by          TEXT NOT NULL,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS interview_results (
  interview_result_id TEXT PRIMARY KEY,
  appointment_id      TEXT NOT NULL REFERENCES interview_appointments(appointment_id) ON DELETE CASCADE,
  result              TEXT NOT NULL CHECK (result IN ('PASS', 'FAIL', 'PENDING')),
  feedback            TEXT NOT NULL DEFAULT '',
  assessed_by         TEXT NOT NULL,
  assessed_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS offers (
  offer_id       TEXT PRIMARY KEY,
  application_id TEXT NOT NULL REFERENCES applications(application_id) ON DELETE CASCADE,
  offer_version  INTEGER NOT NULL DEFAULT 1,
  offered_salary BIGINT NOT NULL DEFAULT 0,
  offer_status   TEXT NOT NULL DEFAULT 'ISSUED' CHECK (offer_status IN ('DRAFT', 'ISSUED', 'ACCEPTED', 'REJECTED', 'EXPIRED', 'WITHDRAWN')),
  issued_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at     TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '7 days'),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS offer_responses (
  response_id      TEXT PRIMARY KEY,
  offer_id         TEXT NOT NULL REFERENCES offers(offer_id) ON DELETE CASCADE,
  response         TEXT NOT NULL CHECK (response IN ('ACCEPTED', 'REJECTED', 'WITHDRAWN')),
  rejection_reason TEXT,
  responded_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Subsystem 4: VMS Partners
CREATE TABLE IF NOT EXISTS partner_terms (
  partner_term_id TEXT PRIMARY KEY,
  partner_id      TEXT NOT NULL REFERENCES partners(partner_id) ON DELETE CASCADE,
  approval_id     TEXT REFERENCES approvals(approval_id),
  version_no      INTEGER NOT NULL DEFAULT 1,
  fee_rate        BIGINT NOT NULL CHECK (fee_rate >= 0),
  payment_terms   TEXT NOT NULL DEFAULT 'D1_CONFIRMED',
  effective_from  TIMESTAMPTZ NOT NULL,
  effective_to    TIMESTAMPTZ,
  status          TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('DRAFT', 'ACTIVE', 'SUPERSEDED', 'CANCELLED', 'EXPIRED')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (effective_to IS NULL OR effective_to > effective_from)
);

CREATE TABLE IF NOT EXISTS partner_capabilities (
  capability_id    TEXT PRIMARY KEY,
  partner_id       TEXT NOT NULL REFERENCES partners(partner_id) ON DELETE CASCADE,
  evidence_id      TEXT REFERENCES evidences(evidence_id),
  industry         TEXT NOT NULL,
  occupation_group TEXT NOT NULL,
  capacity         INTEGER NOT NULL DEFAULT 10,
  quality_score    NUMERIC(3,1) NOT NULL DEFAULT 4.0,
  status           TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE')),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS source_attributions (
  attribution_id     TEXT PRIMARY KEY,
  referral_id        TEXT NOT NULL REFERENCES referrals(referral_id) ON DELETE CASCADE,
  person_id          TEXT NOT NULL REFERENCES persons(person_id),
  partner_id         TEXT NOT NULL REFERENCES partners(partner_id),
  attribution_status TEXT NOT NULL DEFAULT 'CLAIMED' CHECK (attribution_status IN ('CLAIMED', 'DISPUTED', 'CONFIRMED', 'REJECTED')),
  effective_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS dispute_claims (
  claim_id       TEXT PRIMARY KEY,
  dispute_id     TEXT NOT NULL REFERENCES source_disputes(dispute_id) ON DELETE CASCADE,
  attribution_id TEXT REFERENCES source_attributions(attribution_id),
  referral_id    TEXT REFERENCES referrals(referral_id),
  partner_id     TEXT NOT NULL REFERENCES partners(partner_id),
  evidence_id    TEXT REFERENCES evidences(evidence_id),
  claim_status   TEXT NOT NULL DEFAULT 'SUBMITTED' CHECK (claim_status IN ('SUBMITTED', 'ACCEPTED', 'REJECTED')),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS attribution_decisions (
  decision_id            TEXT PRIMARY KEY,
  dispute_id             TEXT NOT NULL REFERENCES source_disputes(dispute_id) ON DELETE CASCADE,
  winning_attribution_id TEXT REFERENCES source_attributions(attribution_id),
  winner_partner_id      TEXT REFERENCES partners(partner_id),
  rule_version_id        TEXT REFERENCES rule_versions(rule_version_id),
  approval_id            TEXT REFERENCES approvals(approval_id),
  decided_by             TEXT NOT NULL,
  decision_version       INTEGER NOT NULL DEFAULT 1,
  decision               TEXT NOT NULL CHECK (decision IN ('ASSIGNED_PARTNER', 'NO_PARTNER', 'SPLIT_PROHIBITED')),
  reason                 TEXT NOT NULL DEFAULT '',
  evidence_id            TEXT REFERENCES evidences(evidence_id),
  decided_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Subsystem 5: Passport, Job Value, Job Fit & Quality
CREATE TABLE IF NOT EXISTS passport_skills (
  passport_skill_id   TEXT PRIMARY KEY,
  passport_id         TEXT NOT NULL REFERENCES worker_passports(passport_id) ON DELETE CASCADE,
  skill_id            TEXT REFERENCES skills_catalog(skill_id),
  skill_code          TEXT NOT NULL,
  skill_name          TEXT NOT NULL,
  evidence_id         TEXT REFERENCES evidences(evidence_id),
  verified_by         TEXT,
  proficiency_level   TEXT NOT NULL DEFAULT 'BASIC' CHECK (proficiency_level IN ('BASIC', 'INTERMEDIATE', 'ADVANCED')),
  verification_status TEXT NOT NULL DEFAULT 'SELF_DECLARED' CHECK (verification_status IN ('SELF_DECLARED', 'UNVERIFIED', 'PENDING', 'VERIFIED', 'EXPIRED', 'REJECTED')),
  verified_at         TIMESTAMPTZ,
  expires_at          DATE,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS job_value_scores (
  job_value_id         TEXT PRIMARY KEY,
  job_id               TEXT NOT NULL REFERENCES job_catalog(job_id),
  rubric_id            TEXT NOT NULL REFERENCES job_rubrics(rubric_id),
  rule_version_id      TEXT REFERENCES rule_versions(rule_version_id),
  version_no           INTEGER NOT NULL DEFAULT 1,
  skill_score          INTEGER NOT NULL DEFAULT 0,
  effort_score         INTEGER NOT NULL DEFAULT 0,
  responsibility_score INTEGER NOT NULL DEFAULT 0,
  condition_score      INTEGER NOT NULL DEFAULT 0,
  total_score          NUMERIC NOT NULL DEFAULT 0,
  weighting_rules      JSONB NOT NULL DEFAULT '{}'::jsonb,
  approval_id          TEXT REFERENCES approvals(approval_id),
  effective_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS job_fit_rule_sets (
  rule_set_id     TEXT PRIMARY KEY,
  jd_version_id   TEXT NOT NULL REFERENCES jd_versions(jd_version_id),
  rule_version_id TEXT REFERENCES rule_versions(rule_version_id),
  approval_id     TEXT REFERENCES approvals(approval_id),
  version_no      INTEGER NOT NULL DEFAULT 1,
  matching_rules  JSONB NOT NULL DEFAULT '{}'::jsonb,
  exclusion_rules JSONB NOT NULL DEFAULT '{}'::jsonb,
  status          TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'SANDBOX_TESTED', 'PENDING_APPROVAL', 'ACTIVE', 'SUPERSEDED', 'EXPIRED')),
  effective_from  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  effective_to    TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (effective_to IS NULL OR effective_to > effective_from)
);

CREATE TABLE IF NOT EXISTS job_fit_result_items (
  fit_item_id      TEXT PRIMARY KEY,
  fit_id           TEXT NOT NULL REFERENCES job_fit_results(fit_id) ON DELETE CASCADE,
  evidence_id      TEXT REFERENCES evidences(evidence_id),
  criterion_type   TEXT NOT NULL CHECK (criterion_type IN ('MANDATORY', 'PREFERRED', 'MISSING_EVIDENCE')),
  criterion_code   TEXT NOT NULL,
  criterion_label  TEXT NOT NULL,
  is_met           BOOLEAN NOT NULL DEFAULT FALSE,
  missing_evidence BOOLEAN NOT NULL DEFAULT FALSE,
  score_delta      NUMERIC NOT NULL DEFAULT 0,
  explanation      TEXT NOT NULL DEFAULT '',
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS job_fit_reviews (
  review_id      TEXT PRIMARY KEY,
  fit_id         TEXT NOT NULL REFERENCES job_fit_results(fit_id) ON DELETE CASCADE,
  reviewer_id    TEXT NOT NULL,
  review_result  TEXT NOT NULL CHECK (review_result IN ('FIT', 'CONDITIONAL', 'NOT_FIT', 'CONFIRMED', 'OVERRIDDEN', 'RECALCULATED')),
  review_reason  TEXT NOT NULL,
  review_version INTEGER NOT NULL DEFAULT 1,
  reviewed_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS quality_rule_sets (
  quality_rule_id  TEXT PRIMARY KEY,
  job_id           TEXT NOT NULL REFERENCES job_catalog(job_id),
  rule_version_id  TEXT REFERENCES rule_versions(rule_version_id),
  approval_id      TEXT REFERENCES approvals(approval_id),
  version_no       INTEGER NOT NULL DEFAULT 1,
  quality_criteria JSONB NOT NULL DEFAULT '{}'::jsonb,
  status           TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'SANDBOX_TESTED', 'PENDING_APPROVAL', 'ACTIVE', 'SUPERSEDED', 'EXPIRED')),
  effective_from   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  effective_to     TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (effective_to IS NULL OR effective_to > effective_from)
);

CREATE TABLE IF NOT EXISTS quality_results (
  quality_result_id     TEXT PRIMARY KEY,
  application_id        TEXT NOT NULL REFERENCES applications(application_id) ON DELETE CASCADE,
  person_id             TEXT REFERENCES persons(person_id),
  quality_rule_id       TEXT REFERENCES quality_rule_sets(quality_rule_id),
  rule_version_id       TEXT REFERENCES rule_versions(rule_version_id),
  rule_set_version      TEXT NOT NULL DEFAULT 'QUAL-v1.0',
  document_completeness NUMERIC NOT NULL DEFAULT 100,
  sla_compliance        NUMERIC NOT NULL DEFAULT 100,
  overall_grade         TEXT NOT NULL DEFAULT 'A' CHECK (overall_grade IN ('A', 'B', 'C')),
  assessed_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS evidence_links (
  evidence_link_id TEXT PRIMARY KEY,
  evidence_id      TEXT NOT NULL REFERENCES evidences(evidence_id) ON DELETE CASCADE,
  object_type      TEXT NOT NULL,
  object_id        TEXT NOT NULL,
  role             TEXT NOT NULL DEFAULT 'SUPPORTING',
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Subsystem 6: Employment Dx & Support
CREATE TABLE IF NOT EXISTS placement_transitions (
  transition_id     TEXT PRIMARY KEY,
  old_placement_id  TEXT NOT NULL REFERENCES placements(placement_id),
  new_placement_id  TEXT NOT NULL REFERENCES placements(placement_id),
  transition_reason TEXT NOT NULL DEFAULT '',
  approval_id       TEXT REFERENCES approvals(approval_id),
  transitioned_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS employment_events (
  event_id      TEXT PRIMARY KEY,
  placement_id  TEXT NOT NULL REFERENCES placements(placement_id) ON DELETE CASCADE,
  checkpoint_id TEXT REFERENCES checkpoints(checkpoint_id),
  evidence_id   TEXT REFERENCES evidences(evidence_id),
  event_type    TEXT NOT NULL CHECK (event_type IN ('CONFIRMED_LEAVE', 'RESIGNED', 'TERMINATED', 'EXTERNAL_EMPLOYMENT', 'INTERNAL_TRANSFER')),
  event_status  TEXT NOT NULL DEFAULT 'CONFIRMED' CHECK (event_status IN ('PENDING', 'CONFIRMED', 'CANCELLED')),
  effective_at  DATE NOT NULL,
  received_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  recorded_by   TEXT NOT NULL,
  note          TEXT DEFAULT '',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS checkpoint_conclusions (
  conclusion_id      TEXT PRIMARY KEY,
  checkpoint_id      TEXT NOT NULL REFERENCES checkpoints(checkpoint_id) ON DELETE CASCADE,
  rule_version_id    TEXT REFERENCES rule_versions(rule_version_id),
  entered_by         TEXT NOT NULL,
  approval_id        TEXT REFERENCES approvals(approval_id),
  conclusion_version INTEGER NOT NULL DEFAULT 1,
  metric_code        TEXT NOT NULL CHECK (metric_code IN ('K03A', 'K03B')),
  conclusion_code    TEXT NOT NULL CHECK (conclusion_code IN ('NOT_MATURE', 'PENDING_VERIFICATION', 'DISCREPANCY', 'ACHIEVED', 'NOT_ACHIEVED', 'NOT_APPLICABLE')),
  conclusion_status  TEXT NOT NULL DEFAULT 'AUTO_CONFIRMED' CHECK (conclusion_status IN ('AUTO_CONFIRMED', 'PENDING_APPROVAL', 'APPROVED', 'SUPERSEDED')),
  conclusion_reason  TEXT NOT NULL DEFAULT '',
  concluded_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tasks (
  task_id       TEXT PRIMARY KEY,
  hub_id        TEXT NOT NULL REFERENCES hubs(hub_id),
  placement_id  TEXT REFERENCES placements(placement_id),
  checkpoint_id TEXT REFERENCES checkpoints(checkpoint_id),
  assigned_to   TEXT,
  task_type     TEXT NOT NULL DEFAULT 'CHECKPOINT_FOLLOWUP',
  task_status   TEXT NOT NULL DEFAULT 'OPEN' CHECK (task_status IN ('OPEN', 'IN_PROGRESS', 'DONE', 'OVERDUE')),
  due_at        TIMESTAMPTZ NOT NULL,
  completed_at  TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS case_events (
  case_event_id TEXT PRIMARY KEY,
  case_id       TEXT NOT NULL REFERENCES support_cases(case_id) ON DELETE CASCADE,
  actor_id      TEXT NOT NULL,
  event_type    TEXT NOT NULL CHECK (event_type IN ('OPEN', 'ASSIGN', 'COMMENT', 'CLOSE', 'REOPEN', 'COST_REQUEST', 'COST_APPROVED')),
  old_status    TEXT,
  new_status    TEXT,
  event_note    TEXT NOT NULL DEFAULT '',
  occurred_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Subsystem 7: Commercial & Snapshots
CREATE TABLE IF NOT EXISTS contract_appendices (
  appendix_id       TEXT PRIMARY KEY,
  customer_id       TEXT NOT NULL REFERENCES customers(customer_id),
  policy_version_id TEXT REFERENCES contract_policies(policy_id),
  code              TEXT NOT NULL UNIQUE,
  service_line      TEXT NOT NULL,
  fee_model         TEXT NOT NULL DEFAULT 'ADDITIVE',
  start_fee         BIGINT NOT NULL DEFAULT 2000000,
  bonus_d30_fee     BIGINT NOT NULL DEFAULT 0,
  warranty_days     INTEGER NOT NULL DEFAULT 15,
  effective_from    DATE NOT NULL,
  effective_to      DATE NOT NULL,
  status            TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('DRAFT', 'ACTIVE', 'SUPERSEDED', 'EXPIRED')),
  approved_by       TEXT,
  approval_id       TEXT REFERENCES approvals(approval_id),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (effective_to >= effective_from)
);

CREATE TABLE IF NOT EXISTS fee_rules (
  fee_rule_id       TEXT PRIMARY KEY,
  appendix_id       TEXT NOT NULL REFERENCES contract_appendices(appendix_id) ON DELETE CASCADE,
  rule_version_id   TEXT REFERENCES rule_versions(rule_version_id),
  approval_id       TEXT REFERENCES approvals(approval_id),
  fee_type          TEXT NOT NULL,
  trigger_milestone TEXT NOT NULL CHECK (trigger_milestone IN ('START', 'D1', 'D30', 'D60', 'D90')),
  eligible_metric   TEXT NOT NULL CHECK (eligible_metric IN ('START', 'K03A')),
  fee_value         BIGINT NOT NULL CHECK (fee_value >= 0),
  calculation_basis TEXT NOT NULL DEFAULT 'FIXED_AMOUNT',
  stacking_mode     TEXT NOT NULL DEFAULT 'ADDITIVE' CHECK (stacking_mode IN ('ADDITIVE', 'REPLACE')),
  warranty_days     INTEGER NOT NULL DEFAULT 15,
  refund_rule       JSONB NOT NULL DEFAULT '{"type":"FULL_WITHIN_WARRANTY"}'::jsonb,
  rehire_rule       TEXT NOT NULL DEFAULT 'ELIGIBLE_AFTER_90D',
  transfer_rule     TEXT NOT NULL DEFAULT 'KEEP_K03A_SAME_CUSTOMER',
  payment_cycle     TEXT NOT NULL DEFAULT 'MONTHLY',
  rule_version      INTEGER NOT NULL DEFAULT 1,
  status            TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('DRAFT', 'ACTIVE', 'SUPERSEDED', 'EXPIRED')),
  effective_from    TIMESTAMPTZ NOT NULL,
  effective_to      TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (effective_to IS NULL OR effective_to > effective_from)
);

CREATE TABLE IF NOT EXISTS charge_documents (
  document_id     TEXT PRIMARY KEY,
  charge_id       TEXT NOT NULL REFERENCES charges(charge_id) ON DELETE CASCADE,
  document_type   TEXT NOT NULL CHECK (document_type IN ('INVOICE', 'PAYMENT_ORDER', 'ACCEPTANCE_MINUTES')),
  document_number TEXT NOT NULL,
  document_amount BIGINT NOT NULL DEFAULT 0,
  document_status TEXT NOT NULL DEFAULT 'ISSUED' CHECK (document_status IN ('DRAFT', 'ISSUED', 'VERIFIED', 'CANCELLED')),
  issued_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  received_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS charge_adjustments (
  adjustment_id     TEXT PRIMARY KEY,
  charge_id         TEXT NOT NULL REFERENCES charges(charge_id) ON DELETE CASCADE,
  approval_id       TEXT REFERENCES approvals(approval_id),
  adjustment_type   TEXT NOT NULL CHECK (adjustment_type IN ('WARRANTY_REFUND', 'POST_INVOICE_CORRECTION', 'REPLACE_OFFSET', 'REFUND', 'CREDIT_NOTE', 'CORRECTION', 'OFFSET')),
  adjustment_amount BIGINT NOT NULL,
  reason            TEXT NOT NULL DEFAULT '',
  status            TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  adjusted_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cost_allocation_rules (
  cost_rule_id       TEXT PRIMARY KEY,
  customer_id        TEXT REFERENCES customers(customer_id),
  hub_id             TEXT REFERENCES hubs(hub_id),
  rule_version_id    TEXT REFERENCES rule_versions(rule_version_id),
  approval_id        TEXT REFERENCES approvals(approval_id),
  allocation_method  TEXT NOT NULL DEFAULT 'EQUAL_PER_DENOMINATOR',
  allocation_formula JSONB NOT NULL DEFAULT '{"denominators":["START","RETENTION"]}'::jsonb,
  rule_version       INTEGER NOT NULL DEFAULT 1,
  status             TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('DRAFT', 'ACTIVE', 'SUPERSEDED', 'EXPIRED')),
  effective_from     TIMESTAMPTZ NOT NULL,
  effective_to       TIMESTAMPTZ,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (effective_to IS NULL OR effective_to > effective_from)
);

CREATE TABLE IF NOT EXISTS cost_allocations (
  cost_allocation_id TEXT PRIMARY KEY,
  cost_id            TEXT NOT NULL REFERENCES cost_records(cost_id) ON DELETE CASCADE,
  cost_rule_id       TEXT NOT NULL REFERENCES cost_allocation_rules(cost_rule_id),
  rule_version_id    TEXT REFERENCES rule_versions(rule_version_id),
  customer_id        TEXT REFERENCES customers(customer_id),
  hub_id             TEXT REFERENCES hubs(hub_id),
  campaign_id        TEXT REFERENCES campaigns(campaign_id),
  placement_id       TEXT REFERENCES placements(placement_id),
  allocated_amount   NUMERIC NOT NULL DEFAULT 0,
  denominator_type   TEXT NOT NULL CHECK (denominator_type IN ('START', 'RETENTION')),
  denominator_value  NUMERIC NOT NULL DEFAULT 1,
  period_code        TEXT NOT NULL,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS snapshot_adjustments (
  snapshot_adjustment_id TEXT PRIMARY KEY,
  snapshot_id            TEXT NOT NULL REFERENCES period_snapshots(snapshot_id) ON DELETE CASCADE,
  snapshot_line_id       TEXT REFERENCES snapshot_lines(line_id),
  approval_id            TEXT REFERENCES approvals(approval_id),
  adjustment_amount      NUMERIC NOT NULL DEFAULT 0,
  adjustment_reason      TEXT NOT NULL,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Subsystem 8: Integrations, Retention & Notifications
CREATE TABLE IF NOT EXISTS integration_batches (
  batch_id         TEXT PRIMARY KEY,
  integration_code TEXT NOT NULL CHECK (integration_code IN ('INT-01', 'INT-02', 'INT-03', 'MIGRATION')),
  batch_type       TEXT NOT NULL DEFAULT 'IMPORT',
  batch_status     TEXT NOT NULL DEFAULT 'RECEIVED' CHECK (batch_status IN ('RECEIVED', 'PROCESSING', 'COMPLETED', 'PARTIAL_FAILED', 'FAILED', 'ROLLED_BACK')),
  total_records    INTEGER NOT NULL DEFAULT 0,
  success_records  INTEGER NOT NULL DEFAULT 0,
  failed_records   INTEGER NOT NULL DEFAULT 0,
  started_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at     TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS integration_batch_lines (
  batch_line_id  TEXT PRIMARY KEY,
  batch_id       TEXT NOT NULL REFERENCES integration_batches(batch_id) ON DELETE CASCADE,
  line_no        INTEGER NOT NULL,
  source_row_key TEXT NOT NULL,
  line_status    TEXT NOT NULL CHECK (line_status IN ('SUCCESS', 'FAILED', 'SKIPPED_DUPLICATE')),
  error_code     TEXT,
  error_message  TEXT,
  entity_type    TEXT,
  entity_id      TEXT,
  payload        JSONB DEFAULT '{}'::jsonb,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (batch_id, source_row_key)
);

CREATE TABLE IF NOT EXISTS event_inbox (
  inbox_id          TEXT PRIMARY KEY,
  event_id          TEXT NOT NULL,
  event_type        TEXT NOT NULL,
  schema_version    INTEGER NOT NULL DEFAULT 1,
  source_system     TEXT NOT NULL,
  payload           JSONB NOT NULL DEFAULT '{}'::jsonb,
  payload_hash      TEXT NOT NULL,
  retry_count       INTEGER NOT NULL DEFAULT 0,
  effective_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  received_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  processing_status TEXT NOT NULL DEFAULT 'RECEIVED' CHECK (processing_status IN ('RECEIVED', 'PROCESSED', 'CONFLICT', 'FAILED')),
  CONSTRAINT uq_event_inbox_source_event UNIQUE (source_system, event_id)
);

CREATE TABLE IF NOT EXISTS event_outbox (
  outbox_id      TEXT PRIMARY KEY,
  event_id       TEXT NOT NULL UNIQUE,
  target_system  TEXT NOT NULL,
  event_type     TEXT NOT NULL,
  schema_version INTEGER NOT NULL DEFAULT 1,
  payload        JSONB NOT NULL DEFAULT '{}'::jsonb,
  payload_hash   TEXT NOT NULL,
  publish_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (publish_status IN ('PENDING', 'PUBLISHED', 'FAILED')),
  retry_count    INTEGER NOT NULL DEFAULT 0,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  published_at   TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS retention_policies (
  retention_policy_id TEXT PRIMARY KEY,
  rule_version_id     TEXT REFERENCES rule_versions(rule_version_id),
  data_category       TEXT NOT NULL,
  target_table        TEXT NOT NULL,
  target_scope        TEXT NOT NULL DEFAULT 'ALL',
  retention_days      INTEGER NOT NULL CHECK (retention_days > 0),
  disposal_method     TEXT NOT NULL CHECK (disposal_method IN ('DELETE', 'ANONYMIZE', 'ARCHIVE')),
  policy_status       TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (policy_status IN ('ACTIVE', 'INACTIVE')),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notifications (
  notification_id TEXT PRIMARY KEY,
  recipient_id    TEXT NOT NULL,
  recipient_role  TEXT,
  category        TEXT NOT NULL DEFAULT 'SLA_REMINDER',
  object_type     TEXT NOT NULL,
  object_id       TEXT NOT NULL,
  title           TEXT NOT NULL,
  body            TEXT NOT NULL,
  is_escalation   BOOLEAN NOT NULL DEFAULT FALSE,
  is_read         BOOLEAN NOT NULL DEFAULT FALSE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 6. Whitelist View for Job Fit (HC-04)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW v_job_fit_eligible_evidences AS
SELECT
  evidence_id,
  person_id,
  object_ref_id,
  category,
  title,
  allowed_use,
  classification,
  verification_status,
  verified_by,
  verified_at,
  valid_from,
  valid_to,
  drive_url,
  workspace_document_id,
  uploaded_by,
  created_at
FROM evidences
WHERE allowed_use = 'JOB_FIT_ELIGIBLE'
  AND verification_status = 'VERIFIED'
  AND (valid_to IS NULL OR valid_to >= CURRENT_DATE);

-- ----------------------------------------------------------------------------
-- 7. Exclusion Constraints (8 Tables — Non-Overlapping [effective_from, effective_to))
-- ----------------------------------------------------------------------------
ALTER TABLE partner_terms DROP CONSTRAINT IF EXISTS excl_partner_terms_no_overlap;
ALTER TABLE partner_terms
  ADD CONSTRAINT excl_partner_terms_no_overlap
  EXCLUDE USING gist (
    partner_id WITH =,
    tstzrange(effective_from, COALESCE(effective_to, 'infinity'::timestamptz), '[)') WITH &&
  )
  WHERE (status NOT IN ('SUPERSEDED', 'CANCELLED', 'EXPIRED'));

ALTER TABLE fee_rules DROP CONSTRAINT IF EXISTS excl_fee_rules_no_overlap;
ALTER TABLE fee_rules
  ADD CONSTRAINT excl_fee_rules_no_overlap
  EXCLUDE USING gist (
    appendix_id WITH =,
    fee_type WITH =,
    trigger_milestone WITH =,
    tstzrange(effective_from, COALESCE(effective_to, 'infinity'::timestamptz), '[)') WITH &&
  )
  WHERE (status NOT IN ('SUPERSEDED', 'EXPIRED'));

ALTER TABLE job_rubrics DROP CONSTRAINT IF EXISTS excl_job_rubrics_no_overlap;
ALTER TABLE job_rubrics
  ADD CONSTRAINT excl_job_rubrics_no_overlap
  EXCLUDE USING gist (
    COALESCE(occupation_group, job_catalog_code, rubric_id) WITH =,
    daterange(effective_from, COALESCE(effective_to, 'infinity'::date), '[)') WITH &&
  )
  WHERE (status NOT IN ('DRAFT', 'SANDBOX_TESTED', 'SUPERSEDED', 'EXPIRED'));

ALTER TABLE job_fit_rule_sets DROP CONSTRAINT IF EXISTS excl_job_fit_rule_sets_no_overlap;
ALTER TABLE job_fit_rule_sets
  ADD CONSTRAINT excl_job_fit_rule_sets_no_overlap
  EXCLUDE USING gist (
    jd_version_id WITH =,
    tstzrange(effective_from, COALESCE(effective_to, 'infinity'::timestamptz), '[)') WITH &&
  )
  WHERE (status NOT IN ('DRAFT', 'SANDBOX_TESTED', 'SUPERSEDED', 'EXPIRED'));

ALTER TABLE quality_rule_sets DROP CONSTRAINT IF EXISTS excl_quality_rule_sets_no_overlap;
ALTER TABLE quality_rule_sets
  ADD CONSTRAINT excl_quality_rule_sets_no_overlap
  EXCLUDE USING gist (
    job_id WITH =,
    tstzrange(effective_from, COALESCE(effective_to, 'infinity'::timestamptz), '[)') WITH &&
  )
  WHERE (status NOT IN ('DRAFT', 'SANDBOX_TESTED', 'SUPERSEDED', 'EXPIRED'));

ALTER TABLE cost_allocation_rules DROP CONSTRAINT IF EXISTS excl_cost_allocation_rules_no_overlap;
ALTER TABLE cost_allocation_rules
  ADD CONSTRAINT excl_cost_allocation_rules_no_overlap
  EXCLUDE USING gist (
    COALESCE(customer_id, 'ALL') WITH =,
    COALESCE(hub_id, 'ALL') WITH =,
    tstzrange(effective_from, COALESCE(effective_to, 'infinity'::timestamptz), '[)') WITH &&
  )
  WHERE (status NOT IN ('DRAFT', 'SUPERSEDED', 'EXPIRED'));

ALTER TABLE contract_policies DROP CONSTRAINT IF EXISTS excl_contract_policies_no_overlap;
ALTER TABLE contract_policies
  ADD CONSTRAINT excl_contract_policies_no_overlap
  EXCLUDE USING gist (
    customer_id WITH =,
    policy_type WITH =,
    daterange(effective_from, COALESCE(effective_to, 'infinity'::date), '[)') WITH &&
  )
  WHERE (status NOT IN ('DRAFT', 'SUPERSEDED', 'EXPIRED'));

ALTER TABLE contract_appendices DROP CONSTRAINT IF EXISTS excl_contract_appendices_no_overlap;
ALTER TABLE contract_appendices
  ADD CONSTRAINT excl_contract_appendices_no_overlap
  EXCLUDE USING gist (
    customer_id WITH =,
    service_line WITH =,
    daterange(effective_from, COALESCE(effective_to, 'infinity'::date), '[)') WITH &&
  )
  WHERE (status NOT IN ('DRAFT', 'SUPERSEDED', 'EXPIRED'));

-- ----------------------------------------------------------------------------
-- 8. Core Integrity Triggers
-- ----------------------------------------------------------------------------

-- 8.1 Maker-Checker on approval_steps (docs/erd/08 Nhóm 3)
CREATE OR REPLACE FUNCTION fn_enforce_maker_checker()
RETURNS TRIGGER AS $$
DECLARE
  v_requested_by TEXT;
  v_object_type  TEXT;
  v_object_id    TEXT;
  v_maker_id     TEXT;
BEGIN
  SELECT requested_by, object_type, object_id
    INTO v_requested_by, v_object_type, v_object_id
    FROM approvals
   WHERE approval_id = NEW.approval_id;

  IF v_requested_by IS NOT NULL AND NEW.approver_id = v_requested_by THEN
    RAISE EXCEPTION 'Maker-Checker violation: approver_id (%) cannot equal requested_by (%)', NEW.approver_id, v_requested_by;
  END IF;

  IF v_object_type = 'D1_PROPOSAL' THEN
    SELECT recorded_by INTO v_maker_id FROM d1_proposals WHERE proposal_id = v_object_id;
  ELSIF v_object_type = 'CHECKPOINT_CONCLUSION' THEN
    SELECT entered_by INTO v_maker_id FROM checkpoint_conclusions WHERE conclusion_id = v_object_id;
  ELSIF v_object_type = 'JD_VERSION' THEN
    SELECT created_by INTO v_maker_id FROM jd_versions WHERE jd_version_id = v_object_id;
  ELSIF v_object_type = 'PERIOD_SNAPSHOT' THEN
    SELECT requested_by INTO v_maker_id FROM period_snapshots WHERE snapshot_id = v_object_id;
  END IF;

  IF v_maker_id IS NOT NULL AND NEW.approver_id = v_maker_id THEN
    RAISE EXCEPTION 'Maker-Checker violation: approver_id (%) cannot equal source maker (%)', NEW.approver_id, v_maker_id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_approval_steps_maker_checker ON approval_steps;
CREATE TRIGGER trg_approval_steps_maker_checker
  BEFORE INSERT OR UPDATE ON approval_steps
  FOR EACH ROW EXECUTE FUNCTION fn_enforce_maker_checker();

-- 8.2 Immutable LOCKED Period Snapshots & Snapshot Lines (A04-5 / TC-U09-02)
CREATE OR REPLACE FUNCTION fn_prevent_locked_snapshot_mutation()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.status = 'LOCKED' THEN
    RAISE EXCEPTION 'period_snapshots (%) is LOCKED and immutable; create a new snapshot with parent_snapshot_id instead', OLD.snapshot_id;
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_period_snapshots_locked_immutable ON period_snapshots;
CREATE TRIGGER trg_period_snapshots_locked_immutable
  BEFORE UPDATE OR DELETE ON period_snapshots
  FOR EACH ROW EXECUTE FUNCTION fn_prevent_locked_snapshot_mutation();

CREATE OR REPLACE FUNCTION fn_prevent_locked_snapshot_lines_mutation()
RETURNS TRIGGER AS $$
DECLARE
  v_status TEXT;
BEGIN
  SELECT status INTO v_status
    FROM period_snapshots
   WHERE snapshot_id = COALESCE(OLD.snapshot_id, NEW.snapshot_id);
  IF v_status = 'LOCKED' THEN
    RAISE EXCEPTION 'snapshot_lines belonging to LOCKED period_snapshot (%) cannot be modified or deleted', COALESCE(OLD.snapshot_id, NEW.snapshot_id);
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_snapshot_lines_locked_immutable ON snapshot_lines;
CREATE TRIGGER trg_snapshot_lines_locked_immutable
  BEFORE INSERT OR UPDATE OR DELETE ON snapshot_lines
  FOR EACH ROW EXECUTE FUNCTION fn_prevent_locked_snapshot_lines_mutation();

-- 8.3 Block Terminal Application States -> D1_CONFIRMED + Sync status/application_status
CREATE OR REPLACE FUNCTION fn_applications_guard_and_sync()
RETURNS TRIGGER AS $$
DECLARE
  v_target TEXT;
BEGIN
  IF NEW.application_status IS NOT NULL AND (TG_OP = 'INSERT' OR NEW.application_status IS DISTINCT FROM OLD.application_status) THEN
    NEW.status := NEW.application_status;
  ELSE
    NEW.application_status := NEW.status;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    v_target := NEW.application_status;
    IF OLD.status IN ('REJECTED', 'WITHDRAWN', 'OFFER_EXPIRED', 'NO_SHOW', 'MERGED')
       AND v_target = 'D1_CONFIRMED' THEN
      RAISE EXCEPTION 'State violation: terminal application status (%) cannot transition directly to D1_CONFIRMED', OLD.status;
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_applications_no_terminal_to_d1 ON applications;
CREATE TRIGGER trg_applications_no_terminal_to_d1
  BEFORE INSERT OR UPDATE ON applications
  FOR EACH ROW EXECUTE FUNCTION fn_applications_guard_and_sync();

-- Helpful indexes for new tables
CREATE INDEX IF NOT EXISTS idx_role_assignments_user_active ON role_assignments(user_id, assignment_status);
CREATE INDEX IF NOT EXISTS idx_scope_grants_user_active ON scope_grants(user_id, scope_type, grant_status);
CREATE INDEX IF NOT EXISTS idx_approvals_object ON approvals(object_type, object_id);
CREATE INDEX IF NOT EXISTS idx_event_outbox_status ON event_outbox(publish_status, created_at);
CREATE INDEX IF NOT EXISTS idx_notifications_recipient ON notifications(recipient_id, is_read);
CREATE INDEX IF NOT EXISTS idx_audit_logs_seq ON audit_logs(seq);
