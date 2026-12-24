# TASK: PRD-R2-A-P0-D1-PERIOD-IDEM — Sửa lỗi P0: D1 defaults/auto-select, PeriodLock defaults, Idempotency UUID

- **Nguồn:** Báo cáo đánh giá Production NEVANTA L3 (24/12/2026) — Mục 2.2, 2.3, 2.5
- **Assignee:** `Cline`
- **Reviewer:** `AGY`

## Mục tiêu

Loại bỏ các giá trị mặc định UAT cố định còn sót lại, ngăn tự động chọn nhầm ứng viên/đầu mối khách hàng trong xác nhận D1, và thay thế khóa idempotency dựa trên 6 số cuối điện thoại bằng UUID.

## File được phép sửa

1. `web/src/pages/ats/D1VerificationPage.tsx`
2. `web/src/pages/commercial/PeriodLockPage.tsx`
3. `web/src/store/actions/useCrmWebActions.ts`

## File cấm sửa

- `AGENTS.md`, `GEMINI.md`, `docs/**`, `.env*`, `supabase/**`, `web/package.json`.

## Yêu cầu sửa đổi chi tiết

### 1. `web/src/pages/ats/D1VerificationPage.tsx`
- Đổi `proposedD1Date` mặc định từ `'2027-04-02'` sang ngày hiện tại `new Date().toISOString().slice(0, 10)` (hoặc `''`).
- Đổi `batchCode` mặc định từ `'BATCH-DHP-20270402'` sang `''`.
- **Không** tự động chọn ứng viên đầu tiên:
  - Đổi `effectiveApp` thành `eligibleApps.find((a) => a.applicationId === selectedAppId) ?? null;`
- **Không** fallback sang đầu mối của khách hàng khác:
  - Trong `validContacts`: khi có `effectiveApp`, chỉ trả về `activeD1.filter((cc) => cc.customerId === effectiveApp.customerId)` (không fallback về `activeD1`). Khi chưa chọn `effectiveApp`, trả về `[]`.
- **Không** tự động chọn đầu mối đầu tiên:
  - Đổi `effectiveOnBehalfOf` thành chỉ khớp `onBehalfOf` trong `validContacts`, không fallback `validContacts[0]?.contactId`.
- Trong `handleCreateProposal`: nếu `!effectiveAppId` hoặc `!effectiveOnBehalfOf` thì chặn gửi và hiện toast lỗi rõ ràng.

### 2. `web/src/pages/commercial/PeriodLockPage.tsx`
- Đổi `periodCode` mặc định từ `'Q2/2027'` sang `''`.
- Đổi `asOfDate` mặc định từ `'2027-06-30'` sang `''` (hoặc ngày hiện tại `new Date().toISOString().slice(0, 10)`).

### 3. `web/src/store/actions/useCrmWebActions.ts`
- Thay thế fallback tạo `idemKey` từ 6 số cuối SĐT:
  ```ts
  const idemKey =
    payload.idempotencyKey?.trim() ||
    (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? `idem-${crypto.randomUUID()}`
      : `idem-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);
  ```

## Kiểm thử bắt buộc

Chạy trong `web/`:
```powershell
npm run test:unit
npm run build
```

## Báo cáo cuối phiên

Liệt kê: (1) file đã sửa, (2) kết quả `npm run test:unit` và `npm run build` thực tế, (3) lưu ý còn lại.
