# TASK: PRD-R8-P2-SAVED-FILTERS — Helper lưu bộ lọc cá nhân & unit test

- **Nguồn:** Báo cáo đánh giá Production NEVANTA L3 (24/12/2026) — P2 Bộ lọc cá nhân lưu sẵn
- **Assignee:** `Cline`
- **Reviewer:** `AGY`

## Mục tiêu

Tạo helper thuần TypeScript để lưu, đọc, xóa bộ lọc cá nhân theo từng màn hình và vai trò (dùng `localStorage` an toàn, không lỗi khi JSON hỏng hoặc không có `localStorage`).

## File được phép tạo

1. `web/src/lib/savedFilters.ts`
2. `web/tests/unit/saved-filters.test.ts`

## File cấm sửa

- Mọi file hiện có khác (`AGENTS.md`, `GEMINI.md`, `docs/**`, `web/package.json`, `supabase/**`).

## Yêu cầu chi tiết

1. `web/src/lib/savedFilters.ts`:
   - Export interface `SavedFilter<T = Record<string, string>> { id: string; name: string; criteria: T; createdAt: string; }`
   - Export `loadSavedFilters<T = Record<string, string>>(scopeKey: string): SavedFilter<T>[]`
   - Export `saveFilter<T = Record<string, string>>(scopeKey: string, name: string, criteria: T, maxItems = 10): SavedFilter<T>[]`
   - Export `deleteSavedFilter<T = Record<string, string>>(scopeKey: string, id: string): SavedFilter<T>[]`
   - Key lưu trong `localStorage`: ``nevanta.filters.${scopeKey}``; bọc `try/catch` để luôn trả `[]` nếu JSON lỗi hoặc không có `localStorage`.
2. `web/tests/unit/saved-filters.test.ts`:
   - Mock `localStorage` đơn giản trong test; test lưu, đọc, xóa, giới hạn `maxItems`, và phục hồi khi JSON hỏng.

## Kiểm thử bắt buộc

Chạy trong `web/`:
```powershell
npm run test:unit
npm run build
```

## Kết thúc

Báo cáo ngắn gọn file đã tạo, kết quả test/build, rồi gọi `submit_and_exit`.
