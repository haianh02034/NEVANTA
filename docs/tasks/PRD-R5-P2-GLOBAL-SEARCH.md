# TASK: PRD-R5-P2-GLOBAL-SEARCH — Bổ sung thanh tìm kiếm nhanh toàn hệ thống

- **Nguồn:** Báo cáo đánh giá Production NEVANTA L3 (24/12/2026) — Mục 3.4 / P2 Tìm kiếm toàn hệ thống
- **Assignee:** `Cline`
- **Reviewer:** `AGY`

## Mục tiêu

Xây dựng component tìm kiếm nhanh toàn hệ thống (`GlobalSearchBar`) gắn vào thanh header của `AppShell`, cho phép nhân viên gõ tìm ứng viên, mã hồ sơ (`applicationId`), hoặc khách hàng và nhảy thẳng tới phân hệ tương ứng.

## File được phép sửa / tạo

1. `web/src/components/ui/GlobalSearchBar.tsx` (tạo mới)
2. `web/src/components/layout/AppShell.tsx` (nhúng component vào header)

## File cấm sửa

- `AGENTS.md`, `GEMINI.md`, `docs/**`, `.env*`, `supabase/**`, `web/package.json` (không cài thêm package).

## Yêu cầu chi tiết

- `GlobalSearchBar.tsx`:
  - Đọc `applications`, `persons`, `customers`, `isHubVisible` từ `useNevantaStore()`.
  - Khi gõ từ khóa (tối thiểu 2 ký tự), lọc tối đa 8 kết quả:
    - Ứng viên / Hồ sơ (theo `fullName`, `personId`, `applicationId`, lọc theo `isHubVisible(a.hubId)`) → click `navigate('/ats/pipeline')`.
    - Khách hàng (theo `name`, `code`, `customerId`) → click `navigate('/crm/customers')`.
  - Hiển thị dropdown gọn gàng, bấm `Escape` hoặc click ra ngoài để đóng.
- `AppShell.tsx`:
  - Import và đặt `<GlobalSearchBar />` ở vị trí gọn trong thanh topbar (ẩn trên màn hình rất nhỏ `hidden md:block` để không vỡ mobile).

## Kiểm thử bắt buộc

Chạy trong `web/`:
```powershell
npm run test:unit
npm run build
```

## Kết thúc

Báo cáo ngắn gọn file đã sửa/tạo, kết quả test/build, rồi gọi `submit_and_exit`.
