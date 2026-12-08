/**
 * localStorage, or an in-memory stand-in when the browser blocks it. Merely
 * *reading* `window.localStorage` throws a SecurityError when storage is
 * blocked (e.g. Safari with all cookies blocked, sandboxed iframes), which
 * would stop the game before it starts. Progress then just won't persist.
 */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function memoryStorage(): KeyValueStorage {
  const data: Record<string, string> = {};
  return {
    getItem: (k) => (Object.prototype.hasOwnProperty.call(data, k) ? data[k] : null),
    setItem: (k, v) => {
      data[k] = String(v);
    },
    removeItem: (k) => {
      delete data[k];
    },
  };
}

/** `get` defaults to reading window.localStorage (injectable for tests). */
export function safeStorage(get: () => KeyValueStorage | undefined = () => window.localStorage): KeyValueStorage {
  try {
    const s = get();
    if (s) return s;
  } catch {
    // Blocked: fall through to memory.
  }
  return memoryStorage();
}

let shared: KeyValueStorage | null = null;

/** The game's storage, resolved once. */
export function gameStorage(): KeyValueStorage {
  if (!shared) shared = safeStorage();
  return shared;
}

let session: KeyValueStorage | null = null;

/** sessionStorage (one visit: cleared when the app or tab closes), or memory when blocked. For dev-panel switches. */
export function sessionStore(): KeyValueStorage {
  if (!session) session = safeStorage(() => window.sessionStorage);
  return session;
}
