import { describe, expect, it } from 'vitest';
import {
  canRoleViewSystemNotifications,
  formatRelativeTimeVi,
  groupFanoutNotifications,
  groupNotificationsByDate,
  resolveNotificationRoute,
} from '../../src/lib/notificationRouting';
import type { NotificationItem } from '../../src/types/domain';

function makeNtf(overrides: Partial<NotificationItem> = {}): NotificationItem {
  return {
    notificationId: 'NTF-1',
    recipientId: 'usr-hub-dhp',
    category: 'SLA_REMINDER',
    objectType: 'TASK',
    objectId: 'TSK-1',
    title: 'Test',
    body: 'Body',
    severity: 'INFO',
    isEscalation: false,
    isRead: false,
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

describe('notificationRouting', () => {
  it('resolves deep links and respects RBAC fallback', () => {
    expect(resolveNotificationRoute({ objectType: 'JD_VERSION' }, 'ACT-03')).toBe('/crm/jds');
    expect(resolveNotificationRoute({ objectType: 'D1_PROPOSAL' }, 'ACT-02')).toBe('/ats/d1');
    expect(resolveNotificationRoute({ objectType: 'SOURCE_DISPUTE' }, 'ACT-06')).toBe('/vms/disputes');
    expect(
      resolveNotificationRoute({ objectType: 'CHECKPOINT', metadata: { milestone: 'D30' } }, 'ACT-02')
    ).toBe('/employment/k03');
    expect(
      resolveNotificationRoute({ objectType: 'CHECKPOINT', metadata: { milestone: 'D7' } }, 'ACT-02')
    ).toBe('/employment/dx');
    expect(
      resolveNotificationRoute(
        { objectType: 'EXCEPTION_QUEUE', metadata: { source_code: 'K03_RECONCILIATION' } },
        'ACT-02'
      )
    ).toBe('/employment/k03');
    // Auditor (ACT-17) cannot open /admin/integrations -> fallback to /notifications
    expect(
      resolveNotificationRoute({ actionUrl: '/admin/integrations', objectType: 'WORKSPACE_DOCUMENT' }, 'ACT-17')
    ).toBe('/notifications');
  });

  it('checks system notification access strictly', () => {
    expect(canRoleViewSystemNotifications('ACT-03')).toBe(true);
    expect(canRoleViewSystemNotifications('ACT-12')).toBe(true);
    expect(canRoleViewSystemNotifications('ACT-14')).toBe(true);
    expect(canRoleViewSystemNotifications('ACT-04')).toBe(false);
    expect(canRoleViewSystemNotifications('ACT-17')).toBe(false);
  });

  it('formats Vietnamese relative times', () => {
    const now = new Date('2026-12-22T12:00:00Z').getTime();
    expect(formatRelativeTimeVi('2026-12-22T11:59:40Z', now)).toBe('Vừa xong');
    expect(formatRelativeTimeVi('2026-12-22T11:45:00Z', now)).toBe('15 phút trước');
    expect(formatRelativeTimeVi('2026-12-22T09:00:00Z', now)).toBe('3 giờ trước');
    expect(formatRelativeTimeVi('2026-12-21T12:00:00Z', now)).toBe('Hôm qua');
  });

  it('groups notifications by date', () => {
    const now = new Date('2026-12-22T12:00:00').getTime();
    const groups = groupNotificationsByDate(
      [
        makeNtf({ notificationId: '1', createdAt: '2026-12-22T10:00:00' }),
        makeNtf({ notificationId: '2', createdAt: '2026-12-21T15:00:00' }),
        makeNtf({ notificationId: '3', createdAt: '2026-12-19T08:00:00' }),
      ],
      now
    );
    expect(groups.map((g) => g.label)).toEqual(['Hôm nay', 'Hôm qua', 'Trước đó']);
  });

  it('groups fan-out notifications sharing dedupeKey', () => {
    const grouped = groupFanoutNotifications([
      makeNtf({ notificationId: '1', recipientId: 'u1', recipientName: 'An', dedupeKey: 'REQ:1:PAUSED:t1' }),
      makeNtf({ notificationId: '2', recipientId: 'u2', recipientName: 'Bình', dedupeKey: 'REQ:1:PAUSED:t1' }),
      makeNtf({ notificationId: '3', recipientId: 'u1', recipientName: 'An', dedupeKey: 'REQ:1:PAUSED:t2' }),
    ]);
    expect(grouped).toHaveLength(2);
    expect(grouped[0].recipients).toHaveLength(2);
    expect(grouped[1].recipients).toHaveLength(1);
  });
});
