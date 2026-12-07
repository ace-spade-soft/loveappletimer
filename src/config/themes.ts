import type { ThemeDefinition } from '../types/theme.ts';

/**
 * Theme registry (docs/THEMES.md). Immutable; validated at build time and in
 * tests. Photo themes use automatic foreground (null), which resolves to the
 * background's curated color listed in THEMES.md.
 */
const photo = (
  id: string,
  name: string,
  backgroundId: string,
  clockFontId: string,
  overlayOpacity: number,
  audio: ThemeDefinition['audio'],
  timer: ThemeDefinition['timer'] = {
    focusMinutes: 25,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
    sessionsPerCycle: 4,
  },
): ThemeDefinition => ({
  id,
  name,
  thumbnailId: backgroundId,
  appearance: {
    backgroundId,
    backgroundColor: null,
    clockFontId,
    overlayOpacity,
    foregroundColor: null,
  },
  audio,
  timer,
});

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}

export const THEMES: readonly ThemeDefinition[] = deepFreeze([
  // Overlay raised from the proposed 0.25 to 0.35 after contrast QA on the
  // final kitchen photo (cream text needs 4.5:1 behind the clock).
  // Ambient: Kitchen (owner decision 2026-12-03; THEMES.md originally had none).
  // Display name capitalized (owner decision 2026-12-04); the logo wordmark stays lowercase.
  photo('love-apple', 'Love Apple', 'love-apple-kitchen', 'cormorant-garamond', 0.45, {
    ambientSoundId: 'kitchen',
    notificationSoundId: 'bell',
  }),
  photo('rain', 'Rain', 'rain-window', 'inter-light', 0.35, {
    ambientSoundId: 'rain',
    notificationSoundId: 'chime',
  }),
  // Overlays raised 2026-12-06 (Love Apple .35 → .45, Ocean .25 → .45): the new
  // high-resolution portraits are brighter behind the clock.
  photo('ocean', 'Ocean', 'ocean-coast', 'outfit-light', 0.45, {
    ambientSoundId: 'ocean',
    notificationSoundId: 'chime',
  }),
  photo('cafe', 'Cafe', 'cafe-piazza', 'cormorant-garamond', 0.35, {
    ambientSoundId: 'cafe',
    notificationSoundId: 'bell',
  }),
  photo(
    'office',
    'Office',
    'office-city',
    'ibm-plex-mono',
    0.3,
    { ambientSoundId: 'office', notificationSoundId: 'wood' },
    { focusMinutes: 50, shortBreakMinutes: 10, longBreakMinutes: 20, sessionsPerCycle: 4 },
  ),
  photo('forest', 'Forest', 'forest-stream', 'nunito-sans-light', 0.3, {
    ambientSoundId: 'woodland',
    notificationSoundId: 'zen',
  }),
  // Added for students (owner decision 2026-12-04); backs /study-timer. Overlay
  // .35 so the cycle pills stay legible over the bright rose window.
  photo('library', 'Library', 'library-hall', 'cormorant-garamond', 0.35, {
    ambientSoundId: 'library',
    notificationSoundId: 'chime',
  }),
  // Illustrated themes, each paired with a Jamendo playlist (owner decision 2026-12-06).
  photo('twilight-bar', 'Twilight Bar', 'twilight-bar', 'cormorant-garamond', 0.3, {
    ambientSoundId: 'music-piano',
    notificationSoundId: 'chime',
  }),
  photo('attic-study', 'Attic Study', 'attic-study', 'nunito-sans-light', 0.3, {
    ambientSoundId: 'music-lofi',
    notificationSoundId: 'wood',
  }),
  photo('golden-hour', 'Golden Hour', 'golden-hour', 'outfit-light', 0.4, {
    ambientSoundId: 'music-chillout',
    notificationSoundId: 'zen',
  }),
  photo('starlight-camping', 'Starlight Camping', 'starlight-camping', 'inter-light', 0.25, {
    ambientSoundId: 'music-ambient',
    notificationSoundId: 'chime',
  }),
  {
    id: 'plain',
    // Display name renamed from "Plain" (owner decision 2026-12-04); ID stays 'plain'.
    name: 'Minimalist',
    thumbnailId: 'solid',
    appearance: {
      backgroundId: 'solid',
      backgroundColor: '#171717',
      clockFontId: 'inter-light',
      overlayOpacity: 0,
      foregroundColor: null,
    },
    audio: { ambientSoundId: 'none', notificationSoundId: 'wood' },
    timer: { focusMinutes: 25, shortBreakMinutes: 5, longBreakMinutes: 15, sessionsPerCycle: 4 },
  },
]);

export const PLAIN_THEME_ID = 'plain';
