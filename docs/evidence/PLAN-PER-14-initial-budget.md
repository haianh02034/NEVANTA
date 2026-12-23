# Bằng chứng Tối ưu Performance Budget (`initialJS` — `PLAN-PER-14`)

- **Ngày thực hiện:** `2026-12-23`
- **Branch:** `task/PLAN-SEC-04-09`
- **File đã sửa:** [App.tsx](file:///e:/NEVANTA/web/src/App.tsx) (lazy-load `AppShell`, `PublicLayout`, `OpsOverviewPage` qua `React.lazy()` + `<Suspense>`)

## So sánh Trước / Sau thực đo (`npm run perf:budget`)

| Chỉ số | Baseline (Phase 01) | Sau tối ưu | Ngân sách | Chênh lệch | Trạng thái |
|---|---:|---:|---:|---:|---|
| **Initial JS Gzip** | `176.5 KB` | **`153.8 KB`** | `≤ 170 KB` | **`-22.7 KB`** | **PASS** |
| **Initial JS Brotli** | `148.8 KB` | **`130.5 KB`** | `≤ 140 KB` | **`-18.3 KB`** | **PASS** |
| **Initial CSS Gzip** | `9.6 KB` | **`9.6 KB`** | `≤ 20 KB` | `0.0 KB` | **PASS** |
| **UAT Leak Scan (`PLAN-SEC-04`)** | `1` leak | **`0` leak** | `0` | **`-1`** | **PASS** |

## Kiểm chứng kèm theo
- `npm run test:unit`: **PASS 12/12 tests (`807 ms`, exit `0`)**.
- `npm run build` (`tsc -b && vite build`): **PASS (`4.04s`, exit `0`)**.
