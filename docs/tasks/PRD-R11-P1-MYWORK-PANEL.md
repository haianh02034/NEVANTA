# PRD-R11: My Work Task Center Panel Component

## Mục tiêu
Tạo component UI độc lập `MyWorkPanel.tsx` tái sử dụng hai helper đã có (`prioritizeMyWorkTasks` từ `../../lib/myWorkQueue` và `computeSlaSummary` từ `../../lib/slaSummary`) để hiển thị trung tâm công việc cá nhân (Task Center) theo độ ưu tiên, trạng thái quá hạn và thống kê SLA.

## File được phép sửa / tạo
- Tạo mới: `web/src/components/ui/MyWorkPanel.tsx`

## File cấm sửa
- Tất cả các file khác (không đọc/sửa `useNevantaStore.tsx`, `AppShell.tsx`, `package.json`, v.v.).

## Yêu cầu kỹ thuật
- Export `interface MyWorkPanelProps`:
  - `tasks: MyWorkTask[]`
  - `currentOwnerId?: string`
  - `onNavigate?: (route: string) => void`
  - `title?: string` (mặc định `'Trung tâm công việc'`)
- Hiển thị thanh thống kê SLA (`computeSlaSummary`): Tổng việc, Đang chờ, Quá hạn, Sắp đến hạn, Tỷ lệ đúng hạn (%).
- Có nút toggle lọc: `Việc của tôi` (khi có `currentOwnerId`) và `Hiện đã hoàn thành`.
- Danh sách tác vụ đã sắp xếp bằng `prioritizeMyWorkTasks`.
- Mỗi dòng hiển thị: tiêu đề, badge ưu tiên (`HIGH`/`MEDIUM`/`LOW`), hạn xử lý, nhãn `Quá hạn` nếu quá hạn và chưa hoàn thành, nút mở tác vụ gọi `onNavigate?.(task.route)`.
- Styling dùng Tailwind CSS gọn gàng, hỗ trợ dark/light theo chuẩn NEVANTA (`slate-*`, `emerald-*`, `amber-*`, `rose-*`).
- Không cài thêm package mới.

## Kiểm thử & Hoàn thành
- Chạy trong `web/` (dùng `;` trên PowerShell): `npm run test:unit; npm run build`
- Gọi `submit_and_exit` khi xong.
