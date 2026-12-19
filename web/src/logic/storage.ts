// Guarded key-value storage. Every call may throw in a real browser (private mode,
// quota, blocked site data), so nothing here lets an exception escape.

/** The part of the Web Storage API the app uses. `null` = storage unavailable. */
export interface StorageLike {
  readonly length: number;
  key(index: number): string | null;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** `getItem`, or null when the key is missing or storage throws. */
export function readKey(storage: StorageLike | null, key: string): string | null {
  try {
    return storage ? storage.getItem(key) : null;
  } catch {
    return null;
  }
}

/** `setItem`; false when storage is unavailable or throws. */
export function writeKey(storage: StorageLike | null, key: string, value: string): boolean {
  if (!storage) return false;
  try {
    storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

/** `removeItem`; false when storage is unavailable or throws. */
export function removeKey(storage: StorageLike | null, key: string): boolean {
  if (!storage) return false;
  try {
    storage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

/** Every stored key starting with `prefix`; empty when storage throws. */
export function keysWithPrefix(storage: StorageLike | null, prefix: string): string[] {
  if (!storage) return [];
  try {
    const out: string[] = [];
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i);
      if (k !== null && k.startsWith(prefix)) out.push(k);
    }
    return out;
  } catch {
    return [];
  }
}
