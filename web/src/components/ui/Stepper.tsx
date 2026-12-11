import React from 'react';
import { Check, Clock, Bell, Lock } from 'lucide-react';

export interface StepItem {
  id: string;
  title: string;
  subtitle?: string;
  timestamp?: string;
  state: 'done' | 'current' | 'pending' | 'locked';
}

export const VerticalStepper: React.FC<{ steps: StepItem[] }> = ({ steps }) => (
  <div className="space-y-0">
    {steps.map((step, idx) => {
      const isLast = idx === steps.length - 1;
      const nodeCls =
        step.state === 'done'
          ? 'bg-[#E8F7EE] text-[#15803D] border-[#BBF7D0]'
          : step.state === 'current'
          ? 'bg-[#FEF6E4] text-[#A16207] border-[#F4D58D]'
          : step.state === 'pending'
          ? 'bg-[#EEF4FF] text-[#1D5CE5] border-[#D6E4FF]'
          : 'bg-[#F1F5F9] text-[#94A3B8] border-[#E2E8F0]';

      const icon =
        step.state === 'done' ? (
          <Check className="w-3.5 h-3.5" />
        ) : step.state === 'current' ? (
          <Clock className="w-3.5 h-3.5" />
        ) : step.state === 'pending' ? (
          <Bell className="w-3.5 h-3.5" />
        ) : (
          <Lock className="w-3 h-3" />
        );

      return (
        <div key={step.id} className="relative flex gap-3 pb-4 last:pb-0">
          {!isLast && (
            <div className="absolute left-[11px] top-6 bottom-0 w-[1.5px] bg-[#E4EAF2]" />
          )}
          <div
            className={`w-6 h-6 rounded-full border flex items-center justify-center shrink-0 z-10 ${nodeCls}`}
          >
            {icon}
          </div>
          <div className="min-w-0 flex-1 pt-0.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[13px] font-semibold text-[#0F172A]">{step.title}</p>
              {step.timestamp && (
                <span className="text-[11px] text-[#64748B] tabular-nums shrink-0">
                  {step.timestamp}
                </span>
              )}
            </div>
            {step.subtitle && <p className="text-xs text-[#64748B] mt-0.5">{step.subtitle}</p>}
          </div>
        </div>
      );
    })}
  </div>
);
