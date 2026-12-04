import { describe, expect, it } from 'vitest';
import type { TimingConfig } from '../../src/types/theme.ts';
import {
  applyConfig,
  createTimerState,
  cycleDurationMs,
  formatCountdown,
  getRemainingMs,
  isCycleUnderway,
  liveCompletion,
  MINUTE_MS,
  msUntilNextDisplayChange,
  normalizeTimerState,
  pause,
  reconcile,
  reset,
  skip,
  start,
  type TimerState,
} from '../../src/lib/timer/engine.ts';

const STANDARD: TimingConfig = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  sessionsPerCycle: 4,
};
const T0 = 1_800_000_000_000;
const min = (n: number) => n * MINUTE_MS;

function running(config = STANDARD, now = T0): TimerState {
  return start(createTimerState(config), now);
}

describe('basic lifecycle', () => {
  it('starts idle on focus 1 with the full duration', () => {
    const s = createTimerState(STANDARD);
    expect(s).toMatchObject({ status: 'idle', sessionType: 'focus', completedFocusCount: 0 });
    expect(getRemainingMs(s, T0)).toBe(min(25));
    expect(isCycleUnderway(s)).toBe(false);
  });

  it('derives remaining time from the deadline, not a counter', () => {
    const s = running();
    expect(s.endTimestamp).toBe(T0 + min(25));
    expect(getRemainingMs(s, T0 + 1_500)).toBe(min(25) - 1_500);
  });

  it('pause freezes remaining time and resume creates a new deadline', () => {
    let s = running();
    s = pause(s, T0 + min(10));
    expect(s).toMatchObject({ status: 'paused', endTimestamp: null, remainingMs: min(15) });
    expect(getRemainingMs(s, T0 + min(60))).toBe(min(15));
    s = start(s, T0 + min(60));
    expect(s.endTimestamp).toBe(T0 + min(75));
  });

  it('reset returns to idle focus 1 with the latest config and new IDs', () => {
    let s = reconcile(running(), T0 + min(31)).state;
    const latest = { ...STANDARD, focusMinutes: 40, sessionsPerCycle: 3 };
    const r = reset(s, latest);
    expect(r).toMatchObject({
      status: 'idle',
      sessionType: 'focus',
      completedFocusCount: 0,
      cycleLength: 3,
      remainingMs: min(40),
      sessionId: s.sessionId + 1,
      cycleId: s.cycleId + 1,
    });
    s = r;
    expect(isCycleUnderway(s)).toBe(false);
  });

  it('start and pause are idempotent in the wrong state', () => {
    const s = running();
    expect(start(s, T0 + 5)).toBe(s);
    const idle = createTimerState(STANDARD);
    expect(pause(idle, T0)).toBe(idle);
  });
});

describe('transitions', () => {
  it('four focus sessions lead to a long break, then a new cycle', () => {
    let s = running();
    const types: string[] = [];
    let t = T0;
    for (let i = 0; i < 8; i += 1) {
      t = s.endTimestamp ?? t;
      const r = reconcile(s, t);
      expect(r.completions).toHaveLength(1);
      s = r.state;
      types.push(s.sessionType);
    }
    expect(types).toEqual([
      'short-break',
      'focus',
      'short-break',
      'focus',
      'short-break',
      'focus',
      'long-break',
      'focus',
    ]);
    expect(s.completedFocusCount).toBe(0);
    expect(s.cycleId).toBe(2);
  });

  it('a standard cycle is 130 minutes', () => {
    expect(cycleDurationMs(STANDARD)).toBe(min(130));
  });

  it('starts the next session at the previous deadline, not callback time', () => {
    const s = running();
    const late = reconcile(s, T0 + min(25) + 700).state;
    expect(late.endTimestamp).toBe(T0 + min(30));
  });

  it('does nothing before the deadline or when not running', () => {
    const s = running();
    expect(reconcile(s, T0 + min(24)).state).toBe(s);
    const paused = pause(s, T0 + 1);
    expect(reconcile(paused, T0 + min(500)).state).toBe(paused);
  });

  it('selects a new slogan only when a new focus begins', () => {
    const select = (current: string | null) => (current === 'a' ? 'b' : 'a');
    let s: TimerState = { ...running(), sloganId: 'a' };
    s = reconcile(s, T0 + min(25), select).state; // -> short break
    expect(s.sloganId).toBe('a');
    s = reconcile(s, T0 + min(30), select).state; // -> focus
    expect(s.sloganId).toBe('b');
  });
});

