/**
 * Initialization precedence (docs/TDD.md §4) and theme-driven timing changes.
 * Pure: takes persisted state and `now`, returns the state to adopt.
 */
import type { TimingConfig } from '../../types/theme.ts';
import { initialSlogan, pickNextSlogan } from '../slogans.ts';
import type { PersistedState } from '../storage/schema.ts';
import { getThemeOrDefault, resolveTheme } from '../themes/index.ts';
import {
  applyConfig,
  createTimerState,
  reconcile,
  type SessionCompletion,
  type SloganSelector,
} from '../timer/engine.ts';

export type PageContext =
  | { kind: 'home' }
  | { kind: 'landing'; themeId: string; preset?: Partial<TimingConfig> | undefined }
  | { kind: 'editorial' };

export interface InitResult {
  state: PersistedState;
  /** Route preset applied for this page view (transient; never written as overrides). */
  preset: Partial<TimingConfig> | undefined;
  completions: SessionCompletion[];
}

export function sloganSelector(state: PersistedState, random?: () => number): SloganSelector {
  return (current) => pickNextSlogan(state.global.enabledSloganIds, current, random);
}

/** Effective timing for the active theme, including a transient route preset. */
export function effectiveTiming(
  state: PersistedState,
  preset?: Partial<TimingConfig>,
): TimingConfig {
  const { activeThemeId, overrides } = state.theme;
  return resolveTheme(activeThemeId, overrides[activeThemeId], preset).config.timer;
}

/** Applies the effective timing prospectively (idle timers reinitialize). */
export function withEffectiveTiming(
  state: PersistedState,
  preset?: Partial<TimingConfig>,
): PersistedState {
  const timing = effectiveTiming(state, preset);
  const timer = state.timer
    ? applyConfig(state.timer, timing)
    : createTimerState(timing, initialSlogan(state.global.enabledSloganIds));
  return { ...state, timer };
}

export function initializeState(
  persisted: PersistedState,
  page: PageContext,
  now: number,
  random?: () => number,
): InitResult {
  // 1. Reconcile the stored timer with its own stored scheduling config first.
  let completions: SessionCompletion[] = [];
  let state = persisted;
  if (state.timer) {
    const result = reconcile(state.timer, now, sloganSelector(state, random));
    state = { ...state, timer: result.state };
    completions = result.completions;
  }

  // 5. Editorial pages never change the selected theme or timing.
  if (page.kind === 'editorial') {
    if (!state.timer) {
      state = withEffectiveTiming(state);
    }
    return { state, preset: undefined, completions };
  }

  // 2/3. Home keeps the last theme; a landing route selects its base theme
  // without touching saved customizations.
  let preset: Partial<TimingConfig> | undefined;
  if (page.kind === 'landing') {
    const themeId = getThemeOrDefault(page.themeId).id;
    state = { ...state, theme: { ...state.theme, activeThemeId: themeId } };
    preset = page.preset;
  }

  // 4. Running/paused timers keep their session; idle timers adopt the new config.
  return { state: withEffectiveTiming(state, preset), preset, completions };
}

/** Explicit theme selection: visuals change now, timing applies prospectively. */
export function selectTheme(state: PersistedState, themeId: string): PersistedState {
  const id = getThemeOrDefault(themeId).id;
  return withEffectiveTiming({ ...state, theme: { ...state.theme, activeThemeId: id } });
}
