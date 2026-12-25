export type WorkflowEventType = 'NEW_APPLICATION' | 'D1_VERIFIED' | 'DX_DUE' | 'DISPUTE_OPENED' | 'SLA_OVERDUE';

export interface WorkflowEvent {
  eventType: WorkflowEventType;
  entityId: string;
  hubCode?: string;
  occurredAt: string; // ISO string
  label?: string;
}

export interface GeneratedWorkflowTask {
  idempotencyKey: string; // `${eventType}:${entityId}`
  title: string;
  route: string;
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  dueDate: string; // ISO string = occurredAt + slaHours
  hubCode?: string;
  targetRole: string;
}

export function evaluateWorkflowEvent(event: WorkflowEvent): GeneratedWorkflowTask[] {
  const occurredDate = new Date(event.occurredAt);
  const addHours = (hours: number): string => {
    const d = new Date(occurredDate.getTime());
    d.setHours(d.getHours() + hours);
    return d.toISOString();
  };

  const tasks: GeneratedWorkflowTask[] = [];
  const baseIdempotencyKey = `${event.eventType}:${event.entityId}`;

  switch (event.eventType) {
    case 'NEW_APPLICATION':
      tasks.push({
        idempotencyKey: baseIdempotencyKey,
        title: `Sàng lọc hồ sơ ứng viên mới (${event.label || event.entityId})`,
        route: '/ats/intake',
        priority: 'HIGH',
        dueDate: addHours(4),
        hubCode: event.hubCode,
        targetRole: 'ACT-04',
      });
      break;

    case 'D1_VERIFIED':
      tasks.push(
        {
          idempotencyKey: `${baseIdempotencyKey}:dx`,
          title: `Sinh lịch Dx cho đơn vị (${event.label || event.entityId})`,
          route: '/employment/cohorts-dx',
          priority: 'MEDIUM',
          dueDate: addHours(24),
          hubCode: event.hubCode,
          targetRole: 'ACT-06',
        },
        {
          idempotencyKey: `${baseIdempotencyKey}:charge`,
          title: `Kiểm tra điều kiện phí (${event.label || event.entityId})`,
          route: '/commercial/charges',
          priority: 'LOW',
          dueDate: addHours(48),
          hubCode: event.hubCode,
          targetRole: 'ACT-08',
        }
      );
      break;

    case 'DX_DUE':
      tasks.push({
        idempotencyKey: baseIdempotencyKey,
        title: `Xác minh hai phía cho Dx (${event.label || event.entityId})`,
        route: '/employment/k03',
        priority: 'HIGH',
        dueDate: addHours(24),
        hubCode: event.hubCode,
        targetRole: 'ACT-06',
      });
      break;

    case 'DISPUTE_OPENED':
      tasks.push({
        idempotencyKey: baseIdempotencyKey,
        title: `Thẩm định tranh chấp nguồn (${event.label || event.entityId})`,
        route: '/vms/disputes',
        priority: 'HIGH',
        dueDate: addHours(12),
        hubCode: event.hubCode,
        targetRole: 'ACT-07',
      });
      break;

    case 'SLA_OVERDUE':
      tasks.push({
        idempotencyKey: baseIdempotencyKey,
        title: `Cảnh báo quá hạn SLA (${event.label || event.entityId})`,
        route: '/',
        priority: 'HIGH',
        dueDate: addHours(2),
        hubCode: event.hubCode,
        targetRole: 'ACT-02',
      });
      break;

    default:
      break;
  }

  return tasks;
}
