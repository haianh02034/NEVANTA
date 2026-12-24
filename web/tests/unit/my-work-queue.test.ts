import { describe, it, expect } from 'vitest';
import { prioritizeMyWorkTasks, MyWorkTask } from '../../src/lib/myWorkQueue';

describe('prioritizeMyWorkTasks', () => {
  const now = '2026-06-15T12:00:00.000Z';

  const mockTasks: MyWorkTask[] = [
    {
      id: '1',
      title: 'Normal Medium Task',
      route: '/app/tasks/1',
      priority: 'MEDIUM',
      dueDate: '2026-06-20T12:00:00.000Z',
      completed: false,
      ownerId: 'user-1',
    },
    {
      id: '2',
      title: 'Overdue Low Task',
      route: '/app/tasks/2',
      priority: 'LOW',
      dueDate: '2026-06-10T12:00:00.000Z', // overdue
      completed: false,
      ownerId: 'user-1',
    },
    {
      id: '3',
      title: 'High Priority Future Task',
      route: '/app/tasks/3',
      priority: 'HIGH',
      dueDate: '2026-06-16T12:00:00.000Z',
      completed: false,
      ownerId: 'user-1',
    },
    {
      id: '4',
      title: 'Completed Task',
      route: '/app/tasks/4',
      priority: 'HIGH',
      dueDate: '2026-06-10T12:00:00.000Z',
      completed: true,
      ownerId: 'user-1',
    },
    {
      id: '5',
      title: 'Other User Task',
      route: '/app/tasks/5',
      priority: 'HIGH',
      dueDate: '2026-06-10T12:00:00.000Z',
      completed: false,
      ownerId: 'user-2',
    },
  ];

  it('filters by ownerId and hides completed tasks by default', () => {
    const result = prioritizeMyWorkTasks(mockTasks, { ownerId: 'user-1', nowIso: now });
    expect(result.map((t) => t.id)).toEqual(['2', '3', '1']);
    // Task 4 is completed (hidden), Task 5 belongs to user-2 (hidden)
  });

  it('includes completed tasks when includeCompleted is true', () => {
    const result = prioritizeMyWorkTasks(mockTasks, {
      ownerId: 'user-1',
      includeCompleted: true,
      nowIso: now,
    });
    expect(result.map((t) => t.id)).toContain('4');
  });

  it('prioritizes overdue tasks first, then priority (HIGH > MEDIUM > LOW), then due date ascending', () => {
    const tasks: MyWorkTask[] = [
      {
        id: 'a',
        title: 'Medium Future',
        route: '/a',
        priority: 'MEDIUM',
        dueDate: '2026-06-18T12:00:00.000Z',
        completed: false,
      },
      {
        id: 'b',
        title: 'High Overdue',
        route: '/b',
        priority: 'HIGH',
        dueDate: '2026-06-10T12:00:00.000Z', // overdue
        completed: false,
      },
      {
        id: 'c',
        title: 'High Future Sooner',
        route: '/c',
        priority: 'HIGH',
        dueDate: '2026-06-16T12:00:00.000Z',
        completed: false,
      },
      {
        id: 'd',
        title: 'High Future Later',
        route: '/d',
        priority: 'HIGH',
        dueDate: '2026-06-19T12:00:00.000Z',
        completed: false,
      },
    ];

    const result = prioritizeMyWorkTasks(tasks, { nowIso: now });
    // Expected order:
    // 1. 'b' (Overdue comes first)
    // 2. 'c' (HIGH priority, due 16th - sooner than 19th)
    // 3. 'd' (HIGH priority, due 19th)
    // 4. 'a' (MEDIUM priority)
    expect(result.map((t) => t.id)).toEqual(['b', 'c', 'd', 'a']);
  });
});
