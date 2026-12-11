import React from 'react';
import { Lock } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: 'sm' | 'md';
  icon?: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  icon,
  children,
  className = '',
  disabled,
  ...rest
}) => {
  const base =
    'inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-[#1D5CE5]/25 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap';

  const sizeCls =
    size === 'sm'
      ? 'min-h-[36px] sm:min-h-[32px] px-3 text-xs'
      : 'min-h-[42px] sm:min-h-[36px] px-3.5 text-[13px]';

  const variantCls: Record<ButtonVariant, string> = {
    primary: disabled
      ? 'bg-[#F1F5F9] text-[#94A3B8] border border-[#E2E8F0]'
      : 'bg-[#1D5CE5] hover:bg-[#1646B8] text-white border border-transparent',
    secondary: disabled
      ? 'bg-[#F1F5F9] text-[#94A3B8] border border-[#E2E8F0]'
      : 'bg-white hover:bg-[#F8FAFC] text-[#0F172A] border border-[#CBD5E1]',
    danger: disabled
      ? 'bg-[#F1F5F9] text-[#94A3B8] border border-[#E2E8F0]'
      : 'bg-[#C92A3E] hover:bg-[#A61E30] text-white border border-transparent',
    ghost: 'bg-transparent hover:bg-[#F1F5F9] text-[#475569] border border-transparent',
  };

  return (
    <button
      type="button"
      disabled={disabled}
      className={`${base} ${sizeCls} ${variantCls[variant]} ${className}`}
      {...rest}
    >
      {icon && <span className="shrink-0">{icon}</span>}
      {children}
    </button>
  );
};

export const LockedButton: React.FC<{
  label: string;
  reason: string;
  className?: string;
}> = ({ label, reason, className = '' }) => (
  <div className={`space-y-1.5 ${className}`}>
    <button
      type="button"
      disabled
      className="w-full min-h-[42px] sm:min-h-[36px] px-3.5 rounded-lg bg-[#F1F5F9] text-[#94A3B8] border border-[#E2E8F0] inline-flex items-center justify-center gap-1.5 text-[13px] font-medium cursor-not-allowed"
    >
      <Lock className="w-3.5 h-3.5 shrink-0" />
      <span className="truncate">{label}</span>
    </button>
    <p className="text-[11px] text-[#64748B] leading-4">{reason}</p>
  </div>
);
