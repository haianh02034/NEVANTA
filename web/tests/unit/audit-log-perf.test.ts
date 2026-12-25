import { describe, expect, it } from 'vitest';
import { computeVirtualWindow } from '../../src/shared/components/VirtualList';
import { AUDIT_PAGE_SIZE, paginateRows } from '../../src/modules/admin/pages/AuditLogPage';

function makeSyntheticRows(count: number) {
  return Array.from({ length: count }, (_, idx) => ({
    auditId: `AUD-${idx + 1}`,
    seq: count - idx,
  }));
}

describe('Phase 04 UI Lazy Wiring — AuditLogPage pagination & VirtualList bounds', () => {
  const rows5000 = makeSyntheticRows(5000);

  it('caps paginateRows output to AUDIT_PAGE_SIZE (50) on 5,000 rows', () => {
    const first = paginateRows(rows5000, 1, AUDIT_PAGE_SIZE);
    expect(first.rows).toHaveLength(50);
    expect(first.currentPage).toBe(1);
    expect(first.totalPages).toBe(100);
    expect(first.start).toBe(1);
    expect(first.end).toBe(50);
    expect(first.total).toBe(5000);
    expect(first.rows[0].auditId).toBe('AUD-1');
    expect(first.rows[49].auditId).toBe('AUD-50');

    const last = paginateRows(rows5000, 999, AUDIT_PAGE_SIZE);
    expect(last.currentPage).toBe(100);
    expect(last.rows).toHaveLength(50);
    expect(last.start).toBe(4951);
    expect(last.end).toBe(5000);
    expect(last.rows[49].auditId).toBe('AUD-5000');

    const empty = paginateRows([], 1, AUDIT_PAGE_SIZE);
    expect(empty.rows).toHaveLength(0);
    expect(empty.start).toBe(0);
    expect(empty.end).toBe(0);
    expect(empty.totalPages).toBe(1);
  });

  it('bounds VirtualList visible DOM window strictly across 5,000 rows', () => {
    const itemHeight = 68;
    const containerHeight = 460;
    const overscan = 3;

    for (const scrollTop of [0, 50_000, 5000 * itemHeight - containerHeight]) {
      const { startIndex, endIndex } = computeVirtualWindow({
        totalCount: 5000,
        itemHeight,
        containerHeight,
        scrollTop,
        overscan,
      });
      const renderedCount = endIndex - startIndex + 1;
      expect(startIndex).toBeGreaterThanOrEqual(0);
      expect(endIndex).toBeLessThanOrEqual(4999);
      expect(renderedCount).toBeLessThanOrEqual(15);
    }
  });
});
