import React, { useMemo, useState } from 'react';
import { CsvCandidateRow, validateCandidateCsv } from '../../lib/csvBatchValidator';

export interface CsvImportPreviewPanelProps {
  onConfirm?: (rows: CsvCandidateRow[]) => void | Promise<void>;
  title?: string;
  submitting?: boolean;
}

export const CsvImportPreviewPanel: React.FC<CsvImportPreviewPanelProps> = ({
  onConfirm,
  title = 'Nhập hàng loạt ứng viên (CSV)',
  submitting = false,
}) => {
  const [csvText, setCsvText] = useState('');

  const result = useMemo(() => validateCandidateCsv(csvText), [csvText]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCsvText(reader.result);
      }
    };
    reader.readAsText(file, 'utf-8');
  };

  return (
    <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 shadow-sm p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
        <input
          type="file"
          accept=".csv,text/csv"
          onChange={handleFileChange}
          className="text-xs text-slate-600 dark:text-slate-300"
        />
      </div>

      <textarea
        value={csvText}
        onChange={(e) => setCsvText(e.target.value)}
        rows={5}
        placeholder="full_name,phone,source_row_key&#10;Nguyen Van A,0912345678,row-1"
        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-3 text-xs font-mono text-slate-800 dark:text-slate-200"
      />

      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/60 dark:bg-emerald-950/30 p-2">
          <div className="text-xs text-emerald-700 dark:text-emerald-300">Dòng hợp lệ</div>
          <div className="text-base font-semibold text-emerald-700 dark:text-emerald-300">{result.validRows.length}</div>
        </div>
        <div className="rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50/60 dark:bg-rose-950/30 p-2">
          <div className="text-xs text-rose-700 dark:text-rose-300">Lỗi kiểm tra</div>
          <div className="text-base font-semibold text-rose-700 dark:text-rose-300">{result.errors.length}</div>
        </div>
        <div className="rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50/60 dark:bg-amber-950/30 p-2">
          <div className="text-xs text-amber-700 dark:text-amber-300">SĐT trùng</div>
          <div className="text-base font-semibold text-amber-700 dark:text-amber-300">{result.duplicatePhones.length}</div>
        </div>
      </div>

      {result.errors.length > 0 && (
        <div className="rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50/40 dark:bg-rose-950/20 p-3 space-y-1">
          <div className="text-xs font-semibold text-rose-700 dark:text-rose-300">Chi tiết lỗi</div>
          <ul className="text-xs text-rose-700 dark:text-rose-300 space-y-0.5 max-h-36 overflow-auto">
            {result.errors.map((err, idx) => (
              <li key={`${err.rowNumber}-${err.field}-${idx}`}>
                Dòng {err.rowNumber} ({err.field}): {err.reason}
              </li>
            ))}
          </ul>
        </div>
      )}

      {result.validRows.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
              <tr>
                <th className="px-3 py-2">Dòng</th>
                <th className="px-3 py-2">Họ tên</th>
                <th className="px-3 py-2">SĐT</th>
                <th className="px-3 py-2">Khóa dòng</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {result.validRows.slice(0, 20).map((row) => (
                <tr key={`${row.rowNumber}-${row.sourceRowKey}`}>
                  <td className="px-3 py-1.5 text-slate-500">{row.rowNumber}</td>
                  <td className="px-3 py-1.5 text-slate-900 dark:text-slate-100">{row.fullName}</td>
                  <td className="px-3 py-1.5 font-mono text-slate-700 dark:text-slate-300">{row.phone}</td>
                  <td className="px-3 py-1.5 font-mono text-slate-500">{row.sourceRowKey}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="button"
          disabled={result.validRows.length === 0 || submitting}
          onClick={() => onConfirm?.(result.validRows)}
          className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {submitting ? 'Đang gửi...' : `Xác nhận nhập (${result.validRows.length} dòng)`}
        </button>
      </div>
    </div>
  );
};

export default CsvImportPreviewPanel;
