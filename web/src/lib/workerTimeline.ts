export type TimelineCategory = 'INTAKE' | 'D1' | 'K03' | 'COMMERCIAL';

export interface WorkerTimelineEvent {
  id: string;
  category: TimelineCategory;
  title: string;
  detail?: string;
  timestamp: string;
  status?: string;
}

export function buildWorkerTimeline(
  events: WorkerTimelineEvent[],
  options?: { includeCommercial?: boolean }
): WorkerTimelineEvent[] {
  let filtered = events;
  if (options?.includeCommercial === false) {
    filtered = events.filter((e) => e.category !== 'COMMERCIAL');
  }

  return [...filtered].sort((a, b) => {
    const timeA = !isNaN(Date.parse(a.timestamp)) ? Date.parse(a.timestamp) : 0;
    const timeB = !isNaN(Date.parse(b.timestamp)) ? Date.parse(b.timestamp) : 0;
    return timeA - timeB;
  });
}
