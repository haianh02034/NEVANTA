# GAP-05 — Refactor Thật Vào `modules/*` & Kiểm Tra Circular Dependencies (`PLAN-ARC-01..06`)

- **Mã Task:** `GAP-05`
- **Phase liên quan:** Phase 05 (`v1.4.0`)
- **Ưu tiên:** P1
- **Phụ thuộc:** `GAP-04`
- **Trạng thái:** `TODO`

---

## 1. Mục tiêu

Chuyển từ cấu trúc barrel re-export 2 dòng hiện tại trong `web/src/modules/*/index.ts` sang **Modular Monolith thực thụ** theo đúng thiết kế trong `docs/plan/NEVANTA_L3_Ke_hoach_nang_cap.md` (Phase 05) và `docs/sad/ADR-001-modular-monolith.md`:

1. Di chuyển mã nguồn thực tế từ `web/src/pages/*`, `web/src/store/actions/*`, `web/src/lib/mappers/*` vào 10 module nghiệp vụ:
   `web/src/modules/{crm,careers,ats,vms,job-fit,workforce,commercial,reporting,notification,admin}/`
   Mỗi module có cấu trúc phân lớp rõ ràng: `api/`, `queries/`, `mutations/`, `types/`, `components/`, `validation/`, `tests/` (và `index.ts` là public API duy nhất).
2. Cập nhật router/imports để truy cập module qua public `index.ts` thay vì import sâu vào nội bộ module khác.
3. Mở rộng `web/scripts/check-module-deps.mjs` (và đăng ký script kiểm tra trong `web/package.json`) để tự động phát hiện và fail build khi có:
   - **Circular dependencies** (`0 circular dependencies`).
   - **Cross-module internal imports** (`0 cross-module internal imports`).
   - `core/*` hoặc `shared/*` import ngược từ `modules/*` hoặc `store/*`.

---

## 2. File được phép sửa

- `web/src/modules/**`
- `web/src/pages/**` *(chỉ giữ thin wrapper re-export nếu cần tương thích tạm thời trong quá trình migration)*
- `web/src/store/actions/**` *(di chuyển sang `modules/*/mutations` hoặc `queries`)*
- `web/src/lib/mappers/**` *(di chuyển sang module tương ứng)*
- `web/src/app/**` *(cập nhật router/provider imports)*
- `web/scripts/check-module-deps.mjs`
- `web/package.json` *(chỉ thêm script `check:deps` nếu chưa có; không thêm dependency mới)*
- `web/tests/unit/**` *(cập nhật đường dẫn import nếu file nguồn được di chuyển)*

---

## 3. File cấm sửa

- `supabase/**`, `.github/**` *(tích hợp CI thực hiện ở `GAP-06`)*.
- Không thay đổi logic nghiệp vụ, RBAC/RLS hoặc hợp đồng API trong quá trình refactor cấu trúc.
- Các tệp bảo vệ: `AGENTS.md`, `GEMINI.md`, `docs/AGY_TASK.md`, `docs/plan/**`, `docs/tasks/**`, `docs/evidence/**`, `.cline/**`, `.env*`, `supabase/.temp/**`.

---

## 4. RULE-* liên quan

- `RULE-ARC-01..06`, `RULE-ARC-09`: Phân tách theo business module, tách UI/logic/data access, public API contract rõ ràng, kiểm soát hướng phụ thuộc, cấm circular dependencies, không phá vỡ nghiệp vụ hiện có.
- `RULE-COD-03`, `RULE-COD-04`, `RULE-COD-08`, `RULE-COD-12`: Trách nhiệm rõ ràng, đặt tên chuẩn, dọn dead code đã xác minh, giữ đúng phạm vi.
- `RULE-PER-01`, `RULE-PER-05`, `RULE-PER-15`: Lazy loading theo module, không làm vỡ performance budget.
- `RULE-TST-02`: Regression test đầy đủ sau khi di chuyển file.

---

## 5. Tiêu chí nghiệm thu (Acceptance Criteria)

- [ ] Toàn bộ 10 phân hệ trong `web/src/modules/*` chứa mã nguồn thực tế (không còn là barrel re-export 2 dòng trỏ ngược về `store/actions/*`).
- [ ] `node scripts/check-module-deps.mjs` báo **`0 circular dependencies`** và **`0 cross-module internal imports`**, đồng thời đảm bảo `core/*` và `shared/*` không import từ `modules/*`.
- [ ] Toàn bộ lazy route vẫn tách chunk hợp lệ và không vượt Performance Budget (`npm run perf:budget`).
- [ ] Không phát sinh lỗi TypeScript (`npx tsc -b --noEmit`).
- [ ] `npm run test:unit` và `npm run build` đều **PASS** với cùng hoặc cao hơn số lượng test trước refactor.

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
