/**
 * Curated background registry. Photo entries carry the curated automatic
 * foreground and the settings panel tint (docs/THEMES.md). Image files are
 * mapped separately when the timer UI is built (milestone 4).
 */
export interface PhotoBackground {
  id: string;
  kind: 'photo';
  name: string;
  /** Picker group (owner decision 2026-12-06): photographs or illustrations. */
  style: 'photo' | 'illustrated';
  /** Automatic foreground for this photo. */
  foreground: string;
  /** Dark tint for the settings panel (~97% opacity). */
  panelTint: string;
  /**
   * Conservative (light-biased) average color of the region behind the clock,
   * used for contrast estimates before the overlay is applied. Measured from
   * the landscape and portrait images; the lighter of the two is used.
   */
  tone: string;
  /** Fallback horizontal focal point (0–100%), used only when no portrait image exists. */
  focalX: number;
}

export interface SolidBackground {
  id: string;
  kind: 'solid';
  name: string;
}

export type Background = PhotoBackground | SolidBackground;

// Photo tones re-measured 2026-12-06 from the high-resolution WebP masters
// (new portraits are reframed; the lighter of landscape and portrait counts).
export const BACKGROUNDS = [
  {
    id: 'love-apple-kitchen',
    kind: 'photo',
    style: 'photo',
    name: 'Italian kitchen',
    foreground: '#FFF4EB',
    panelTint: '#30251E',
    tone: '#DDB9A8',
    focalX: 15,
  },
  {
    id: 'rain-window',
    kind: 'photo',
    style: 'photo',
    name: 'Rainy window',
    foreground: '#F1F5F2',
    panelTint: '#182521',
    tone: '#707269',
    focalX: 50,
  },
  {
    id: 'ocean-coast',
    kind: 'photo',
    style: 'photo',
    name: 'Coast at dawn',
    foreground: '#F5F1E8',
    panelTint: '#182630',
    tone: '#B9C4C5',
    focalX: 50,
  },
  {
    id: 'cafe-piazza',
    kind: 'photo',
    style: 'photo',
    name: 'Italian cafe',
    foreground: '#F5EBDD',
    panelTint: '#2B211B',
    tone: '#B4997E',
    focalX: 50,
  },
  {
    id: 'office-city',
    kind: 'photo',
    style: 'photo',
    name: 'City office',
    foreground: '#F4F5F6',
    panelTint: '#20262C',
    tone: '#807972',
    focalX: 25,
  },
  {
    id: 'forest-stream',
    kind: 'photo',
    style: 'photo',
    name: 'Forest stream',
    foreground: '#E8EDDF',
    panelTint: '#1B2920',
    tone: '#606E60',
    focalX: 50,
  },
  {
    // Tone measured 2026-12-04 with the same light-biased method as the others.
    id: 'library-hall',
    kind: 'photo',
    style: 'photo',
    name: 'Library reading room',
    foreground: '#F7EEE2',
    panelTint: '#2A221D',
    tone: '#7D634C',
    focalX: 50,
  },
  // Illustrated set (owner, 2026-12-06): tones measured like the photos.
  {
    id: 'twilight-bar',
    kind: 'photo',
    style: 'illustrated',
    name: 'Twilight bar',
    foreground: '#FFF1E6',
    panelTint: '#2A1C26',
    tone: '#8F4E55',
    focalX: 50,
  },
  {
    id: 'attic-study',
    kind: 'photo',
    style: 'illustrated',
    name: 'Attic study',
    foreground: '#FFF0DC',
    panelTint: '#2B1F19',
    tone: '#7B4E46',
    focalX: 50,
  },
  {
    id: 'golden-hour',
    kind: 'photo',
    style: 'illustrated',
    name: 'Golden hour terrace',
    foreground: '#FFF6EA',
    panelTint: '#33221C',
    tone: '#FB8B60',
    focalX: 50,
  },
  {
    id: 'starlight-camping',
    kind: 'photo',
    style: 'illustrated',
    name: 'Starlight camping',
    foreground: '#F1EEFF',
    panelTint: '#1C1A2B',
    tone: '#715D7E',
    focalX: 50,
  },
  { id: 'solid', kind: 'solid', name: 'Solid color' },
] as const satisfies readonly Background[];

export type BackgroundId = (typeof BACKGROUNDS)[number]['id'];

export interface ColorPreset {
  value: string;
  name: string;
}

export const PLAIN_COLOR_PRESETS: readonly ColorPreset[] = [
  { value: '#171717', name: 'Near black' },
  { value: '#FFF4EB', name: 'Cream' },
  { value: '#172436', name: 'Navy' },
  { value: '#B8C5B1', name: 'Sage' },
  { value: '#18382C', name: 'Forest green' },
  // Replaced tomato red (owner decision 2026-12-05): the apple's mid-green, on
  // which the automatic charcoal text reaches 8.6:1, so no contrast backing is needed.
  { value: '#91D400', name: 'Apple green' },
];

export const FOREGROUND_PRESETS: readonly ColorPreset[] = [
  { value: '#FFFFFF', name: 'White' },
  { value: '#FFF4EB', name: 'Cream' },
  { value: '#242424', name: 'Charcoal' },
  { value: '#51392B', name: 'Espresso' },
  { value: '#18382C', name: 'Forest green' },
  { value: '#172436', name: 'Navy' },
  { value: '#91D400', name: 'Apple green' },
  { value: '#64748B', name: 'Slate' },
];

/** Automatic foreground candidates for solid backgrounds; highest contrast wins. */
export const AUTO_FOREGROUND = { light: '#FFF4EB', dark: '#242424' } as const;

/** Plain panel fallback when inversion would not be dark and accessible. */
export const PLAIN_PANEL_FALLBACK = '#202020';

export function getBackground(id: string): Background | undefined {
  return (BACKGROUNDS as readonly Background[]).find((bg) => bg.id === id);
}

/** Theme-card group of a background: photo, illustrated, or a solid color. */
export function backgroundStyle(id: string): 'photo' | 'illustrated' | 'solid' {
  const background = getBackground(id);
  return background?.kind === 'photo' ? background.style : 'solid';
}

export function isPhotoBackgroundId(id: string): boolean {
  return getBackground(id)?.kind === 'photo';
}
