import React, { useMemo, useState } from 'react';
import { SlaItem, computeSlaSummary } from '../../lib/slaSummary';
import { SavedFilter, deleteSavedFilter, loadSavedFilters, saveFilter } from '../../lib/savedFilters';

export interface SlaHubItem extends SlaItem {
  hubCode?: string;
}

export interface SlaDashboardPanelProps {
  items: SlaHubItem[];
  storageScopeKey?: string;
  title?: string;
}

export const SlaDashboardPanel: React.FC<SlaDashboardPanelProps> = ({
  items,
  storageScopeKey = 'sla-dashboard',
  title = 'Năng suất & SLA theo Hub',
}) => {
  const [selectedHub, setSelectedHub] = useState<string>('ALL');
  const [filterName, setFilterName] = useState<string>('');
  const [saved, setSaved] = useState<SavedFilter<{ hubCode: string }>[]>(() =>
    loadSavedFilters<{ hubCode: string }>(storageScopeKey)
  );

  const hubOptions = useMemo(() => {
    const set = new Set<string>();
    for (const item of items) {
      if (item.hubCode) set.add(item.hubCode);
    }
    return Array.from(set).sort();
  }, [items]);

  const filteredItems = useMemo(
    () => (selectedHub === 'ALL' ? items : items.filter((i) => i.hubCode === selectedHub)),
    [items, selectedHub]
  );

  const summary = useMemo(() => computeSlaSummary(filteredItems), [filteredItems]);

  const hubBreakdown = useMemo(() => {
    return hubOptions.map((hub) => ({
      hub,
      summary: computeSlaSummary(items.filter((i) => i.hubCode === hub)),
    }));
  }, [items, hubOptions]);

  const handleSaveFilter = () => {
    const next = saveFilter(storageScopeKey, filterName || `Hub: ${selectedHub}`, { hubCode: selectedHub });
    setSaved(next);
    setFilterName('');
  };

  const handleDeleteFilter = (id: string) => {
    setSaved(deleteSavedFilter<{ hubCode: string }>(storageScopeKey, id));
  };

  return (
    <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 shadow-sm p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedHub}
            onChange={(e) => setSelectedHub(e.target.value)}
            className="text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-slate-800 dark:text-slate-200"
          >
            <option value="ALL">Tất cả Hub</option>
            {hubOptions.map((hub) => (
              <option key={hub} value={hub}>{hub}</option>
            ))}
          </select>
          <input
            type="text"
            value={filterName}
            onChange={(e) => setFilterName(e.target.value)}
            placeholder="Tên bộ lọc..."
            className="text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-slate-800 dark:text-slate-200 w-36"
          />
          <button
            type="button"
            onClick={handleSaveFilter}
            className="px-3 py-1.5 text-xs font-medium rounded-lg bg-sky-600 text-white hover:bg-sky-700"
          >
            Lưu bộ lọc
          </button>
        </div>
      </div>

      {saved.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {saved.map((f) => (
            <span
              key={f.id}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <button
                type="button"
                onClick={() => setSelectedHub(f.criteria.hubCode || 'ALL')}
                className="text-slate-700 dark:text-slate-200 hover:underline"
              >
                {f.name}
              </button>
              <button
                type="button"
                onClick={() => handleDeleteFilter(f.id)}
                className="text-slate-400 hover:text-rose-600"
                aria-label={`Xóa bộ lọc ${f.name}`}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-center">
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-2.5">
          <div className="text-xs text-slate-500">Tổng việc</div>
          <div className="text-lg font-semibold text-slate-900 dark:text-slate-100">{summary.total}</div>
        </div>
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/50 dark:bg-emerald-950/30 p-2.5">
          <div className="text-xs text-emerald-700 dark:text-emerald-300">Hoàn thành</div>
          <div className="text-lg font-semibold text-emerald-700 dark:text-emerald-300">{summary.completed}</div>
        </div>
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-2.5">
          <div className="text-xs text-slate-500">Đang chờ</div>
          <div className="text-lg font-semibold text-slate-900 dark:text-slate-100">{summary.pending}</div>
        </div>
        <div className="rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50/50 dark:bg-rose-950/30 p-2.5">
          <div className="text-xs text-rose-700 dark:text-rose-300">Quá hạn</div>
          <div className="text-lg font-semibold text-rose-700 dark:text-rose-300">{summary.overdue}</div>
        </div>
        <div className="rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50/50 dark:bg-amber-950/30 p-2.5">
          <div className="text-xs text-amber-700 dark:text-amber-300">Sắp đến hạn</div>
          <div className="text-lg font-semibold text-amber-700 dark:text-amber-300">{summary.dueSoon}</div>
        </div>
        <div className="rounded-lg border border-sky-200 dark:border-sky-900 bg-sky-50/50 dark:bg-sky-950/30 p-2.5">
          <div className="text-xs text-sky-700 dark:text-sky-300">Đúng hạn</div>
          <div className="text-lg font-semibold text-sky-700 dark:text-sky-300">{summary.onTimeRate}%</div>
        </div>
      </div>

      {hubBreakdown.length > 1 && (
        <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
              <tr>
                <th className="px-3 py-2">Hub</th>
                <th className="px-3 py-2 text-right">Tổng</th>
                <th className="px-3 py-2 text-right">Hoàn thành</th>
                <th className="px-3 py-2 text-right">Quá hạn</th>
                <th className="px-3 py-2 text-right">Đúng hạn</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {hubBreakdown.map(({ hub, summary: s }) => (
                <tr key={hub}>
                  <td className="px-3 py-1.5 font-medium text-slate-900 dark:text-slate-100">{hub}</td>
                  <td className="px-3 py-1.5 text-right">{s.total}</td>
                  <td className="px-3 py-1.5 text-right text-emerald-700 dark:text-emerald-300">{s.completed}</td>
                  <td className="px-3 py-1.5 text-right text-rose-700 dark:text-rose-300">{s.overdue}</td>
                  <td className="px-3 py-1.5 text-right font-semibold">{s.onTimeRate}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default SlaDashboardPanel;
