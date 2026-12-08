import { describe, expect, it } from 'vitest';
import { defaultState, type PersistedState } from '../../src/lib/storage/schema.ts';
import { initializeState, selectTheme } from '../../src/lib/state/init.ts';
import {
  createTimerState,
  getRemainingMs,
  MINUTE_MS,
  pause,
  start,
} from '../../src/lib/timer/engine.ts';

const T0 = 1_800_000_000_000;
const STANDARD = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  sessionsPerCycle: 4,
};
const OFFICE = {
  focusMinutes: 50,
  shortBreakMinutes: 10,
  longBreakMinutes: 20,
  sessionsPerCycle: 4,
};
const fixedRandom = () => 0;

function withTimer(
  timer: PersistedState['timer'],
  theme?: Partial<PersistedState['theme']>,
): PersistedState {
  const base = defaultState();
  return { ...base, theme: { ...base.theme, ...theme }, timer };
}

describe('initializeState', () => {
  it('first visit: the default theme (Cafe), idle standard Pomodoro, first slogan', () => {
    const { state } = initializeState(defaultState(), { kind: 'home' }, T0);
    expect(state.theme.activeThemeId).toBe('cafe');
    expect(state.timer).toMatchObject({
      status: 'idle',
      sessionType: 'focus',
      sloganId: 'fall-in-love',
    });
    expect(getRemainingMs(state.timer!, T0)).toBe(25 * MINUTE_MS);
  });

  it('home restores the last selected theme and its overrides', () => {
    const persisted = withTimer(null, {
      activeThemeId: 'office',
      overrides: { office: { timer: { focusMinutes: 45 } } },
    });
    const { state } = initializeState(persisted, { kind: 'home' }, T0);
    expect(state.theme.activeThemeId).toBe('office');
    expect(state.timer?.remainingMs).toBe(45 * MINUTE_MS);
  });

  it('reconciles the stored timer with its stored config before applying the route', () => {
    // Running office timer (50/10) started 55 min ago; route is a 25/5 theme.
    const timer = start(createTimerState(OFFICE), T0 - 55 * MINUTE_MS);
    const persisted = withTimer(timer, { activeThemeId: 'office' });
    const { state, completions } = initializeState(
      persisted,
      { kind: 'landing', themeId: 'rain' },
      T0,
      fixedRandom,
    );
    expect(completions).toHaveLength(1);
    // The 10-minute break from the stored config is preserved.
    expect(state.timer).toMatchObject({ status: 'running', sessionType: 'short-break' });
    expect(state.timer!.endTimestamp).toBe(T0 + 5 * MINUTE_MS);
    // Later sessions follow the new theme.
    expect(state.timer!.config).toEqual(STANDARD);
    expect(state.theme.activeThemeId).toBe('rain');
  });

  it('route entry preserves a paused countdown', () => {
    const timer = pause(start(createTimerState(STANDARD), T0 - 10 * MINUTE_MS), T0 - 5 * MINUTE_MS);
    const { state } = initializeState(withTimer(timer), { kind: 'landing', themeId: 'office' }, T0);
    expect(state.timer).toMatchObject({ status: 'paused', remainingMs: 20 * MINUTE_MS });
    expect(state.timer!.config).toEqual(OFFICE);
  });

  it('route preset applies over theme defaults for an idle timer and is not saved as an override', () => {
    const page = {
      kind: 'landing' as const,
      themeId: 'love-apple',
      preset: { focusMinutes: 50, shortBreakMinutes: 10 },
    };
    const { state, preset } = initializeState(defaultState(), page, T0);
    expect(state.timer?.remainingMs).toBe(50 * MINUTE_MS);
    expect(state.timer?.config.shortBreakMinutes).toBe(10);
    expect(preset).toEqual(page.preset);
    expect(state.theme.overrides).toEqual({});
  });

  it('user overrides win over the route preset', () => {
    const persisted = withTimer(null, {
      overrides: { 'love-apple': { timer: { focusMinutes: 40 } } },
    });
    const page = { kind: 'landing' as const, themeId: 'love-apple', preset: { focusMinutes: 50 } };
    const { state } = initializeState(persisted, page, T0);
    expect(state.timer?.remainingMs).toBe(40 * MINUTE_MS);
    expect(state.theme.overrides).toEqual({ 'love-apple': { timer: { focusMinutes: 40 } } });
  });

  it('editorial pages never change theme or timing', () => {
    const timer = start(createTimerState(STANDARD), T0 - MINUTE_MS);
    const persisted = withTimer(timer, { activeThemeId: 'cafe' });
    const { state } = initializeState(persisted, { kind: 'editorial' }, T0);
    expect(state.theme).toEqual(persisted.theme);
    expect(state.timer).toEqual(timer);
  });

  it('falls back to the default theme for an unknown route theme', () => {
    const { state } = initializeState(defaultState(), { kind: 'landing', themeId: 'gone' }, T0);
    expect(state.theme.activeThemeId).toBe('cafe');
  });
});

describe('selectTheme', () => {
  it('idle: applies the new theme timing immediately', () => {
    const { state } = initializeState(defaultState(), { kind: 'home' }, T0);
    const next = selectTheme(state, 'office');
    expect(next.timer?.remainingMs).toBe(50 * MINUTE_MS);
  });

  it('running: keeps the current countdown and preserves other themes overrides', () => {
    const timer = start(createTimerState(STANDARD), T0);
    const persisted = withTimer(timer, { overrides: { cafe: { timer: { focusMinutes: 30 } } } });
    const next = selectTheme(persisted, 'office');
    expect(next.timer?.endTimestamp).toBe(T0 + 25 * MINUTE_MS);
    expect(next.timer?.config).toEqual(OFFICE);
    expect(next.theme.overrides).toEqual(persisted.theme.overrides);
  });
});
