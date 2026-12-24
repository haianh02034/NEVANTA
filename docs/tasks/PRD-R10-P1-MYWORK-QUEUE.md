# TASK: PRD-R10-P1-MYWORK-QUEUE — Helper sắp xếp & lọc hàng chờ My Work / Task Center

- **Nguồn:** Báo cáo đánh giá Production NEVANTA L3 (24/12/2026) — P1 Xây dựng My Work / Task Center theo vai trò
- **Assignee:** `Cline`
- **Reviewer:** `AGY`

## Mục tiêu

Tạo helper thuần TypeScript (`myWorkQueue.ts`) để lọc, phân loại và sắp xếp ưu tiên danh sách công việc cá nhân (quá hạn trước → ưu tiên cao → gần hạn nhất).

## File được phép tạo

1. `web/src/lib/myWorkQueue.ts`
2. `web/tests/unit/my-work-queue.test.ts`

## File cấm sửa

- Mọi file hiện có khác (`AGENTS.md`, `GEMINI.md`, `docs/**`, `web/package.json`, `supabase/**`).

## Yêu cầu chi tiết

1. `web/src/lib/myWorkQueue.ts`:
   - Export type `TaskPriority = 'HIGH' | 'MEDIUM' | 'LOW';`
   - Export interface `MyWorkTask { id: string; title: string; route: string; priority: TaskPriority; dueDate: string | null; completed: boolean; ownerId?: string; }`
   - Export function `prioritizeMyWorkTasks(tasks: MyWorkTask[], options?: { ownerId?: string; includeCompleted?: boolean; nowIso?: string }): MyWorkTask[]`
     - Nếu `options?.ownerId` được truyền, chỉ giữ task có `task.ownerId === options.ownerId`.
     - Mặc định loại bỏ task đã `completed` trừ khi `options?.includeCompleted === true`.
     - Sắp xếp: (1) task quá hạn (`dueDate < now`) lên đầu, (2) theo độ ưu tiên (`HIGH` > `MEDIUM` > `LOW`), (3) theo `dueDate` tăng dần (null xuống cuối).
2. `web/tests/unit/my-work-queue.test.ts`:
   - Test lọc theo `ownerId`, ẩn task hoàn thành, ưu tiên task quá hạn và thứ tự `HIGH > MEDIUM > LOW`.

## Kiểm thử bắt buộc

Chạy trong `web/`:
```powershell
npm run test:unit
npm run build
```

## Kết thúc

Báo cáo ngắn gọn file đã tạo, kết quả test/build, rồi gọi `submit_and_exit`.
