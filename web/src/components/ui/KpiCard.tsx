import React from 'react';
import { Info } from 'lucide-react';

export type KpiVariant = 'hero' | 'neutral' | 'warning' | 'danger';

export interface KpiCardProps {
  label: string;
  value: string | number;
  unit?: string;
  icon: React.ReactNode;
  variant?: KpiVariant;
  sourceFooter?: string;
  sublabel?: string;
}

export const KpiCard: React.FC<KpiCardProps> = ({
  label,
  value,
  unit,
  icon,
  variant = 'neutral',
  sourceFooter,
  sublabel,
}) => {
  const cardStyles: Record<KpiVariant, string> = {
    hero: 'bg-[#EEF4FF] border-[#D6E4FF]',
    neutral: 'bg-white border-[#E2E8F0]',
    warning: 'bg-white border-[#E2E8F0]',
    danger: 'bg-white border-[#E2E8F0]',
  };

  const valueStyles: Record<KpiVariant, string> = {
    hero: 'text-[#1D5CE5]',
    neutral: 'text-[#0F172A]',
    warning: 'text-[#0F172A]',
    danger: 'text-[#C92A3E]',
  };

  const iconBoxStyles: Record<KpiVariant, string> = {
    hero: 'bg-[#DBEAFE] text-[#1D5CE5]',
    neutral: 'bg-[#EEF4FF] text-[#1D5CE5]',
    warning: 'bg-[#FEF6E4] text-[#A16207]',
    danger: 'bg-[#FEECEE] text-[#C92A3E]',
  };

  return (
    <div
      className={`rounded-xl border p-4 shadow-card flex flex-col justify-between gap-3 min-w-0 ${cardStyles[variant]}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[#475569] truncate">{label}</p>
          <div className="mt-1.5 flex items-baseline gap-1.5 flex-wrap">
            <span
              className={`text-2xl sm:text-[26px] leading-8 font-bold tabular-nums tracking-tight ${valueStyles[variant]}`}
            >
              {value}
            </span>
            {unit && <span className="text-[13px] font-medium text-[#64748B]">{unit}</span>}
          </div>
          {sublabel && <p className="mt-1 text-xs text-[#64748B] leading-4">{sublabel}</p>}
        </div>
        <div
          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${iconBoxStyles[variant]}`}
        >
          {icon}
        </div>
      </div>
      {sourceFooter && (
        <div className="pt-2 border-t border-[#E2E8F0]/80 flex items-center gap-1.5 text-[11px] text-[#64748B]">
          <Info className="w-3.5 h-3.5 shrink-0 text-[#94A3B8]" />
          <span className="truncate tabular-nums">{sourceFooter}</span>
        </div>
      )}
    </div>
  );
};
