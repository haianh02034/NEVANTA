import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Bell, X } from 'lucide-react';
import { useNevantaStore } from '../../store/useNevantaStore';
import { resolveNotificationRoute } from '../../lib/notificationRouting';

export const RealtimeNotificationToast: React.FC = () => {
  const navigate = useNavigate();
  const {
    currentRole,
    latestLiveNotification,
    dismissLiveNotification,
    markNotificationRead,
  } = useNevantaStore();

  useEffect(() => {
    if (!latestLiveNotification) return;
    const timer = window.setTimeout(() => {
      dismissLiveNotification();
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [latestLiveNotification, dismissLiveNotification]);

  if (!latestLiveNotification) return null;

  const isCritical =
    latestLiveNotification.severity === 'CRITICAL' || latestLiveNotification.isEscalation;
  const isWarning = latestLiveNotification.severity === 'WARNING';

  const handleOpen = async () => {
    const n = latestLiveNotification;
    dismissLiveNotification();
    if (!n.isRead) {
      await markNotificationRead(n.notificationId, true);
    }
    navigate(resolveNotificationRoute(n, currentRole.roleId));
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed top-16 right-4 z-50 w-[calc(100vw-2rem)] sm:w-[360px] rounded-xl border shadow-popover px-4 py-3 flex items-start gap-2.5 ${
        isCritical
          ? 'bg-[#FEECEE] border-[#FECDD3] text-[#991B1B]'
          : isWarning
            ? 'bg-[#FEF6E4] border-[#F4D58D] text-[#92400E]'
            : 'bg-white border-[#BFDBFE] text-[#0F172A]'
      }`}
    >
      <span className="shrink-0 mt-0.5">
        {isCritical || isWarning ? (
          <AlertTriangle className="w-4 h-4" />
        ) : (
          <Bell className="w-4 h-4 text-[#1D5CE5]" />
        )}
      </span>
      <button type="button" onClick={() => void handleOpen()} className="flex-1 min-w-0 text-left cursor-pointer">
        <p className="text-xs font-bold line-clamp-1">{latestLiveNotification.title}</p>
        <p className="text-[11px] opacity-90 line-clamp-2 mt-0.5">{latestLiveNotification.body}</p>
        <span className="text-[10px] font-semibold underline mt-1 inline-block">
          Mở xử lý ngay →
        </span>
      </button>
      <button
        type="button"
        onClick={dismissLiveNotification}
        aria-label="Đóng thông báo"
        className="p-0.5 hover:opacity-75 cursor-pointer"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
