# TASK: `PLAN-AUD-01` — Kiểm kê Toàn bộ Database Schema, API & RPC

- **Phase:** Phase 01 — Technical Baseline & Audit (`v1.0.0-baseline`)
- **Priority:** `P0`
- **Assignee:** `Cline` (điều phối & kiểm chứng bởi `AGY`)
- **Branch:** `task/PLAN-AUD-01` (tách từ `dev-deploy`)
- **Quy tắc liên quan:** `RULE-AI-02`, `RULE-AI-05`, `RULE-AI-10`, `RULE-AI-11`, `RULE-DB-01`, `RULE-DB-02`, `RULE-SEC-01`, `RULE-SEC-07`

## 1. Mục tiêu
Kiểm kê chính xác 100% bảng, view, schema (`public`, `app_rls`, PII vault nếu có), toàn bộ hàm RPC (đặc biệt `SECURITY DEFINER`, cấu hình `search_path`, `GRANT EXECUTE`) trong `supabase/migrations/` (10 tệp `0001..0010`), và ánh xạ với các điểm gọi `.rpc()` / `.from()` từ Frontend (`web/src/`).

## 2. File được phép đọc / kiểm kê
- `supabase/migrations/*.sql`
- `supabase/config.toml`
- `web/src/store/actions/*.ts`
- `web/src/store/useNevantaStore.tsx`
- `web/src/store/nevantaStoreTypes.ts`
- `web/src/lib/supabase.ts`

## 3. File được phép sửa
- **Không sửa bất kỳ mã nguồn ứng dụng hay SQL migration nào.** Chỉ xuất báo cáo phân tích/bằng chứng qua stdout (AGY sẽ lưu vào `docs/evidence/PLAN-AUD-01.md`).

## 4. File cấm sửa
- Toàn bộ mã nguồn `web/src/**`, `supabase/**`, `AGENTS.md`, `GEMINI.md`, `docs/AGY_TASK.md`, `docs/plan/**`, `docs/tasks/**`, `docs/evidence/**`, `.cline/**`, `.env*`.

## 5. Tiêu chí nghiệm thu (Acceptance Criteria)
1. Liệt kê đầy đủ số lượng và tên schema, bảng (`CREATE TABLE`), view (`CREATE VIEW`).
2. Liệt kê đầy đủ các hàm `SECURITY DEFINER` và trạng thái `SET search_path` / `GRANT EXECUTE` (có hàm nào còn mở cho `PUBLIC` hoặc `anon` không?).
3. Liệt kê các hàm RPC được gọi từ Frontend (`supabase.rpc(...)`) và kiểm tra xem mọi tên hàm có khớp thực tế trong migration không.
4. Báo cáo rõ các điểm rủi ro P0/P1 đã xác minh trực tiếp trong SQL (ví dụ `rpc_verify_person_and_application`, `rpc_submit_public_application`, các RPC giải mã PII).
5. Không suy diễn API/bảng không có trong mã nguồn.

## 6. Lệnh kiểm thử / xác minh
- Không thay đổi mã nguồn nên kiểm chứng bằng lệnh trích xuất tĩnh (PowerShell / Node) và đối chiếu chéo bởi `AGY`.
