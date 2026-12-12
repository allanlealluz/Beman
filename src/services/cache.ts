interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const PREFIX = 'beman.cache.';
const memory = new Map<string, CacheEntry<unknown>>();

function readEntry<T>(key: string): CacheEntry<T> | null {
  const inMemory = memory.get(key);
  if (inMemory) return inMemory as CacheEntry<T>;

  if (typeof localStorage === 'undefined') return null;

  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEntry<T>;
    if (!parsed || typeof parsed.expiresAt !== 'number') return null;
    memory.set(key, parsed);
    return parsed;
  } catch {
    return null;
  }
}

export function getCache<T>(key: string): T | null {
  const entry = readEntry<T>(key);
  if (!entry || entry.expiresAt <= Date.now()) return null;
  return entry.value;
}

export function getStaleCache<T>(key: string): T | null {
  return readEntry<T>(key)?.value ?? null;
}

export function setCache<T>(key: string, value: T, ttlMs: number): void {
  const entry: CacheEntry<T> = {
    value,
    expiresAt: Date.now() + ttlMs,
  };

  memory.set(key, entry);

  if (typeof localStorage === 'undefined') return;

  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(entry));
  } catch {
    // Storage can be unavailable or full; the in-memory cache still works.
  }
}

export function removeCache(key: string): void {
  memory.delete(key);
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(PREFIX + key);
  } catch {
    // Ignore storage errors.
  }
}
