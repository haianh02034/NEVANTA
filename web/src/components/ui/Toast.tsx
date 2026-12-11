import React from 'react';
import { CheckCircle2, XCircle, X } from 'lucide-react';

export interface ToastMessage {
  ok: boolean;
  text: string;
}

export const ToastBanner: React.FC<{
  toast: ToastMessage | null;
  onDismiss: () => void;
}> = ({ toast, onDismiss }) => {
  if (!toast) return null;
  return (
    <div
      className={`fixed bottom-20 md:bottom-5 left-4 right-4 sm:left-auto sm:right-5 z-50 sm:max-w-md rounded-xl border shadow-popover px-4 py-3 flex items-start gap-2.5 text-[13px] ${
        toast.ok
          ? 'bg-[#E8F7EE] border-[#BBF7D0] text-[#15803D]'
          : 'bg-[#FEECEE] border-[#FECDD3] text-[#C92A3E]'
      }`}
    >
      {toast.ok ? (
        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
      ) : (
        <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
      )}
      <span className="flex-1 font-medium">{toast.text}</span>
      <button type="button" onClick={onDismiss} className="p-0.5 hover:opacity-75">
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
