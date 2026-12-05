/**
 * Music playlists streamed from Jamendo (owner decision 2026-12-04, docs/AUDIO.md).
 * The owner curates track IDs in music-selection.json; tools/jamendo-refresh.mjs
 * turns them into public/music/<playlist>.json (title, artist, stream URL,
 * Jamendo page, license), which the player fetches when music is chosen.
 */
import type { AmbientSoundId } from '../types/theme.ts';

const PLAYLISTS: Partial<Record<AmbientSoundId, string>> = {
  'music-ambient': 'ambient',
  'music-piano': 'piano',
  'music-chillout': 'chillout',
  'music-lofi': 'lofi',
};

/** The playlist an ambient choice plays, or null for non-music sounds. */
export function musicPlaylistFor(id: AmbientSoundId): string | null {
  return PLAYLISTS[id] ?? null;
}

export function musicPlaylistUrl(playlist: string): string {
  return `/music/${playlist}.json`;
}

/** One track as written by tools/jamendo-refresh.mjs. */
export interface MusicTrack {
  id: number;
  /** May contain HTML entities (e.g. F&Uuml;R); decode before display. */
  name: string;
  artist: string;
  audio: string;
  shareUrl: string;
  license: string;
  durationS: number;
  /** Measured RMS level (dBFS) of the track's first minute; null if unmeasured. */
  rmsDb: number | null;
}

/** Unicode Creative Commons symbols (Unicode 13), shown in the 'CC Symbols' font. */
const CC_SYMBOLS: Record<string, string> = {
  cc: '\u{1F16D}',
  by: '\u{1F16F}',
  nc: '\u{1F10F}',
  nd: '\u229C',
  sa: '\u{1F10E}',
};

/**
 * License symbols for a Creative Commons URL, e.g. by-nc-nd → CC, BY, NC, ND.
 * Empty when the URL is not a recognized Creative Commons license.
 */
export function licenseSymbols(url: string): string {
  const elements = /licenses\/([a-z-]+)\//i.exec(url)?.[1]?.toLowerCase().split('-') ?? [];
  if (elements.length === 0 || !elements.every((e) => e in CC_SYMBOLS)) return '';
  return [CC_SYMBOLS['cc'], ...elements.map((e) => CC_SYMBOLS[e])].join('');
}

/** Short license label from a Creative Commons URL, e.g. "CC BY-NC-ND 3.0". */
export function licenseLabel(url: string): string {
  const match = /licenses\/([a-z-]+)\/([\d.]+)/i.exec(url);
  return match ? `CC ${match[1]?.toUpperCase()} ${match[2]}` : 'License';
}
