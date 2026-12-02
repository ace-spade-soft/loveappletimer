import { describe, expect, it, vi } from 'vitest';
import { defaultState } from '../../src/lib/storage/schema.ts';
import { createAppStore } from '../../src/lib/state/store.ts';
import type { StateStorage } from '../../src/lib/storage/storage.ts';

function fakeStorage(): StateStorage & { saved: unknown[] } {
  const saved: unknown[] = [];
  return {
    saved,
    load: () => ({ state: defaultState(), status: 'empty' }),
    save: (s) => !!saved.push(s),
  };
}

describe('app store', () => {
  it('stamps and persists updates, notifying subscribers', () => {
    const storage = fakeStorage();
    const store = createAppStore({ initial: defaultState(), storage, writerId: 'a', now: () => 7 });
    const listener = vi.fn();
    store.subscribe(listener);
    store.update((s) => ({ ...s, global: { ...s.global, ambientMuted: false } }));
    expect(store.get()).toMatchObject({ revision: 1, updatedAt: 7, writerId: 'a' });
    expect(storage.saved).toHaveLength(1);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('skips writes when nothing changed', () => {
    const storage = fakeStorage();
    const store = createAppStore({ initial: defaultState(), storage, writerId: 'a' });
    store.update((s) => s);
    expect(storage.saved).toHaveLength(0);
  });

  it('adopts only newer external state and never writes it back', () => {
    const storage = fakeStorage();
    const store = createAppStore({
      initial: { ...defaultState(), revision: 5 },
      storage,
      writerId: 'a',
    });
    expect(store.adoptExternal({ ...defaultState(), revision: 4 })).toBe(false);
    expect(store.adoptExternal({ ...defaultState(), revision: 6, writerId: 'b' })).toBe(true);
    expect(store.get().writerId).toBe('b');
    store.updateLocal((s) => ({ ...s, timer: null }));
    expect(storage.saved).toHaveLength(0);
  });
});
