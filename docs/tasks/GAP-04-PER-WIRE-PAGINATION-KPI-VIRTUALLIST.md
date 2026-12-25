# GAP-04 — Nối Pagination, Dashboard KPI RPC, VirtualList & Tách AuthSessionContext (`PLAN-PER-01`, `PLAN-PER-03`, `PLAN-PER-04`, `PLAN-PER-05`, `PLAN-PER-06`, `PLAN-PER-09`, `PLAN-PER-10`, `PLAN-PER-12`)

- **Mã Task:** `GAP-04`
- **Phase liên quan:** Phase 04 (`v1.3.0`)
- **Ưu tiên:** P1
- **Phụ thuộc:** `GAP-01`
- **Trạng thái:** `TODO`

---

## 1. Mục tiêu

Biến các helper hiệu năng đã có sẵn (hiện **0 trang / 0 action** gọi tới) thành mã chạy thực tế và giảm re-render toàn cục của `useNevantaStore.tsx`:

1. **Nối Server-Side Pagination, Filtering & Deduplication:**
   - Gọi `selectPage` / `selectFilteredPage` và `dedupedRequest` từ `web/src/core/api/queryHelpers.ts` vào các trang danh sách lớn:
     - `web/src/pages/ats/*`
     - `web/src/pages/employment/*`
     - `web/src/pages/commercial/*`
     - `web/src/pages/admin/AuditLogPage.tsx`
2. **Nối Backend KPI RPC:**
   - Gọi `fetchDashboardKpi` (`web/src/lib/dashboardKpi.ts` → `rpc_get_dashboard_kpi`) vào trang Dashboard / `OpsOverviewPage.tsx`, thay cho việc đếm/tính KPI trên toàn bộ mảng in-memory ở client.
3. **Nối Virtualization:**
   - Áp dụng `web/src/shared/components/VirtualList.tsx` cho các bảng/danh sách lớn có nguy cơ render hàng nghìn DOM nodes.
4. **Tách `AuthSessionContext` khỏi `useNevantaStore.tsx`:**
   - Tách state phiên đăng nhập / vai trò / phạm vi Hub thành `AuthSessionContext` riêng để thao tác dữ liệu nghiệp vụ không kích hoạt re-render toàn bộ ứng dụng.
   - Bổ sung lớp cache có phạm vi theo module (hoặc tích hợp gọn nhẹ không vượt performance budget).

---

## 2. File được phép sửa

- `web/src/core/api/queryHelpers.ts`
- `web/src/lib/dashboardKpi.ts`
- `web/src/shared/components/VirtualList.tsx`
- `web/src/store/useNevantaStore.tsx`
- `web/src/store/AuthSessionContext.tsx` *(mới)*
- `web/src/pages/ats/*`
- `web/src/pages/employment/*`
- `web/src/pages/commercial/*`
- `web/src/pages/admin/AuditLogPage.tsx`
- `web/src/pages/OpsOverviewPage.tsx` *(hoặc file Dashboard tương ứng trong `web/src/pages/`)*
- `web/tests/unit/*` *(cập nhật/bổ sung test cho pagination, KPI RPC, AuthSessionContext)*

---

## 3. File cấm sửa

- `supabase/**` *(không sửa migration `0013`/`0014` hiện có; nếu cần thêm index/RPC mới thì tách task riêng hoặc xin duyệt)*.
- `web/package.json`, `web/package-lock.json` *(không cài thêm dependency lớn làm vỡ budget khi chưa được phê duyệt)*.
- `.github/**`.
- Các tệp bảo vệ: `AGENTS.md`, `GEMINI.md`, `docs/AGY_TASK.md`, `docs/plan/**`, `docs/tasks/**`, `docs/evidence/**`, `.cline/**`, `.env*`, `supabase/.temp/**`.

---

## 4. RULE-* liên quan

- `RULE-PER-01..06`, `RULE-PER-08`, `RULE-PER-09`, `RULE-PER-11`, `RULE-PER-14`, `RULE-PER-15`: Tải theo module, invalidate có phạm vi, server-side pagination/filter/sort, deduplication, hạn chế re-render, virtualization, KPI tại backend, đo benchmark trước/sau, tuân thủ performance budget.
- `RULE-DB-08`, `RULE-DB-09`: Phân trang bắt buộc, không dùng `SELECT *` mặc định.
- `RULE-ARC-01`, `RULE-ARC-02`: Giảm phụ thuộc vào God Store `useNevantaStore.tsx`.
- `RULE-TST-01`, `RULE-TST-02`, `RULE-TST-03`: Unit & regression test cho các luồng đã nối.

---

## 5. Tiêu chí nghiệm thu (Acceptance Criteria)

- [ ] Các trang danh sách lớn (`ats/`, `employment/`, `commercial/`, `admin/AuditLogPage.tsx`) dùng `selectPage` / `selectFilteredPage` + `dedupedRequest`, không còn giới hạn cứng 1.000 dòng do thiếu phân trang.
- [ ] Trang Dashboard / `OpsOverviewPage.tsx` hiển thị KPI lấy từ `fetchDashboardKpi` (`rpc_get_dashboard_kpi`), không tải toàn bộ bảng nghiệp vụ chỉ để tính số tổng.
- [ ] Ít nhất các bảng lớn trọng yếu dùng `VirtualList.tsx` (kiểm chứng DOM node không tăng tuyến tính theo tổng số dòng).
- [ ] `AuthSessionContext` đã tách khỏi `useNevantaStore.tsx`, không gây lỗi auth/logout/switch role.
- [ ] Thao tác nghiệp vụ thông thường trên CRM/ATS chỉ phát sinh **3–10 API request** đúng module thay vì tải lại toàn bộ 78 bảng (có số đo trước/sau).
- [ ] `npx tsc -b --noEmit`, `npm run test:unit`, `npm run build` và `npm run perf:budget` (Initial JS Gzip ≤ 170 KB, Brotli ≤ 140 KB, Lazy Chunk Gzip ≤ 60 KB, CSS Gzip ≤ 20 KB) đều **PASS**.

---

## 6. Lệnh kiểm thử

Tại thư mục `web/`:
```powershell
npx tsc -b --noEmit
node scripts/check-module-deps.mjs
npm run test:unit
npm run build
npm run perf:budget
```
