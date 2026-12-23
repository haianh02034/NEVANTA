# Bằng chứng `PLAN-OPS-06` — Kiểm thử thực tế Migrations `0011`, `0012`, `0013` trên PostgreSQL 15 Local

- **Ngày thực hiện:** `2026-12-23`
- **Môi trường:** Local disposable Supabase PostgreSQL (`supabase_db_nevanta`, `127.0.0.1:54322`, Docker `29.10.2`)
- **Branch:** `task/PLAN-SEC-04-09`
- **Lưu ý an toàn:** Không đụng tới project từ xa (`cqhdivxbfupocoidmjqx` — Red Line #16).

## 1. Kết quả áp dụng tuần tự
- `202612230011_phase02_sec_hardening.sql`: **PASS (`exit 0`)**
- `202612230012_phase02_03_public_ratelimit_hmac.sql`: **PASS (`exit 0`)**
- `202612230013_phase04_perf_indexes.sql`: phát hiện và sửa **3 tên cột thực tế** (`application_submissions.submitted_at`, `checkpoints.checkpoint_status`, `charges.charge_status`) → áp dụng lại **PASS (`exit 0`)**.

## 2. Kết quả SQL Smoke Tests (`exit 0`)
| Kiểm tra | Kết quả thực tế | Trạng thái |
|---|---|---|
| `public._fn_pii_hmac('0901234567')` | `prefix = 'hmac-sha256:'`, `len = 76` | **PASS** |
| `has_table_privilege('anon', 'private_secrets.public_rate_limits', 'SELECT')` | `false` | **PASS** |
| `has_table_privilege('authenticated', 'private_secrets.public_rate_limits', 'SELECT')` | `false` | **PASS** |
| `has_function_privilege('anon', 'public.rpc_reveal_person_pii(text,text)', 'EXECUTE')` | `false` | **PASS** |
| `has_function_privilege('anon', 'public.rpc_verify_person_and_application(...)', 'EXECUTE')` | `false` | **PASS** |
| Số composite indexes hợp lệ từ `0013` | **`8 / 8`** | **PASS** |
| `EXPLAIN` truy vấn công khai `web_publications` | Thực thi thành công (`cost=0.00..1.06`) | **PASS** |
