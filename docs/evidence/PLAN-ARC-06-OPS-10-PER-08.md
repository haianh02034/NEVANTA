# Bằng chứng `PLAN-ARC-06`, `PLAN-OPS-10` & `PLAN-PER-08`

- **Ngày thực hiện:** `2026-12-23`
- **Branch:** `task/PLAN-SEC-04-09`

## 1. Kiểm tra chiều phụ thuộc & circular dependencies (`PLAN-ARC-06`)
- Script: [check-module-deps.mjs](file:///e:/NEVANTA/web/scripts/check-module-deps.mjs)
- Kết quả thực tế: Quét **`94` tệp** → **`0` boundary violations (`core`/`shared` → `modules`)**, **`0` circular dependencies** (**PASS**, exit `0`).

## 2. Chẩn đoán sức khỏe CSDL, RLS & volatility (`PLAN-OPS-10`, `PLAN-PER-08`)
- Script (read-only): [db-health-check.sql](file:///e:/NEVANTA/supabase/scripts/db-health-check.sql)
- Kết quả thực tế trên `supabase_db_nevanta` (exit `0`):
  - **`TABLES_WITHOUT_RLS = 0`** (**100%** bảng `public` đã bật Row Level Security).
  - **`AUTH_HELPER_VOLATILITY`**: cả 4 hàm (`auth_nevanta_hubs`, `auth_nevanta_role`, `auth_nevanta_user_id`, `is_hub_allowed`) đều mang thuộc tính **`STABLE` (`'s'`)**, tối ưu initPlan caching.
  - Bảng lớn nhất hiện tại (local seed): `audit_logs` (`448 kB`), `persons` (`128 kB`), `checkpoints` (`128 kB`), `charges` (`128 kB`).