describe('missed transition reconciliation', () => {
  it('catches up multiple sessions after inactivity', () => {
    const r = reconcile(running(), T0 + min(62));
    // focus(25) short(5) focus(25) short(5) -> focus #3 started at 60
    expect(r.completions).toHaveLength(4);
    expect(r.state).toMatchObject({ sessionType: 'focus', completedFocusCount: 2 });
    expect(r.state.endTimestamp).toBe(T0 + min(85));
  });

  it('skips whole cycles mathematically after long inactivity', () => {
    const now = T0 + 3 * 24 * 60 * MINUTE_MS + min(1);
    const r = reconcile(running(), now);
    expect(r.skippedCycles).toBeGreaterThan(0);
    expect(r.completions.length).toBeLessThan(20);
    expect(r.state.endTimestamp).toBeGreaterThan(now);

    // Same result as stepping one session at a time.
    let stepped = running();
    while (stepped.endTimestamp! <= now) stepped = reconcile(stepped, stepped.endTimestamp!).state;
    expect(r.state).toEqual(stepped);
  });

  it('keeps session IDs consistent when skipping cycles', () => {
    const stepped = (() => {
      let s = running();
      for (let i = 0; i < 16; i += 1) s = reconcile(s, s.endTimestamp!).state;
      return s;
    })();
    const skipped = reconcile(running(), T0 + min(260)).state;
    expect(skipped.sessionId).toBe(stepped.sessionId);
    expect(skipped.cycleId).toBe(stepped.cycleId);
    expect(skipped.endTimestamp).toBe(stepped.endTimestamp);
  });

  it('only announces a completion that just happened', () => {
    const now = T0 + min(25) + 1_000;
    const r = reconcile(running(), now);
    expect(liveCompletion(r.completions, now)?.sessionType).toBe('focus');
    const later = T0 + min(62);
    const missed = reconcile(running(), later);
    expect(liveCompletion(missed.completions, later)).toBeNull();
  });

  it('clamps a deadline that moved too far ahead after a clock change', () => {
    const s = running();
    const clockWentBack = T0 - min(60);
    expect(getRemainingMs(s, clockWentBack)).toBe(min(25));
    expect(reconcile(s, clockWentBack).state.endTimestamp).toBe(clockWentBack + min(25));
  });
});

describe('skip', () => {
  it('ends focus early, counts it as completed and starts the break now', () => {
    const s = skip(running(), T0 + min(10));
    expect(s).toMatchObject({
      status: 'running',
      sessionType: 'short-break',
      sessionId: 2,
      completedFocusCount: 1,
      endTimestamp: T0 + min(15),
      remainingMs: null,
    });
  });

  it('starts a paused timer on the next session', () => {
    const s = skip(pause(running(), T0 + min(3)), T0 + min(20));
    expect(s).toMatchObject({ status: 'running', sessionType: 'short-break' });
    expect(getRemainingMs(s, T0 + min(20))).toBe(min(5));
  });

  it('follows the locked cycle: last focus to long break, long break to a new cycle', () => {
    let s = running({ ...STANDARD, sessionsPerCycle: 2 });
    s = applyConfig(s, { ...STANDARD, sessionsPerCycle: 4 });
    for (let i = 0; i < 3; i += 1) s = skip(s, T0 + i);
    expect(s).toMatchObject({ sessionType: 'long-break', completedFocusCount: 2, cycleLength: 2 });
    s = skip(s, T0 + 3);
    expect(s).toMatchObject({ sessionType: 'focus', completedFocusCount: 0, cycleLength: 4 });
    expect(s.cycleId).toBe(2);
  });

  it('selects a new slogan only when skipping into focus', () => {
    const select = (current: string | null) => (current === 'a' ? 'b' : 'a');
    let s: TimerState = { ...running(), sloganId: 'a' };
    s = skip(s, T0 + 1, select);
    expect(s.sloganId).toBe('a');
    s = skip(s, T0 + 2, select);
    expect(s.sloganId).toBe('b');
  });
});

