import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TimingConfig } from '../../src/types/theme.ts';
import { createTimerController, type TimerListeners } from '../../src/lib/timer/controller.ts';
import { createTimerState, MINUTE_MS, start } from '../../src/lib/timer/engine.ts';

const STANDARD: TimingConfig = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  sessionsPerCycle: 4,
};
const T0 = 1_800_000_000_000;

const clock = { now: () => Date.now() };
const scheduler = {
  setTimeout: (cb: () => void, ms: number) => setTimeout(cb, ms),
  clearTimeout: (h: unknown) => clearTimeout(h as ReturnType<typeof setTimeout>),
};

function setup(listeners: TimerListeners = {}, state = createTimerState(STANDARD)) {
  return createTimerController({ state, clock, scheduler, listeners });
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(T0);
});
afterEach(() => {
  vi.useRealTimers();
});

describe('timer controller', () => {
  it('ticks once per displayed second', () => {
    const ticks: number[] = [];
    const c = setup({ onTick: (ms) => ticks.push(Math.ceil(ms / 1000)) });
    c.start();
    vi.advanceTimersByTime(3_000);
    expect(ticks).toEqual([1500, 1499, 1498, 1497]);
  });

  it('emits state changes on actions, not on ticks', () => {
    const reasons: string[] = [];
    const c = setup({ onState: (_s, reason) => reasons.push(reason) });
    c.start();
    vi.advanceTimersByTime(10_000);
    c.pause();
    c.reset(STANDARD);
    expect(reasons).toEqual(['start', 'pause', 'reset']);
  });

  it('transitions automatically and announces live completions', () => {
    const live: (string | undefined)[] = [];
    const c = setup({ onCompletions: (_all, l) => live.push(l?.sessionType) });
    c.start();
    vi.advanceTimersByTime(25 * MINUTE_MS);
    expect(c.getState().sessionType).toBe('short-break');
    expect(live).toEqual(['focus']);
    vi.advanceTimersByTime(5 * MINUTE_MS);
    expect(c.getState().sessionType).toBe('focus');
    expect(live).toEqual(['focus', 'short-break']);
  });

  it('does not announce completions missed while suspended', () => {
    const live: unknown[] = [];
    const c = setup({ onCompletions: (_all, l) => live.push(l) });
    c.start();
    // Simulate suspension: the clock jumps without timers firing.
    vi.setSystemTime(T0 + 62 * MINUTE_MS);
    c.reconcile();
    expect(live).toEqual([null]);
    expect(c.getState().completedFocusCount).toBe(2);
  });

  it('resumes ticking for a restored running timer', () => {
    const ticks: number[] = [];
    const restored = start(createTimerState(STANDARD), T0 - 10_000);
    setup({ onTick: (ms) => ticks.push(Math.ceil(ms / 1000)) }, restored);
    vi.advanceTimersByTime(1_000);
    expect(ticks.at(-1)).toBe(1489);
  });

  it('applies settings prospectively', () => {
    const c = setup();
    c.start();
    vi.advanceTimersByTime(MINUTE_MS);
    c.applyConfig({ ...STANDARD, focusMinutes: 50 });
    expect(c.getRemainingMs()).toBe(24 * MINUTE_MS);
  });

  it('stops scheduling after dispose', () => {
    const ticks: number[] = [];
    const c = setup({ onTick: (ms) => ticks.push(ms) });
    c.start();
    c.dispose();
    const count = ticks.length;
    vi.advanceTimersByTime(5_000);
    expect(ticks.length).toBe(count);
  });

  it('adopts replacement state from another tab without announcing', () => {
    const completions = vi.fn();
    const c = setup({ onCompletions: completions });
    const other = start(createTimerState(STANDARD), T0 - 40 * MINUTE_MS);
    c.replaceState(other);
    expect(completions).not.toHaveBeenCalled();
    expect(c.getState().sessionType).toBe('focus');
    expect(c.getState().completedFocusCount).toBe(1);
  });

  it('skips to the next session without announcing a completion', () => {
    const completions = vi.fn();
    const reasons: string[] = [];
    const c = setup({ onCompletions: completions, onState: (_s, r) => reasons.push(r) });
    c.start();
    vi.advanceTimersByTime(MINUTE_MS);
    c.skip();
    expect(c.getState()).toMatchObject({ sessionType: 'short-break', status: 'running' });
    expect(c.getRemainingMs()).toBe(5 * MINUTE_MS);
    vi.advanceTimersByTime(5 * MINUTE_MS);
    expect(c.getState().sessionType).toBe('focus');
    expect(reasons).toEqual(['start', 'skip', 'transition']);
    expect(completions).toHaveBeenCalledTimes(1); // the natural break end only
  });
});
