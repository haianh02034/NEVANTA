import React from 'react';
import { StatusPill, type PillTone } from '../ui/StatusPill';

export const PageHeader: React.FC<{
  title: string;
  subtitle?: string;
  badge?: { label: string; tone?: PillTone };
  actions?: React.ReactNode;
}> = ({ title, subtitle, badge, actions }) => (
  <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
    <div className="min-w-0">
      <div className="flex items-center gap-2 flex-wrap">
        <h1 className="text-xl sm:text-2xl leading-7 sm:leading-8 font-bold tracking-[-0.02em] text-[#0F172A]">
          {title}
        </h1>
        {badge && <StatusPill label={badge.label} tone={badge.tone ?? 'info'} />}
      </div>
      {subtitle && <p className="text-[13px] text-[#475569] mt-1 leading-5">{subtitle}</p>}
    </div>
    {actions && (
      <div className="flex items-center gap-2 shrink-0 flex-wrap w-full md:w-auto">{actions}</div>
    )}
  </div>
);
