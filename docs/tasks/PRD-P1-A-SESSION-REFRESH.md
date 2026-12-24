# TASK: PRD-P1-A-SESSION-REFRESH — Chống xung đột refresh phiên (`PRD-14`) & chuẩn bị scoped refresh (`PRD-08`)

- **Nguồn ưu tiên:** `docs/plan/NEVANTA_L3_Production_Readiness_2026-12-24.md`
- **Các mã xử lý:** `PRD-14` (P1), `PRD-08` (P1)
- **Assignee:** `Cline`
- **Reviewer:** `AGY`

## Yêu cầu sửa đổi tối giản

1. **`PRD-14` (`web/src/store/useNevantaStore.tsx`):**
   - Thêm `const refreshEpochRef = useRef(0);`
   - Ở đầu `refreshAll`: tăng `const epoch = ++refreshEpochRef.current;`
   - Sau các `await` trong `refreshAll`, nếu `epoch !== refreshEpochRef.current` thì `return` ngay (không ghi state cũ đè lên phiên mới).
   - Khi đăng xuất / đổi phiên (`signOut` hoặc auth event `SIGNED_OUT`), tăng `refreshEpochRef.current += 1;`.
2. **`PRD-08` (chỉ kiểm tra, không refactor lớn):**
   - Nếu có action nào gọi `refreshAll()` chỉ để cập nhật 1 bảng đã có sẵn trong `web/src/lib/scopedRefresh.ts`, giữ nguyên API ổn định và ghi chú ngắn trong báo cáo cuối phiên.

## File được phép sửa

- `web/src/store/useNevantaStore.tsx`

## Kiểm thử bắt buộc

- Chạy `npm run build` trong `web/`.
- Không git commit/push.
