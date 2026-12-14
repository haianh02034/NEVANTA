-- ============================================================================
-- NEVANTA Database Migration 0003: Employment, Commercial, Period Lock & Admin
-- ============================================================================

-- 1. Cohorts (Nhóm nhận việc theo tháng/khu vực)
CREATE TABLE IF NOT EXISTS cohorts (
  cohort_id        TEXT PRIMARY KEY,
  hub_id           TEXT NOT NULL REFERENCES hubs(hub_id),
  customer_id      TEXT NOT NULL REFERENCES customers(customer_id),
  period_month     TEXT NOT NULL,
  member_count     INTEGER NOT NULL DEFAULT 0 CHECK (member_count >= 0),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Placements (Lần nhận việc chính thức)
CREATE TABLE IF NOT EXISTS placements (
  placement_id     TEXT PRIMARY KEY,
  cohort_id        TEXT NOT NULL REFERENCES cohorts(cohort_id),
  application_id   TEXT NOT NULL REFERENCES applications(application_id),
  person_id        TEXT NOT NULL REFERENCES persons(person_id),
  customer_id      TEXT NOT NULL REFERENCES customers(customer_id),
  site_id          TEXT NOT NULL REFERENCES sites(site_id),
  hub_id           TEXT NOT NULL REFERENCES hubs(hub_id),
  d1_date          DATE NOT NULL,
  status           TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'TRANSFERRED', 'ENDED')),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Checkpoints (Mốc theo dõi sau tuyển D7/D30/D60/D90)
CREATE TABLE IF NOT EXISTS checkpoints (
  checkpoint_id       TEXT PRIMARY KEY,
  placement_id        TEXT NOT NULL REFERENCES placements(placement_id) ON DELETE CASCADE,
  person_id           TEXT NOT NULL REFERENCES persons(person_id),
  customer_id         TEXT NOT NULL REFERENCES customers(customer_id),
  hub_id              TEXT NOT NULL REFERENCES hubs(hub_id),
  milestone           TEXT NOT NULL CHECK (milestone IN ('D7', 'D30', 'D60', 'D90')),
  due_date            DATE NOT NULL,
  checkpoint_status   TEXT NOT NULL DEFAULT 'SCHEDULED'
    CHECK (checkpoint_status IN ('SCHEDULED', 'DUE', 'OBSERVED', 'CONCLUDED', 'OVERDUE')),
  reconciliation_mode TEXT NOT NULL DEFAULT 'PENDING'
    CHECK (reconciliation_mode IN ('PENDING', 'AUTO_CONFIRMED', 'EXCEPTION_QUEUE', 'PM_APPROVED')),
  k03a_status         TEXT NOT NULL DEFAULT 'NOT_MATURE'
    CHECK (k03a_status IN ('NOT_MATURE', 'DISCREPANCY', 'ACHIEVED', 'NOT_ACHIEVED', 'NOT_APPLICABLE')),
  k03b_status         TEXT NOT NULL DEFAULT 'NOT_MATURE'
    CHECK (k03b_status IN ('NOT_MATURE', 'DISCREPANCY', 'ACHIEVED', 'NOT_ACHIEVED', 'NOT_APPLICABLE')),
  conclusion_note     TEXT,
  UNIQUE (placement_id, milestone)
);

