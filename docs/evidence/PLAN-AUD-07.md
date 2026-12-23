# Báo cáo Đường cơ sở Kỹ thuật — Phase 01 (`PLAN-AUD-07`)

- **Ngày thực hiện:** `2026-12-23`
- **Branch:** `task/PLAN-AUD-01` (từ `dev-deploy`, commit gốc `99769d2`)
- **Trạng thái Phase 01:** **HOÀN TẤT ĐO KIỂM BASELINE (Chưa sửa mã nguồn ứng dụng)**

## 1. Bảng tổng hợp kết quả thực đo

| Hạng mục | Lệnh / Nguồn kiểm chứng | Kết quả thực tế | Trạng thái |
|---|---|---|---|
| **SQL Migrations** | `supabase/migrations/` | **10** tệp (`0001..0010`), **105** `CREATE TABLE`, **1** `CREATE VIEW`, **100** `CREATE FUNCTION`, **92** `SECURITY DEFINER` (**0** thiếu `SET search_path`) | **PASS** (đã kiểm kê — xem `PLAN-AUD-01.md`) |
| **Dependency Audit** | `npm audit --json` trong `web/` | **2** lỗ hổng: `react-router` (**High**), `react-router-dom` (**Moderate**, direct); `0` Critical | **WARN / ACTION REQUIRED** (xử lý trước release — `PLAN-AUD-03`) |
| **Typecheck & Build** | `npm run build` (`tsc -b && vite build`) | Build thành công trong `4.03s` | **PASS** |
| **Unit Tests** | `npm run test:unit` (Vitest `v5.1.2`) | **0/2 suites chạy được** (`TypeError: Cannot read properties of undefined (reading 'config')` tại `describe(...)`) | **FAIL** (cần sửa cấu hình Vitest trước khi làm regression test ở Phase 02) |
| **Performance Budget** | `npm run perf:budget` | `initialJS gzip = 176.5 KB` (**> 170 KB**), `brotli = 148.8 KB` (**> 140 KB**), `initialCSS gzip = 9.6 KB` (≤ 20 KB) | **FAIL** (vượt budget +6.5 KB Gzip / +8.8 KB Brotli) |
| **Global Store** | `web/src/store/useNevantaStore.tsx` | **1.147 dòng** — cần tách store & bỏ tải diện rộng ở Phase 04 (`PLAN-PER-01..03`) | **CONFIRMED** |

## 2. Thứ tự ưu tiên bước tiếp theo (Phase 02 — Security Hardening)
1. Khắc phục cấu hình Vitest `v5.1.2` để `npm run test:unit` chạy xanh trước khi kiểm chứng mọi bản vá bảo mật.
2. Nâng cấp `react-router-dom` / `react-router` xử lý 1 lỗ hổng **High** + 1 **Moderate**.
3. Thực hiện `PLAN-SEC-01..05` (P0: rà soát sâu quyền `EXECUTE`/`hub_id` cho 92 hàm `SECURITY DEFINER`, siết `rpc_verify_person_and_application`, bắt buộc `aal2` MFA, loại bỏ `VITE_UAT_PASSWORD` khỏi bundle Production).
4. Kéo `initialJS` về dưới ngân sách `170 KB` Gzip / `140 KB` Brotli.
