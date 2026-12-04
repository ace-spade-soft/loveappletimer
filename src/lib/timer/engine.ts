/**
 * Pure, DOM-independent timer scheduling (docs/TDD.md §5).
 *
 * Time is always derived from timestamps (`endTimestamp - now`); nothing is
 * decremented. Every function takes `now` explicitly so tests use a fake clock.
 * Callers must `reconcile` before applying a user action.
 */
import type { TimingConfig } from '../../types/theme.ts';
import { isRecord, isValidTimingConfig } from '../validation.ts';

export type SessionType = 'focus' | 'short-break' | 'long-break';
export type TimerStatus = 'idle' | 'running' | 'paused';

export interface TimerState {
  status: TimerStatus;
  sessionType: SessionType;
  sessionId: number;
  cycleId: number;
  sessionDurationMs: number;
  completedFocusCount: number;
  /** Cycle length locked for the current cycle; new values apply at the next cycle boundary. */
  cycleLength: number;
  /** Set while running. */
  endTimestamp: number | null;
  /** Set while idle or paused. */
  remainingMs: number | null;
  sloganId: string | null;
  /** Effective timing used for future transitions; persisted for reconciliation. */
  config: TimingConfig;
}

export interface SessionCompletion {
  sessionId: number;
  sessionType: SessionType;
  nextSessionType: SessionType;
  /** Scheduled deadline at which the session ended. */
  endedAt: number;
}

export interface ReconcileResult {
  state: TimerState;
  /** Completions that were stepped through individually (whole skipped cycles are not listed). */
  completions: SessionCompletion[];
  skippedCycles: number;
}

/** Picks the slogan for a new focus session. */
export type SloganSelector = (currentSloganId: string | null) => string | null;

export const MINUTE_MS = 60_000;

/**
 * A completion counts as "live" (eligible for a notification) only if it
 * happened this recently. Older completions were missed while suspended,
 * asleep or closed and are never replayed.
 */
export const LIVE_COMPLETION_WINDOW_MS = 5_000;

const MAX_RECONCILE_STEPS = 10_000;

export function sessionDurationMs(type: SessionType, config: TimingConfig): number {
  const minutes =
    type === 'focus'
      ? config.focusMinutes
      : type === 'short-break'
        ? config.shortBreakMinutes
        : config.longBreakMinutes;
  return minutes * MINUTE_MS;
}

/** n focus + (n-1) short breaks + 1 long break. */
export function cycleDurationMs(
  config: TimingConfig,
  cycleLength = config.sessionsPerCycle,
): number {
  return (
    cycleLength * config.focusMinutes * MINUTE_MS +
    (cycleLength - 1) * config.shortBreakMinutes * MINUTE_MS +
    config.longBreakMinutes * MINUTE_MS
  );
}

export function createTimerState(config: TimingConfig, sloganId: string | null = null): TimerState {
  const duration = sessionDurationMs('focus', config);
  return {
    status: 'idle',
    sessionType: 'focus',
    sessionId: 1,
    cycleId: 1,
    sessionDurationMs: duration,
    completedFocusCount: 0,
    cycleLength: config.sessionsPerCycle,
    endTimestamp: null,
    remainingMs: duration,
    sloganId,
    config: { ...config },
  };
}

/** Remaining time, clamped to [0, session duration] to tolerate wall-clock changes. */
export function getRemainingMs(state: TimerState, now: number): number {
  if (state.status === 'running' && state.endTimestamp !== null) {
    return Math.min(state.sessionDurationMs, Math.max(0, state.endTimestamp - now));
  }
  return state.remainingMs ?? state.sessionDurationMs;
}

export function start(state: TimerState, now: number): TimerState {
  if (state.status === 'running') return state;
  return {
    ...state,
    status: 'running',
    endTimestamp: now + getRemainingMs(state, now),
    remainingMs: null,
  };
}

export function pause(state: TimerState, now: number): TimerState {
  if (state.status !== 'running') return state;
  return {
    ...state,
    status: 'paused',
    remainingMs: getRemainingMs(state, now),
    endTimestamp: null,
  };
}

