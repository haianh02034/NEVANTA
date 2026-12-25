import { describe, expect, it } from 'vitest';
import {
  DEFAULT_TABLE_PAGE_SIZE,
  paginateTableRows,
} from '../../src/components/ui/DataTable';

function makeRows(count: number) {
  return Array.from({ length: count }, (_, idx) => ({ id: `ROW-${idx + 1}` }));
}

describe('DataTable built-in pagination (Phase 04 lazy UI guard)', () => {
  const rows5000 = makeRows(5000);

  it('bounds rendered rows to DEFAULT_TABLE_PAGE_SIZE (50) and clamps page range', () => {
    const first = paginateTableRows(rows5000, 1);
    expect(DEFAULT_TABLE_PAGE_SIZE).toBe(50);
    expect(first.rows).toHaveLength(50);
    expect(first.currentPage).toBe(1);
    expect(first.totalPages).toBe(100);
    expect(first.start).toBe(1);
    expect(first.end).toBe(50);
    expect(first.total).toBe(5000);
    expect(first.rows[0].id).toBe('ROW-1');
    expect(first.rows[49].id).toBe('ROW-50');

    const clampedHigh = paginateTableRows(rows5000, 999);
    expect(clampedHigh.currentPage).toBe(100);
    expect(clampedHigh.start).toBe(4951);
    expect(clampedHigh.end).toBe(5000);

    const clampedLow = paginateTableRows(rows5000, -5);
    expect(clampedLow.currentPage).toBe(1);
    expect(clampedLow.rows[0].id).toBe('ROW-1');
  });

  it('handles empty datasets and explicit pageSize=0 opt-out', () => {
    const empty = paginateTableRows([], 3);
    expect(empty.rows).toHaveLength(0);
    expect(empty.currentPage).toBe(1);
    expect(empty.totalPages).toBe(1);
    expect(empty.start).toBe(0);
    expect(empty.end).toBe(0);

    const small = makeRows(120);
    const disabled = paginateTableRows(small, 2, 0);
    expect(disabled.rows).toHaveLength(120);
    expect(disabled.totalPages).toBe(1);
    expect(disabled.start).toBe(1);
    expect(disabled.end).toBe(120);
  });
});
