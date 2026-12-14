-- ============================================================================
-- NEVANTA Database Migration 0002: ATS, VMS Partners, Passport & Job Fit
-- ============================================================================

-- 1. Persons (Định danh ứng viên cốt lõi - không dùng SĐT làm khóa chính per DL-01)
CREATE TABLE IF NOT EXISTS persons (
  person_id            TEXT PRIMARY KEY,
  code                 TEXT NOT NULL UNIQUE,
  full_name            TEXT NOT NULL,
  phone_masked         TEXT NOT NULL,
  phone_hash           TEXT NOT NULL,
  national_id_masked   TEXT NOT NULL,
  national_id_hash     TEXT NOT NULL,
  date_of_birth        DATE NOT NULL,
  gender               TEXT NOT NULL CHECK (gender IN ('Nam', 'Nữ', 'Khác')),
  hub_id               TEXT NOT NULL REFERENCES hubs(hub_id),
  verification_status  TEXT NOT NULL DEFAULT 'PENDING_VERIFICATION'
    CHECK (verification_status IN ('PENDING_VERIFICATION', 'VERIFIED', 'MERGED')),
  merged_into_person_id TEXT REFERENCES persons(person_id),
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Person PII Vault (Tách biệt thông tin cá nhân nhạy cảm)
CREATE TABLE IF NOT EXISTS person_pii (
  person_id        TEXT PRIMARY KEY REFERENCES persons(person_id) ON DELETE CASCADE,
  phone_encrypted  TEXT NOT NULL,
  national_id_enc  TEXT NOT NULL,
  address_enc      TEXT,
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Application Submissions (Lượt nộp hồ sơ từ Web / Nội bộ / Đối tác)
CREATE TABLE IF NOT EXISTS application_submissions (
  submission_id    TEXT PRIMARY KEY,
  person_id        TEXT REFERENCES persons(person_id),
  requisition_id   TEXT NOT NULL REFERENCES requisitions(requisition_id),
  jd_version_id    TEXT NOT NULL REFERENCES jd_versions(jd_version_id),
  source_channel   TEXT NOT NULL CHECK (source_channel IN ('WEB_DIRECT', 'INTERNAL_RECRUITER', 'PARTNER_VMS')),
  partner_id       TEXT,
  consent_accepted BOOLEAN NOT NULL DEFAULT TRUE,
  consent_version  TEXT NOT NULL DEFAULT 'v1.0',
  receipt_id       TEXT NOT NULL UNIQUE,
  submitted_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Applications (Hồ sơ ứng tuyển theo đơn)
CREATE TABLE IF NOT EXISTS applications (
  application_id   TEXT PRIMARY KEY,
  person_id        TEXT NOT NULL REFERENCES persons(person_id),
  requisition_id   TEXT NOT NULL REFERENCES requisitions(requisition_id),
  jd_version_id    TEXT NOT NULL REFERENCES jd_versions(jd_version_id),
  hub_id           TEXT NOT NULL REFERENCES hubs(hub_id),
  source_channel   TEXT NOT NULL CHECK (source_channel IN ('WEB_DIRECT', 'INTERNAL_RECRUITER', 'PARTNER_VMS')),
  partner_id       TEXT,
  status           TEXT NOT NULL DEFAULT 'RECEIVED'
    CHECK (status IN (
      'RECEIVED', 'SCREENING', 'INTERVIEWING', 'NO_SHOW',
      'OFFERED', 'OFFER_ACCEPTED', 'D1_CONFIRMED',
      'REJECTED', 'WITHDRAWN', 'OFFER_EXPIRED', 'MERGED'
    )),
  job_fit_score    INTEGER CHECK (job_fit_score BETWEEN 0 AND 100),
  history          JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Duplicate Candidates (Cảnh báo trùng hồ sơ)
CREATE TABLE IF NOT EXISTS duplicate_candidates (
  duplicate_id         TEXT PRIMARY KEY,
  primary_person_id    TEXT NOT NULL REFERENCES persons(person_id),
  suspected_person_id  TEXT NOT NULL REFERENCES persons(person_id),
  match_reason         TEXT NOT NULL,
  confidence_pct       INTEGER NOT NULL CHECK (confidence_pct BETWEEN 0 AND 100),
  status               TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'MERGED', 'DISMISSED')),
  resolved_by          TEXT,
  resolved_at          TIMESTAMPTZ,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (primary_person_id <> suspected_person_id)
);

-- 6. D1 Proposals (Đề nghị xác nhận ngày đầu đi làm - Maker-Checker)
CREATE TABLE IF NOT EXISTS d1_proposals (
  proposal_id          TEXT PRIMARY KEY,
  application_id       TEXT NOT NULL REFERENCES applications(application_id),
  person_id            TEXT NOT NULL REFERENCES persons(person_id),
  customer_id          TEXT NOT NULL REFERENCES customers(customer_id),
  site_id              TEXT NOT NULL REFERENCES sites(site_id),
  hub_id               TEXT NOT NULL REFERENCES hubs(hub_id),
  proposed_d1_date     DATE NOT NULL,
  mode                 TEXT NOT NULL CHECK (mode IN ('SINGLE', 'BATCH')),
  batch_code           TEXT,
  evidence_id          TEXT,
  on_behalf_of         TEXT NOT NULL,
  intake_channel       TEXT NOT NULL CHECK (intake_channel IN ('email', 'zalo', 'phone', 'paper_timesheet', 'onsite_direct', 'web_portal')),
  recorded_by          TEXT NOT NULL,
  recorded_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  proposal_status      TEXT NOT NULL DEFAULT 'PENDING_CHECK'
    CHECK (proposal_status IN ('PENDING_CHECK', 'CONFIRMED', 'REJECTED')),
  checked_by           TEXT,
  checked_at           TIMESTAMPTZ,
  rejection_reason     TEXT,
  CHECK (checked_by IS NULL OR checked_by <> recorded_by)
);

-- 7. Partners (Đối tác cung ứng)
CREATE TABLE IF NOT EXISTS partners (
  partner_id       TEXT PRIMARY KEY,
  code             TEXT NOT NULL UNIQUE,
  name             TEXT NOT NULL,
  tier             TEXT NOT NULL CHECK (tier IN ('STRATEGIC', 'STANDARD')),
  hub_ids          TEXT[] NOT NULL,
  monthly_capacity INTEGER NOT NULL CHECK (monthly_capacity > 0),
  quality_rating   NUMERIC(2,1) NOT NULL CHECK (quality_rating BETWEEN 0 AND 5),
  status           TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'PAUSED')),
  d1_fee_amount    BIGINT NOT NULL CHECK (d1_fee_amount >= 0),
  term_version     TEXT NOT NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Allocations (Phân bổ chỉ tiêu cho đối tác)
CREATE TABLE IF NOT EXISTS allocations (
  allocation_id    TEXT PRIMARY KEY,
  requisition_id   TEXT NOT NULL REFERENCES requisitions(requisition_id),
  partner_id       TEXT NOT NULL REFERENCES partners(partner_id),
  hub_id           TEXT NOT NULL REFERENCES hubs(hub_id),
  target_quota     INTEGER NOT NULL CHECK (target_quota > 0),
  submitted_count  INTEGER NOT NULL DEFAULT 0 CHECK (submitted_count >= 0),
  status           TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'PAUSED', 'CLOSED')),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Referrals (Lượt giới thiệu từ đối tác)
