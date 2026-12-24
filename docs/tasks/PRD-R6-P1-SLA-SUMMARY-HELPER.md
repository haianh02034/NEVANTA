# TASK: PRD-R6-P1-SLA-SUMMARY-HELPER — Helper tính toán SLA & unit test

- **Nguồn:** Báo cáo đánh giá Production NEVANTA L3 (24/12/2026) — Mục 4.3 Quản trị SLA / P2 Dashboard năng suất nhân viên
- **Assignee:** `Cline`
- **Reviewer:** `AGY`

## Mục tiêu

Tạo module thuần TypeScript (`slaSummary.ts`) để tính toán các chỉ số SLA (quá hạn, sắp đến hạn, đúng hạn, tỷ lệ đúng hạn) cho danh sách tác vụ có `dueDate` và `completed`, kèm unit test đầy đủ.

## File được phép tạo

1. `web/src/lib/slaSummary.ts`
2. `web/tests/unit/sla-summary.test.ts`

## File cấm sửa

- Mọi file hiện có khác (`AGENTS.md`, `GEMINI.md`, `docs/**`, `web/package.json`, `supabase/**`).

## Yêu cầu chi tiết

1. `web/src/lib/slaSummary.ts`:
   - Export interface `SlaItem { id: string; dueDate: string | null; completed: boolean; completedAt?: string | null; }`
   - Export interface `SlaSummary { total: number; completed: number; pending: number; overdue: number; dueSoon: number; onTimeRate: number; }`
   - Export function `computeSlaSummary(items: SlaItem[], nowIso = new Date().toISOString(), dueSoonHours = 24): SlaSummary`
     - `overdue`: item chưa `completed`, có `dueDate` hợp lệ `< now`.
     - `dueSoon`: item chưa `completed`, có `dueDate` trong khoảng `[now, now + dueSoonHours]`.
     - `onTimeRate`: phần trăm làm tròn (0–100) của item đã hoàn thành đúng hạn (`!dueDate || !completedAt || completedAt <= dueDate`) trên tổng số `completed` (trả `100` nếu `completed === 0`).
2. `web/tests/unit/sla-summary.test.ts`:
   - Test danh sách rỗng, item quá hạn, item sắp đến hạn, item hoàn thành đúng hạn & trễ hạn.

## Kiểm thử bắt buộc

Chạy trong `web/`:
```powershell
npm run test:unit
npm run build
```

## Kết thúc

Báo cáo ngắn gọn file đã tạo, kết quả test/build, rồi gọi `submit_and_exit`.
