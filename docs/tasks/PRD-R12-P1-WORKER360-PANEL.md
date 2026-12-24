# PRD-R12: Worker 360° Timeline Panel Component

## Mục tiêu
Tạo component UI độc lập `WorkerTimelinePanel.tsx` tái sử dụng helper `buildWorkerTimeline` từ `../../lib/workerTimeline` để hiển thị dòng thời gian vòng đời người lao động (tiếp nhận, D1, K03, thương mại) có kiểm soát RBAC qua prop `includeCommercial`.

## File được phép sửa / tạo
- Tạo mới: `web/src/components/ui/WorkerTimelinePanel.tsx`

## File cấm sửa
- Tất cả các file khác (không đọc/sửa `useNevantaStore.tsx`, `AppShell.tsx`, `package.json`, v.v.).

## Yêu cầu kỹ thuật
- Export `interface WorkerTimelinePanelProps`:
  - `events: WorkerTimelineEvent[]`
  - `includeCommercial?: boolean` (mặc định `false` theo nguyên tắc Fail-Closed)
  - `title?: string` (mặc định `'Vòng đời lao động 360°'`)
- Gọi `buildWorkerTimeline(events, { includeCommercial })` để lọc và sắp xếp tăng dần theo thời gian.
- Hiển thị trạng thái rỗng rõ ràng nếu không có sự kiện.
- Mỗi sự kiện hiển thị theo dạng timeline dọc: badge danh mục (`INTAKE`, `D1`, `K03`, `COMMERCIAL`), tiêu đề, mô tả (`detail` nếu có), trạng thái (`status` nếu có), và thời gian (`timestamp`).
- Styling dùng Tailwind CSS gọn gàng (`slate-*`, `sky-*`, `emerald-*`, `amber-*`, `violet-*`).
- Không cài thêm package mới.

## Kiểm thử & Hoàn thành
- Chạy trong `web/` (dùng `;` trên PowerShell): `npm run test:unit; npm run build`
- Gọi `submit_and_exit` khi xong.
