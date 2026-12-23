# Bằng chứng `PLAN-SEC-06` — Chống tồn dư dữ liệu khi chuyển đổi phiên đăng nhập

- **Ngày thực hiện:** `2026-12-23`
- **Branch:** `task/PLAN-SEC-04-09`
- **File đã sửa:** [useNevantaStore.tsx](file:///e:/NEVANTA/web/src/store/useNevantaStore.tsx)

## Thay đổi chính
- Thêm bộ đếm đơn điệu `sessionEpochRef` trong `NevantaStoreProvider`.
- Mỗi lần gọi `refreshAll()` tăng `myEpoch = ++sessionEpochRef.current` và kiểm tra `if (myEpoch !== sessionEpochRef.current) return;` sau từng điểm `await` (`getSession`, `fetchActorContext`, `Promise.all`) cùng khối `catch`/`finally`.
- Mỗi lần gọi `handleSignOut()` tăng `sessionEpochRef.current += 1` để vô hiệu hóa tức thì mọi request đang bay của phiên cũ trước khi xóa trắng state nội bộ.

## Kiểm chứng
- `npm run build` (`tsc -b && vite build`): **PASS (`3.94s`)**.
- `npm run test:unit`: **PASS 12/12 tests (3/3 suites, `586 ms`)**.
