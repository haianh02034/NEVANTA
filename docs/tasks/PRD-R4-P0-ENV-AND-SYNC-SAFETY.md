# TASK: PRD-R4-P0-ENV-AND-SYNC-SAFETY — Env allowlist E2E, mobile viewport & đồng bộ lỗi `refreshAll`

- **Nguồn:** Báo cáo đánh giá Production NEVANTA L3 (24/12/2026) — P0 Tách biệt môi trường, P0 Xử lý lỗi đồng bộ `refreshAll`, P1 Mobile UX Onsite
- **Assignee:** `Cline`
- **Reviewer:** `AGY`

## Mục tiêu

1. Cập nhật `web/playwright.config.ts`:
   - Bổ sung kiểm tra môi trường E2E an toàn theo allowlist (chấp nhận `localhost` / `127.0.0.1` / `staging` hoặc biến môi trường `E2E_ALLOW_REMOTE=true`; giữ nguyên chặn project Production).
   - Bổ sung project mobile viewport (`mobile-chrome`, `devices['Pixel 5']`) bên cạnh Desktop Chrome.
2. Cập nhật `web/src/store/nevantaStoreTypes.ts` và `web/src/store/useNevantaStore.tsx`:
   - Rà soát `refreshAll()` để ghi nhận/cảnh báo rõ khi đồng bộ thất bại (không nuốt lỗi im lặng), giữ nguyên chữ ký tương thích ngược cho các component hiện có.

## File được phép sửa

1. `web/playwright.config.ts`
2. `web/src/store/nevantaStoreTypes.ts`
3. `web/src/store/useNevantaStore.tsx`

## File cấm sửa

- `AGENTS.md`, `GEMINI.md`, `docs/**`, `.env*`, `supabase/**`, `web/package.json` (không cài package mới).

## Kiểm thử bắt buộc

Chạy trong `web/`:
```powershell
npm run test:unit
npm run build
```

## Kết thúc

Sau khi hoàn tất và kiểm thử đạt, báo cáo ngắn gọn: (1) file đã sửa, (2) kết quả `npm run test:unit` và `npm run build`, (3) gọi `submit_and_exit`.
