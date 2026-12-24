import { describe, it, expect } from 'vitest';
import { computeSlaSummary, SlaItem } from '../../src/lib/slaSummary';

describe('computeSlaSummary', () => {
  const now = '2026-06-15T12:00:00.000Z';

  it('handles empty list correctly', () => {
    const summary = computeSlaSummary([], now, 24);
    expect(summary).toEqual({
      total: 0,
      completed: 0,
      pending: 0,
      overdue: 0,
      dueSoon: 0,
      onTimeRate: 100,
    });
  });

  it('correctly identifies overdue, dueSoon, and pending items', () => {
    const items: SlaItem[] = [
      {
        id: '1',
        dueDate: '2026-06-15T10:00:00.000Z', // past -> overdue
        completed: false,
      },
      {
        id: '2',
        dueDate: '2026-06-15T18:00:00.000Z', // within 24 hours -> dueSoon
        completed: false,
      },
      {
        id: '3',
        dueDate: '2026-06-20T12:00:00.000Z', // far future -> pending, not overdue, not dueSoon
        completed: false,
      },
      {
        id: '4',
        dueDate: null, // no due date -> pending
        completed: false,
      },
    ];

    const summary = computeSlaSummary(items, now, 24);
    expect(summary.total).toBe(4);
    expect(summary.completed).toBe(0);
    expect(summary.pending).toBe(4);
    expect(summary.overdue).toBe(1);
    expect(summary.dueSoon).toBe(1);
    expect(summary.onTimeRate).toBe(100);
  });

  it('correctly computes completed on-time and late rates', () => {
    const items: SlaItem[] = [
      {
        id: '1',
        dueDate: '2026-06-15T10:00:00.000Z',
        completed: true,
        completedAt: '2026-06-15T09:00:00.000Z', // on time
      },
      {
        id: '2',
        dueDate: '2026-06-15T10:00:00.000Z',
        completed: true,
        completedAt: '2026-06-15T11:00:00.000Z', // late
      },
      {
        id: '3',
        dueDate: null,
        completed: true,
        completedAt: '2026-06-15T11:00:00.000Z', // no due date -> counts as on time
      },
    ];

    const summary = computeSlaSummary(items, now, 24);
    expect(summary.total).toBe(3);
    expect(summary.completed).toBe(3);
    expect(summary.pending).toBe(0);
    // 2 out of 3 completed on time (items 1 and 3) -> 67%
    expect(summary.onTimeRate).toBe(67);
  });
});
