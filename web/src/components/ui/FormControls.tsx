import React from 'react';
import { Upload, Search } from 'lucide-react';

export const FieldLabel: React.FC<{
  label: string;
  required?: boolean;
  hint?: string;
}> = ({ label, required, hint }) => (
  <div className="flex items-center justify-between gap-2 mb-1">
    <label className="text-xs font-semibold text-[#475569]">
      {label}
      {required && <span className="text-[#C92A3E] ml-0.5">*</span>}
    </label>
    {hint && <span className="text-[11px] text-[#64748B] truncate">{hint}</span>}
  </div>
);

export const TextInput: React.FC<
  React.InputHTMLAttributes<HTMLInputElement> & { label?: string; required?: boolean; hint?: string }
> = ({ label, required, hint, className = '', ...props }) => (
  <div className="w-full min-w-0">
    {label && <FieldLabel label={label} required={required} hint={hint} />}
    <input
      className={`w-full min-h-[42px] sm:min-h-[36px] sm:h-9 px-3 rounded-lg bg-white border border-[#CBD5E1] text-[13px] text-[#0F172A] placeholder:text-[#94A3B8] transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-[#1D5CE5]/20 focus:border-[#1D5CE5] disabled:bg-[#F1F5F9] disabled:text-[#64748B] ${className}`}
      {...props}
    />
  </div>
);

export const SelectInput: React.FC<
  React.SelectHTMLAttributes<HTMLSelectElement> & {
    label?: string;
    required?: boolean;
    options: { value: string; label: string }[];
  }
> = ({ label, required, options, className = '', ...props }) => (
  <div className="w-full sm:w-auto min-w-0">
    {label && <FieldLabel label={label} required={required} />}
    <select
      className={`w-full min-h-[42px] sm:min-h-[36px] sm:h-9 px-3 rounded-lg bg-white border border-[#CBD5E1] text-[13px] text-[#0F172A] transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-[#1D5CE5]/20 focus:border-[#1D5CE5] disabled:bg-[#F1F5F9] disabled:text-[#64748B] cursor-pointer ${className}`}
      {...props}
    >
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  </div>
);

export const TextareaInput: React.FC<
  React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: string; required?: boolean }
> = ({ label, required, className = '', ...props }) => (
  <div className="w-full min-w-0">
    {label && <FieldLabel label={label} required={required} />}
    <textarea
      rows={3}
      className={`w-full px-3 py-2 rounded-lg bg-white border border-[#CBD5E1] text-[13px] text-[#0F172A] placeholder:text-[#94A3B8] transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-[#1D5CE5]/20 focus:border-[#1D5CE5] disabled:bg-[#F1F5F9] disabled:text-[#64748B] ${className}`}
      {...props}
    />
  </div>
);

export const ReadOnlyField: React.FC<{
  label: string;
  value: string | number;
  mono?: boolean;
}> = ({ label, value, mono }) => (
  <div className="w-full min-w-0">
    <FieldLabel label={label} />
    <div
      className={`w-full min-h-[38px] px-3 py-2 rounded-lg bg-[#F1F5F9] border border-[#E2E8F0] text-[13px] text-[#334155] break-words ${
        mono ? 'font-mono text-xs tabular-nums' : 'tabular-nums'
      }`}
    >
      {value}
    </div>
  </div>
);

export const EvidenceDropzone: React.FC<{
  title?: string;
  helper?: string;
  fileName?: string;
  onSelectMock?: () => void;
}> = ({
  title = 'Đính kèm bằng chứng Google Workspace / Tệp xác nhận',
  helper = 'Lưu ý bảo vệ dữ liệu cá nhân: Che thông tin nhạy cảm không liên quan trước khi tải lên.',
  fileName,
  onSelectMock,
}) => (
  <button
    type="button"
    onClick={onSelectMock}
    className="w-full rounded-lg border border-dashed border-[#CBD5E1] bg-[#F8FAFC] hover:bg-[#EEF4FF]/60 hover:border-[#1D5CE5] transition-colors duration-200 px-4 py-4 text-center cursor-pointer"
  >
    <Upload className="w-5 h-5 mx-auto text-[#1D5CE5] mb-1.5" />
    <p className="text-xs font-semibold text-[#0F172A]">
      {fileName ? `Đã chọn tệp: ${fileName}` : title}
    </p>
    <p className="text-[11px] text-[#64748B] mt-1">{helper}</p>
  </button>
);

export const FilterBar: React.FC<{
  searchValue?: string;
  onSearchChange?: (v: string) => void;
  searchPlaceholder?: string;
  children?: React.ReactNode;
}> = ({
  searchValue,
  onSearchChange,
  searchPlaceholder = 'Tìm theo mã, tên, số điện thoại...',
  children,
}) => (
  <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 w-full">
    {onSearchChange !== undefined && (
      <div className="relative w-full sm:w-[260px]">
        <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchValue ?? ''}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={searchPlaceholder}
          className="w-full min-h-[42px] sm:min-h-[36px] sm:h-9 pl-9 pr-3 rounded-lg bg-white border border-[#CBD5E1] text-[13px] text-[#0F172A] placeholder:text-[#94A3B8] transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-[#1D5CE5]/20 focus:border-[#1D5CE5]"
        />
      </div>
    )}
    {children}
  </div>
);
