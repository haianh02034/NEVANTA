# TASK: PRD-R2-B-P1-CAREERS-ERRORBOUNDARY — Dọn trường thừa CareersPortal & thêm ErrorBoundary

- **Nguồn:** Báo cáo đánh giá Production NEVANTA L3 (24/12/2026) — Mục 2.4, 2.7
- **Assignee:** `Cline`
- **Reviewer:** `AGY`

## Mục tiêu

1. Loại bỏ trường nhập `4 số cuối CCCD` đang thu thập nhưng không gửi lên server trên `CareersPortalPage.tsx` (giảm thiểu thu thập PII không cần thiết).
2. Bổ sung `ErrorBoundary` bọc quanh cây ứng dụng/routes trong `App.tsx` để tránh màn hình trắng khi lỗi chunk hoặc render.

## File được phép sửa

1. `web/src/pages/public/CareersPortalPage.tsx`
2. `web/src/components/ui/ErrorBoundary.tsx` (tạo mới)
3. `web/src/App.tsx`

## File cấm sửa

- `AGENTS.md`, `GEMINI.md`, `docs/**`, `.env*`, `supabase/**`, `web/package.json`.

## Yêu cầu sửa đổi chi tiết

### 1. `web/src/pages/public/CareersPortalPage.tsx`
- Bỏ state `cccdLast4`, `setCccdLast4('')` và ô input `4 số cuối CCCD` khỏi form ứng tuyển công khai (vì `rpc_submit_public_application` không nhận trường này).

### 2. `web/src/components/ui/ErrorBoundary.tsx`
- Tạo class component React `ErrorBoundary` đơn giản bằng TypeScript:
  - Bắt lỗi qua `getDerivedStateFromError` và `componentDidCatch` (log lỗi bằng `console.error`).
  - Hiển thị giao diện khôi phục tiếng Việt gọn gàng: tiêu đề "Đã xảy ra lỗi hiển thị", mô tả ngắn gọn không lộ stack trace, và nút "Tải lại trang" (`window.location.reload()`).

### 3. `web/src/App.tsx`
- Import `ErrorBoundary` và bọc quanh `<Suspense>` / `<Routes>` chính của ứng dụng.

## Kiểm thử bắt buộc

Chạy trong `web/`:
```powershell
npm run build
```

## Báo cáo cuối phiên

Liệt kê: (1) file đã tạo/sửa, (2) kết quả `npm run build` thực tế, (3) lưu ý còn lại.
