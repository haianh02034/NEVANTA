import React from 'react';
import { Info, MoveHorizontal } from 'lucide-react';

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
}

export function DataTable<T>({
  columns,
  data,
  rowKey,
  selectedKey,
  onSelectRow,
  emptyText = 'Không có dữ liệu phù hợp trong phạm vi hiện tại.',
  sourceFooter = 'Đồng bộ chuẩn L3 · 31/03/2027 23:55',
}: DataTableProps<T>) {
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
            {data.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-4 py-10 text-center text-[13px] text-[#64748B]"
                >
                  {emptyText}
                </td>
              </tr>
            ) : (
              data.map((row) => {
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
      <div className="px-3 sm:px-4 py-2.5 bg-[#F8FAFC] border-t border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-xs text-[#64748B]">
        <span className="inline-flex items-center gap-1.5 truncate">
          <Info className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
          <span className="truncate">{sourceFooter}</span>
        </span>
        <span className="tabular-nums font-medium shrink-0">{data.length} bản ghi trong kỳ</span>
      </div>
    </div>
  );
}
