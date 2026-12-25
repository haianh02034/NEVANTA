# GAP-06 — Hoàn Thiện CI/CD Gates (`dev`, ESLint, Postgres Clean Migration Test) (`PLAN-OPS-02`, `PLAN-OPS-03`, `PLAN-OPS-06`)

- **Mã Task:** `GAP-06`
- **Phase liên quan:** Phase 06 (`v1.5.0`)
- **Ưu tiên:** P1
- **Phụ thuộc:** `GAP-03`, `GAP-05`
- **Trạng thái:** `TODO`

---

## 1. Mục tiêu

Nâng cấp pipeline CI/CD hiện có (`.github/workflows/ci-release-gates.yml`) để khép kín các cổng kiểm soát tự động trước khi phát hành:

1. **Bổ sung nhánh `dev`:**
   - Thêm `dev` vào trigger `push` và `pull_request` trong `.github/workflows/ci-release-gates.yml` (hiện chỉ có `[main, dev-deploy]`).
2. **Cấu hình ESLint (`npm run lint`):**
   - Thêm cấu hình ESLint tương thích TypeScript/React trong `web/` và script `"lint"` trong `web/package.json` *(cần phê duyệt trước khi cài gói devDependency ESLint nếu chưa có)*.
   - Gắn bước `npm run lint` và `node scripts/check-module-deps.mjs` vào CI.
3. **Automated Database Migration Testing (`PLAN-OPS-06`):**
   - Thêm job CI chạy **PostgreSQL 15 container sạch**, áp dụng tuần tự toàn bộ `supabase/migrations/202612110001..latest` từ đầu, kiểm tra schema/RLS cơ bản (`supabase/scripts/db-health-check.sql`) và chạy các test hồi quy (`supabase/tests/t3_migration_0015.py` nếu tương thích).
4. **Mở rộng cổng kiểm thử:**
   - Bổ sung job `test:integration` (và `test:e2e` theo môi trường runner phù hợp) vào workflow phát hành, đảm bảo mọi cổng thất bại đều chặn merge/release.

---

## 2. File được phép sửa

- `.github/workflows/ci-release-gates.yml`
- `.github/workflows/perf-budget.yml` *(nếu cần đồng bộ trigger nhánh `dev`)*
- `web/package.json` *(thêm script `lint`, devDependency ESLint sau khi được duyệt)*
- `web/package-lock.json` *(chỉ cập nhật khi được duyệt cài ESLint)*
- `web/eslint.config.*` *(hoặc `.eslintrc.*` — mới)*
- `supabase/scripts/ci-apply-migrations.sh` *(mới — chỉ nếu cần script áp dụng migration tuần tự trong CI)*

---

## 3. File cấm sửa

- Toàn bộ migration cũ (`supabase/migrations/*.sql`).
- Không kết nối CI tới Production database hoặc dùng secret Production trong PR từ fork.
- Không tắt các cổng SAST, Secret Scanning (`.gitleaks.toml`), SCA hoặc `perf:budget` hiện có.
- Các tệp bảo vệ: `AGENTS.md`, `GEMINI.md`, `docs/AGY_TASK.md`, `docs/plan/**`, `docs/tasks/**`, `docs/evidence/**`, `.cline/**`, `.env*`, `supabase/.temp/**`.

---

## 4. RULE-* liên quan

- `RULE-OPS-01..06`, `RULE-OPS-13`: Nhánh riêng, PR review, bảo vệ nhánh chính, SAST/SCA/secret scanning, lockfile, tách môi trường, tự động hóa release gates.
- `RULE-DB-03`, `RULE-DB-04`: Migration có version và kiểm thử tự động trên DB sạch trước khi lên Staging/Production.
- `RULE-COD-09`, `RULE-COD-11`: ESLint/formatter thống nhất, kiểm soát dependency & lockfile.
- `RULE-TST-06`, `RULE-TST-11`: Integration test trong CI, không bỏ qua test thất bại.

---

## 5. Tiêu chí nghiệm thu (Acceptance Criteria)

- [ ] `.github/workflows/ci-release-gates.yml` kích hoạt đầy đủ trên `push` và `pull_request` đối với nhánh `main`, `dev` và `dev-deploy`.
- [ ] `npm run lint` hoạt động trong `web/` và chạy **PASS** trong CI (0 lỗi ESLint).
- [ ] `node scripts/check-module-deps.mjs` chạy trong CI và chặn merge nếu có circular/cross-module internal import.
- [ ] Job PostgreSQL 15 sạch áp dụng thành công **100% migrations** từ `0001` tới bản mới nhất, không có lỗi SQL.
- [ ] `test:integration` chạy trong CI (và `test:e2e` có job thực thi hoặc nightly/RC gate được ghi rõ).
- [ ] Xác minh không có secret Production hoặc dữ liệu thật nào bị lộ trong file workflow/log CI.

---

## 6. Lệnh kiểm thử

Tại thư mục `web/`:
```powershell
npm run lint
npx tsc -b --noEmit
node scripts/check-module-deps.mjs
npm run test:unit
npm run build
npm run perf:budget
```

Kiểm tra cú pháp workflow YAML (nếu có `actionlint` / `yamllint` hoặc chạy thử trên GitHub Actions nhánh riêng):
```powershell
git diff .github/workflows/
```
