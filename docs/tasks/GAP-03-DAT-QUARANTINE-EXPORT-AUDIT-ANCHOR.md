# GAP-03 — Cách Ly Upload Tài Liệu, Kiểm Soát Export & Neo Audit Log (`PLAN-DAT-05`, `PLAN-DAT-07`, `PLAN-DAT-08`, `PLAN-DAT-11`)

- **Mã Task:** `GAP-03`
- **Phase liên quan:** Phase 03 (`v1.2.0`)
- **Ưu tiên:** P1
- **Phụ thuộc:** `GAP-02`
- **Trạng thái:** `TODO`

---

## 1. Mục tiêu

Hoàn thiện các lớp bảo vệ dữ liệu cá nhân (L3/L4) còn thiếu trong Phase 03 của `docs/plan/NEVANTA_L3_Ke_hoach_nang_cap.md`:

1. **Upload tài liệu/CV cách ly & quét mã độc (`PLAN-DAT-08`):**
   - Triển khai Edge Function trong `supabase/functions/` xử lý vòng đời trạng thái `QUARANTINED → CLEAN → SYNCED` (hoặc `REJECTED` khi nghi ngờ).
   - Kiểm tra MIME type thực tế (magic bytes), kích thước giới hạn, từ chối mở file trực tiếp khi còn `QUARANTINED`.
2. **Kiểm soát Export dữ liệu phía server (`PLAN-DAT-07`):**
   - Hoàn thiện RPC/Edge Function kiểm soát hạn mức export, bắt buộc phê duyệt `ACT-12` cho dữ liệu L2/L3, ghi audit log và chặn client tải toàn bộ bảng không giới hạn.
   - Nối UI export vào RPC/endpoint mới thay vì export trực tiếp từ mảng in-memory lớn.
3. **Neo xác thực Audit Log độc lập (`PLAN-DAT-11`):**
   - Xây dựng script/Edge Function xuất định kỳ chuỗi `record_hash` của `audit_logs` ra kho lưu trữ độc lập ngoài Database (append-only / signed manifest) để phát hiện giả mạo dữ liệu lịch sử.
4. **Chuẩn bị hàm xoay vòng khóa mã hóa theo lô (`PLAN-DAT-05`):**
   - Bổ sung hàm RPC/script tái mã hóa theo lô (`batch re-encryption`) tương thích với `key_version` trên `private_secrets.app_keys` (migration `0014`), không khóa toàn bảng kéo dài.

---

## 2. File được phép sửa

- `supabase/functions/document-quarantine/index.ts` *(mới)*
- `supabase/functions/export-guard/index.ts` *(mới)*
- `supabase/functions/audit-hash-anchor/index.ts` *(mới)*
- `supabase/migrations/<timestamp>_gap03_dat_controls.sql` *(migration mới — không sửa migration cũ)*
- `supabase/scripts/audit-anchor-verify.mjs` *(mới — công cụ kiểm chứng chuỗi hash đã neo)*
- `web/src/core/security/*` *(helper gọi upload/export guard)*
- `web/src/pages/*` *(chỉ các trang có nút upload CV hoặc export dữ liệu cần nối guard)*
- `web/tests/unit/dat-controls.test.ts` *(mới)*

---

## 3. File cấm sửa

- Toàn bộ migration cũ (`supabase/migrations/202612110001..202612240015*.sql`).
- Không vô hiệu hóa RLS, masking (`v_persons_masked`) hoặc kiểm tra `aal2` trong `rpc_reveal_person_pii`.
- Không đưa dữ liệu cá nhân thật của người lao động vào mã nguồn, fixture hoặc test.
- Các tệp bảo vệ: `AGENTS.md`, `GEMINI.md`, `docs/AGY_TASK.md`, `docs/plan/**`, `docs/tasks/**`, `docs/evidence/**`, `.cline/**`, `.env*`, `supabase/.temp/**`.

---

## 4. RULE-* liên quan

- `RULE-DAT-01..05`, `RULE-DAT-08..12`: Phân loại L0–L4, mã hóa PII, masking, xoay vòng khóa, kiểm soát export/download, cách ly & quét mã độc tài liệu, bảo vệ audit log, fail-closed.
- `RULE-DB-01`, `RULE-DB-03`, `RULE-DB-06`, `RULE-DB-12`: RLS bắt buộc, migration có version, transaction nguyên tử, tránh lock dài.
- `RULE-SEC-01`, `RULE-SEC-03`, `RULE-SEC-07`: Deny by default, kiểm quyền server-side, kiểm soát `SECURITY DEFINER`.
- `RULE-BUS-03`, `RULE-BUS-05`: Maker–Checker cho `ACT-12`, bất biến lịch sử audit.
- `RULE-TST-01`, `RULE-TST-03`, `RULE-TST-06`: Unit & integration test cho positive/negative cases (file giả đuôi, export vượt hạn mức, chuỗi hash bị sửa).

---

## 5. Tiêu chí nghiệm thu (Acceptance Criteria)

- [ ] Tài liệu tải lên luôn khởi tạo ở trạng thái `QUARANTINED`; chỉ chuyển sang `CLEAN`/`SYNCED` sau khi vượt qua kiểm tra loại file/kích thước/quét mã độc (fail-closed khi lỗi scanner).
- [ ] Export dữ liệu L2/L3 đi qua kiểm tra server-side (hạn mức + quyền/phê duyệt `ACT-12` + ghi audit log); yêu cầu vượt quyền hoặc vượt hạn mức bị từ chối.
- [ ] Có cơ chế xuất `record_hash` của `audit_logs` ra manifest ký số/append-only độc lập và script kiểm chứng phát hiện được thay đổi trái phép.
- [ ] Có hàm tái mã hóa theo lô (`key_version` cũ → mới) chạy idempotent và không gây lock toàn bảng.
- [ ] Không có PII thật, secret hoặc khóa mã hóa trong code, log, hay test.
- [ ] `npx tsc -b --noEmit`, `npm run test:unit`, `npm run build`, `npm run perf:budget` đều **PASS**; test SQL/Edge Function chạy đạt trên môi trường local dùng một lần.

---

## 6. Lệnh kiểm thử

Tại thư mục `web/`:
```powershell
npx tsc -b --noEmit
npm run test:unit
npm run build
npm run perf:budget
```

Tại thư mục gốc repo (khi chạy trên local Docker dùng một lần):
```powershell
node supabase/scripts/audit-anchor-verify.mjs --help
```
*(Bổ sung lệnh test SQL/Edge Function tương ứng sau khi triển khai migration & function.)*
