# TASK: PRD-R9-P1-WORKER360-TIMELINE — Helper tổng hợp dòng thời gian Hồ sơ lao động 360°

- **Nguồn:** Báo cáo đánh giá Production NEVANTA L3 (24/12/2026) — P1 Xây dựng hồ sơ người lao động 360°
- **Assignee:** `Cline`
- **Reviewer:** `AGY`

## Mục tiêu

Tạo helper thuần TypeScript (`workerTimeline.ts`) để gom và sắp xếp các sự kiện vòng đời lao động (Tiếp nhận, D1, K03, Thương mại) theo thứ tự thời gian, có cờ giới hạn RBAC cho sự kiện tài chính/thương mại.

## File được phép tạo

1. `web/src/lib/workerTimeline.ts`
2. `web/tests/unit/worker-timeline.test.ts`

## File cấm sửa

- Mọi file hiện có khác (`AGENTS.md`, `GEMINI.md`, `docs/**`, `web/package.json`, `supabase/**`).

## Yêu cầu chi tiết

1. `web/src/lib/workerTimeline.ts`:
   - Export type `TimelineCategory = 'INTAKE' | 'D1' | 'K03' | 'COMMERCIAL';`
   - Export interface `WorkerTimelineEvent { id: string; category: TimelineCategory; title: string; detail?: string; timestamp: string; status?: string; }`
   - Export function `buildWorkerTimeline(events: WorkerTimelineEvent[], options?: { includeCommercial?: boolean }): WorkerTimelineEvent[]`
     - Nếu `options?.includeCommercial === false`, lọc bỏ sự kiện có `category === 'COMMERCIAL'`.
     - Sắp xếp tăng dần theo `timestamp` (dùng `Date.parse`, fallback `0` nếu không hợp lệ).
2. `web/tests/unit/worker-timeline.test.ts`:
   - Test danh sách rỗng, sắp xếp theo thời gian, và ẩn sự kiện `COMMERCIAL` khi `includeCommercial: false`.

## Kiểm thử bắt buộc

Chạy trong `web/`:
```powershell
npm run test:unit
npm run build
```

## Kết thúc

Báo cáo ngắn gọn file đã tạo, kết quả test/build, rồi gọi `submit_and_exit`.