CREATE TABLE IF NOT EXISTS referrals (
  referral_id      TEXT PRIMARY KEY,
  partner_id       TEXT NOT NULL REFERENCES partners(partner_id),
  allocation_id    TEXT NOT NULL REFERENCES allocations(allocation_id),
  person_id        TEXT NOT NULL REFERENCES persons(person_id),
  requisition_id   TEXT NOT NULL REFERENCES requisitions(requisition_id),
  hub_id           TEXT NOT NULL REFERENCES hubs(hub_id),
  submitted_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status           TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'DISPUTED', 'WON', 'LOST'))
);

-- 10. Source Disputes (Tranh chấp nguồn ứng viên)
CREATE TABLE IF NOT EXISTS source_disputes (
  dispute_id        TEXT PRIMARY KEY,
  person_id         TEXT NOT NULL REFERENCES persons(person_id),
  requisition_id    TEXT NOT NULL REFERENCES requisitions(requisition_id),
  hub_id            TEXT NOT NULL REFERENCES hubs(hub_id),
  claim_partner_ids TEXT[] NOT NULL,
  dispute_status    TEXT NOT NULL DEFAULT 'OPENED'
    CHECK (dispute_status IN ('OPENED', 'PENDING_EVIDENCE', 'DECIDED', 'REOPENED')),
  sla_due_at        TIMESTAMPTZ NOT NULL,
  winner_partner_id TEXT REFERENCES partners(partner_id),
  assessed_by       TEXT,
  decision_reason   TEXT,
  decided_at        TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Evidences (Chứng từ & Bằng chứng)
CREATE TABLE IF NOT EXISTS evidences (
  evidence_id      TEXT PRIMARY KEY,
  person_id        TEXT REFERENCES persons(person_id),
  object_ref_id    TEXT NOT NULL,
  category         TEXT NOT NULL CHECK (category IN (
    'SKILL_CERT', 'D1_TIMESHEET', 'DX_CONFIRMATION',
    'SUPPORT_COMPLAINT', 'DISPUTE_PROOF', 'INVOICE_DOC', 'D1_PROOF', 'ID_CARD'
  )),
  title            TEXT NOT NULL,
  allowed_use      TEXT NOT NULL CHECK (allowed_use IN ('JOB_FIT_ELIGIBLE', 'SUPPORT_ONLY', 'RESTRICTED', 'UNCLASSIFIED')),
  verification_status TEXT NOT NULL DEFAULT 'SELF_DECLARED'
    CHECK (verification_status IN ('VERIFIED', 'SELF_DECLARED', 'PENDING_VERIFICATION')),
  drive_url        TEXT,
  uploaded_by      TEXT NOT NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. Worker Passports (Hộ chiếu người lao động)
CREATE TABLE IF NOT EXISTS worker_passports (
  passport_id      TEXT PRIMARY KEY,
  person_id        TEXT NOT NULL UNIQUE REFERENCES persons(person_id) ON DELETE CASCADE,
  skills           JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. Job Rubrics (Thang điểm đánh giá 100đ)
CREATE TABLE IF NOT EXISTS job_rubrics (
  rubric_id        TEXT PRIMARY KEY,
  name             TEXT NOT NULL,
  version          TEXT NOT NULL,
  criteria         JSONB NOT NULL,
  status           TEXT NOT NULL DEFAULT 'DRAFT'
    CHECK (status IN ('DRAFT', 'SANDBOX_TESTED', 'PENDING_APPROVAL', 'ACTIVE', 'SUPERSEDED')),
  approved_by      TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. Job Fit Results (Kết quả đánh giá độ phù hợp)
CREATE TABLE IF NOT EXISTS job_fit_results (
  fit_id           TEXT PRIMARY KEY,
  application_id   TEXT NOT NULL REFERENCES applications(application_id),
  person_id        TEXT NOT NULL REFERENCES persons(person_id),
  rubric_id        TEXT NOT NULL REFERENCES job_rubrics(rubric_id),
  total_score      INTEGER NOT NULL CHECK (total_score BETWEEN 0 AND 100),
  fit_level        TEXT NOT NULL CHECK (fit_level IN ('FIT', 'CONDITIONAL', 'NOT_FIT')),
  breakdown        JSONB NOT NULL,
  explanation      TEXT NOT NULL,
  evaluated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_persons_hub ON persons(hub_id);
CREATE INDEX IF NOT EXISTS idx_persons_phone_hash ON persons(phone_hash);
CREATE INDEX IF NOT EXISTS idx_applications_hub_status ON applications(hub_id, status);
CREATE INDEX IF NOT EXISTS idx_d1_proposals_status ON d1_proposals(hub_id, proposal_status);
CREATE INDEX IF NOT EXISTS idx_disputes_status ON source_disputes(hub_id, dispute_status);
