export interface SavedFilter<T = Record<string, string>> {
  id: string;
  name: string;
  criteria: T;
  createdAt: string;
}

function getStorageKey(scopeKey: string): string {
  return `nevanta.filters.${scopeKey}`;
}

export function loadSavedFilters<T = Record<string, string>>(scopeKey: string): SavedFilter<T>[] {
  if (typeof window === 'undefined' || !window.localStorage) {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(getStorageKey(scopeKey));
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed as SavedFilter<T>[];
    }
    return [];
  } catch {
    return [];
  }
}

export function saveFilter<T = Record<string, string>>(
  scopeKey: string,
  name: string,
  criteria: T,
  maxItems = 10
): SavedFilter<T>[] {
  if (typeof window === 'undefined' || !window.localStorage) {
    return [];
  }
  const existing = loadSavedFilters<T>(scopeKey);
  const newFilter: SavedFilter<T> = {
    id: `filter_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    name: name.trim() || 'Bộ lọc chưa đặt tên',
    criteria,
    createdAt: new Date().toISOString(),
  };

  const updated = [newFilter, ...existing].slice(0, maxItems);
  try {
    window.localStorage.setItem(getStorageKey(scopeKey), JSON.stringify(updated));
  } catch {
    // Ignore write errors
  }
  return updated;
}

export function deleteSavedFilter<T = Record<string, string>>(
  scopeKey: string,
  id: string
): SavedFilter<T>[] {
  if (typeof window === 'undefined' || !window.localStorage) {
    return [];
  }
  const existing = loadSavedFilters<T>(scopeKey);
  const updated = existing.filter((f) => f.id !== id);
  try {
    window.localStorage.setItem(getStorageKey(scopeKey), JSON.stringify(updated));
  } catch {
    // Ignore write errors
  }
  return updated;
}
