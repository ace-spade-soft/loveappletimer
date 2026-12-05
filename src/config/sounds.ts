import type { AmbientSoundId, NotificationSoundId } from '../types/theme.ts';

/**
 * Sound registries (docs/AUDIO.md). Environmental recordings are pending
 * licensed sources; until then they use dev-only placeholders (milestone 5)
 * and must never ship as production audio.
 */
export interface AmbientSound {
  id: AmbientSoundId;
  name: string;
  kind: 'none' | 'recording' | 'generated' | 'music';
}

export const AMBIENT_SOUNDS = [
  { id: 'none', name: 'None', kind: 'none' },
  // Added for the Love Apple theme (owner decision 2026-12-03).
  { id: 'kitchen', name: 'Kitchen', kind: 'recording' },
  { id: 'rain', name: 'Rain', kind: 'recording' },
  { id: 'ocean', name: 'Ocean', kind: 'recording' },
  { id: 'cafe', name: 'Cafe', kind: 'recording' },
  { id: 'office', name: 'Office', kind: 'recording' },
  { id: 'woodland', name: 'Woodland', kind: 'recording' },
  // Added for the Library theme (owner decision 2026-12-04).
  { id: 'library', name: 'Library', kind: 'recording' },
  { id: 'brown-noise', name: 'Brown noise', kind: 'generated' },
  { id: 'pink-noise', name: 'Pink noise', kind: 'generated' },
  { id: 'white-noise', name: 'White noise', kind: 'generated' },
  // Streamed from Jamendo (owner decision 2026-12-04); see src/config/music.ts.
  { id: 'music-ambient', name: 'Ambient music', kind: 'music' },
  { id: 'music-piano', name: 'Piano music', kind: 'music' },
  { id: 'music-chillout', name: 'Chillout music', kind: 'music' },
  { id: 'music-lofi', name: 'Lo-fi music', kind: 'music' },
] as const satisfies readonly AmbientSound[];

export interface NotificationSound {
  id: NotificationSoundId;
  name: string;
}

/** Each family (except None) is a pair: descending = focus complete, ascending = break complete. */
export const NOTIFICATION_SOUNDS = [
  { id: 'none', name: 'None' },
  { id: 'chime', name: 'Chime' },
  { id: 'zen', name: 'Zen' },
  { id: 'wood', name: 'Wood' },
  { id: 'bell', name: 'Bell' },
] as const satisfies readonly NotificationSound[];

export function isAmbientSoundId(value: unknown): value is AmbientSoundId {
  return AMBIENT_SOUNDS.some((sound) => sound.id === value);
}

export function isNotificationSoundId(value: unknown): value is NotificationSoundId {
  return NOTIFICATION_SOUNDS.some((sound) => sound.id === value);
}