-- 4. Checkpoint Observations (Quan sát hai phía: Nhà máy & Người lao động)
CREATE TABLE IF NOT EXISTS checkpoint_observations (
  observation_id   TEXT PRIMARY KEY,
  checkpoint_id    TEXT NOT NULL REFERENCES checkpoints(checkpoint_id) ON DELETE CASCADE,
  side             TEXT NOT NULL CHECK (side IN ('EMPLOYER', 'WORKER')),
  observed_status  TEXT NOT NULL CHECK (observed_status IN ('WORKING', 'RESIGNED', 'ABSENT', 'UNKNOWN')),
  intake_channel   TEXT NOT NULL CHECK (intake_channel IN ('email', 'zalo', 'phone', 'paper_timesheet', 'onsite_direct', 'web_portal')),
  recorded_by      TEXT NOT NULL,
  on_behalf_of     TEXT,
  note             TEXT,
  recorded_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Support Cases (Vụ việc hỗ trợ người lao động)
CREATE TABLE IF NOT EXISTS support_cases (
  case_id          TEXT PRIMARY KEY,
  person_id        TEXT NOT NULL REFERENCES persons(person_id),
  placement_id     TEXT REFERENCES placements(placement_id),
  hub_id           TEXT NOT NULL REFERENCES hubs(hub_id),
  category         TEXT NOT NULL,
  priority         TEXT NOT NULL DEFAULT 'MEDIUM' CHECK (priority IN ('LOW', 'MEDIUM', 'HIGH')),
  status           TEXT NOT NULL DEFAULT 'NEW'
    CHECK (status IN ('NEW', 'ASSIGNED', 'IN_PROGRESS', 'PENDING_FEEDBACK', 'RESOLVED')),
  assigned_to      TEXT,
  summary          TEXT NOT NULL,
  service_cost_vnd BIGINT NOT NULL DEFAULT 0 CHECK (service_cost_vnd >= 0),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at      TIMESTAMPTZ
);

-- 6. Contract Policies (Hợp đồng & Bảng phí)
CREATE TABLE IF NOT EXISTS contract_policies (
  policy_id        TEXT PRIMARY KEY,
  customer_id      TEXT NOT NULL REFERENCES customers(customer_id),
  service_line     TEXT NOT NULL,
  start_fee_vnd    BIGINT NOT NULL CHECK (start_fee_vnd >= 0),
  bonus_d30_vnd    BIGINT NOT NULL DEFAULT 0 CHECK (bonus_d30_vnd >= 0),
  warranty_days    INTEGER NOT NULL DEFAULT 15 CHECK (warranty_days >= 0),
  effective_from   DATE NOT NULL,
  effective_to     DATE NOT NULL,
  approved_by      TEXT NOT NULL,
  status           TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'EXPIRED')),
  CHECK (effective_to >= effective_from)
);

