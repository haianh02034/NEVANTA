# TASK: PRD-06-MFA-RLS-AUDIT — Kiểm tra cưỡng chế MFA & RLS trong SQL migrations

- **Nguồn ưu tiên:** `docs/plan/NEVANTA_L3_Production_Readiness_2026-12-24.md`
- **Mã xử lý:** `PRD-06` (P0)
- **Assignee:** `Cline`
- **Reviewer:** `AGY`

## Mục tiêu

Rà soát tĩnh các file migration trong `supabase/migrations/` để xác minh:
1. Có cưỡng chế MFA thực tế (`aal = 'aal2'` trong JWT) ở tầng PostgreSQL RLS / RPC nhạy cảm hay chỉ dựa vào cờ boolean `mfa_enabled`.
2. Toàn bộ bảng nghiệp vụ quan trọng có bật `ENABLE ROW LEVEL SECURITY` hay không.
3. Các hàm `SECURITY DEFINER` có `SET search_path` và thu hồi quyền `PUBLIC`/`anon` đúng chuẩn hay chưa.

## File được phép đọc / ghi

- **Đọc:** `supabase/migrations/*.sql`
- **Ghi duy nhất:** `docs/evidence/PRD-06-MFA-RLS-AUDIT.md`
- **Cấm sửa:** Mọi file code, SQL migration, `AGENTS.md`, `GEMINI.md`, `docs/plan/**`, `.env*`.

## Yêu cầu đầu ra (`docs/evidence/PRD-06-MFA-RLS-AUDIT.md`)

Ghi ngắn gọn, súc tích gồm:
1. **Tổng quan số lượng** migration, số bảng bật RLS, số hàm `SECURITY DEFINER`.
2. **Kết quả kiểm tra MFA (`aal2`)**: có hay chưa, ở migration/hàm nào.
3. **Danh sách rủi ro P0/P1** phát hiện được (nêu rõ tên file, tên hàm/bảng, dòng liên quan).
4. **Đề xuất migration tiếp theo** để siết bảo mật (chỉ ghi đề xuất, chưa sửa SQL).

## Ràng buộc tốc độ (tránh vượt quota)

- Ưu tiên dùng lệnh tìm kiếm (`rg` / `Select-String`) thay vì đọc toàn bộ từng file migration lớn.
- Không git commit/push.
