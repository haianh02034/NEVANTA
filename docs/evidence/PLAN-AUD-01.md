# Bằng chứng `PLAN-AUD-01` — Kiểm kê Database Schema, API & RPC

- **Ngày thực hiện:** `2026-12-23`
- **Branch:** `task/PLAN-AUD-01` (tách từ `dev-deploy`, commit gốc `99769d2`)
- **Trạng thái:** **PASS (Baseline Inventory Complete)**

## 1. Tổng quan đối tượng Database (`supabase/migrations/`)

| Chỉ số | Số lượng xác minh thực tế | Ghi chú so với Báo cáo rà soát tĩnh (`22/12/2026`) |
|---|---:|---|
| Số tệp SQL migration | **10** | Báo cáo ghi 9; thực tế có thêm `202612230010_web04_anon_column_security.sql` |
| Unique `CREATE TABLE` | **105** | Gồm 100 bảng nghiệp vụ/hệ thống + bảng bổ sung (notification/preferences/secrets/etc.) |
| Unique `CREATE VIEW` | **1** | `v_job_fit_eligible_evidences` (`0005`) |
| Unique `CREATE FUNCTION` | **100** | Gồm hàm nội bộ `_fn_*`, helper `app_rls.*`, trigger `fn_*`, và RPC nghiệp vụ `rpc_*` |
| Hàm `SECURITY DEFINER` | **92** | **0 hàm** thiếu `SET search_path` (nhưng cần rà soát sâu quyền `EXECUTE`, `hub_id` check và `aal2` MFA ở Phase 02) |

## 2. Phát hiện trọng yếu cần chuyển sang Phase 02 (`PLAN-SEC-01..03`) & Phase 03 (`PLAN-DAT-02..06`)

1. **Tất cả 92 hàm `SECURITY DEFINER` đều đã khai báo `SET search_path`**, chủ yếu `public, extensions` (hoặc `public, pg_temp` ở migration `0009`/`0010`, `public, extensions, private_secrets` cho `_fn_get_pii_key`).
2. **Phát hiện cần siết thêm ở Phase 02:**
   - `rpc_verify_person_and_application` (`0007`) — cần kiểm chứng và siết kiểm tra `hub_id` từ bản ghi nguồn tại DB (`PLAN-SEC-02`).
   - `rpc_reveal_person_pii` (`0006`) — cần bổ sung kiểm tra `aal = 'aal2'` (MFA thật, `PLAN-SEC-03`) và đảm bảo **Fail-Closed** (`PLAN-DAT-02`).
   - `rpc_submit_public_application` (`0007`) — cần rate limiting/bot protection (`PLAN-SEC-07/08`) và luồng mã hóa SĐT gốc (`PLAN-DAT-06`).
   - `rpc_run_scheduler_scan` tồn tại cả dạng không prefix schema (`0006`) và `public.rpc_run_scheduler_scan` (`0009`) — cần rà soát đồng nhất ở `PLAN-SEC-01` / `PLAN-OPS-11`.
