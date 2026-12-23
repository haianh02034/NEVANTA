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

## 3. Kiểm thử hành vi thực tế PL/pgSQL (với user `ACT-12`/`ACT-04` thật & tự động `ROLLBACK`)
- **Test 1 — `rpc_reveal_person_pii` với JWT `aal = 'aal1'` (chưa xác thực MFA):**
  - Kết quả: `{"ok": false, "error_code": "DENY", "message": "Yêu cầu xác thực MFA (AAL2) thực tế trước khi giải mã PII Vault."}` (**PASS**)
- **Test 2 — `rpc_reveal_person_pii` với JWT `aal = 'aal2'` trên ciphertext hỏng (Fail-Closed):**
  - Kết quả: `{"ok": false, "error_code": "DECRYPTION_FAILED", "message": "Không thể giải mã dữ liệu PII Vault. Đã từ chối theo nguyên tắc Fail-Closed."}` — **không rò rỉ dữ liệu thô** (**PASS**)
- **Test 3 — `_fn_pii_hmac`:** xác định (deterministic) và phân biệt hai SĐT khác nhau (**PASS**)
- **Lưu ý Integration Suite (`web/tests/integration/`):** `setup.ts` yêu cầu biến `VITE_UAT_PASSWORD` và `SUPABASE_SERVICE_ROLE_KEY` trong `process.env` — ta **không** ghi lại `VITE_UAT_PASSWORD` vào `web/.env.local` để bảo toàn guard `PLAN-SEC-04`; khuyến nghị tách sang biến `TEST_UAT_PASSWORD` chỉ dùng trong CI/Staging test runner.
