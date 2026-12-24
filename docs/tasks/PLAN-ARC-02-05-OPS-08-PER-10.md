# Task Package B: Core Logger, Virtualized List & Modular Barrels (`PLAN-OPS-08`, `PLAN-PER-10`, `PLAN-ARC-02..05`)

## 1. Mục tiêu
Xây dựng các thành phần nền tảng thực tế dùng được ngay trong ứng dụng Frontend mà không làm vỡ bundle budget (`initialJS gzip <= 170 KB`, `brotli <= 140 KB`) và giữ `0` boundary violation / `0` circular dependency:
1. `PLAN-OPS-08`: Structured Logger kèm `correlation_id` và tự động che dấu PII/Token/Secret (`web/src/core/monitoring/`).
2. `PLAN-PER-10`: Component `VirtualList` gọn nhẹ (windowing) không cần thêm thư viện ngoài (`web/src/shared/components/VirtualList.tsx`).
3. `PLAN-ARC-02..05`: Hoàn thiện Typed Module Barrels cho các phân hệ còn thiếu (`careers`, `workforce`, `job-fit`, `commercial`, `reporting`, `notification`, `admin`) và `core/auth`, `core/permissions`, `config/index.ts`, `shared/index.ts`.

## 2. File được phép tạo/sửa
- `web/src/core/monitoring/logger.ts` *(mới)*
- `web/src/core/monitoring/index.ts` *(mới)*
- `web/src/core/auth/index.ts` *(mới)*
- `web/src/core/permissions/index.ts` *(mới)*
- `web/src/shared/components/VirtualList.tsx` *(mới)*
- `web/src/shared/index.ts` *(mới)*
- `web/src/config/index.ts` *(mới)*
- `web/src/modules/careers/index.ts` *(mới)*
- `web/src/modules/workforce/index.ts` *(mới)*
- `web/src/modules/job-fit/index.ts` *(mới)*
- `web/src/modules/commercial/index.ts` *(mới)*
- `web/src/modules/reporting/index.ts` *(mới)*
- `web/src/modules/notification/index.ts` *(mới)*
- `web/src/modules/admin/index.ts` *(mới)*
- `web/tests/unit/logger-and-virtual.test.ts` *(mới — unit test positive/negative cho logger PII redaction & VirtualList window calculation)*

## 3. File cấm sửa
- `web/package.json`, `web/package-lock.json` (tuyệt đối không cài dependency mới).
- `web/src/store/useNevantaStore.tsx`, `web/src/App.tsx`, `supabase/**`, `.github/**`.
- Tất cả file bảo vệ: `AGENTS.md`, `GEMINI.md`, `docs/AGY_TASK.md`, `docs/plan/**`, `docs/tasks/**`, `docs/evidence/**`, `.cline/**`, `.env*`, `supabase/.temp/**`.

## 4. Quy tắc bắt buộc
- `core/*` và `shared/*` **không được import từ `modules/*`** (phải qua `node scripts/check-module-deps.mjs` = 0 violations, 0 circular deps).
- Không dùng `any` bừa bãi, TypeScript strict phải qua `npx tsc -b --noEmit`.
- Trước khi export từ `web/src/pages/**` hoặc `web/src/lib/**` hoặc `web/src/store/actions/**`, hãy kiểm tra đường dẫn file thực tế tồn tại trong repo để không gây lỗi build.
- Logger (`logger.ts`) phải:
  - Tạo/chấp nhận `correlationId` (`crypto.randomUUID()` fallback an toàn).
  - Đệ quy redact các key nhạy cảm (case-insensitive): `password`, `token`, `secret`, `authorization`, `cookie`, `apikey`, `service_role`, `cccd`, `national_id`, `phone`, `mobile`, `email`, `otp`, `totp`, `bearer`.
  - Redact pattern chuỗi giống JWT (`eyJ...`), SĐT Việt Nam 10–11 số, CCCD 12 số khi nằm trong chuỗi message/value.
  - Xuất hàm thuần `redactSensitiveData(input)` và `createLogger(scope)`.
- `VirtualList.tsx` phải:
  - Xuất hàm thuần `computeVirtualWindow({ totalCount, itemHeight, containerHeight, scrollTop, overscan })` để unit test dễ dàng.
  - Component `<VirtualList<T> items={...} itemHeight={...} height={...} renderItem={...} overscan={...} />` chỉ render các dòng trong cửa sổ nhìn thấy + overscan.

## 5. Lệnh kiểm thử bắt buộc (chạy trong `web/`)
- `npx tsc -b --noEmit`
- `node scripts/check-module-deps.mjs`
- `npm run test:unit`
- `npm run build && npm run perf:budget`
