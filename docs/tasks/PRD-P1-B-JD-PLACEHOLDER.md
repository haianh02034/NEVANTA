# TASK: PRD-P1-B-JD-PLACEHOLDER — Guard xung đột JD (`PRD-09`), dọn Placeholder (`PRD-10`) & rà soát chứng thực (`PRD-13`)

- **Nguồn ưu tiên:** `docs/plan/NEVANTA_L3_Production_Readiness_2026-12-24.md`
- **Các mã xử lý:** `PRD-09` (P1), `PRD-10` (P1), `PRD-13` (P1)
- **Assignee:** `Cline`
- **Reviewer:** `AGY`

## Yêu cầu

1. **`PRD-09`:** Trong `web/src/pages/ats/PipelinePage.tsx`, kiểm tra nếu `targetJdId === selectedApp?.jdVersionId` thì chặn gửi chuyển phiên bản JD và báo toast rõ ràng.
2. **`PRD-10`:** Tìm kiếm nhanh các chỗ hiển thị `Placeholder` / `Coming soon` / `Đang phát triển` trong `web/src/pages/` và liệt kê trong báo cáo cuối phiên (chỉ sửa nếu là dead text rõ ràng, không xóa màn hình đang dùng).
3. **`PRD-13`:** Trong `web/src/pages/public/CareersPortalPage.tsx`, kiểm tra phần chứng thực khách hàng/người lao động gán cứng và ghi chú rõ dòng cần Marketing xác minh (không tự xóa layout nếu chưa có duyệt của Marketing).

## File được phép sửa

- `web/src/pages/ats/PipelinePage.tsx` (chỉ guard `PRD-09`)

## Kiểm thử bắt buộc

- Chạy `npm run build` trong `web/`.
- Không git commit/push.
