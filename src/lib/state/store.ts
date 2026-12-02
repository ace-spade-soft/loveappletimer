/**
 * Single lightweight store (docs/TDD.md §6). The DOM is a projection of this
 * state. Writes happen on meaningful changes only, never per tick.
 */
import { isNewer, stampForWrite, type PersistedState } from '../storage/schema.ts';
import type { StateStorage } from '../storage/storage.ts';

export type StoreListener = (state: PersistedState, previous: PersistedState) => void;

export interface AppStore {
  get(): PersistedState;
  /** Applies a change and persists it. No-op if `fn` returns the same object. */
  update(fn: (state: PersistedState) => PersistedState): void;
  /** Updates in-memory state without writing (e.g. projections of adopted external state). */
  updateLocal(fn: (state: PersistedState) => PersistedState): void;
  /** Adopts state written by another tab if it is newer; never re-persists it. */
  adoptExternal(state: PersistedState): boolean;
  subscribe(listener: StoreListener): () => void;
}

export interface AppStoreOptions {
  initial: PersistedState;
  storage: StateStorage;
  writerId: string;
  now?: () => number;
}

export function createAppStore(options: AppStoreOptions): AppStore {
  const { storage, writerId, now = Date.now } = options;
  let state = options.initial;
  const listeners = new Set<StoreListener>();

  function set(next: PersistedState): void {
    const previous = state;
    state = next;
    for (const listener of listeners) listener(state, previous);
  }

  return {
    get: () => state,
    update(fn) {
      const next = fn(state);
      if (next === state) return;
      const stamped = stampForWrite(next, writerId, now());
      storage.save(stamped);
      set(stamped);
    },
    updateLocal(fn) {
      const next = fn(state);
      if (next !== state) set(next);
    },
    adoptExternal(external) {
      if (!isNewer(external, state)) return false;
      set(external);
      return true;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
