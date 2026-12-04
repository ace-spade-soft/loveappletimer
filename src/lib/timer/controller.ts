/**
 * Stateful wrapper around the pure engine: owns the current TimerState,
 * schedules updates at displayed-second boundaries and notifies subscribers.
 * Clock and scheduler are injected so tests can use fake time.
 */
import type { TimingConfig } from '../../types/theme.ts';
import {
  applyConfig,
  displayedSeconds,
  getRemainingMs,
  liveCompletion,
  msUntilNextDisplayChange,
  pause,
  reconcile,
  reset,
  skip,
  start,
  type SessionCompletion,
  type SloganSelector,
  type TimerState,
} from './engine.ts';

export interface Clock {
  now(): number;
}

export interface Scheduler {
  setTimeout(callback: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}

export type StateChangeReason =
  'start' | 'pause' | 'skip' | 'reset' | 'config' | 'transition' | 'replace' | 'reconcile';

export interface TimerListeners {
  /** Meaningful state changes; persist on these, not on ticks. */
  onState?(state: TimerState, reason: StateChangeReason): void;
  /** Displayed seconds changed. */
  onTick?(remainingMs: number, state: TimerState): void;
  /**
   * Sessions completed. `live` is the completion recent enough to announce
   * (sound, screen reader); null when every completion was missed.
   */
  onCompletions?(completions: SessionCompletion[], live: SessionCompletion | null): void;
}

export interface TimerControllerOptions {
  state: TimerState;
  clock: Clock;
  scheduler: Scheduler;
  selectSlogan?: SloganSelector;
  listeners?: TimerListeners;
}

export interface TimerController {
  getState(): TimerState;
  getRemainingMs(): number;
  start(): void;
  pause(): void;
  /** End the current session and start the next one (no completion is announced). */
  skip(): void;
  reset(config: TimingConfig): void;
  applyConfig(config: TimingConfig): void;
  /** Re-derive state from the clock (visibilitychange, pageshow, focus, storage). */
  reconcile(): void;
  /** Adopt state from another tab or storage without re-announcing its transitions. */
  replaceState(state: TimerState): void;
  dispose(): void;
}

export function createTimerController(options: TimerControllerOptions): TimerController {
  const { clock, scheduler, selectSlogan, listeners = {} } = options;
  let state = options.state;
  let handle: unknown = null;
  let lastSeconds: number | null = null;
  let disposed = false;

  function emitTick(): void {
    const remaining = getRemainingMs(state, clock.now());
    const seconds = displayedSeconds(remaining);
    if (seconds !== lastSeconds) {
      lastSeconds = seconds;
      listeners.onTick?.(remaining, state);
    }
  }

  function setState(next: TimerState, reason: StateChangeReason): void {
    state = next;
    listeners.onState?.(state, reason);
    emitTick();
    schedule();
  }

  function schedule(): void {
    if (handle !== null) scheduler.clearTimeout(handle);
    handle = null;
    if (disposed || state.status !== 'running') return;
    const delay = msUntilNextDisplayChange(getRemainingMs(state, clock.now()));
    handle = scheduler.setTimeout(onTimer, Math.max(delay, 0));
  }

  function onTimer(): void {
    handle = null;
    if (!runReconcile()) {
      emitTick();
      schedule();
    }
  }

  /** Returns true if state changed (which also emits and reschedules). */
  function runReconcile(): boolean {
    const now = clock.now();
    const result = reconcile(state, now, selectSlogan);
    if (result.completions.length === 0 && result.state === state) return false;
    if (result.completions.length > 0) {
      listeners.onCompletions?.(result.completions, liveCompletion(result.completions, now));
    }
    setState(result.state, result.completions.length > 0 ? 'transition' : 'reconcile');
    return true;
  }

  // Initial schedule so a restored running timer keeps ticking.
  schedule();

  return {
    getState: () => state,
    getRemainingMs: () => getRemainingMs(state, clock.now()),
    start() {
      runReconcile();
      if (state.status !== 'running') setState(start(state, clock.now()), 'start');
    },
    pause() {
      runReconcile();
      if (state.status === 'running') setState(pause(state, clock.now()), 'pause');
    },
    skip() {
      runReconcile();
      setState(skip(state, clock.now(), selectSlogan), 'skip');
    },
    reset(config) {
      runReconcile();
      setState(reset(state, config), 'reset');
    },
    applyConfig(config) {
      runReconcile();
      setState(applyConfig(state, config), 'config');
    },
    reconcile() {
      if (!runReconcile()) emitTick();
    },
    replaceState(next) {
      lastSeconds = null;
      setState(reconcile(next, clock.now(), selectSlogan).state, 'replace');
    },
    dispose() {
      disposed = true;
      if (handle !== null) scheduler.clearTimeout(handle);
      handle = null;
    },
  };
}
