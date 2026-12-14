import React from 'react';

export const Card: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <div className={`bg-white rounded-xl border border-[#E2E8F0] shadow-card min-w-0 ${className}`}>
    {children}
  </div>
);

export const CardHeader: React.FC<{
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  className?: string;
}> = ({ title, subtitle, right, className = '' }) => (
  <div
    className={`px-4 py-3.5 sm:px-5 sm:py-4 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2.5 ${className}`}
  >
    <div className="min-w-0">
      <h2 className="text-[15px] leading-[22px] font-semibold text-[#0F172A]">{title}</h2>
      {subtitle && <p className="text-xs text-[#64748B] mt-0.5 leading-4">{subtitle}</p>}
    </div>
    {right && <div className="shrink-0 flex items-center gap-2 flex-wrap">{right}</div>}
  </div>
);

export const CardBody: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => <div className={`p-4 sm:p-5 ${className}`}>{children}</div>;

export const HighlightMetricBar: React.FC<{
  label: string;
  value: string | number;
  sublabel?: string;
  className?: string;
}> = ({ label, value, sublabel, className = '' }) => (
  <div
    className={`rounded-lg bg-[#EEF4FF] border border-[#D6E4FF] px-3.5 sm:px-4 py-3 flex flex-wrap items-center justify-between gap-2 ${className}`}
  >
    <div className="min-w-0">
      <p className="text-xs font-semibold text-[#1646B8]">{label}</p>
      {sublabel && <p className="text-[11px] text-[#475569] mt-0.5">{sublabel}</p>}
    </div>
    <span className="text-base sm:text-lg font-bold text-[#1D5CE5] tabular-nums">{value}</span>
  </div>
);
