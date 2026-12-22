import { useCallback, type Dispatch, type SetStateAction } from 'react';
import { supabase } from '../../lib/supabase';
import { mapNotification } from '../../lib/mappers/admin';
import type {
  NotificationItem,
  NotificationListQuery,
  NotificationPreferences,
} from '../../types/domain';
import type { ActionResult } from '../nevantaStoreTypes';

interface UseNotificationActionsParams {
  userId: string;
  notifications: NotificationItem[];
  setNotifications: Dispatch<SetStateAction<NotificationItem[]>>;
  notificationPreferences: NotificationPreferences | null;
  setNotificationPreferences: Dispatch<SetStateAction<NotificationPreferences | null>>;
}

export function useNotificationActions({
  userId,
  notifications,
  setNotifications,
  notificationPreferences,
  setNotificationPreferences,
}: UseNotificationActionsParams) {
  const markNotificationRead = useCallback(
    async (notificationId: string, isRead = true): Promise<ActionResult> => {
      const prev = notifications;
      const nowIso = new Date().toISOString();
      setNotifications((items) =>
        items.map((n) =>
          n.notificationId === notificationId
            ? { ...n, isRead, readAt: isRead ? n.readAt ?? nowIso : undefined }
            : n
        )
      );

      const { data, error } = await supabase.rpc('rpc_mark_notification_read', {
        p_notification_id: notificationId,
        p_is_read: isRead,
      });

      if (error || !(data as { ok?: boolean } | null)?.ok) {
        setNotifications(prev);
        return {
          ok: false,
          message:
            error?.message ||
            (data as { message?: string } | null)?.message ||
            'Không thể cập nhật trạng thái thông báo.',
        };
      }

      return { ok: true, message: isRead ? 'Đã đánh dấu đã đọc.' : 'Đã đánh dấu chưa đọc.' };
    },
    [notifications, setNotifications]
  );

  const markAllNotificationsRead = useCallback(
    async (category?: string): Promise<ActionResult> => {
      const prev = notifications;
      const nowIso = new Date().toISOString();
      setNotifications((items) =>
        items.map((n) => {
          if (n.recipientId !== userId || n.archivedAt) return n;
          if (category && n.category !== category) return n;
          return { ...n, isRead: true, readAt: n.readAt ?? nowIso };
        })
      );

      const { data, error } = await supabase.rpc('rpc_mark_all_notifications_read', {
        p_category: category ?? null,
      });

      if (error || !(data as { ok?: boolean } | null)?.ok) {
        setNotifications(prev);
        return {
          ok: false,
          message: error?.message || 'Không thể đánh dấu tất cả là đã đọc.',
        };
      }

      return {
        ok: true,
        message: `Đã đánh dấu ${Number((data as { updated_count?: number } | null)?.updated_count ?? 0)} thông báo là đã đọc.`,
      };
    },
    [notifications, setNotifications, userId]
  );

  const archiveNotification = useCallback(
    async (notificationId: string): Promise<ActionResult> => {
      const prev = notifications;
      const nowIso = new Date().toISOString();
      setNotifications((items) =>
        items.map((n) =>
          n.notificationId === notificationId
            ? { ...n, isRead: true, readAt: n.readAt ?? nowIso, archivedAt: nowIso }
            : n
        )
      );

      const { data, error } = await supabase.rpc('rpc_archive_notification', {
        p_notification_id: notificationId,
      });

      if (error || !(data as { ok?: boolean } | null)?.ok) {
        setNotifications(prev);
        return {
          ok: false,
          message:
            error?.message ||
            (data as { message?: string } | null)?.message ||
            'Không thể lưu trữ thông báo.',
        };
      }

      return { ok: true, message: 'Đã lưu trữ thông báo.' };
    },
    [notifications, setNotifications]
  );

  const listNotifications = useCallback(
    async (query: NotificationListQuery = {}): Promise<ActionResult<NotificationItem[]>> => {
      const { data, error } = await supabase.rpc('rpc_list_notifications', {
        p_scope: query.scope ?? 'MINE',
        p_status: query.status ?? 'ALL',
        p_category: query.category ?? null,
        p_severity: query.severity || null,
        p_search: query.search ?? null,
        p_limit: query.limit ?? 30,
        p_cursor_created_at: query.cursorCreatedAt ?? null,
        p_cursor_id: query.cursorId ?? null,
      });

      if (error) {
        return { ok: false, message: error.message || 'Không thể tải danh sách thông báo.' };
      }

      const rows = Array.isArray(data) ? data : [];
      return {
        ok: true,
        message: 'OK',
        data: rows.map((r) => mapNotification(r as Record<string, unknown>)),
      };
    },
    []
  );

  const updateNotificationPreferences = useCallback(
    async (patch: Partial<Omit<NotificationPreferences, 'userId'>>): Promise<ActionResult> => {
      const prev = notificationPreferences;
      const next: NotificationPreferences = {
        userId,
        mutedCategories: patch.mutedCategories ?? prev?.mutedCategories ?? [],
        realtimeToastEnabled: patch.realtimeToastEnabled ?? prev?.realtimeToastEnabled ?? true,
        escalationSoundEnabled: patch.escalationSoundEnabled ?? prev?.escalationSoundEnabled ?? false,
        updatedAt: new Date().toISOString(),
      };
      setNotificationPreferences(next);

      const { data, error } = await supabase.rpc('rpc_upsert_notification_preferences', {
        p_muted_categories: next.mutedCategories,
        p_realtime_toast_enabled: next.realtimeToastEnabled,
        p_escalation_sound_enabled: next.escalationSoundEnabled,
      });

      if (error || !(data as { ok?: boolean } | null)?.ok) {
        setNotificationPreferences(prev);
        return { ok: false, message: error?.message || 'Không thể lưu cài đặt thông báo.' };
      }

      return { ok: true, message: 'Đã lưu cài đặt thông báo.' };
    },
    [notificationPreferences, setNotificationPreferences, userId]
  );

  return {
    markNotificationRead,
    markAllNotificationsRead,
    archiveNotification,
    listNotifications,
    updateNotificationPreferences,
  };
}
