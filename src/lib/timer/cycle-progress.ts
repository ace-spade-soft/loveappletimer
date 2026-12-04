/** Where the timer is in the current cycle, for the pill indicator and screen readers. */
import type { TimerState } from './engine.ts';

export interface CycleProgress {
  /** One entry per focus session in the (locked) cycle: 0 = not started, 1 = completed. */
  fills: number[];
  /** Accessible description, e.g. "Focus, session 2 of 4". */
  label: string;
}

export function cycleProgress(state: TimerState, remainingMs: number): CycleProgress {
  const total = state.cycleLength;
  const completed = Math.min(state.completedFocusCount, total);
  const elapsed =
    state.sessionDurationMs > 0
      ? Math.min(1, Math.max(0, 1 - remainingMs / state.sessionDurationMs))
      : 0;
  const fills = Array.from({ length: total }, (_, i) => {
    if (i < completed) return 1;
    if (i === completed && state.sessionType === 'focus') return elapsed;
    return 0;
  });
  const label =
    state.sessionType === 'focus'
      ? `Focus, session ${completed + 1} of ${total}`
      : state.sessionType === 'short-break'
        ? `Short break, ${completed} of ${total} focus sessions done`
        : `Long break, all ${total} focus sessions done`;
  return { fills, label };
}

/** Screen-reader announcement for a session that just started. */
export function sessionStartAnnouncement(state: TimerState): string {
  const total = state.cycleLength;
  if (state.sessionType === 'focus') {
    return `Focus session ${Math.min(state.completedFocusCount, total) + 1} of ${total} started.`;
  }
  return state.sessionType === 'short-break' ? 'Short break started.' : 'Long break started.';
}
