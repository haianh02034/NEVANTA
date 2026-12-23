# Bằng chứng Nâng cấp `react-router-dom@7.18.8` (`PLAN-AUD-03`) & Kiểm tra Vercel Production Env

- **Ngày thực hiện:** `2026-12-23`
- **Branch:** `task/PLAN-SEC-04-09`
- **Phê duyệt:** Người dùng đã phê duyệt nâng cấp major version (`RULE-AI-07`)

## 1. Kết quả `npm audit`
- Trước nâng cấp: **`2` lỗ hổng** (`react-router`: High, `react-router-dom`: Moderate).
- Sau `npm install react-router-dom@7.18.8`: **`0` lỗ hổng (`{"info":0,"low":0,"moderate":0,"high":0,"critical":0,"total":0}`)**.
- Bằng chứng thô: [npm-audit-after.json](file:///e:/NEVANTA/docs/evidence/npm-audit-after.json).

## 2. Kết quả kiểm chứng sau nâng cấp
- `npm run test:unit`: **PASS 12/12 tests (3/3 suites, `1.08s`, exit `0`)**.
- `npm run build` (`tsc -b && vite build`): **PASS (`3.80s`, exit `0`)**.
- `npm run perf:budget` + quét rò rỉ UAT (`PLAN-SEC-04`): **PASS (exit `0`)**
  - `initialJS gzip = 159.5 KB` (`≤ 170 KB`)
  - `initialJS brotli = 135.6 KB` (`≤ 140 KB`)
  - `initialCSS gzip = 9.6 KB` (`≤ 20 KB`)
  - `UAT_LEAK_COUNT = 0`

## 3. Kiểm tra biến môi trường trên Vercel (`prj_E2KD45DQK8LbR1akNEIj3EqCSxDv`)
- Đã kiểm tra danh sách tên & target biến môi trường (không in giá trị secret).
- **Xác nhận:** **`VITE_ENABLE_UAT_SWITCHER` và `VITE_UAT_PASSWORD` KHÔNG tồn tại** trên `production`, `preview` hay `development`.
