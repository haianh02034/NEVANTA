# Bằng chứng `PLAN-PER-09`, `PLAN-DAT-03`, `PLAN-DAT-05`, `PLAN-OPS-03`, `PLAN-ARC-01` & `PLAN-AUD-05`

- **Ngày thực hiện:** `2026-12-23`
- **Branch:** `task/PLAN-SEC-04-09`
- **Môi trường kiểm thử DB:** Local disposable Supabase PostgreSQL 15 (`supabase_db_nevanta`, `127.0.0.1:54322`)

## 1. Thay đổi đã hoàn thành & xác minh thực tế
1. **`PLAN-PER-09` (`rpc_get_dashboard_kpi`):** [202612230014_phase04_kpi_rpc_and_data_masking.sql](file:///e:/NEVANTA/supabase/migrations/202612230014_phase04_kpi_rpc_and_data_masking.sql)
   - Phát hiện và sửa cột `d1_proposals.proposal_status` khi test live.
   - `ACT-12`: trả JSON KPI thật (`total_persons: 6, total_applications: 5, active_requisitions: 2, total_placements: 4`).
   - `ANON`: bị chặn (`error_code: "FORBIDDEN"`).
2. **`PLAN-DAT-03` (`v_persons_masked`):** `SECURITY INVOKER`, loại bỏ `phone_hash` & `national_id_hash` (`count = 0`), thu hồi `SELECT` từ `anon` (`f`), cấp cho `authenticated` (`t`).
3. **`PLAN-DAT-05` (`key_version`):** bổ sung cột `key_version` (`integer NOT NULL DEFAULT 1`) và `rotated_at` (`timestamptz`) trên `private_secrets.app_keys`.
4. **`PLAN-OPS-03` (SAST Semgrep):** bổ sung job `sast-semgrep` (`p/typescript`, `p/react`, `p/owasp-top-ten`) vào [ci-release-gates.yml](file:///e:/NEVANTA/.github/workflows/ci-release-gates.yml).
5. **`PLAN-ARC-01` (Typed Core Barrels):** tạo [core/api/index.ts](file:///e:/NEVANTA/web/src/core/api/index.ts) và [core/security/index.ts](file:///e:/NEVANTA/web/src/core/security/index.ts).
6. **`PLAN-AUD-05` (Test Runner Env Hygiene):** cập nhật [setup.ts](file:///e:/NEVANTA/web/tests/integration/setup.ts) ưu tiên `TEST_UAT_PASSWORD` thay vì bắt buộc `VITE_UAT_PASSWORD`.