/** Back to idle focus 1 with the latest effective configuration. */
export function reset(state: TimerState, config: TimingConfig): TimerState {
  const duration = sessionDurationMs('focus', config);
  return {
    ...state,
    status: 'idle',
    sessionType: 'focus',
    sessionId: state.sessionId + 1,
    cycleId: state.cycleId + 1,
    sessionDurationMs: duration,
    completedFocusCount: 0,
    cycleLength: config.sessionsPerCycle,
    endTimestamp: null,
    remainingMs: duration,
    config: { ...config },
  };
}

/** True when a cycle is underway, so Reset should ask for confirmation. */
export function isCycleUnderway(state: TimerState): boolean {
  return (
    state.status !== 'idle' ||
    state.completedFocusCount > 0 ||
    state.sessionType !== 'focus' ||
    (state.remainingMs ?? state.sessionDurationMs) < state.sessionDurationMs
  );
}

/**
 * Applies a new effective timing configuration prospectively. Idle timers are
 * reinitialized; running/paused timers keep the current session duration,
 * remaining time and locked cycle length.
 */
export function applyConfig(state: TimerState, config: TimingConfig): TimerState {
  if (state.status === 'idle') {
    const duration = sessionDurationMs('focus', config);
    return {
      ...state,
      sessionType: 'focus',
      completedFocusCount: 0,
      sessionDurationMs: duration,
      remainingMs: duration,
      cycleLength: config.sessionsPerCycle,
      config: { ...config },
    };
  }
  return { ...state, config: { ...config } };
}

/** Advances a running state past its deadline into the next session, starting at that deadline. */
function advance(
  state: TimerState,
  endedAt: number,
): { state: TimerState; completion: SessionCompletion } {
  let { completedFocusCount, cycleLength, cycleId } = state;
  let next: SessionType;
  if (state.sessionType === 'focus') {
    completedFocusCount += 1;
    next = completedFocusCount >= cycleLength ? 'long-break' : 'short-break';
  } else if (state.sessionType === 'short-break') {
    next = 'focus';
  } else {
    next = 'focus';
    completedFocusCount = 0;
    cycleLength = state.config.sessionsPerCycle;
    cycleId += 1;
  }
  const duration = sessionDurationMs(next, state.config);
  return {
    completion: {
      sessionId: state.sessionId,
      sessionType: state.sessionType,
      nextSessionType: next,
      endedAt,
    },
    state: {
      ...state,
      sessionType: next,
      sessionId: state.sessionId + 1,
      cycleId,
      completedFocusCount,
      cycleLength,
      sessionDurationMs: duration,
      endTimestamp: endedAt + duration,
    },
  };
}

/**
 * Ends the current session now and starts the next one running, exactly as if
 * its deadline had been reached: a skipped focus session counts as completed.
 * Callers reconcile first. A new slogan is chosen if a focus session begins.
 */
export function skip(state: TimerState, now: number, selectSlogan?: SloganSelector): TimerState {
  const next: TimerState = { ...advance(state, now).state, status: 'running', remainingMs: null };
  return next.sessionType === 'focus' && selectSlogan
    ? { ...next, sloganId: selectSlogan(next.sloganId) }
    : next;
}

/**
 * Steps a running timer through every session whose deadline has passed.
 * Whole cycles are skipped mathematically. A new slogan is chosen once if any
 * new focus session began.
 */
export function reconcile(
  input: TimerState,
  now: number,
  selectSlogan?: SloganSelector,
): ReconcileResult {
  if (input.status !== 'running' || input.endTimestamp === null) {
    return { state: input, completions: [], skippedCycles: 0 };
  }

  let state = input;
  // Wall clock moved backwards: never let a session exceed its own duration.
  if (state.endTimestamp !== null && state.endTimestamp - now > state.sessionDurationMs) {
    state = { ...state, endTimestamp: now + state.sessionDurationMs };
  }

  const completions: SessionCompletion[] = [];
  let skippedCycles = 0;
  let focusStarted = false;

  for (let step = 0; step < MAX_RECONCILE_STEPS; step += 1) {
    const end = state.endTimestamp;
    if (end === null || end > now) break;

    const advanced = advance(state, end);
    state = advanced.state;
    completions.push(advanced.completion);
    if (state.sessionType === 'focus') focusStarted = true;

    // At the start of a fresh cycle, skip any whole cycles that fit before `now`.
    if (
      state.sessionType === 'focus' &&
      state.completedFocusCount === 0 &&
      state.endTimestamp !== null
    ) {
      const cycleStart = end;
      const cycleMs = cycleDurationMs(state.config, state.cycleLength);
      const whole = Math.floor((now - cycleStart) / cycleMs);
      if (whole > 0) {
        skippedCycles += whole;
        state = {
          ...state,
          cycleId: state.cycleId + whole,
          sessionId: state.sessionId + whole * 2 * state.cycleLength,
          endTimestamp: state.endTimestamp + whole * cycleMs,
        };
      }
    }
  }

  if (focusStarted && selectSlogan) {
    state = { ...state, sloganId: selectSlogan(state.sloganId) };
  }
  return { state, completions, skippedCycles };
}