-- 7. Charges (Khoản phí phải thu / phải trả + Chống trùng quyền hưởng A02-5)
CREATE TABLE IF NOT EXISTS charges (
  charge_id        TEXT PRIMARY KEY,
  direction        TEXT NOT NULL CHECK (direction IN ('RECEIVABLE_CUSTOMER', 'PAYABLE_PARTNER')),
  object_type      TEXT NOT NULL CHECK (object_type IN ('PLACEMENT', 'PERSON_REFERRAL')),
  object_ref_id    TEXT NOT NULL,
  fee_type         TEXT NOT NULL CHECK (fee_type IN ('START_FEE', 'BONUS_D30_K03A', 'PARTNER_SOURCE_FEE')),
  milestone        TEXT NOT NULL CHECK (milestone IN ('D1', 'D30', 'D60', 'D90')),
  entitlement_key  TEXT NOT NULL,
  counterparty_id  TEXT NOT NULL,
  counterparty_name TEXT NOT NULL,
  hub_id           TEXT NOT NULL REFERENCES hubs(hub_id),
  amount           BIGINT NOT NULL CHECK (amount >= 0),
  charge_status    TEXT NOT NULL DEFAULT 'DRAFT'
    CHECK (charge_status IN (
      'DRAFT', 'ON_HOLD', 'DOCUMENT_REVIEW', 'APPROVED',
      'PAYMENT_ORDERED', 'INVOICED', 'SETTLED', 'CANCELLED'
    )),
  created_by       TEXT NOT NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Partial Unique Index chống trùng quyền hưởng (theo 08-rang-buoc-csdl-ddl.md Nhóm 2)
CREATE UNIQUE INDEX IF NOT EXISTS uq_charges_entitlement_active
  ON charges (entitlement_key)
  WHERE charge_status <> 'CANCELLED';

CREATE UNIQUE INDEX IF NOT EXISTS uq_charges_entitlement_tuple_active
  ON charges (direction, object_type, object_ref_id, fee_type, milestone)
  WHERE charge_status <> 'CANCELLED';

-- 8. Cost Records (Chi phí vận hành)
CREATE TABLE IF NOT EXISTS cost_records (
  cost_id          TEXT PRIMARY KEY,
  hub_id           TEXT NOT NULL REFERENCES hubs(hub_id),
  customer_id      TEXT REFERENCES customers(customer_id),
  category         TEXT NOT NULL,
  amount           BIGINT NOT NULL CHECK (amount >= 0),
  description      TEXT NOT NULL,
  incurred_date    DATE NOT NULL,
  approved_by      TEXT NOT NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Period Snapshots (Bản chốt sổ cuối kỳ)
CREATE TABLE IF NOT EXISTS period_snapshots (
  snapshot_id      TEXT PRIMARY KEY,
  snapshot_type    TEXT NOT NULL CHECK (snapshot_type IN ('QUARTERLY_KPI', 'CUSTOMER_BILLING', 'COMMERCIAL')),
  period_code      TEXT NOT NULL,
  as_of_date       DATE NOT NULL,
  status           TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'LOCKED')),
  locked_by        TEXT,
  locked_at        TIMESTAMPTZ,
  checksum         TEXT NOT NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Snapshot Lines (Chi tiết dòng trong bản chốt sổ)
CREATE TABLE IF NOT EXISTS snapshot_lines (
  line_id          TEXT PRIMARY KEY,
  snapshot_id      TEXT NOT NULL REFERENCES period_snapshots(snapshot_id) ON DELETE CASCADE,
  dimension        TEXT NOT NULL,
  metric_code      TEXT NOT NULL,
  value_label      TEXT NOT NULL,
  source_ids       TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[]
);

-- 11. Audit Logs (Lịch sử thao tác bất biến - Append-only)
CREATE TABLE IF NOT EXISTS audit_logs (
  log_id           TEXT PRIMARY KEY,
  actor_type       TEXT NOT NULL CHECK (actor_type IN ('HUMAN', 'SERVICE', 'SYSTEM')),
  actor_user_id    TEXT NOT NULL,
  actor_role       TEXT NOT NULL,
  event_type       TEXT NOT NULL,
  object_type      TEXT NOT NULL,
  object_id        TEXT NOT NULL,
  result           TEXT NOT NULL CHECK (result IN ('ALLOW', 'DENY')),
  summary          TEXT NOT NULL,
  prev_hash        TEXT NOT NULL,
  record_hash      TEXT NOT NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Trigger ngăn sửa/xóa audit_logs (bảo toàn tính bất biến)
CREATE OR REPLACE FUNCTION prevent_audit_log_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs is append-only and cannot be updated or deleted';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_audit_logs_immutable ON audit_logs;
CREATE TRIGGER trg_audit_logs_immutable
  BEFORE UPDATE OR DELETE ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION prevent_audit_log_mutation();

-- 12. Data Requests (Yêu cầu quyền dữ liệu cá nhân)
CREATE TABLE IF NOT EXISTS data_requests (
  request_id       TEXT PRIMARY KEY,
  person_id        TEXT NOT NULL REFERENCES persons(person_id),
  request_type     TEXT NOT NULL CHECK (request_type IN ('ACCESS', 'CORRECTION', 'DELETE', 'REVOKE_CONSENT')),
  status           TEXT NOT NULL DEFAULT 'NEW' CHECK (status IN ('NEW', 'IN_PROGRESS', 'RESOLVED', 'REJECTED')),
  intake_channel   TEXT NOT NULL,
  recorded_by      TEXT NOT NULL,
  on_behalf_of     TEXT NOT NULL,
  due_at           TIMESTAMPTZ NOT NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. Data Export Requests (Yêu cầu xuất dữ liệu)
CREATE TABLE IF NOT EXISTS data_export_requests (
  export_id        TEXT PRIMARY KEY,
  requested_by     TEXT NOT NULL,
  requested_role   TEXT NOT NULL,
  dataset          TEXT NOT NULL,
  contains_pii     BOOLEAN NOT NULL DEFAULT FALSE,
  status           TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  approved_by      TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. Workspace Documents (Tài liệu đồng bộ Google Workspace)
CREATE TABLE IF NOT EXISTS workspace_documents (
  doc_id           TEXT PRIMARY KEY,
  object_ref_id    TEXT NOT NULL,
  title            TEXT NOT NULL,
  drive_path       TEXT NOT NULL,
  sync_status      TEXT NOT NULL CHECK (sync_status IN ('SYNCED', 'PERMISSION_LOST', 'PENDING_SYNC')),
  last_synced_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 15. Exception Queue (Hàng chờ ngoại lệ cần xử lý)
CREATE TABLE IF NOT EXISTS exception_queue (
  exception_id     TEXT PRIMARY KEY,
  source           TEXT NOT NULL CHECK (source IN ('K03_RECONCILIATION', 'WORKSPACE_SYNC')),
  object_id        TEXT NOT NULL,
  hub_id           TEXT NOT NULL REFERENCES hubs(hub_id),
  severity         TEXT NOT NULL CHECK (severity IN ('LOW', 'MEDIUM', 'HIGH')),
  message          TEXT NOT NULL,
  status           TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'RESOLVED')),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_placements_hub ON placements(hub_id);
CREATE INDEX IF NOT EXISTS idx_checkpoints_due ON checkpoints(hub_id, checkpoint_status);
CREATE INDEX IF NOT EXISTS idx_charges_hub_status ON charges(hub_id, charge_status);
CREATE INDEX IF NOT EXISTS idx_audit_logs_object ON audit_logs(object_type, object_id);
CREATE INDEX IF NOT EXISTS idx_exception_queue_open ON exception_queue(hub_id, status);
