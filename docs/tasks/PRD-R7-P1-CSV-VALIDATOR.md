# TASK: PRD-R7-P1-CSV-VALIDATOR — Bộ parse & kiểm tra dữ liệu CSV hàng loạt

- **Nguồn:** Báo cáo đánh giá Production NEVANTA L3 (24/12/2026) — P1 Hoàn thiện import Excel/CSV hàng loạt có validation
- **Assignee:** `Cline`
- **Reviewer:** `AGY`

## Mục tiêu

Tạo helper thuần TypeScript để parse và validate file CSV ứng viên hàng loạt trước khi gửi lên server, phát hiện dòng thiếu tên, SĐT không hợp lệ, hoặc trùng SĐT ngay trong cùng file.

## File được phép tạo

1. `web/src/lib/csvBatchValidator.ts`
2. `web/tests/unit/csv-batch-validator.test.ts`

## File cấm sửa

- Mọi file hiện có khác (`AGENTS.md`, `GEMINI.md`, `docs/**`, `web/package.json`, `supabase/**`).

## Yêu cầu chi tiết

1. `web/src/lib/csvBatchValidator.ts`:
   - Export interface `CsvCandidateRow { rowNumber: number; fullName: string; phone: string; sourceRowKey: string; }`
   - Export interface `CsvRowError { rowNumber: number; field: 'fullName' | 'phone'; reason: string; }`
   - Export interface `CsvValidationResult { validRows: CsvCandidateRow[]; errors: CsvRowError[]; duplicatePhones: string[]; }`
   - Export function `validateCandidateCsv(csvText: string): CsvValidationResult`
     - Bỏ qua dòng trống. Hỗ trợ header dòng đầu (`full_name,phone,source_row_key` hoặc `fullName,phone,sourceRowKey` hoặc không có header).
     - Trim dữ liệu; SĐT chuẩn hóa chỉ giữ chữ số, hợp lệ khi dài 9–12 chữ số.
     - Phát hiện trùng SĐT trong cùng file và đưa vào `duplicatePhones`.
2. `web/tests/unit/csv-batch-validator.test.ts`:
   - Test CSV rỗng, CSV có dòng hợp lệ, dòng thiếu tên, dòng SĐT sai định dạng, và dòng trùng SĐT.

## Kiểm thử bắt buộc

Chạy trong `web/`:
```powershell
npm run test:unit
npm run build
```

## Kết thúc

Báo cáo ngắn gọn file đã tạo, kết quả test/build, rồi gọi `submit_and_exit`.
