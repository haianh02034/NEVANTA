# PRD-R15: Workflow Automation Rules Helper (P1)

## Mục tiêu
Tạo pure TypeScript helper `workflowEngine.ts` và unit test để chuẩn hóa logic sinh tác vụ tự động theo sự kiện (event-driven workflow rules), kèm khóa chống thực thi trùng (idempotency key) và hạn SLA.

## File được phép sửa / tạo
- Tạo mới: `web/src/lib/workflowEngine.ts`
- Tạo mới: `web/tests/unit/workflow-engine.test.ts`

## File cấm sửa
- Tất cả các file khác (không đọc/sửa `useNevantaStore.tsx`, `AppShell.tsx`, `package.json`, v.v.).

## Yêu cầu kỹ thuật
- Export `type WorkflowEventType = 'NEW_APPLICATION' | 'D1_VERIFIED' | 'DX_DUE' | 'DISPUTE_OPENED' | 'SLA_OVERDUE'`
- Export `interface WorkflowEvent`:
  - `eventType: WorkflowEventType`
  - `entityId: string`
  - `hubCode?: string`
  - `occurredAt: string` (ISO string)
  - `label?: string`
- Export `interface GeneratedWorkflowTask`:
  - `idempotencyKey: string` (`${eventType}:${entityId}`)
  - `title: string`
  - `route: string`
  - `priority: 'HIGH' | 'MEDIUM' | 'LOW'`
  - `dueDate: string` (ISO string = `occurredAt + slaHours`)
  - `hubCode?: string`
  - `targetRole: string`
- Export `function evaluateWorkflowEvent(event: WorkflowEvent): GeneratedWorkflowTask[]`
  - `NEW_APPLICATION`: sinh tác vụ sàng lọc ứng viên (route `/ats/intake`, priority `HIGH`, SLA 4h, role `ACT-04`)
  - `D1_VERIFIED`: sinh 2 tác vụ — sinh lịch Dx (`/employment/cohorts-dx`, `MEDIUM`, 24h, `ACT-06`) và kiểm tra điều kiện phí (`/commercial/charges`, `LOW`, 48h, `ACT-08`)
  - `DX_DUE`: sinh tác vụ xác minh hai phía (`/employment/k03`, `HIGH`, 24h, `ACT-06`)
  - `DISPUTE_OPENED`: sinh tác vụ thẩm định tranh chấp nguồn (`/vms/disputes`, `HIGH`, 12h, `ACT-07`)
  - `SLA_OVERDUE`: sinh tác vụ cảnh báo quá hạn (`/`, `HIGH`, 2h, `ACT-02`)
- Viết unit test trong `web/tests/unit/workflow-engine.test.ts` kiểm tra đủ 5 loại sự kiện, `idempotencyKey`, và tính `dueDate`.

## Kiểm thử & Hoàn thành
- Chạy trong `web/` (dùng `;` trên PowerShell): `npm run test:unit; npm run build`
- Gọi `submit_and_exit` khi xong.
