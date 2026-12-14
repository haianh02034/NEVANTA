-- ============================================================================
-- NEVANTA Database Migration 0001: Core Organization, CRM & Web Publications
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Hubs (Khu vực triển khai)
CREATE TABLE IF NOT EXISTS hubs (
  hub_id      TEXT PRIMARY KEY,
  code        TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL,
  region      TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Customers (Khách hàng / Doanh nghiệp)
CREATE TABLE IF NOT EXISTS customers (
  customer_id TEXT PRIMARY KEY,
  code        TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL,
  industry    TEXT NOT NULL,
  hub_id      TEXT NOT NULL REFERENCES hubs(hub_id),
  status      TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'PAUSED', 'CLOSED')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Customer Contacts (Đầu mối liên hệ tại nhà máy)
CREATE TABLE IF NOT EXISTS customer_contacts (
  contact_id   TEXT PRIMARY KEY,
  customer_id  TEXT NOT NULL REFERENCES customers(customer_id) ON DELETE CASCADE,
  full_name    TEXT NOT NULL,
  role_title   TEXT NOT NULL,
  phone_masked TEXT NOT NULL,
  email        TEXT,
  is_primary   BOOLEAN NOT NULL DEFAULT FALSE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Sites (Nhà máy / Địa điểm làm việc)
CREATE TABLE IF NOT EXISTS sites (
  site_id     TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES customers(customer_id) ON DELETE CASCADE,
  hub_id      TEXT NOT NULL REFERENCES hubs(hub_id),
  name        TEXT NOT NULL,
  address     TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Campaigns (Chiến dịch tuyển dụng)
CREATE TABLE IF NOT EXISTS campaigns (
  campaign_id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES customers(customer_id) ON DELETE CASCADE,
  hub_id      TEXT NOT NULL REFERENCES hubs(hub_id),
  name        TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'PAUSED', 'CLOSED')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Requisitions (Đơn tuyển dụng)
CREATE TABLE IF NOT EXISTS requisitions (
  requisition_id TEXT PRIMARY KEY,
  code           TEXT NOT NULL UNIQUE,
  customer_id    TEXT NOT NULL REFERENCES customers(customer_id),
  site_id        TEXT NOT NULL REFERENCES sites(site_id),
  campaign_id    TEXT NOT NULL REFERENCES campaigns(campaign_id),
  hub_id         TEXT NOT NULL REFERENCES hubs(hub_id),
  title          TEXT NOT NULL,
  target_headcount INTEGER NOT NULL CHECK (target_headcount > 0),
  filled_count   INTEGER NOT NULL DEFAULT 0 CHECK (filled_count >= 0),
  status         TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'PAUSED', 'CLOSED')),
  active_jd_version_id TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. JD Versions (Phiên bản Mô tả Công việc)
CREATE TABLE IF NOT EXISTS jd_versions (
  jd_version_id     TEXT PRIMARY KEY,
  requisition_id    TEXT NOT NULL REFERENCES requisitions(requisition_id) ON DELETE CASCADE,
  version_number    INTEGER NOT NULL CHECK (version_number > 0),
  title_vi          TEXT NOT NULL,
  title_en          TEXT NOT NULL,
  salary_range      TEXT NOT NULL,
  shift_pattern     TEXT NOT NULL,
  requirements_vi   TEXT NOT NULL,
  internal_notes    TEXT NOT NULL DEFAULT '',
  lifecycle_status  TEXT NOT NULL DEFAULT 'DRAFT'
    CHECK (lifecycle_status IN ('DRAFT', 'PENDING_CONFIRMATION', 'CONFIRMED', 'SUPERSEDED', 'EXPIRED')),
  change_summary    TEXT NOT NULL DEFAULT '',
  created_by        TEXT NOT NULL,
  confirmed_by      TEXT,
  confirmed_at      TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (requisition_id, version_number)
);

-- 8. Web Publications (Tin đăng tuyển công khai)
CREATE TABLE IF NOT EXISTS web_publications (
  publication_id TEXT PRIMARY KEY,
  jd_version_id  TEXT NOT NULL REFERENCES jd_versions(jd_version_id) ON DELETE CASCADE,
  requisition_id TEXT NOT NULL REFERENCES requisitions(requisition_id) ON DELETE CASCADE,
  hub_id         TEXT NOT NULL REFERENCES hubs(hub_id),
  title_vi       TEXT NOT NULL,
  title_en       TEXT NOT NULL,
  summary_vi     TEXT NOT NULL,
  summary_en     TEXT NOT NULL,
  allowed_fields TEXT[] NOT NULL DEFAULT ARRAY['title', 'salaryRange', 'shiftPattern', 'hubName'],
  status         TEXT NOT NULL DEFAULT 'DRAFT'
    CHECK (status IN ('DRAFT', 'IN_REVIEW', 'APPROVED', 'PUBLISHED', 'REVOKED')),
  valid_from     DATE NOT NULL,
  valid_to       DATE NOT NULL,
  approved_by    TEXT,
  published_at   TIMESTAMPTZ,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (valid_to >= valid_from)
);

CREATE INDEX IF NOT EXISTS idx_customers_hub ON customers(hub_id);
CREATE INDEX IF NOT EXISTS idx_requisitions_hub_status ON requisitions(hub_id, status);
CREATE INDEX IF NOT EXISTS idx_jd_versions_req ON jd_versions(requisition_id, lifecycle_status);
CREATE INDEX IF NOT EXISTS idx_web_publications_status ON web_publications(status, valid_to);
