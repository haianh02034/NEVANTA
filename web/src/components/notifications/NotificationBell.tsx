import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  Check,
  CheckCheck,
  Archive,
  AlertTriangle,
  ExternalLink,
  Inbox,
  Users,
} from 'lucide-react';
import { useNevantaStore } from '../../store/useNevantaStore';
import {
  canRoleViewSystemNotifications,
  formatRelativeTimeVi,
  getCategoryLabel,
  getSeverityMeta,
  groupFanoutNotifications,
  groupNotificationsByDate,
  resolveNotificationRoute,
} from '../../lib/notificationRouting';
import type { NotificationItem } from '../../types/domain';

type BellTab = 'UNREAD' | 'ALL' | 'SLA' | 'SYSTEM';

export const NotificationBell: React.FC = () => {
  const navigate = useNavigate();
  const {
    currentRole,
    notifications,
    myNotifications,
    unreadNotificationCount,
    hasCriticalUnread,
    markNotificationRead,
    markAllNotificationsRead,
    archiveNotification,
    nevantaUsers,
  } = useNevantaStore();

  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<BellTab>('UNREAD');
  const [groupFanout, setGroupFanout] = useState(true);
  const containerRef = useRef<HTMLDivElement>(null);

  const canSeeSystem = canRoleViewSystemNotifications(currentRole.roleId);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, [open]);

  const userNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const u of nevantaUsers) map.set(u.userId, u.fullName);
    return map;
  }, [nevantaUsers]);

  const filteredItems = useMemo(() => {
    if (tab === 'SYSTEM') {
      return notifications.map((n) => ({
        ...n,
        recipientName: n.recipientName || userNameMap.get(n.recipientId),
      }));
    }
    if (tab === 'UNREAD') return myNotifications.filter((n) => !n.isRead);
    if (tab === 'SLA') {
      return myNotifications.filter(
        (n) => n.isEscalation || n.severity === 'CRITICAL' || n.severity === 'WARNING'
      );
    }
    return myNotifications;
  }, [tab, notifications, myNotifications, userNameMap]);

  const groupedByDate = useMemo(
    () => groupNotificationsByDate(filteredItems.slice(0, 40)),
    [filteredItems]
  );

  const systemGrouped = useMemo(
    () => groupFanoutNotifications(filteredItems.slice(0, 40)),
    [filteredItems]
  );

  const handleOpenItem = async (item: NotificationItem) => {
    if (item.recipientId === currentRole.userId && !item.isRead) {
      await markNotificationRead(item.notificationId, true);
    }
    setOpen(false);
    navigate(resolveNotificationRoute(item, currentRole.roleId));
  };

  const badgeLabel = unreadNotificationCount > 99 ? '99+' : String(unreadNotificationCount);

  return (
    <div ref={containerRef} className="relative" data-tour="topbar-notifications">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`Thông báo${unreadNotificationCount > 0 ? ` (${unreadNotificationCount} chưa đọc)` : ''}`}
        aria-expanded={open}
        className="relative min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9] border border-transparent hover:border-[#E2E8F0] transition-colors cursor-pointer"
      >
        <Bell className="w-4.5 h-4.5" />
        {unreadNotificationCount > 0 && (
          <span
            className={`absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full text-white text-[10px] font-bold flex items-center justify-center tabular-nums shadow-sm ${
              hasCriticalUnread ? 'bg-[#DC2626] animate-pulse' : 'bg-[#1D5CE5]'
            }`}
          >
            {badgeLabel}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed sm:absolute right-2 sm:right-0 top-14 sm:top-auto sm:mt-2 w-[calc(100vw-1rem)] sm:w-[410px] bg-white rounded-xl border border-[#E2E8F0] shadow-popover z-40 overflow-hidden flex flex-col max-h-[calc(100vh-5rem)]">
          {/* Header */}
          <div className="px-4 py-3 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <h3 className="text-sm font-bold text-[#0F172A]">Thông báo</h3>
              {unreadNotificationCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-[#EEF4FF] text-[#1D5CE5] text-[11px] font-bold tabular-nums">
                  {unreadNotificationCount} mới
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {tab !== 'SYSTEM' && unreadNotificationCount > 0 && (
                <button
                  type="button"
                  onClick={() => void markAllNotificationsRead()}
                  className="text-[11px] font-semibold text-[#1D5CE5] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  Đọc tất cả
                </button>
              )}
            </div>
          </div>

          {/* Filter Tabs */}
          <div className="px-3 py-2 border-b border-[#F1F5F9] flex items-center gap-1.5 overflow-x-auto">
            {(
              [
                { id: 'UNREAD', label: 'Chưa đọc' },
                { id: 'ALL', label: 'Tất cả' },
                { id: 'SLA', label: 'Cảnh báo SLA' },
                ...(canSeeSystem ? [{ id: 'SYSTEM' as const, label: 'Toàn hệ thống' }] : []),
              ] as Array<{ id: BellTab; label: string }>
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  tab === t.id
                    ? 'bg-[#0F1D3D] text-white'
                    : 'bg-[#F1F5F9] text-[#475569] hover:bg-[#E2E8F0]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === 'SYSTEM' && (
            <div className="px-3 py-1.5 bg-[#FEFCE8] border-b border-[#FEF08A] flex items-center justify-between gap-2 text-[11px] text-[#854D0E]">
              <span>Chế độ giám sát (chỉ đọc)</span>
              <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium">
                <input
                  type="checkbox"
                  checked={groupFanout}
                  onChange={(e) => setGroupFanout(e.target.checked)}
                  className="accent-[#1D5CE5]"
                />
                Gom theo sự kiện
              </label>
            </div>
          )}

          {/* List */}
          <div className="flex-1 overflow-y-auto divide-y divide-[#F1F5F9] max-h-[400px]">
            {filteredItems.length === 0 ? (
              <div className="py-10 px-4 text-center text-[#64748B]">
                <Inbox className="w-8 h-8 mx-auto mb-2 text-[#CBD5E1]" />
                <p className="text-xs font-medium">
                  {tab === 'UNREAD'
                    ? 'Bạn đã xem hết mọi thông báo.'
                    : 'Không có thông báo nào trong mục này.'}
                </p>
              </div>
            ) : tab === 'SYSTEM' && groupFanout ? (
              systemGrouped.map((grp) => {
                const n = grp.primary;
                const sev = getSeverityMeta(n.severity);
                return (
                  <button
                    key={grp.key}
                    type="button"
                    onClick={() => void handleOpenItem(n)}
                    className="w-full text-left px-3.5 py-2.5 hover:bg-[#F8FAFC] flex items-start gap-2.5 transition-colors cursor-pointer relative"
                  >
                    <span className={`w-1 self-stretch rounded-full shrink-0 ${sev.barClass}`} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-semibold text-[#0F172A] line-clamp-1">{n.title}</p>
                        <span className="text-[10px] text-[#64748B] shrink-0">
                          {formatRelativeTimeVi(n.createdAt)}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#475569] line-clamp-2 mt-0.5">{n.body}</p>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                        <span className="text-[10px] font-mono bg-[#F1F5F9] text-[#334155] px-1.5 py-0.5 rounded">
                          {n.objectId}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[10px] bg-[#EEF4FF] text-[#1D5CE5] px-1.5 py-0.5 rounded font-medium">
                          <Users className="w-3 h-3" />
                          {grp.recipients.length > 1
                            ? `${grp.recipients.length} người nhận`
                            : grp.recipients[0]?.name || grp.recipients[0]?.id}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })
            ) : (
              groupedByDate.map((group) => (
                <div key={group.label}>
                  <div className="px-3.5 py-1 bg-[#F8FAFC] text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                    {group.label}
                  </div>
                  <div className="divide-y divide-[#F1F5F9]">
                    {group.items.map((n) => {
                      const sev = getSeverityMeta(n.severity);
                      const isOwn = n.recipientId === currentRole.userId;
                      return (
                        <div
                          key={n.notificationId}
                          className={`group px-3.5 py-2.5 flex items-start gap-2.5 transition-colors hover:bg-[#F8FAFC] ${
                            !n.isRead && isOwn ? 'bg-[#F0F6FF]/60' : 'bg-white'
                          }`}
                        >
                          <span className={`w-1 self-stretch rounded-full shrink-0 ${sev.barClass}`} />
                          <button
                            type="button"
                            onClick={() => void handleOpenItem(n)}
                            className="flex-1 min-w-0 text-left cursor-pointer"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p
                                className={`text-xs line-clamp-1 ${
                                  !n.isRead && isOwn
                                    ? 'font-bold text-[#0F172A]'
                                    : 'font-medium text-[#334155]'
                                }`}
                              >
                                {n.isEscalation && (
                                  <AlertTriangle className="w-3 h-3 text-[#DC2626] inline mr-1 -mt-0.5" />
                                )}
                                {n.title}
                              </p>
                              <span className="text-[10px] text-[#64748B] shrink-0">
                                {formatRelativeTimeVi(n.createdAt)}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#475569] line-clamp-2 mt-0.5">{n.body}</p>
                            <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                              <span className="text-[10px] font-mono bg-[#F1F5F9] text-[#334155] px-1.5 py-0.5 rounded">
                                {n.objectId}
                              </span>
                              <span className="text-[10px] text-[#64748B]">
                                {getCategoryLabel(n.category)}
                              </span>
                              {tab === 'SYSTEM' && (
                                <span className="text-[10px] bg-[#EEF4FF] text-[#1D5CE5] px-1.5 py-0.5 rounded font-medium">
                                  {n.recipientName || userNameMap.get(n.recipientId) || n.recipientId}
                                </span>
                              )}
                            </div>
                          </button>

                          {isOwn && (
                            <div className="flex flex-col gap-1 shrink-0 opacity-70 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                              <button
                                type="button"
                                title={n.isRead ? 'Đánh dấu chưa đọc' : 'Đánh dấu đã đọc'}
                                onClick={() => void markNotificationRead(n.notificationId, !n.isRead)}
                                className="p-1 rounded hover:bg-[#E2E8F0] text-[#475569] cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                title="Lưu trữ"
                                onClick={() => void archiveNotification(n.notificationId)}
                                className="p-1 rounded hover:bg-[#E2E8F0] text-[#475569] cursor-pointer"
                              >
                                <Archive className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Footer */}
          <div className="px-4 py-2.5 bg-[#F8FAFC] border-t border-[#E2E8F0] flex items-center justify-between">
            <Link
              to="/notifications"
              onClick={() => setOpen(false)}
              className="text-xs font-semibold text-[#1D5CE5] hover:underline inline-flex items-center gap-1"
            >
              Xem trung tâm thông báo
              <ExternalLink className="w-3 h-3" />
            </Link>
            <span className="text-[10px] text-[#64748B]">Không chứa PII</span>
          </div>
        </div>
      )}
    </div>
  );
};
