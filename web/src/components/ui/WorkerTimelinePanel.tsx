import React from 'react';
import { WorkerTimelineEvent, buildWorkerTimeline } from '../../lib/workerTimeline';

export interface WorkerTimelinePanelProps {
  events: WorkerTimelineEvent[];
  includeCommercial?: boolean;
  title?: string;
}

const categoryColors: Record<string, string> = {
  INTAKE: 'bg-sky-100 text-sky-800 border-sky-300',
  D1: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  K03: 'bg-amber-100 text-amber-800 border-amber-300',
  COMMERCIAL: 'bg-violet-100 text-violet-800 border-violet-300',
};

const categoryLabels: Record<string, string> = {
  INTAKE: 'Tiếp nhận',
  D1: 'D1',
  K03: 'K03',
  COMMERCIAL: 'Thương mại',
};

export const WorkerTimelinePanel: React.FC<WorkerTimelinePanelProps> = ({
  events,
  includeCommercial = false,
  title = 'Vòng đời lao động 360°',
}) => {
  const processedEvents = buildWorkerTimeline(events, { includeCommercial });

  return (
    <div className="bg-white rounded-lg border border-slate-200 shadow-sm p-5 space-y-4">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <h3 className="text-base font-semibold text-slate-900">{title}</h3>
        <span className="text-xs px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 font-medium">
          {processedEvents.length} sự kiện
        </span>
      </div>

      {processedEvents.length === 0 ? (
        <div className="py-8 text-center text-slate-500 text-sm">
          Chưa có sự kiện nào trong dòng thời gian.
        </div>
      ) : (
        <div className="relative pl-6 space-y-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
          {processedEvents.map((event) => {
            const badgeClass = categoryColors[event.category] || 'bg-slate-100 text-slate-800 border-slate-300';
            const catLabel = categoryLabels[event.category] || event.category;

            return (
              <div key={event.id} className="relative group">
                <span className="absolute -left-6 top-1.5 h-3 w-3 rounded-full border-2 border-white bg-slate-400 ring-2 ring-slate-100 group-hover:bg-sky-600 transition-colors" />
                <div className="bg-slate-50 rounded-lg p-3.5 border border-slate-200 hover:border-slate-300 transition-colors">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-2">
                      <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded border ${badgeClass}`}>
                        {catLabel}
                      </span>
                      <h4 className="text-sm font-medium text-slate-900">{event.title}</h4>
                    </div>
                    <span className="text-xs text-slate-500 whitespace-nowrap">{event.timestamp}</span>
                  </div>

                  {event.detail && (
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">{event.detail}</p>
                  )}

                  {event.status && (
                    <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
                      <span className="font-semibold">Trạng thái:</span>
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-700">
                        {event.status}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default WorkerTimelinePanel;
