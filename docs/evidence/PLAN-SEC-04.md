# Bằng chứng `PLAN-SEC-04` — Chặn `VITE_UAT_PASSWORD` & UAT Switcher khỏi Production Bundle

- **Ngày thực hiện:** `2026-12-23`
- **Branch:** `task/PLAN-SEC-04-09`
- **Trạng thái:** **PASS (Local Production Build Clean — 0 Leaks)**

## 1. File đã sửa
- [supabase.ts](file:///e:/NEVANTA/web/src/lib/supabase.ts): vô hiệu hóa `isUatSwitcherEnabled()` và `getUatPassword()` khi `import.meta.env.PROD === true`.
- [auth.ts](file:///e:/NEVANTA/web/src/lib/auth.ts): chặn `switchUatRole` khi `import.meta.env.PROD` và gỡ tên biến môi trường khỏi thông báo lỗi phía người dùng (`RULE-API-09`).
- [vite.config.ts](file:///e:/NEVANTA/web/vite.config.ts): fail-fast abort khi `mode === 'production'` mà còn `VITE_ENABLE_UAT_SWITCHER=true` hoặc `VITE_UAT_PASSWORD`.
- [check-perf-budget.mjs](file:///e:/NEVANTA/web/scripts/check-perf-budget.mjs): quét tĩnh `dist/assets/*.js` phát hiện rò rỉ chuỗi `VITE_UAT_PASSWORD` / `VITE_ENABLE_UAT_SWITCHER`.
- `web/.env.local`: đã gỡ **2** khóa UAT (`VITE_ENABLE_UAT_SWITCHER`, `VITE_UAT_PASSWORD`) mà **không in/không ghi bất kỳ giá trị secret nào**.

## 2. Kết quả kiểm chứng thực tế
- `npm run build` (`tsc -b && vite build`): **PASS (`3.94s`, exit `0`)**.
- Quét tĩnh `dist/assets/*.js` qua `node scripts/check-perf-budget.mjs`: **0 rò rỉ `VITE_UAT_PASSWORD` / `VITE_ENABLE_UAT_SWITCHER`**.
- **Lưu ý còn lại:** Bundle `initialJS` hiện là `175.7 KB` Gzip (budget `170 KB`, vượt `+5.7 KB`) và `148.3 KB` Brotli (budget `140 KB`, vượt `+8.3 KB`) — cần tối ưu ở đợt Performance Budget tiếp theo.
