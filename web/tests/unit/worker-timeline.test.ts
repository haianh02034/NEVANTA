import { describe, it, expect } from 'vitest';
import { buildWorkerTimeline, WorkerTimelineEvent } from '../../src/lib/workerTimeline';

describe('workerTimeline helper', () => {
  const sampleEvents: WorkerTimelineEvent[] = [
    {
      id: 'e2',
      category: 'D1',
      title: 'Day 1 Orientation',
      timestamp: '2026-01-02T09:00:00Z',
    },
    {
      id: 'e1',
      category: 'INTAKE',
      title: 'Candidate Intake',
      timestamp: '2026-01-01T08:00:00Z',
    },
    {
      id: 'e4',
      category: 'COMMERCIAL',
      title: 'Salary Revision',
      timestamp: '2026-01-04T10:00:00Z',
    },
    {
      id: 'e3',
      category: 'K03',
      title: 'K03 Milestone',
      timestamp: '2026-01-03T08:30:00Z',
    },
  ];

  it('should handle empty list correctly', () => {
    expect(buildWorkerTimeline([])).toEqual([]);
  });

  it('should sort events in ascending order by timestamp', () => {
    const sorted = buildWorkerTimeline(sampleEvents, { includeCommercial: true });
    expect(sorted.map((e) => e.id)).toEqual(['e1', 'e2', 'e3', 'e4']);
  });

  it('should exclude COMMERCIAL events when includeCommercial is false', () => {
    const filtered = buildWorkerTimeline(sampleEvents, { includeCommercial: false });
    expect(filtered.map((e) => e.id)).toEqual(['e1', 'e2', 'e3']);
    expect(filtered.some((e) => e.category === 'COMMERCIAL')).toBe(false);
  });

  it('should handle invalid timestamps gracefully with fallback 0', () => {
    const eventsWithInvalid: WorkerTimelineEvent[] = [
      { id: 'bad', category: 'INTAKE', title: 'Bad', timestamp: 'invalid-date' },
      { id: 'good', category: 'D1', title: 'Good', timestamp: '2026-01-01T00:00:00Z' },
    ];
    const sorted = buildWorkerTimeline(eventsWithInvalid);
    expect(sorted[0].id).toBe('bad');
    expect(sorted[1].id).toBe('good');
  });
});
