/**
 * Curated background registry. Photo entries carry the curated automatic
 * foreground and the settings panel tint (docs/THEMES.md). Image files are
 * mapped separately when the timer UI is built (milestone 4).
 */
export interface PhotoBackground {
  id: string;
  kind: 'photo';
  name: string;
  /** Automatic foreground for this photo. */
  foreground: string;
  /** Dark tint for the settings panel (~97% opacity). */
  panelTint: string;
  /**
   * Conservative (light-biased) average color of the region behind the clock,
   * used for contrast estimates before the overlay is applied.
   */
  tone: string;
  /** Horizontal focal point (0–100%) for cropping landscape art on portrait screens (provisional). */
  focalX: number;
}

export interface SolidBackground {
  id: string;
  kind: 'solid';
  name: string;
}

export type Background = PhotoBackground | SolidBackground;

export const BACKGROUNDS = [
  {
    id: 'love-apple-kitchen',
    kind: 'photo',
    name: 'Italian kitchen',
    foreground: '#FFF4EB',
    panelTint: '#30251E',
    tone: '#A9815C',
    focalX: 15,
  },
  {
    id: 'rain-window',
    kind: 'photo',
    name: 'Rainy window',
    foreground: '#F1F5F2',
    panelTint: '#182521',
    tone: '#616158',
    focalX: 50,
  },
  {
    id: 'ocean-coast',
    kind: 'photo',
    name: 'Coast at dawn',
    foreground: '#F5F1E8',
    panelTint: '#182630',
    tone: '#9F8080',
    focalX: 50,
  },
  {
    id: 'cafe-piazza',
    kind: 'photo',
    name: 'Italian cafe',
    foreground: '#F5EBDD',
    panelTint: '#2B211B',
    tone: '#926D4D',
    focalX: 50,
  },
  {
    id: 'office-city',
    kind: 'photo',
    name: 'City office',
    foreground: '#F4F5F6',
    panelTint: '#20262C',
    tone: '#807F81',
    focalX: 25,
  },
  {
    id: 'forest-stream',
    kind: 'photo',
    name: 'Forest stream',
    foreground: '#E8EDDF',
    panelTint: '#1B2920',
    tone: '#716F3D',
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
  { value: '#E75246', name: 'Tomato red' },
];

export const FOREGROUND_PRESETS: readonly ColorPreset[] = [
  { value: '#FFFFFF', name: 'White' },
  { value: '#FFF4EB', name: 'Cream' },
  { value: '#242424', name: 'Charcoal' },
  { value: '#51392B', name: 'Espresso' },
  { value: '#18382C', name: 'Forest green' },
  { value: '#172436', name: 'Navy' },
  { value: '#E75246', name: 'Tomato red' },
  { value: '#64748B', name: 'Slate' },
];

/** Automatic foreground candidates for solid backgrounds; highest contrast wins. */
export const AUTO_FOREGROUND = { light: '#FFF4EB', dark: '#242424' } as const;

/** Plain panel fallback when inversion would not be dark and accessible. */
export const PLAIN_PANEL_FALLBACK = '#202020';

export function getBackground(id: string): Background | undefined {
  return (BACKGROUNDS as readonly Background[]).find((bg) => bg.id === id);
}

export function isPhotoBackgroundId(id: string): boolean {
  return getBackground(id)?.kind === 'photo';
}
