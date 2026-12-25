# GAP-01 — Chốt Migration 0015 & Hoàn Thiện Scoped Refresh (`PLAN-DB`, `PLAN-PER-02`, `PLAN-PER-12`)

- **Mã Task:** `GAP-01`
- **Phase liên quan:** Phase 03 (`v1.2.0`) & Phase 04 (`v1.3.0`)
- **Ưu tiên:** P0
- **Phụ thuộc:** Không (tiền đề cho `GAP-02`, `GAP-04`)
- **Trạng thái:** `TODO`

---

## 1. Mục tiêu

Khóa chặt toàn vẹn giao dịch lõi trên cơ sở dữ liệu (nhánh `task/T3-migration-0015`) và hoàn thiện cơ chế làm mới theo phạm vi module (`scopedRefresh.ts`) để loại bỏ việc gọi `refreshAll()` (~78 bảng) ở các action nghiệp vụ:

1. Nghiệm thu hoàn chỉnh `supabase/migrations/202612240015_t3_transaction_integrity.sql`:
   - Tuần tự hóa duyệt `D1`, chỉ tạo một placement gốc mỗi hồ sơ và giữ placement chuyển việc.
   - Tuần tự hóa kết luận `K03`, giữ lịch sử và cho phép điều chỉnh hợp lệ.
   - Chuẩn hóa khóa phí `uq_charges_entitlement_active` và backfill theo SRS 07 §3.1.
   - Chặn ghi chi phí vào kỳ thương mại đã khóa (logic chốt kỳ phí thuộc `0016` chờ quyết định nghiệp vụ).
2. Hoàn thiện `web/src/store/scopedRefresh.ts`:
   - Bổ sung đủ **22 bảng còn thiếu** (từ 56 bảng hiện có lên **78/78 bảng** trong store) và ánh xạ rõ **4 cặp cha–con** để không bỏ sót dữ liệu liên đới.
   - Bảo đảm `refreshModuleTables(moduleId, roleId, fetcher?)` tuân thủ chặt `canReadTableForRole`.
3. Nối `refreshModuleTables` thay thế `refreshAll()` vào **8 file** action trong `web/src/store/actions/*.ts`:
   - `useAtsActions.ts`, `useCrmWebActions.ts`, `useEmploymentActions.ts`, `useFinanceActions.ts`, `useGovernanceActions.ts`, `useNotificationActions.ts`, `usePartnerActions.ts`, `useQualityActions.ts`.

---

## 2. File được phép sửa

- `web/src/store/scopedRefresh.ts`
- `web/src/store/useNevantaStore.tsx`
- `web/src/store/actions/useAtsActions.ts`
- `web/src/store/actions/useCrmWebActions.ts`
- `web/src/store/actions/useEmploymentActions.ts`
- `web/src/store/actions/useFinanceActions.ts`
- `web/src/store/actions/useGovernanceActions.ts`
- `web/src/store/actions/useNotificationActions.ts`
- `web/src/store/actions/usePartnerActions.ts`
- `web/src/store/actions/useQualityActions.ts`
- `web/tests/unit/scoped-refresh-and-query.test.ts`
- `supabase/migrations/202612240015_t3_transaction_integrity.sql` *(chỉ khi cần sửa lỗi phát hiện bởi `t3_migration_0015.py`)*
- `supabase/tests/t3_migration_0015.py` *(chỉ khi cần bổ sung assertion, tuyệt đối không nới lỏng)*

---

## 3. File cấm sửa

- Toàn bộ migration cũ (`supabase/migrations/202612110001..202612230014*.sql`).
- `web/package.json`, `web/package-lock.json`, `.github/**`.
- Các tệp điều phối và cấu hình bảo vệ: `AGENTS.md`, `GEMINI.md`, `docs/AGY_TASK.md`, `docs/plan/**`, `docs/tasks/**`, `docs/evidence/**`, `.cline/**`, `.env*`, `supabase/.temp/**`.
- Không chạy lệnh hoặc migration lên Production / Staging từ xa.

---

## 4. RULE-* liên quan

- `RULE-DB-03`, `RULE-DB-06`, `RULE-DB-07`, `RULE-DB-11`, `RULE-DB-12`: Migration có version, transaction nguyên tử, ràng buộc duy nhất/FK, idempotency, kiểm soát khóa ngắn.
- `RULE-BUS-01`, `RULE-BUS-05`, `RULE-BUS-07`: Thực thi business rules ở DB, giữ lịch sử, chống race condition.
- `RULE-PER-01`, `RULE-PER-02`: Tải dữ liệu theo từng module, invalidate cache có phạm vi, cấm gọi `refreshAll()` mặc định.
- `RULE-SEC-01`, `RULE-SEC-03`, `RULE-SEC-04`: Deny by default, tôn trọng `canReadTableForRole` và RLS tại DB.
- `RULE-TST-01`, `RULE-TST-03`, `RULE-TST-07`, `RULE-TST-10`: Positive/negative cases, kiểm thử race condition và lưu evidence thật.

---

## 5. Tiêu chí nghiệm thu (Acceptance Criteria)

- [ ] `python supabase/tests/t3_migration_0015.py` đạt **`8/8` PASS** trên cơ sở dữ liệu local dùng một lần đã áp dụng `0015`.
- [ ] `MODULE_TABLES` trong `web/src/store/scopedRefresh.ts` bao phủ **78/78 bảng** trong store và **4 cặp cha–con** (có unit test xác nhận không trùng/thiếu bảng).
- [ ] Toàn bộ **8/8 file** trong `web/src/store/actions/*.ts` chuyển sang gọi `refreshModuleTables` (hoặc scoped invalidation), không còn gọi `refreshAll()` sau thao tác đơn lẻ.
- [ ] Không làm suy yếu RLS, `canReadTableForRole` hoặc logic nghiệp vụ `D1` / `K03` / `entitlement_key` / khóa kỳ bất biến.
- [ ] `npx tsc -b --noEmit`, `npm run test:unit`, `npm run build`, `npm run perf:budget` và `node scripts/check-module-deps.mjs` đều **PASS**.
- [ ] Ghi rõ bằng chứng lệnh đã chạy và xác nhận trạng thái nhánh `task/T3-migration-0015`.

---

## 6. Lệnh kiểm thử

Tại thư mục gốc repo (DB local Docker dùng một lần):
```powershell
python supabase/tests/t3_migration_0015.py nevanta_t3_after
```

Tại thư mục `web/`:
```powershell
npx tsc -b --noEmit
node scripts/check-module-deps.mjs
npm run test:unit
npm run build
npm run perf:budget
```
