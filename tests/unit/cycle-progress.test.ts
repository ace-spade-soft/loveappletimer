import { describe, expect, it } from 'vitest';
import { cycleProgress, sessionStartAnnouncement } from '../../src/lib/timer/cycle-progress.ts';
import { createTimerState, MINUTE_MS, reconcile, start } from '../../src/lib/timer/engine.ts';

const STANDARD = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  sessionsPerCycle: 4,
};
const T0 = 1_800_000_000_000;

describe('cycle progress', () => {
  it('idle: one hollow pill per focus session', () => {
    const s = createTimerState(STANDARD);
    expect(cycleProgress(s, s.sessionDurationMs)).toEqual({
      fills: [0, 0, 0, 0],
      label: 'Focus, session 1 of 4',
    });
  });

  it('fills the current focus pill as time runs out', () => {
    const s = start(createTimerState(STANDARD), T0);
    expect(cycleProgress(s, 15 * MINUTE_MS).fills[0]).toBeCloseTo(0.4);
  });

  it('keeps completed sessions filled through breaks, and all filled in the long break', () => {
    let s = reconcile(start(createTimerState(STANDARD), T0), T0 + 25 * MINUTE_MS).state;
    expect(cycleProgress(s, s.sessionDurationMs)).toEqual({
      fills: [1, 0, 0, 0],
      label: 'Short break, 1 of 4 focus sessions done',
    });
    s = reconcile(s, T0 + 116 * MINUTE_MS).state; // long break runs from 115 to 130 min
    expect(s.sessionType).toBe('long-break');
    expect(cycleProgress(s, s.sessionDurationMs)).toEqual({
      fills: [1, 1, 1, 1],
      label: 'Long break, all 4 focus sessions done',
    });
    s = reconcile(s, T0 + 130 * MINUTE_MS).state; // next cycle
    expect(cycleProgress(s, s.sessionDurationMs).fills).toEqual([0, 0, 0, 0]);
  });

  it('follows the locked cycle length', () => {
    const s = createTimerState({ ...STANDARD, sessionsPerCycle: 6 });
    expect(cycleProgress(s, s.sessionDurationMs).fills).toHaveLength(6);
  });

  it('announces which focus session started', () => {
    const s = reconcile(start(createTimerState(STANDARD), T0), T0 + 30 * MINUTE_MS).state;
    expect(sessionStartAnnouncement(s)).toBe('Focus session 2 of 4 started.');
  });
});
