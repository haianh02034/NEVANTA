export interface SlaItem {
  id: string;
  dueDate: string | null;
  completed: boolean;
  completedAt?: string | null;
}

export interface SlaSummary {
  total: number;
  completed: number;
  pending: number;
  overdue: number;
  dueSoon: number;
  onTimeRate: number;
}

export function computeSlaSummary(
  items: SlaItem[],
  nowIso = new Date().toISOString(),
  dueSoonHours = 24
): SlaSummary {
  const total = items.length;
  if (total === 0) {
    return {
      total: 0,
      completed: 0,
      pending: 0,
      overdue: 0,
      dueSoon: 0,
      onTimeRate: 100,
    };
  }

  const nowMs = new Date(nowIso).getTime();
  const dueSoonMsLimit = nowMs + dueSoonHours * 3600 * 1000;

  let completed = 0;
  let overdue = 0;
  let dueSoon = 0;
  let onTimeCount = 0;

  for (const item of items) {
    if (item.completed) {
      completed++;
      const dueDateMs = item.dueDate ? new Date(item.dueDate).getTime() : NaN;
      const completedAtMs = item.completedAt ? new Date(item.completedAt).getTime() : NaN;

      // On-time if: no dueDate OR no completedAt OR completedAt <= dueDate
      if (isNaN(dueDateMs) || isNaN(completedAtMs) || completedAtMs <= dueDateMs) {
        onTimeCount++;
      }
    } else {
      if (item.dueDate) {
        const dueDateMs = new Date(item.dueDate).getTime();
        if (!isNaN(dueDateMs)) {
          if (dueDateMs < nowMs) {
            overdue++;
          } else if (dueDateMs <= dueSoonMsLimit) {
            dueSoon++;
          }
        }
      }
    }
  }

  const pending = total - completed;
  const onTimeRate = completed === 0 ? 100 : Math.round((onTimeCount / completed) * 100);

  return {
    total,
    completed,
    pending,
    overdue,
    dueSoon,
    onTimeRate,
  };
}