/** The completion (if any) recent enough to announce; missed completions are never replayed. */
export function liveCompletion(
  completions: readonly SessionCompletion[],
  now: number,
  windowMs = LIVE_COMPLETION_WINDOW_MS,
): SessionCompletion | null {
  const last = completions.at(-1);
  return last && now - last.endedAt <= windowMs ? last : null;
}

/** MM:SS, allowing three-digit minutes (up to 180:00). Rounds up to whole seconds. */
export function formatCountdown(remainingMs: number): string {
  const totalSeconds = Math.ceil(Math.max(0, remainingMs) / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function displayedSeconds(remainingMs: number): number {
  return Math.ceil(Math.max(0, remainingMs) / 1000);
}

/** Delay until the displayed second changes (or the deadline is reached). */
export function msUntilNextDisplayChange(remainingMs: number): number {
  if (remainingMs <= 0) return 0;
  const fraction = remainingMs % 1000;
  return fraction === 0 ? 1000 : fraction;
}

const SESSION_TYPES: readonly SessionType[] = ['focus', 'short-break', 'long-break'];
const STATUSES: readonly TimerStatus[] = ['idle', 'running', 'paused'];

/** Runtime validation for persisted timer state; invalid data yields null (fresh idle timer). */
export function normalizeTimerState(
  raw: unknown,
  isKnownSlogan: (id: string) => boolean,
): TimerState | null {
  if (!isRecord(raw)) return null;
  const { status, sessionType, sessionId, cycleId, completedFocusCount, cycleLength, config } = raw;
  if (!STATUSES.includes(status as TimerStatus)) return null;
  if (!SESSION_TYPES.includes(sessionType as SessionType)) return null;
  if (!isValidTimingConfig(config)) return null;
  if (!Number.isSafeInteger(sessionId) || (sessionId as number) < 1) return null;
  if (!Number.isSafeInteger(cycleId) || (cycleId as number) < 1) return null;
  if (
    !Number.isInteger(cycleLength) ||
    (cycleLength as number) < 1 ||
    (cycleLength as number) > 12
  ) {
    return null;
  }
  if (
    !Number.isInteger(completedFocusCount) ||
    (completedFocusCount as number) < 0 ||
    (completedFocusCount as number) > (cycleLength as number)
  ) {
    return null;
  }
  const duration = raw['sessionDurationMs'];
  if (
    typeof duration !== 'number' ||
    !Number.isFinite(duration) ||
    duration <= 0 ||
    duration > 180 * MINUTE_MS
  ) {
    return null;
  }

  const endTimestamp = raw['endTimestamp'];
  const remainingMs = raw['remainingMs'];
  if (status === 'running') {
    if (typeof endTimestamp !== 'number' || !Number.isFinite(endTimestamp)) return null;
  } else if (
    typeof remainingMs !== 'number' ||
    !Number.isFinite(remainingMs) ||
    remainingMs < 0 ||
    remainingMs > duration
  ) {
    return null;
  }

  const sloganId = raw['sloganId'];
  return {
    status: status as TimerStatus,
    sessionType: sessionType as SessionType,
    sessionId: sessionId as number,
    cycleId: cycleId as number,
    sessionDurationMs: duration,
    completedFocusCount: completedFocusCount as number,
    cycleLength: cycleLength as number,
    endTimestamp: status === 'running' ? (endTimestamp as number) : null,
    remainingMs: status === 'running' ? null : (remainingMs as number),
    sloganId: typeof sloganId === 'string' && isKnownSlogan(sloganId) ? sloganId : null,
    config: {
      focusMinutes: config.focusMinutes,
      shortBreakMinutes: config.shortBreakMinutes,
      longBreakMinutes: config.longBreakMinutes,
      sessionsPerCycle: config.sessionsPerCycle,
    },
  };
}
