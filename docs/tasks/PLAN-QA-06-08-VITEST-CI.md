# Task Package C: Sửa lỗi Vitest khi chạy `CI=1`, k6 Performance Scripts & Unit Tests (`PLAN-AUD-05`, `PLAN-OPS-02`, `PLAN-QA-06..08`)

## 1. Mục tiêu
1. Khắc phục triệt để lỗi khi chạy `CI=1 npm run test:unit` (Vitest `v5.1.2` báo `TypeError: Cannot read properties of undefined (reading 'config')`) để cổng CI GitHub Actions (`ci-release-gates.yml`) chạy xanh thực tế.
2. Hoàn thiện bộ kịch bản k6 load/stress/soak test theo đúng 4 cấp độ trong `NEVANTA_L3_Ke_hoach_nang_cap.md` (`Level 1` đã có sẵn; bổ sung `Level 2`, `Level 3`, `Level 4` Stress 200 CCU và `Soak` test). Chỉ là script chạy trên Staging khi được `NGƯỜI` cấp phép — tuyệt đối không trỏ tới Production.

## 2. File được phép tạo/sửa
- `web/vite.config.ts` *(kiểm tra & sửa cấu hình `test` nếu cần)*
- `web/vitest.config.ts` *(nếu cần tách cấu hình Vitest)*
- `web/package.json` *(CHỈ được sửa script `test:unit` nếu cần — tuyệt đối không thêm/gỡ dependency)*
- `web/tests/perf/load-test-level2-3.js` *(mới — Level 2: 50 CCU & Level 3: 100 CCU)*
- `web/tests/perf/stress-test-level4.js` *(mới — Level 4: 200 CCU, ngưỡng Read P95 <= 300ms, Write P95 <= 800ms, Error Rate <= 0.1%)*
- `web/tests/perf/soak-test.js` *(mới — Endurance/Soak test chạy dài hạn trên Staging)*
- `web/tests/perf/README.md` *(mới — hướng dẫn chạy k6 an toàn với `BASE_URL` Staging, cảnh báo không chạy Production)*

## 3. File cấm sửa
- `web/src/**`, `supabase/**`, `.github/**`, `web/package-lock.json`.
- Tất cả file bảo vệ: `AGENTS.md`, `GEMINI.md`, `docs/AGY_TASK.md`, `docs/plan/**`, `docs/tasks/**`, `docs/evidence/**`, `.cline/**`, `.env*`, `supabase/.temp/**`.

## 4. Quy tắc bắt buộc
- Không được xóa hay nới lỏng bất kỳ unit test hoặc assertion nào (`Red Line #8`, `#19`).
- Mọi script k6 phải đọc `BASE_URL` và `ANON_KEY` từ biến môi trường `__ENV`, **từ chối chạy ngay (throw Error)** nếu `BASE_URL` chứa domain production (`nevanta.neciam.vn`) hoặc rỗng.
- Không hardcode credential, password hay dữ liệu cá nhân thật (`Red Line #2`, `#4`).

## 5. Lệnh kiểm thử bắt buộc (chạy trong `web/`)
- `$env:CI='1'; npm run test:unit` (phải PASS 100%!)
- `Remove-Item Env:CI -ErrorAction SilentlyContinue; npm run test:unit` (phải PASS 100%!)
- `npx tsc -b --noEmit`
- `npm run build && npm run perf:budget`
