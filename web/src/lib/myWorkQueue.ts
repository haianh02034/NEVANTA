export type TaskPriority = 'HIGH' | 'MEDIUM' | 'LOW';

export interface MyWorkTask {
  id: string;
  title: string;
  route: string;
  priority: TaskPriority;
  dueDate: string | null;
  completed: boolean;
  ownerId?: string;
}

export function prioritizeMyWorkTasks(
  tasks: MyWorkTask[],
  options?: {
    ownerId?: string;
    includeCompleted?: boolean;
    nowIso?: string;
  }
): MyWorkTask[] {
  const ownerId = options?.ownerId;
  const includeCompleted = options?.includeCompleted ?? false;
  const nowMs = new Date(options?.nowIso ?? Date.now()).getTime();

  const priorityWeight: Record<TaskPriority, number> = {
    HIGH: 3,
    MEDIUM: 2,
    LOW: 1,
  };

  // 1. Filter
  const filtered = tasks.filter((task) => {
    if (ownerId !== undefined && task.ownerId !== ownerId) {
      return false;
    }
    if (!includeCompleted && task.completed) {
      return false;
    }
    return true;
  });

  // 2. Sort
  return [...filtered].sort((a, b) => {
    const aDueDateMs = a.dueDate ? new Date(a.dueDate).getTime() : NaN;
    const bDueDateMs = b.dueDate ? new Date(b.dueDate).getTime() : NaN;

    const aIsOverdue = !isNaN(aDueDateMs) && aDueDateMs < nowMs && !a.completed;
    const bIsOverdue = !isNaN(bDueDateMs) && bDueDateMs < nowMs && !b.completed;

    // (1) Overdue tasks first
    if (aIsOverdue && !bIsOverdue) return -1;
    if (!aIsOverdue && bIsOverdue) return 1;

    // (2) Priority descending (HIGH > MEDIUM > LOW)
    const aPriorityWeight = priorityWeight[a.priority] || 0;
    const bPriorityWeight = priorityWeight[b.priority] || 0;
    if (aPriorityWeight !== bPriorityWeight) {
      return bPriorityWeight - aPriorityWeight;
    }

    // (3) Due date ascending (nulls to the end)
    if (a.dueDate === null && b.dueDate !== null) return 1;
    if (a.dueDate !== null && b.dueDate === null) return -1;
    if (a.dueDate !== null && b.dueDate !== null) {
      if (aDueDateMs !== bDueDateMs) {
        return aDueDateMs - bDueDateMs;
      }
    }

    return 0;
  });
}
