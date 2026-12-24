# TASK: PRD-P1-C-UX-WORKSPACE-IMPORT — Nâng cấp điều hướng My Work (`PRD-11`) & CSV import cơ bản (`PRD-12`)

- **Nguồn ưu tiên:** `docs/plan/NEVANTA_L3_Production_Readiness_2026-12-24.md`
- **Các mã xử lý:** `PRD-11` (P1), `PRD-12` (P1)
- **Assignee:** `Cline`
- **Reviewer:** `AGY`

## Yêu cầu

1. **`PRD-11` (`web/src/pages/OpsOverviewPage.tsx`):**
   - Với các mục trong hàng chờ hành động có sẵn mã hồ sơ/đối tượng (`applicationId`, `proposalId`, `checkpointId`, `batchId`), truyền query param điều hướng (nếu router hỗ trợ) hoặc gắn rõ mã đối tượng + nút mở đúng phân hệ.
2. **`PRD-12` (`web/src/pages/admin/IntegrationsPage.tsx`):**
   - Bổ sung nút chọn file `.csv` (parse đơn giản phía client bằng `FileReader` + tách dòng/cột, không cài thêm thư viện npm) để tự điền vào khung preview/dữ liệu nhập thay vì bắt người dùng gõ JSON thủ công.

## File được phép sửa

- `web/src/pages/OpsOverviewPage.tsx`
- `web/src/pages/admin/IntegrationsPage.tsx`

## Kiểm thử bắt buộc

- Chạy `npm run build` trong `web/`.
- Không cài thêm package npm, không git commit/push.
