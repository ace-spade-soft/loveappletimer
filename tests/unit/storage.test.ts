import { describe, expect, it } from 'vitest';
import {
  normalizeGlobalPreferences,
  defaultState,
  isNewer,
  parseState,
  serializeState,
  stampForWrite,
  STORAGE_KEY,
} from '../../src/lib/storage/schema.ts';
import { createStateStorage, type StorageLike } from '../../src/lib/storage/storage.ts';
import { createTimerState, MINUTE_MS, start } from '../../src/lib/timer/engine.ts';

const STANDARD = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  sessionsPerCycle: 4,
};

function memoryStorage(
  initial: Record<string, string> = {},
): StorageLike & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItem: (k) => data[k] ?? null,
    setItem: (k, v) => {
      data[k] = v;
    },
  };
}

describe('parseState', () => {
  it('returns defaults for empty or corrupted data', () => {
    expect(parseState(null)).toEqual({ state: defaultState(), status: 'empty' });
    expect(parseState('{not json').status).toBe('corrupt');
    expect(parseState('[]').status).toBe('corrupt');
    expect(parseState(JSON.stringify({ schemaVersion: 99 })).status).toBe('corrupt');
  });

  it('defaults match the documented globals', () => {
    expect(defaultState().global).toEqual({
      ambientMuted: true,
      ambientVolume: 0.4,
      notificationVolume: 0.6,
      keepAwake: false,
      notificationEnabled: true,
      slogansEnabled: true,
      enabledSloganIds: [
        'fall-in-love',
        'make-time',
        'little-love',
        'love-your-time',
        'small-apple',
        'do-what-you-love',
      ],
    });
    expect(defaultState().theme).toEqual({ activeThemeId: 'cafe', overrides: {} });
  });

  it('keeps a replaced slogan switched on under its new ID', () => {
    const prefs = normalizeGlobalPreferences({ enabledSloganIds: ['make-time', 'little-tomato'] });
    expect(prefs.enabledSloganIds).toEqual(['make-time', 'small-apple']);
  });

  it('round-trips a valid state', () => {
    const state = {
      ...defaultState(),
      revision: 3,
      updatedAt: 123,
      writerId: 'tab-a',
      theme: { activeThemeId: 'rain', overrides: { rain: { timer: { focusMinutes: 30 } } } },
      timer: start(createTimerState(STANDARD), 1_000),
    };
    expect(parseState(serializeState(state))).toEqual({ state, status: 'ok' });
  });

  it('validates field by field instead of discarding everything', () => {
    const raw = {
      ...defaultState(),
      theme: {
        activeThemeId: 'deleted-theme',
        overrides: {
          rain: { timer: { focusMinutes: 999, shortBreakMinutes: 7 } },
          unknown: { timer: { focusMinutes: 30 } },
          cafe: { timer: { focusMinutes: 25 } },
        },
      },
      global: {
        ambientMuted: 'yes',
        ambientVolume: 2,
        notificationVolume: 0.2,
        enabledSloganIds: ['make-time', 'x'],
      },
      timer: { status: 'broken' },
    };
    const { state } = parseState(JSON.stringify(raw));
    expect(state.theme).toEqual({
      activeThemeId: 'cafe', // invalid theme falls back to the default
      overrides: { rain: { timer: { shortBreakMinutes: 7 } } },
    });
    expect(state.global).toMatchObject({
      ambientMuted: true,
      ambientVolume: 0.4, // invalid 2 falls back to the default
      notificationVolume: 0.2,
      enabledSloganIds: ['make-time'],
    });
    expect(state.timer).toBeNull();
  });
});

describe('schema 1 migration', () => {
  it('maps classic to love-apple and muted/volume to ambient fields, preserving timer deadlines', () => {
    const timer = start(createTimerState(STANDARD), 5_000);
    const v1 = {
      schemaVersion: 1,
      theme: { activeThemeId: 'classic', overrides: { classic: { timer: { focusMinutes: 40 } } } },
      global: { muted: false, volume: 0.8, notificationVolume: 0.3 },
      timer,
    };
    const { state, status } = parseState(JSON.stringify(v1));
    expect(status).toBe('migrated');
    expect(state.schemaVersion).toBe(2);
    expect(state.theme).toEqual({
      activeThemeId: 'love-apple',
      overrides: { 'love-apple': { timer: { focusMinutes: 40 } } },
    });
    expect(state.global).toMatchObject({
      ambientMuted: false,
      ambientVolume: 0.8,
      notificationVolume: 0.3,
    });
    expect(state.timer?.endTimestamp).toBe(5_000 + 25 * MINUTE_MS);
  });

  it('turns independent pre-theme settings into Love Apple overrides', () => {
    const v1 = {
      schemaVersion: 1,
      settings: { focusMinutes: 50, ambientSoundId: 'rain', clockFontId: 'not-a-font' },
    };
    const { state } = parseState(JSON.stringify(v1));
    expect(state.theme.overrides).toEqual({
      'love-apple': { audio: { ambientSoundId: 'rain' }, timer: { focusMinutes: 50 } },
    });
  });
});

describe('state storage', () => {
  it('saves and loads under the documented key', () => {
    const storage = memoryStorage();
    const s = createStateStorage(storage);
    const state = { ...defaultState(), revision: 1 };
    expect(s.save(state)).toBe(true);
    expect(Object.keys(storage.data)).toEqual([STORAGE_KEY]);
    expect(s.load()).toEqual({ state, status: 'ok' });
  });

  it('keeps working when storage is unavailable or full', () => {
    const none = createStateStorage(null);
    expect(none.load().status).toBe('unavailable');
    expect(none.save(defaultState())).toBe(false);

    const throwing = createStateStorage({
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    });
    expect(throwing.load()).toEqual({ state: defaultState(), status: 'unavailable' });
    expect(throwing.save(defaultState())).toBe(false);
  });
});

describe('write ordering', () => {
  it('stamps revision, time and writer', () => {
    const s = stampForWrite(defaultState(), 'tab-a', 42);
    expect(s).toMatchObject({ revision: 1, updatedAt: 42, writerId: 'tab-a' });
  });

  it('orders by revision, then time, then writer ID', () => {
    const base = defaultState();
    const a = { ...base, revision: 2, updatedAt: 1, writerId: 'a' };
    const b = { ...base, revision: 1, updatedAt: 9, writerId: 'z' };
    expect(isNewer(a, b)).toBe(true);
    expect(isNewer({ ...b, revision: 2 }, a)).toBe(true);
    expect(isNewer({ ...a, writerId: 'b' }, a)).toBe(true);
    expect(isNewer(a, a)).toBe(false);
  });
});
