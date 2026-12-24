# Bằng chứng Điều phối Cline — Packages A–E (Tiến tới `v2.0.0`)

- **Ngày cập nhật:** `2026-12-24`
- **Branch:** `task/PLAN-SEC-04-09` (chưa push, chưa merge, không chạm Production)

## 1. Các gói công việc Cline CLI đã hoàn tất
- **Package A (`gemini-3.5-flash-lite`):**
  - `docs/sad/nevantis-sso-contract.md` (`PLAN-INT-02`)
  - `docs/sad/nevantis-lifecycle-sync-contract.md` (`PLAN-INT-03`)
  - `docs/sad/nevantis-ops-telemetry-contract.md` (`PLAN-INT-07`)
  - `docs/sad/nevantis-service-access-policy.md` (`PLAN-INT-08`)
  - `docs/quan-tri/db-monitoring-guide.md` (`PLAN-OPS-10`)
  - `docs/quan-tri/alerting-rules.md` (`PLAN-OPS-12`)
  - `CHANGELOG.md` (`PLAN-OPS-14`)
- **Package B (`gemini-3.5-flash-lite` → `gemini-3.1-flash-lite`):**
  - `web/src/core/monitoring/logger.ts` & `index.ts` (`PLAN-OPS-08`: redact PII/Token/JWT/SĐT/CCCD + `correlationId`)
  - `web/src/core/auth/index.ts`, `web/src/core/permissions/index.ts`, `web/src/config/index.ts`
  - `web/src/shared/components/VirtualList.tsx` (`PLAN-PER-10`: `computeVirtualWindow` + `overscan`) & `web/src/shared/index.ts`
  - `web/tests/unit/logger-and-virtual.test.ts`
  - *Kiểm soát an toàn:* đã xóa `node_modules/`, `package.json`, `package-lock.json` ngoài ý muốn do Cline cài ở gốc repo.
- **Package C (`gemini-3-flash-preview`):**
  - Hoàn thiện `config/index.ts` (`import.meta.env.MODE`), `VirtualList.tsx` (`computeVirtualWindow` + `overscan`), `logger-and-virtual.test.ts`.
  - Tạo kịch bản k6 (có guard chặn domain Production `nevanta.neciam.vn`): `web/tests/perf/load-test-level2-3.js`, `stress-test-level4.js`, `soak-test.js`, `README.md`.
- **Package D (`gemini-3.5-flash-lite` → `gemini-3.1-flash-lite`):**
  - Nối toàn bộ 7 barrel còn lại (`careers`, `workforce`, `job-fit`, `commercial`, `reporting`, `notification`, `admin`) vào action hooks thật + `dashboardKpi.ts` + `core/api` (`PLAN-ARC-02..05`).
- **Package E (`gemini-3.5-flash-lite`):**
  - `web/src/core/api/queryHelpers.ts` (`selectFilteredPage`: explicit columns, `eq`/`ilike`/`in`, `order`, `range`, `AbortSignal`) & export tại `core/api/index.ts`.
  - `web/src/store/scopedRefresh.ts` (`MODULE_TABLES` cho 10 phân hệ & `refreshModuleTables` tuân thủ `canReadTableForRole`).
  - `web/tests/unit/scoped-refresh-and-query.test.ts`.

## 2. Kết quả kiểm chứng độc lập (AGY — `2026-12-24`)
- `npx tsc -b --noEmit`: **PASS (exit 0)**
- `node scripts/check-module-deps.mjs`: **PASS (114 files, 0 boundary violations, 0 circular dependencies)**
- `CI=1 npm run test:unit`: **PASS (8/8 test files, 29/29 tests)**
- `npm run build`: **PASS (4.15s)**
- `npm run perf:budget`: **PASS (`initialJS gzip=159.5 KB / 170 KB`, `brotli=135.6 KB / 140 KB`, `initialCSS gzip=9.6 KB / 20 KB`)**

## 3. Hạng mục còn lại cần `NGƯỜI` / hạ tầng thật để phát hành `v2.0.0`
- Review & áp dụng migrations `0011..0014` lên **Staging** (`PLAN-AUD-04`, `PLAN-OPS-01`).
- WAF/Turnstile (`PLAN-SEC-08`), xoay vòng secret (`PLAN-SEC-10`), Backup/PITR (`PLAN-OPS-07`), kho anchor `audit_logs` độc lập (`PLAN-DAT-11`), duyệt chính sách `I18`/KMS (`PLAN-DAT-05/10`).
- Pentest có cấp phép (`PLAN-QA-04`), chạy k6 Level 1–4 & Soak trên Staging (`PLAN-QA-06..08`), DR Drill (`PLAN-QA-09..10`), UAT 73 test cases (`PLAN-QA-11`), và ký duyệt nâng version `v2.0.0` (`PLAN-QA-12`).
