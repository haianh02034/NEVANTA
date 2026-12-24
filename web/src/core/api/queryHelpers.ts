import { supabase } from '../../lib/supabase';

export interface PaginatedResult<T = Record<string, unknown>> {
  rows: T[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

export interface FilterOptions<T = Record<string, unknown>> {
  columns: string;
  page?: number;
  pageSize?: number;
  orderBy?: { column: string; ascending?: boolean };
  filters?: {
    eq?: Record<string, unknown>;
    ilike?: Record<string, string>;
    in?: Record<string, unknown[]>;
  };
  signal?: AbortSignal;
}

/**
 * PLAN-PER-05: Server-side filter, sort & pagination helper.
 * Enforces explicit columns (throws if empty or wildcard), bounded pageSize (1-200),
 * supports eq, ilike, in filters, exact count, and optional AbortSignal.
 */
export async function selectFilteredPage<T = Record<string, unknown>>(
  table: string,
  options: FilterOptions<T>
): Promise<PaginatedResult<T>> {
  if (!options || typeof options.columns !== 'string' || !options.columns.trim() || options.columns.trim() === '*') {
    throw new Error(`[selectFilteredPage] Tham số "columns" là bắt buộc và không được phép để trống hoặc dùng dấu '*'.`);
  }

  const page = Math.max(1, Math.floor(options.page ?? 1));
  const pageSize = Math.min(200, Math.max(1, Math.floor(options.pageSize ?? 50)));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from(table)
    .select(options.columns, { count: 'exact' });

  // Apply filters if provided
  if (options.filters) {
    if (options.filters.eq) {
      for (const [col, val] of Object.entries(options.filters.eq)) {
        if (val !== undefined && val !== null && val !== '') {
          query = query.eq(col, val);
        }
      }
    }
    if (options.filters.ilike) {
      for (const [col, val] of Object.entries(options.filters.ilike)) {
        if (val !== undefined && val !== null && val !== '') {
          query = query.ilike(col, val);
        }
      }
    }
    if (options.filters.in) {
      for (const [col, arr] of Object.entries(options.filters.in)) {
        if (Array.isArray(arr) && arr.length > 0) {
          query = query.in(col, arr);
        }
      }
    }
  }

  query = query.range(from, to);

  if (options.orderBy) {
    query = query.order(options.orderBy.column, { ascending: options.orderBy.ascending ?? false });
  }

  if (options.signal) {
    query = query.abortSignal(options.signal);
  }

  const { data, error, count } = await query;
  if (error) {
    console.error(`[NEVANTA][selectFilteredPage] Truy vấn bảng "${table}" thất bại:`, error);
    throw new Error(`Không thể lọc trang bảng ${table}: ${error.message}${error.code ? ` (${error.code})` : ''}`);
  }

  const rows = (data ?? []) as T[];
  const total = typeof count === 'number' ? count : rows.length;
  return {
    rows,
    total,
    page,
    pageSize,
    hasMore: from + rows.length < total,
  };
}
