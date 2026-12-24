import { describe, it, expect, beforeEach, vi } from 'vitest';
import { loadSavedFilters, saveFilter, deleteSavedFilter } from '../../src/lib/savedFilters';

// Simple mock for localStorage
const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: vi.fn((key: string) => store[key] || null),
    setItem: vi.fn((key: string, value: string) => {
      store[key] = value.toString();
    }),
    removeItem: vi.fn((key: string) => {
      delete store[key];
    }),
    clear: vi.fn(() => {
      store = {};
    }),
  };
})();

if (typeof window !== 'undefined') {
  Object.defineProperty(window, 'localStorage', {
    value: localStorageMock,
  });
} else {
  // @ts-ignore
  global.window = {
    localStorage: localStorageMock,
  };
}

describe('savedFilters helper', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.clearAllMocks();
  });

  it('should load empty array when no filters exist', () => {
    const filters = loadSavedFilters('test-scope');
    expect(filters).toEqual([]);
  });

  it('should save and load filters correctly', () => {
    const updated = saveFilter('test-scope', 'Filter 1', { status: 'active' });
    expect(updated.length).toBe(1);
    expect(updated[0].name).toBe('Filter 1');
    expect(updated[0].criteria).toEqual({ status: 'active' });

    const loaded = loadSavedFilters('test-scope');
    expect(loaded.length).toBe(1);
    expect(loaded[0].id).toBe(updated[0].id);
  });

  it('should respect maxItems limit', () => {
    let list: any[] = [];
    for (let i = 1; i <= 12; i++) {
      list = saveFilter('test-scope', `Filter ${i}`, { id: String(i) }, 5);
    }
    expect(list.length).toBe(5);
    // Most recent should be first
    expect(list[0].name).toBe('Filter 12');
  });

  it('should delete a filter correctly', () => {
    const list = saveFilter('test-scope', 'To Delete', { val: '1' });
    const id = list[0].id;
    const afterDelete = deleteSavedFilter('test-scope', id);
    expect(afterDelete.length).toBe(0);
    expect(loadSavedFilters('test-scope')).toEqual([]);
  });

  it('should handle corrupted JSON gracefully and return empty array', () => {
    window.localStorage.setItem('nevanta.filters.corrupted-scope', 'INVALID_JSON{{{');
    const filters = loadSavedFilters('corrupted-scope');
    expect(filters).toEqual([]);
  });
});