describe('settings changes and cycle-length locking', () => {
  it('reinitializes an idle timer', () => {
    const s = applyConfig(createTimerState(STANDARD), { ...STANDARD, focusMinutes: 50 });
    expect(getRemainingMs(s, T0)).toBe(min(50));
  });

  it('preserves the current session and applies new durations to later sessions', () => {
    let s = running();
    s = applyConfig(s, { ...STANDARD, focusMinutes: 50, shortBreakMinutes: 10 });
    expect(s.endTimestamp).toBe(T0 + min(25));
    s = reconcile(s, T0 + min(25)).state;
    expect(s.sessionDurationMs).toBe(min(10));
  });

  it('locks cycle length until the next cycle boundary', () => {
    let s = running({ ...STANDARD, sessionsPerCycle: 2 });
    s = applyConfig(s, { ...STANDARD, sessionsPerCycle: 4 });
    expect(s.cycleLength).toBe(2);
    // focus, short, focus -> long break after 2 (locked)
    s = reconcile(s, T0 + min(55)).state;
    expect(s.sessionType).toBe('long-break');
    s = reconcile(s, s.endTimestamp!).state;
    expect(s).toMatchObject({ sessionType: 'focus', cycleLength: 4, completedFocusCount: 0 });
  });

  it('preserves remaining time for a paused timer', () => {
    let s = pause(running(), T0 + min(5));
    s = applyConfig(s, { ...STANDARD, focusMinutes: 10 });
    expect(s.remainingMs).toBe(min(20));
  });
});

describe('formatting and scheduling', () => {
  it('formats MM:SS rounding up, including three-digit minutes', () => {
    expect(formatCountdown(min(25))).toBe('25:00');
    expect(formatCountdown(min(25) - 1)).toBe('25:00');
    expect(formatCountdown(59_001)).toBe('01:00');
    expect(formatCountdown(1)).toBe('00:01');
    expect(formatCountdown(0)).toBe('00:00');
    expect(formatCountdown(-50)).toBe('00:00');
    expect(formatCountdown(min(180))).toBe('180:00');
  });

  it('schedules updates at displayed-second boundaries', () => {
    expect(msUntilNextDisplayChange(min(25))).toBe(1000);
    expect(msUntilNextDisplayChange(1_250)).toBe(250);
    expect(msUntilNextDisplayChange(0)).toBe(0);
  });
});

describe('normalizeTimerState', () => {
  const known = (id: string) => id === 'fall-in-love';

  it('round-trips a valid running state', () => {
    const s = { ...running(), sloganId: 'fall-in-love' };
    expect(normalizeTimerState(JSON.parse(JSON.stringify(s)), known)).toEqual(s);
  });

  it('rejects malformed or inconsistent data', () => {
    const s = running();
    expect(normalizeTimerState(null, known)).toBeNull();
    expect(normalizeTimerState({ ...s, status: 'flying' }, known)).toBeNull();
    expect(normalizeTimerState({ ...s, endTimestamp: null }, known)).toBeNull();
    expect(
      normalizeTimerState({ ...s, config: { ...STANDARD, focusMinutes: 0 } }, known),
    ).toBeNull();
    expect(normalizeTimerState({ ...s, completedFocusCount: 9 }, known)).toBeNull();
    const paused = pause(s, T0 + 1000);
    expect(normalizeTimerState({ ...paused, remainingMs: min(99) }, known)).toBeNull();
  });

  it('drops unknown slogan IDs', () => {
    expect(normalizeTimerState({ ...running(), sloganId: 'gone' }, known)?.sloganId).toBeNull();
  });
});
