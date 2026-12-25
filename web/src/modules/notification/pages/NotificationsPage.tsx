import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Archive,
  Bell,
  Check,
  CheckCheck,
  Search,
  Settings,
  Users,
} from 'lucide-react';
import { useNevantaStore } from '../../../store/useNevantaStore';
import {
  canRoleViewSystemNotifications,
  formatRelativeTimeVi,
  getCategoryLabel,
  getSeverityMeta,
  groupFanoutNotifications,
  NOTIFICATION_CATEGORY_META,
  resolveNotificationRoute,
} from '../../../lib/notificationRouting';
import type { NotificationItem, NotificationSeverity } from '../../../types/domain';
import { Button, Card, CardBody, StatusPill, ToastBanner, type ToastMessage } from '../../../components/ui';

const PAGE_SIZE = 20;

const NotificationsPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    currentRole,
    listNotifications,
    markNotificationRead,
    markAllNotificationsRead,
    archiveNotification,
    notificationPreferences,
    updateNotificationPreferences,
  } = useNevantaStore();

  const canSeeSystem = canRoleViewSystemNotifications(currentRole.roleId);

  const [scope, setScope] = useState<'MINE' | 'SYSTEM'>('MINE');
  const [status, setStatus] = useState<'ALL' | 'UNREAD' | 'READ' | 'ARCHIVED'>('ALL');
  const [severity, setSeverity] = useState<NotificationSeverity | ''>('');
  const [category, setCategory] = useState('');
  const [search, setSearch] = useState('');
  const [groupFanout, setGroupFanout] = useState(true);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [showPrefs, setShowPrefs] = useState(false);

  const fetchPage = useCallback(
    async (append: boolean, cursor?: { createdAt: string; id: string }) => {
      setLoading(true);
      const res = await listNotifications({
        scope,
        status,
        category: category || undefined,
        severity: severity || undefined,
        search: search.trim() || undefined,
        limit: PAGE_SIZE,
        cursorCreatedAt: cursor?.createdAt,
        cursorId: cursor?.id,
      });
      setLoading(false);

      if (!res.ok) {
        setToast({ ok: false, text: res.message });
        return;
      }
      const rows = res.data ?? [];
      setHasMore(rows.length === PAGE_SIZE);
      setItems((prev) => (append ? [...prev, ...rows] : rows));
    },
    [listNotifications, scope, status, category, severity, search]
  );

  useEffect(() => {
    void fetchPage(false);
  }, [fetchPage]);

  const handleLoadMore = () => {
    const last = items[items.length - 1];
    if (!last) return;
    void fetchPage(true, { createdAt: last.createdAt, id: last.notificationId });
  };

  const handleMarkRead = async (n: NotificationItem, isRead: boolean) => {
    const res = await markNotificationRead(n.notificationId, isRead);
    if (!res.ok) {
      setToast({ ok: false, text: res.message });
      return;
    }
    setItems((prev) =>
      prev.map((x) => (x.notificationId === n.notificationId ? { ...x, isRead } : x))
    );
  };

  const handleArchive = async (n: NotificationItem) => {
    const res = await archiveNotification(n.notificationId);
    if (!res.ok) {
      setToast({ ok: false, text: res.message });
      return;
    }
    setToast({ ok: true, text: 'Đã lưu trữ thông báo.' });
    if (status !== 'ARCHIVED') {
      setItems((prev) => prev.filter((x) => x.notificationId !== n.notificationId));
    }
  };

  const handleMarkAll = async () => {
    const res = await markAllNotificationsRead(category || undefined);
    setToast({ ok: res.ok, text: res.message });
    if (res.ok) {
      void fetchPage(false);
    }
  };

  const handleToggleMuted = async (cat: string) => {
    const current = notificationPreferences?.mutedCategories ?? [];
    const next = current.includes(cat) ? current.filter((c) => c !== cat) : [...current, cat];
    const res = await updateNotificationPreferences({ mutedCategories: next });
    setToast({ ok: res.ok, text: res.message });
  };

  const displaySystemGroups = useMemo(() => groupFanoutNotifications(items), [items]);

  const mutatableCategories = useMemo(
    () => Object.entries(NOTIFICATION_CATEGORY_META).filter(([, meta]) => meta.canMute),
    []
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#0F172A] flex items-center gap-2">
            <Bell className="w-5 h-5 text-[#1D5CE5]" />
            Trung tâm Thông báo
          </h1>
          <p className="text-xs text-[#64748B] mt-0.5">
            Cảnh báo SLA, nhắc mốc D7/D30/D60/D90 và thay đổi nghiệp vụ (không hiển thị PII).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button size="sm" variant="secondary" onClick={() => setShowPrefs((v) => !v)}>
            <Settings className="w-3.5 h-3.5" />
            Cài đặt cá nhân
          </Button>
          {scope === 'MINE' && (
            <Button size="sm" onClick={() => void handleMarkAll()}>
              <CheckCheck className="w-3.5 h-3.5" />
              Đọc tất cả
            </Button>
          )}
        </div>
      </div>

      {showPrefs && (
        <Card>
          <CardBody className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-[#0F172A]">Thông báo nổi thời gian thực</p>
                <p className="text-xs text-[#64748B]">
                  Cảnh báo khẩn cấp (CRITICAL) vẫn luôn hiển thị để đảm bảo kỷ luật SLA.
                </p>
              </div>
              <input
                type="checkbox"
                checked={notificationPreferences?.realtimeToastEnabled ?? true}
                onChange={(e) =>
                  void updateNotificationPreferences({ realtimeToastEnabled: e.target.checked }).then(
                    (res) => setToast({ ok: res.ok, text: res.message })
                  )
                }
                className="w-4 h-4 accent-[#1D5CE5] cursor-pointer"
              />
            </div>

            <div className="border-t border-[#E4EAF2] pt-3">
              <p className="text-xs font-semibold text-[#334155] mb-2">
                Tắt thông báo nổi cho các nhóm không khẩn cấp:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {mutatableCategories.map(([key, meta]) => {
                  const muted = notificationPreferences?.mutedCategories.includes(key) ?? false;
                  return (
                    <label
                      key={key}
                      className="flex items-center gap-2 text-xs text-[#334155] cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={muted}
                        onChange={() => void handleToggleMuted(key)}
                        className="accent-[#1D5CE5]"
                      />
                      <span>{meta.label}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </CardBody>
        </Card>
      )}

      <Card>
        <CardBody className="space-y-4">
          {/* Filters */}
          <div className="flex flex-wrap items-center gap-2.5">
            {canSeeSystem && (
              <div className="inline-flex rounded-lg border border-[#E2E8F0] p-0.5 bg-[#F8FAFC]">
                <button
                  type="button"
                  onClick={() => setScope('MINE')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                    scope === 'MINE' ? 'bg-white shadow-sm text-[#0F172A]' : 'text-[#64748B]'
                  }`}
                >
                  Của tôi
                </button>
                <button
                  type="button"
                  onClick={() => setScope('SYSTEM')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                    scope === 'SYSTEM' ? 'bg-white shadow-sm text-[#0F172A]' : 'text-[#64748B]'
                  }`}
                >
                  Toàn hệ thống
                </button>
              </div>
            )}

            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm theo tiêu đề hoặc mã đối tượng..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[#CBD5E1] text-xs focus:outline-none focus:ring-2 focus:ring-[#1D5CE5]"
              />
            </div>

            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as typeof status)}
              className="px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] text-xs bg-white"
            >
              <option value="ALL">Tất cả (chưa lưu trữ)</option>
              <option value="UNREAD">Chưa đọc</option>
              <option value="READ">Đã đọc</option>
              <option value="ARCHIVED">Đã lưu trữ</option>
            </select>

            <select
              value={severity}
              onChange={(e) => setSeverity(e.target.value as typeof severity)}
              className="px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] text-xs bg-white"
            >
              <option value="">Mọi mức độ</option>
              <option value="CRITICAL">Khẩn cấp</option>
              <option value="WARNING">Cảnh báo</option>
              <option value="INFO">Thông tin</option>
            </select>

            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] text-xs bg-white"
            >
              <option value="">Mọi danh mục</option>
              {Object.entries(NOTIFICATION_CATEGORY_META).map(([key, meta]) => (
                <option key={key} value={key}>
                  {meta.label}
                </option>
              ))}
            </select>

            {scope === 'SYSTEM' && (
              <label className="inline-flex items-center gap-1.5 text-xs text-[#475569] cursor-pointer">
                <input
                  type="checkbox"
                  checked={groupFanout}
                  onChange={(e) => setGroupFanout(e.target.checked)}
                  className="accent-[#1D5CE5]"
                />
                Gom sự kiện fan-out
              </label>
            )}
          </div>

          {/* List */}
          <div className="divide-y divide-[#F1F5F9] border-t border-[#E4EAF2]">
            {loading && items.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#64748B]">Đang tải thông báo...</div>
            ) : items.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#64748B]">
                Không có thông báo nào phù hợp bộ lọc.
              </div>
            ) : scope === 'SYSTEM' && groupFanout ? (
              displaySystemGroups.map((grp) => {
                const n = grp.primary;
                const sev = getSeverityMeta(n.severity);
                return (
                  <div
                    key={grp.key}
                    className="py-3 flex items-start justify-between gap-3 hover:bg-[#F8FAFC] px-2 rounded-lg"
                  >
                    <button
                      type="button"
                      onClick={() => navigate(resolveNotificationRoute(n, currentRole.roleId))}
                      className="flex-1 min-w-0 text-left flex items-start gap-3 cursor-pointer"
                    >
                      <span className={`w-1 self-stretch rounded-full shrink-0 ${sev.barClass}`} />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-[#0F172A]">{n.title}</span>
                          <StatusPill label={sev.label} tone={sev.pillTone} />
                        </div>
                        <p className="text-xs text-[#475569] mt-0.5">{n.body}</p>
                        <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[11px] text-[#64748B]">
                          <span className="font-mono bg-[#F1F5F9] px-1.5 py-0.5 rounded text-[#334155]">
                            {n.objectId}
                          </span>
                          <span>{getCategoryLabel(n.category)}</span>
                          <span className="inline-flex items-center gap-1 bg-[#EEF4FF] text-[#1D5CE5] px-1.5 py-0.5 rounded font-medium">
                            <Users className="w-3 h-3" />
                            {grp.recipients.length > 1
                              ? `${grp.recipients.length} người nhận`
                              : grp.recipients[0]?.name || grp.recipients[0]?.id}
                          </span>
                          <span>{formatRelativeTimeVi(n.createdAt)}</span>
                        </div>
                      </div>
                    </button>
                  </div>
                );
              })
            ) : (
              items.map((n) => {
                const sev = getSeverityMeta(n.severity);
                const isOwn = n.recipientId === currentRole.userId;
                return (
                  <div
                    key={n.notificationId}
                    className={`py-3 px-2 rounded-lg flex items-start justify-between gap-3 hover:bg-[#F8FAFC] ${
                      !n.isRead && isOwn ? 'bg-[#F0F6FF]/50' : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (isOwn && !n.isRead) void handleMarkRead(n, true);
                        navigate(resolveNotificationRoute(n, currentRole.roleId));
                      }}
                      className="flex-1 min-w-0 text-left flex items-start gap-3 cursor-pointer"
                    >
                      <span className={`w-1 self-stretch rounded-full shrink-0 ${sev.barClass}`} />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`text-sm ${
                              !n.isRead && isOwn
                                ? 'font-bold text-[#0F172A]'
                                : 'font-medium text-[#334155]'
                            }`}
                          >
                            {n.title}
                          </span>
                          <StatusPill label={sev.label} tone={sev.pillTone} />
                        </div>
                        <p className="text-xs text-[#475569] mt-0.5">{n.body}</p>
                        <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[11px] text-[#64748B]">
                          <span className="font-mono bg-[#F1F5F9] px-1.5 py-0.5 rounded text-[#334155]">
                            {n.objectId}
                          </span>
                          <span>{getCategoryLabel(n.category)}</span>
                          {scope === 'SYSTEM' && (
                            <span className="bg-[#EEF4FF] text-[#1D5CE5] px-1.5 py-0.5 rounded font-medium">
                              {n.recipientName || n.recipientId}
                            </span>
                          )}
                          <span>{formatRelativeTimeVi(n.createdAt)}</span>
                        </div>
                      </div>
                    </button>

                    {isOwn && (
                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          size="sm"
                          variant="ghost"
                          title={n.isRead ? 'Đánh dấu chưa đọc' : 'Đánh dấu đã đọc'}
                          onClick={() => void handleMarkRead(n, !n.isRead)}
                        >
                          <Check className="w-3.5 h-3.5" />
                        </Button>
                        {status !== 'ARCHIVED' && (
                          <Button
                            size="sm"
                            variant="ghost"
                            title="Lưu trữ"
                            onClick={() => void handleArchive(n)}
                          >
                            <Archive className="w-3.5 h-3.5" />
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {hasMore && (
            <div className="text-center pt-2">
              <Button size="sm" variant="secondary" disabled={loading} onClick={handleLoadMore}>
                {loading ? 'Đang tải...' : 'Tải thêm'}
              </Button>
            </div>
          )}
        </CardBody>
      </Card>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default NotificationsPage;
