import React, { useState, useMemo } from 'react';
import { MyWorkTask, prioritizeMyWorkTasks } from '../../lib/myWorkQueue';
import { computeSlaSummary } from '../../lib/slaSummary';

export interface MyWorkPanelProps {
  tasks: MyWorkTask[];
  currentOwnerId?: string;
  onNavigate?: (route: string) => void;
  title?: string;
}

const PRIORITY_BADGE: Record<MyWorkTask['priority'], string> = {
  HIGH: 'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-800',
  MEDIUM: 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800',
  LOW: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
};

export const MyWorkPanel: React.FC<MyWorkPanelProps> = ({
  tasks,
  currentOwnerId,
  onNavigate,
  title = 'Trung tâm công việc',
}) => {
  const [filterMine, setFilterMine] = useState<boolean>(Boolean(currentOwnerId));
  const [includeCompleted, setIncludeCompleted] = useState<boolean>(false);

  const activeOwnerId = filterMine ? currentOwnerId : undefined;
  const scopedTasks = useMemo(
    () => (activeOwnerId ? tasks.filter((t) => t.ownerId === activeOwnerId) : tasks),
    [tasks, activeOwnerId]
  );
  const slaSummary = useMemo(() => computeSlaSummary(scopedTasks), [scopedTasks]);
  const sortedTasks = useMemo(
    () => prioritizeMyWorkTasks(tasks, { ownerId: activeOwnerId, includeCompleted }),
    [tasks, activeOwnerId, includeCompleted]
  );

  const nowMs = Date.now();

  return (
    <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 shadow-sm p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
        <div className="flex items-center gap-2">
          {currentOwnerId && (
            <button
              type="button"
              onClick={() => setFilterMine((v) => !v)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                filterMine
                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              Việc của tôi
            </button>
          )}
          <button
            type="button"
            onClick={() => setIncludeCompleted((v) => !v)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
              includeCompleted
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            Hiện đã hoàn thành
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-2.5">
          <div className="text-xs text-slate-500">Tổng việc</div>
          <div className="text-lg font-semibold text-slate-900 dark:text-slate-100">{slaSummary.total}</div>
        </div>
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-2.5">
          <div className="text-xs text-slate-500">Đang chờ</div>
          <div className="text-lg font-semibold text-slate-900 dark:text-slate-100">{slaSummary.pending}</div>
        </div>
        <div className="rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50/60 dark:bg-rose-950/30 p-2.5">
          <div className="text-xs text-rose-700 dark:text-rose-300">Quá hạn</div>
          <div className="text-lg font-semibold text-rose-700 dark:text-rose-300">{slaSummary.overdue}</div>
        </div>
        <div className="rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50/60 dark:bg-amber-950/30 p-2.5">
          <div className="text-xs text-amber-700 dark:text-amber-300">Sắp đến hạn</div>
          <div className="text-lg font-semibold text-amber-700 dark:text-amber-300">{slaSummary.dueSoon}</div>
        </div>
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/60 dark:bg-emerald-950/30 p-2.5">
          <div className="text-xs text-emerald-700 dark:text-emerald-300">Đúng hạn</div>
          <div className="text-lg font-semibold text-emerald-700 dark:text-emerald-300">{slaSummary.onTimeRate}%</div>
        </div>
      </div>

      {sortedTasks.length === 0 ? (
        <div className="py-6 text-center text-sm text-slate-500">
          Không có công việc nào khớp bộ lọc hiện tại.
        </div>
      ) : (
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {sortedTasks.map((task) => {
            const dueMs = task.dueDate ? Date.parse(task.dueDate) : NaN;
            const isOverdue = !task.completed && !Number.isNaN(dueMs) && dueMs < nowMs;
            return (
              <li key={task.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${PRIORITY_BADGE[task.priority]}`}>
                      {task.priority}
                    </span>
                    {isOverdue && (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded border bg-rose-600 text-white border-rose-600">
                        Quá hạn
                      </span>
                    )}
                    <span className={`text-sm font-medium truncate ${task.completed ? 'line-through text-slate-400' : 'text-slate-900 dark:text-slate-100'}`}>
                      {task.title}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500">
                    {task.dueDate ? `Hạn: ${task.dueDate}` : 'Không có hạn xử lý'}
                  </div>
                </div>
                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate(task.route)}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    Mở tác vụ
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

export default MyWorkPanel;
