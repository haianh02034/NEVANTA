# Chính sách Sao lưu & Point-in-Time Recovery (PITR) — NEVANTA L3 (`PLAN-OPS-07`)

- **Phiên bản:** `v1.0` · **Ngày:** `2026-12-23`
- **Quy tắc liên quan:** `RULE-OPS-11`, `RULE-DB-15`, `RULE-TST-09`, `SRS-OPS-03`
- **Trạng thái:** Dự thảo chính sách; chờ `NGƯỜI` kích hoạt PITR trên hạ tầng Supabase Production và phê duyệt ngưỡng cuối cùng (`A02-4`).

## 1. Mục tiêu Khôi phục Tham chiếu (chờ phê duyệt theo `A02-4`)
- **RPO mục tiêu:** `≤ 15 phút`
- **RTO mục tiêu:** `≤ 60 phút`

## 2. Nguyên tắc Bảo vệ & Tách biệt
1. **Sao lưu tự động hàng ngày** kết hợp **PITR** liên tục cho database Production.
2. **Tách biệt bản sao lưu khỏi dữ liệu gốc (`RULE-OPS-11`):** lưu bản xuất mã hóa định kỳ tại kho lưu trữ độc lập ngoài project DB chính.
3. **Tách khóa mã hóa L4:** khóa giải mã PII (`person_pii_sym_key`, `person_pii_hmac_key`) phải được quản lý/xoay vòng riêng theo chính sách Secret Manager (`PLAN-DAT-05`), không lưu plaintext chung với bản backup thông thường.

## 3. Kiểm thử Khôi phục Thực tế (`PLAN-QA-09`)
Mỗi quý (và bắt buộc 1 lần trước Go-Live `v2.0.0`), khôi phục bản backup sang một database độc lập và đối chiếu:
- Số dòng các bảng cốt lõi (`persons`, `applications`, `placements`, `charges`, `period_snapshots`).
- Tính toàn vẹn chuỗi băm `audit_logs` (`prev_hash` / `record_hash`).
- Khả năng giải mã `person_pii` hợp lệ (và giữ nguyên nguyên tắc Fail-Closed).
- Thời gian thực tế đạt `RTO` / `RPO` mục tiêu.
