import { SLOGAN_IDS } from '../config/slogans.ts';
import type { GlobalPreferences } from '../types/theme.ts';

/** Random enabled slogan, avoiding an immediate repeat when another is enabled. */
export function pickNextSlogan(
  enabledIds: readonly string[],
  currentId: string | null,
  random: () => number = Math.random,
): string | null {
  const enabled = SLOGAN_IDS.filter((id) => enabledIds.includes(id));
  if (enabled.length === 0) return null;
  const candidates = enabled.length > 1 ? enabled.filter((id) => id !== currentId) : enabled;
  const index = Math.min(candidates.length - 1, Math.floor(random() * candidates.length));
  return candidates[index] ?? null;
}

/** First enabled slogan; shown on a first visit ("Fall in love with focus." by default). */
export function initialSlogan(enabledIds: readonly string[]): string | null {
  return SLOGAN_IDS.find((id) => enabledIds.includes(id)) ?? null;
}

/** Slogan to display, or null when slogans are hidden or the current one was disabled. */
export function visibleSloganId(global: GlobalPreferences, sloganId: string | null): string | null {
  if (!global.slogansEnabled || sloganId === null) return null;
  return global.enabledSloganIds.includes(sloganId) ? sloganId : null;
}
