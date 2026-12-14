import React from 'react';

export interface TabItem {
  id: string;
  label: string;
  count?: number;
}

export const UnderlineTabs: React.FC<{
  tabs: TabItem[];
  activeId: string;
  onChange: (id: string) => void;
  className?: string;
}> = ({ tabs, activeId, onChange, className = '' }) => (
  <div className={`border-b border-[#E4EAF2] flex items-center gap-6 overflow-x-auto ${className}`}>
    {tabs.map((tab) => {
      const active = tab.id === activeId;
      return (
        <button
          key={tab.id}
          type="button"
          onClick={() => onChange(tab.id)}
          className={`relative pb-3 pt-1 text-[13px] font-semibold whitespace-nowrap transition-colors inline-flex items-center gap-2 ${
            active ? 'text-[#1D5CE5]' : 'text-[#64748B] hover:text-[#0F172A]'
          }`}
        >
          <span>{tab.label}</span>
          {tab.count !== undefined && (
            <span
              className={`px-1.5 py-0.5 rounded-full text-[11px] tabular-nums ${
                active ? 'bg-[#EEF4FF] text-[#1D5CE5]' : 'bg-[#F1F5F9] text-[#64748B]'
              }`}
            >
              {tab.count}
            </span>
          )}
          {active && (
            <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#1D5CE5] rounded-full" />
          )}
        </button>
      );
    })}
  </div>
);
