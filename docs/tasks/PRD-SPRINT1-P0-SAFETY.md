# TASK: PRD-SPRINT1-P0-SAFETY — Khắc phục 5 lỗi P0 toàn vẹn dữ liệu & định danh

- **Nguồn ưu tiên:** `docs/plan/NEVANTA_L3_Production_Readiness_2026-12-24.md`
- **Các mã xử lý:** `PRD-01`, `PRD-03`, `PRD-04`, `PRD-05`, `PRD-07`
- **Assignee:** `Cline`
- **Reviewer:** `AGY`

## Mục tiêu

Loại bỏ toàn bộ hành vi tự tạo dữ liệu giả, fallback định danh mẫu, tự chọn bằng chứng D1, mặc định xác nhận K03 và gán cứng giá trị lương/ngày phỏng vấn/lý do chuyển JD trên nhánh `dev`.

## File được phép sửa

1. `web/src/pages/admin/IntegrationsPage.tsx` (`PRD-01`)
2. `web/src/lib/auth.ts` (`PRD-03`)
3. `web/src/pages/ats/D1VerificationPage.tsx` (`PRD-04`)
4. `web/src/pages/employment/K03ReconciliationPage.tsx` (`PRD-05`)
5. `web/src/pages/ats/PipelinePage.tsx` (`PRD-07`)
6. Các file unit test liên quan trong `web/tests/unit/**` (nếu cần bổ sung test cho `roleProfileFromContext` hoặc các helper validation).

## File cấm sửa

- `AGENTS.md`, `GEMINI.md`, `docs/**`, `.env*`, `supabase/.temp/**`, `web/package.json` (không cài thêm package).

## Yêu cầu sửa đổi chi tiết

### 1. `PRD-01` — `web/src/pages/admin/IntegrationsPage.tsx` (`handleRetryFailedBatch`, ~dòng 223–245)
- **Hiện trạng:** Khi `full_name` trống hoặc `phone` ngắn hơn 8 ký tự, code tự điền ``Ứng viên cập nhật ${l.sourceRowKey}`` và `'0909888777'`, đồng thời ép `force_conflict: false, status: 'OK'`.
- **Yêu cầu sửa:**
  - **Không** tự bổ sung tên/số điện thoại mẫu và **không** ép `status: 'OK'` / `force_conflict: false`.
  - Lọc/kiểm tra các dòng của batch: nếu còn dòng thiếu `full_name` hoặc `phone` không hợp lệ (< 8 ký tự sau trim), **dừng gửi** và hiển thị toast lỗi rõ ràng nêu rõ số dòng còn thiếu dữ liệu hợp lệ cần người dùng sửa trước khi nhập lại.
  - Chỉ gửi `ingestBatch` với payload thực tế của từng dòng.

### 2. `PRD-03` — `web/src/lib/auth.ts` (`roleProfileFromContext`, ~dòng 151–165)
- **Hiện trạng:** Khi match `ROLE_PROFILES` theo `roleId`, trả về `{ ...matched, userName, email, hubScope, readOnly, mfaEnabled }` — không ghi đè `userId` và `roleId` từ `ctx`.
- **Yêu cầu sửa:**
  - Luôn ghi đè `userId: ctx.userId` và `roleId` từ `ctx` (nếu `ctx.roleId` hợp lệ), và luôn dùng `hubScope: ctx.hubScope` (không fallback về `matched.hubScope` khi `ctx.hubScope` rỗng — tránh mở rộng quyền ngoài phạm vi được cấp).
  - Không để thông tin định danh tài khoản mẫu lọt vào phiên thật.

### 3. `PRD-04` — `web/src/pages/ats/D1VerificationPage.tsx` (`effectiveEvidenceId`, ~dòng 114–117 & `handleCreateProposal`)
- **Hiện trạng:** `effectiveEvidenceId` tự chọn bằng chứng D1 đầu tiên hoặc fallback chuỗi cứng `'EVD-D1-CHAMCONG-20270402.pdf'`.
- **Yêu cầu sửa:**
  - Bỏ hoàn toàn fallback cứng `'EVD-D1-CHAMCONG-20270402.pdf'` và bỏ việc tự chọn bằng chứng của hồ sơ khác.
  - `effectiveEvidenceId` chỉ nhận `evidenceFile` do người dùng chọn (đã tồn tại trong `evidences`).
  - Trong `handleCreateProposal`, nếu `!effectiveEvidenceId` thì chặn gửi và hiện toast lỗi yêu cầu chọn bằng chứng D1 hợp lệ.

### 4. `PRD-05` — `web/src/pages/employment/K03ReconciliationPage.tsx` (~dòng 82–84)
- **Hiện trạng:** `workingAtCustomer`, `workingAnywhere`, `hasVerifiedEvidence` mặc định đều là `'true'`.
- **Yêu cầu sửa:**
  - Đổi giá trị khởi tạo ban đầu sang `''` (chưa xác minh) hoặc `'false'` (phù hợp với select/validation hiện có của trang — ưu tiên `''` và chặn submit kèm toast nếu chưa chọn trạng thái xác minh).
  - Giữ nguyên logic backend/RPC hiện tại.

### 5. `PRD-07` — `web/src/pages/ats/PipelinePage.tsx` (~dòng 105, 107, 112–114, 202–225)
- **Hiện trạng:**
  - `interviewAt` mặc định `'2027-04-05T09:00'`
  - `offerSalary` mặc định `'11500000'`
  - `migrateReason` mặc định `'Chuyển ứng viên sang JD v2 có phụ cấp ca đêm mới theo nguyện vọng.'`
  - Khi `OFFERED`: `offer_salary: Number(offerSalary) || 10000000`
- **Yêu cầu sửa:**
  - Đổi giá trị khởi tạo `interviewAt`, `offerSalary`, `migrateReason` về chuỗi rỗng `''`.
  - Trong `handleConfirmTransitionModal`:
    - Với `INTERVIEWING`: kiểm tra `interviewAt` hợp lệ (không rỗng, `Number.isFinite(new Date(interviewAt).getTime())`), nếu không hợp lệ thì báo toast lỗi và return.
    - Với `OFFERED`: kiểm tra `Number(offerSalary)` phải là số hữu hạn `> 0`, bỏ hoàn toàn fallback `|| 10000000`; nếu không hợp lệ thì báo toast lỗi và return.
  - Trong `handleMigrateJd`: kiểm tra `migrateReason.trim()` không rỗng; nếu rỗng thì báo toast lỗi và return.

## Lệnh kiểm thử bắt buộc

Chạy trong thư mục `web/`:
```powershell
npm run test:unit
npm run build
```

## Báo cáo cuối phiên

Liệt kê: (1) các file đã sửa, (2) kết quả chạy `npm run test:unit` và `npm run build` thực tế, (3) lưu ý/rủi ro còn lại nếu có.
