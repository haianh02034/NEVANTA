# PRD-R13: CSV Batch Import Preview Panel Component

## Mục tiêu
Tạo component UI độc lập `CsvImportPreviewPanel.tsx` tái sử dụng helper `validateCandidateCsv` từ `../../lib/csvBatchValidator` để cho phép nhân viên dán hoặc tải lên file CSV ứng viên, xem trước các dòng hợp lệ, các dòng lỗi chi tiết và số điện thoại bị trùng trước khi xác nhận gửi dữ liệu.

## File được phép sửa / tạo
- Tạo mới: `web/src/components/ui/CsvImportPreviewPanel.tsx`

## File cấm sửa
- Tất cả các file khác (không đọc/sửa `useNevantaStore.tsx`, `AppShell.tsx`, `package.json`, v.v.).

## Yêu cầu kỹ thuật
- Export `interface CsvImportPreviewPanelProps`:
  - `onConfirm?: (rows: CsvCandidateRow[]) => void | Promise<void>`
  - `title?: string` (mặc định `'Nhập hàng loạt ứng viên (CSV)'`)
  - `submitting?: boolean`
- Có `<textarea>` để dán nội dung CSV (format: `full_name,phone,source_row_key`) và `<input type="file" accept=".csv,text/csv" />` để đọc file CSV từ máy.
- Tự động gọi `validateCandidateCsv(csvText)` khi nội dung thay đổi.
- Hiển thị tóm tắt: Số dòng hợp lệ, Số lỗi, Số SĐT trùng.
- Hiển thị bảng xem trước các dòng hợp lệ (`rowNumber`, `fullName`, `phone`, `sourceRowKey`) và danh sách lỗi (`rowNumber`, `field`, `reason`).
- Nút `Xác nhận nhập ({validRows.length} dòng)` bị vô hiệu hóa khi `validRows.length === 0` hoặc `submitting === true`.
- Styling Tailwind CSS gọn gàng (`slate-*`, `emerald-*`, `amber-*`, `rose-*`).
- Không cài thêm package mới.

## Kiểm thử & Hoàn thành
- Chạy trong `web/` (dùng `;` trên PowerShell): `npm run test:unit; npm run build`
- Gọi `submit_and_exit` khi xong.
