import type { GlobalPreferences } from '../types/theme.ts';
import { SLOGAN_IDS } from './slogans.ts';

/**
 * Theme for first visits, and the theme "/" stays on (owner decision
 * 2026-12-08: Cafe; previously Love Apple, which now has its Kitchen page).
 */
export const DEFAULT_THEME_ID = 'cafe';

/** Global defaults (docs/TDD.md §3). keepAwake false is a proposed default. */
export function defaultGlobalPreferences(): GlobalPreferences {
  return {
    ambientMuted: true,
    // 40% (owner decision 2026-12-07; was 50%): about −16 dB on the perceptual curve.
    ambientVolume: 0.4,
    notificationVolume: 0.6,
    keepAwake: false,
    notificationEnabled: true,
    slogansEnabled: true,
    enabledSloganIds: [...SLOGAN_IDS],
  };
}

/** Validation bounds (docs/TDD.md §6). Timing values are whole integers. */
export const TIMING_BOUNDS = {
  focusMinutes: { min: 1, max: 180 },
  shortBreakMinutes: { min: 1, max: 60 },
  longBreakMinutes: { min: 1, max: 120 },
  sessionsPerCycle: { min: 1, max: 12 },
} as const;

export const OVERLAY_BOUNDS = { min: 0, max: 0.8 } as const;
