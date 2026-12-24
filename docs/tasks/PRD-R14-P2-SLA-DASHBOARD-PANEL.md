# PRD-R14: Staff Productivity & SLA Dashboard Panel Component

## Mục tiêu
Tạo component UI độc lập `SlaDashboardPanel.tsx` tái sử dụng hai helper `computeSlaSummary` từ `../../lib/slaSummary` và `loadSavedFilters` / `saveFilter` / `deleteSavedFilter` từ `../../lib/savedFilters` để hiển thị dashboard năng suất theo Hub và quản lý bộ lọc cá nhân lưu sẵn.

## File được phép sửa / tạo
- Tạo mới: `web/src/components/ui/SlaDashboardPanel.tsx`

## File cấm sửa
- Tất cả các file khác (không đọc/sửa `useNevantaStore.tsx`, `AppShell.tsx`, `package.json`, v.v.).

## Yêu cầu kỹ thuật
- Export `interface SlaHubItem extends SlaItem { hubCode?: string; }`
- Export `interface SlaDashboardPanelProps`:
  - `items: SlaHubItem[]`
  - `storageScopeKey?: string` (mặc định `'sla-dashboard'`)
  - `title?: string` (mặc định `'Năng suất & SLA theo Hub'`)
- Cho phép lọc theo `hubCode` (Tất cả / từng Hub duy nhất trong `items`).
- Cho phép lưu bộ lọc hiện tại (`name` + `{ hubCode }`), chọn áp dụng bộ lọc đã lưu, hoặc xóa bộ lọc đã lưu bằng `savedFilters.ts`.
- Hiển thị các thẻ KPI tổng hợp từ `computeSlaSummary(filteredItems)`: Tổng việc, Hoàn thành, Đang chờ, Quá hạn, Sắp đến hạn, Tỷ lệ đúng hạn (%).
- Hiển thị bảng phân rã theo từng Hub (khi có nhiều Hub).
- Styling Tailwind CSS gọn gàng (`slate-*`, `emerald-*`, `amber-*`, `rose-*`, `sky-*`).
- Không cài thêm package mới.

## Kiểm thử & Hoàn thành
- Chạy trong `web/` (dùng `;` trên PowerShell): `npm run test:unit; npm run build`
- Gọi `submit_and_exit` khi xong.
