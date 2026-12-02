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
  },
  {
    id: 'rain-window',
    kind: 'photo',
    name: 'Rainy window',
    foreground: '#F1F5F2',
    panelTint: '#182521',
  },
  {
    id: 'ocean-coast',
    kind: 'photo',
    name: 'Coast at dawn',
    foreground: '#F5F1E8',
    panelTint: '#182630',
  },
  {
    id: 'cafe-piazza',
    kind: 'photo',
    name: 'Italian cafe',
    foreground: '#F5EBDD',
    panelTint: '#2B211B',
  },
  {
    id: 'office-city',
    kind: 'photo',
    name: 'City office',
    foreground: '#F4F5F6',
    panelTint: '#20262C',
  },
  {
    id: 'forest-stream',
    kind: 'photo',
    name: 'Forest stream',
    foreground: '#E8EDDF',
    panelTint: '#1B2920',
  },
  { id: 'solid', kind: 'solid', name: 'Solid color' },
] as const satisfies readonly Background[];

export type BackgroundId = (typeof BACKGROUNDS)[number]['id'];

export const PLAIN_COLOR_PRESETS = [
  '#171717',
  '#FFF4EB',
  '#172436',
  '#B8C5B1',
  '#18382C',
  '#E75246',
] as const;

export const FOREGROUND_PRESETS = [
  '#FFFFFF',
  '#FFF4EB',
  '#242424',
  '#51392B',
  '#18382C',
  '#172436',
  '#E75246',
  '#64748B',
] as const;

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
