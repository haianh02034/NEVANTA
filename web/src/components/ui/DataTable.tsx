import React, { useMemo, useState } from 'react';
import { Info, MoveHorizontal } from 'lucide-react';

export const DEFAULT_TABLE_PAGE_SIZE = 50;

export function paginateTableRows<T>(
  items: readonly T[],
  page: number,
  pageSize = DEFAULT_TABLE_PAGE_SIZE
) {
  if (pageSize <= 0) {
    return {
      rows: items as T[],
      currentPage: 1,
      totalPages: 1,
      start: items.length === 0 ? 0 : 1,
      end: items.length,
      total: items.length,
    };
  }
  const safeSize = Math.max(1, pageSize);
  const totalPages = Math.max(1, Math.ceil(items.length / safeSize));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const startIndex = (currentPage - 1) * safeSize;
  const rows = items.slice(startIndex, startIndex + safeSize);
  return {
    rows,
    currentPage,
    totalPages,
    start: items.length === 0 ? 0 : startIndex + 1,
    end: startIndex + rows.length,
    total: items.length,
  };
}

export interface DataTableColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'right' | 'center';
  render: (row: T) => React.ReactNode;
  width?: string;
}

export interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  data: T[];
  rowKey: (row: T) => string;
  selectedKey?: string;
  onSelectRow?: (row: T) => void;
  emptyText?: string;
  sourceFooter?: string;
  /** Maximum rows rendered per page. Pass `0` to disable built-in pagination. */
  pageSize?: number;
}

export function DataTable<T>({
  columns,
  data,
  rowKey,
  selectedKey,
  onSelectRow,
  emptyText = 'Không có dữ liệu phù hợp trong phạm vi hiện tại.',
  sourceFooter = 'Đồng bộ chuẩn L3 · 31/03/2027 23:55',
  pageSize = DEFAULT_TABLE_PAGE_SIZE,
}: DataTableProps<T>) {
  const [page, setPage] = useState(1);
  const paged = useMemo(() => paginateTableRows(data, page, pageSize), [data, page, pageSize]);
  return (
    <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-card overflow-hidden">
      {/* Subtle scroll cue on mobile/tablet when table has multiple columns */}
      <div className="md:hidden px-3 py-1.5 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-end gap-1.5 text-[11px] text-[#64748B]">
        <MoveHorizontal className="w-3.5 h-3.5 text-[#94A3B8]" />
        <span>Vuốt ngang để xem đầy đủ cột</span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="bg-[#F1F5FA] border-b border-[#E2E8F0]">
              {columns.map((col) => (
                <th
                  key={col.key}
                  style={col.width ? { width: col.width } : undefined}
                  className={`px-3 py-2.5 sm:px-4 sm:py-3 text-xs font-semibold text-[#475569] whitespace-nowrap ${
                    col.align === 'right'
                      ? 'text-right'
                      : col.align === 'center'
                      ? 'text-center'
                      : 'text-left'
                  }`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {paged.rows.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-4 py-10 text-center text-[13px] text-[#64748B]"
                >
                  {emptyText}
                </td>
              </tr>
            ) : (
              paged.rows.map((row) => {
                const key = rowKey(row);
                const isSelected = selectedKey === key;
                return (
                  <tr
                    key={key}
                    onClick={onSelectRow ? () => onSelectRow(row) : undefined}
                    className={`transition-colors duration-200 ${
                      onSelectRow ? 'cursor-pointer' : ''
                    } ${
                      isSelected
                        ? 'bg-[#EEF4FF] border-l-[3px] border-l-[#1D5CE5]'
                        : 'hover:bg-[#F8FAFC]'
                    }`}
                  >
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={`px-3 py-2.5 sm:px-4 sm:py-3 text-[13px] text-[#0F172A] align-middle ${
                          col.align === 'right'
                            ? 'text-right tabular-nums'
                            : col.align === 'center'
                            ? 'text-center'
                            : 'text-left'
                        }`}
                      >
                        {col.render(row)}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      <div className="px-3 sm:px-4 py-2.5 bg-[#F8FAFC] border-t border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-[#64748B]">
        <span className="inline-flex items-center gap-1.5 truncate">
          <Info className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
          <span className="truncate">{sourceFooter}</span>
        </span>
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {paged.totalPages > 1 ? (
            <>
              <span className="tabular-nums font-medium">
                {paged.start}–{paged.end} / {paged.total} bản ghi (Trang {paged.currentPage}/{paged.totalPages})
              </span>
              <button
                type="button"
                disabled={paged.currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-2 py-0.5 rounded border border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F1F5F9] disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Trước
              </button>
              <button
                type="button"
                disabled={paged.currentPage >= paged.totalPages}
                onClick={() => setPage((p) => Math.min(paged.totalPages, p + 1))}
                className="px-2 py-0.5 rounded border border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F1F5F9] disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Sau
              </button>
            </>
          ) : (
            <span className="tabular-nums font-medium">{data.length} bản ghi trong kỳ</span>
          )}
        </div>
      </div>
    </div>
  );
}
