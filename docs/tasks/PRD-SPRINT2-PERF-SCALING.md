# TASK: PRD-SPRINT2-PERF-SCALING — Phân trang an toàn vượt 1.000 dòng & chống xung đột refresh phiên

- **Nguồn ưu tiên:** `docs/plan/NEVANTA_L3_Production_Readiness_2026-12-24.md`
- **Các mã xử lý:** `PRD-02` (P0), `PRD-14` (P1) *(giữ nguyên API tương thích cho `PRD-08` scoped refresh)*
- **Assignee:** `Cline`
- **Reviewer:** `AGY`

## Mục tiêu

1. **`PRD-02`** (`web/src/store/nevantaStoreTypes.ts`): Ngăn cắt cụt dữ liệu im lặng khi bảng vượt `max_rows = 1000`.
   - Trong `selectForRole`, hoặc dùng vòng lặp `selectPage` theo trang `1000` dòng (có giới hạn an toàn, ví dụ tối đa `10` trang / `10.000` dòng và ghi `console.warn` nếu chạm trần) để không bao giờ âm thầm mất dòng ở mốc `1.000` trong khi vẫn giữ nguyên chữ ký hàm `selectForRole(roleId, table, orderBy)`.
2. **`PRD-14`** (`web/src/store/useNevantaStore.tsx`): Chống xung đột khi làm mới phiên đăng nhập / gọi `refreshAll()` chồng lấn.
   - Thêm `refreshEpochRef` (tăng lên mỗi lần bắt đầu `refreshAll()` hoặc khi đăng xuất/đổi phiên).
   - Trước khi ghi state sau các lời gọi async trong `refreshAll()`, kiểm tra nếu `epoch !== refreshEpochRef.current` thì `return` sớm (bỏ qua kết quả cũ, không ghi đè state của phiên mới).

## File được phép sửa

1. `web/src/store/nevantaStoreTypes.ts`
2. `web/src/store/useNevantaStore.tsx`

## File cấm sửa

- `AGENTS.md`, `GEMINI.md`, `docs/**`, `.env*`, `supabase/**`, `web/package.json`.

## Lệnh kiểm thử bắt buộc

Chạy trong `web/`:
```powershell
npm run build
```

## Ràng buộc

- Giữ thay đổi tối giản, không refactor kiến trúc lớn.
- Không git commit/push.
