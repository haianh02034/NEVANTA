# Task Package E: Scoped Table Refresh & Server-Side Filter/Sort Helper (`PLAN-PER-02`, `PLAN-PER-05`, `PLAN-PER-12`)

## 1. Mục tiêu
Xây dựng hai module nền tảng gọn nhẹ, an toàn, có unit test đầy đủ để từng phân hệ chuyển từ `refreshAll()` (78 truy vấn) sang làm mới đúng phạm vi phân hệ (3–10 truy vấn) và lọc/sắp xếp/phân trang phía server:
1. `web/src/core/api/queryHelpers.ts`: hàm `selectFilteredPage<T>` (explicit columns, `eq`, `ilike`, `in`, `order`, `range` pagination, `AbortSignal` tùy chọn, trả `{ rows, total, page, pageSize, hasMore }`).
2. `web/src/store/scopedRefresh.ts`: bảng ánh xạ `MODULE_TABLES` cho 10 phân hệ (`crm`, `careers`, `ats`, `vms`, `job-fit`, `workforce`, `commercial`, `reporting`, `notification`, `admin`) và hàm `refreshModuleTables(moduleId, roleId, fetcher?)` tuân thủ chặt `canReadTableForRole` (bỏ qua bảng không có quyền, không tải chéo phân hệ).
3. `web/tests/unit/scoped-refresh-and-query.test.ts`: unit test positive & negative.

## 2. File được phép tạo/sửa
- `web/src/core/api/queryHelpers.ts` *(mới)*
- `web/src/core/api/index.ts` *(chỉ bổ sung export từ `./queryHelpers`)*
- `web/src/store/scopedRefresh.ts` *(mới)*
- `web/tests/unit/scoped-refresh-and-query.test.ts` *(mới)*

## 3. File cấm sửa
- `web/src/store/useNevantaStore.tsx`, `web/package.json`, `web/package-lock.json`, `supabase/**`, `.github/**`.
- Tất cả file bảo vệ (`AGENTS.md`, `GEMINI.md`, `docs/**`, `.cline/**`, `.env*`, `supabase/.temp/**`).

## 4. Quy tắc bắt buộc
- `core/*` **không được import từ `modules/*` hoặc `store/*`**. (`queryHelpers.ts` chỉ import `supabase` từ `../../lib/supabase` và tự định nghĩa interface cần thiết.)
- `scopedRefresh.ts` import `canReadTableForRole` từ `../lib/rbac` và `selectForRole` từ `./nevantaStoreTypes` (hoặc nhận `fetcher` injectable để dễ test).
- Mỗi phân hệ trong `MODULE_TABLES` chỉ chứa **3–12 tên bảng thực tế** (không được sao chép cả 78 bảng).
- Không dùng `SELECT *` mặc định (`columns` là tham số bắt buộc, throw Error nếu rỗng hoặc chỉ chứa `*`).
- Unit test phải `import { describe, it, expect, vi } from 'vitest';`.

## 5. Lệnh kiểm tra bắt buộc (trong `web/`)
- `npx tsc -b --noEmit`
- `node scripts/check-module-deps.mjs`
- `npm run test:unit`
