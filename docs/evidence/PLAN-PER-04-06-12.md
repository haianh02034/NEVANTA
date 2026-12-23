# Bằng chứng Phase 04 — `PLAN-PER-04`, `PLAN-PER-06`, `PLAN-PER-12`

- **Ngày thực hiện:** `2026-12-23`
- **Branch:** `task/PLAN-SEC-04-09`

## Các hạng mục hoàn thành
1. **`PLAN-PER-04` (Server-side Pagination & Explicit Columns):** Thêm `PaginatedResult` và `selectPage()` vào [nevantaStoreTypes.ts](file:///e:/NEVANTA/web/src/store/nevantaStoreTypes.ts) (giới hạn `pageSize ≤ 200`, `{ count: 'exact' }`, `.range(from, to)`, bắt buộc truyền `columns` tường minh chống cắt cụt ở `max_rows = 1000`).
2. **`PLAN-PER-12` (Request Deduplication & Timeout):** Tạo [requestDedup.ts](file:///e:/NEVANTA/web/src/lib/requestDedup.ts) không thêm dependency ngoài (`dedupedRequest()`, `withTimeout()`, dọn sạch khi settle).
3. **`PLAN-PER-06` (Composite Indexes):** Soạn sẵn [202612230013_phase04_perf_indexes.sql](file:///e:/NEVANTA/supabase/migrations/202612230013_phase04_perf_indexes.sql) *(staged for review — xác minh bằng `EXPLAIN (ANALYZE, BUFFERS)` trên Staging trước khi lên Production)*.
4. Kiểm thử: [phase04-perf.test.ts](file:///e:/NEVANTA/web/tests/unit/phase04-perf.test.ts) — **19/19 unit tests PASS (`5/5` suites)**.
