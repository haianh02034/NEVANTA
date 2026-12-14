import React from 'react';
import { Info, CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';

export type CalloutTone = 'info' | 'success' | 'warning' | 'danger';

const STYLES: Record<CalloutTone, { box: string; icon: React.ReactNode }> = {
  info: {
    box: 'bg-[#EEF4FF] border-[#D6E4FF] text-[#1E40AF]',
    icon: <Info className="w-4 h-4 shrink-0 text-[#1D5CE5]" />,
  },
  success: {
    box: 'bg-[#E8F7EE] border-[#BBF7D0] text-[#15803D]',
    icon: <CheckCircle2 className="w-4 h-4 shrink-0 text-[#15803D]" />,
  },
  warning: {
    box: 'bg-[#FEF6E4] border-[#F4D58D] text-[#92400E]',
    icon: <AlertTriangle className="w-4 h-4 shrink-0 text-[#A16207]" />,
  },
  danger: {
    box: 'bg-[#FEECEE] border-[#FECDD3] text-[#C92A3E]',
    icon: <XCircle className="w-4 h-4 shrink-0 text-[#C92A3E]" />,
  },
};

export const Callout: React.FC<{
  tone?: CalloutTone;
  title?: string;
  children: React.ReactNode;
  className?: string;
}> = ({ tone = 'info', title, children, className = '' }) => {
  const s = STYLES[tone];
  return (
    <div className={`rounded-lg border px-3.5 py-3 flex items-start gap-2.5 text-[13px] ${s.box} ${className}`}>
      <div className="mt-0.5">{s.icon}</div>
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold mb-0.5">{title}</p>}
        <div className="leading-5">{children}</div>
      </div>
    </div>
  );
};
