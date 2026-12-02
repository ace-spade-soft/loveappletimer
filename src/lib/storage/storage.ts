/**
 * Fault-tolerant persistence. Blocked storage, quota errors and corrupted
 * data degrade to in-memory operation; the timer keeps working.
 */
import {
  parseState,
  serializeState,
  STORAGE_KEY,
  type LoadStatus,
  type PersistedState,
} from './schema.ts';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** localStorage if usable (it can throw on access in privacy modes), otherwise null. */
export function getBrowserStorage(): StorageLike | null {
  try {
    const storage = globalThis.localStorage;
    if (!storage) return null;
    const probe = `${STORAGE_KEY}:probe`;
    storage.setItem(probe, '1');
    storage.removeItem(probe);
    return storage;
  } catch {
    return null;
  }
}

export interface StateStorage {
  load(): { state: PersistedState; status: LoadStatus };
  /** Returns false when the write failed; the in-memory state stays authoritative. */
  save(state: PersistedState): boolean;
}

export function createStateStorage(storage: StorageLike | null): StateStorage {
  return {
    load() {
      if (!storage) return { ...parseState(null), status: 'unavailable' };
      try {
        return parseState(storage.getItem(STORAGE_KEY));
      } catch {
        return { ...parseState(null), status: 'unavailable' };
      }
    },
    save(state) {
      if (!storage) return false;
      try {
        storage.setItem(STORAGE_KEY, serializeState(state));
        return true;
      } catch {
        return false;
      }
    },
  };
}
