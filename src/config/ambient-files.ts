/**
 * Licensed ambient recordings (docs/AUDIO.md), fingerprinted by the bundler.
 * `gainDb` brings each file to a common loudness (−28 dBFS RMS), measured with
 * `node tools/analyze-ambient.mjs`. Re-measure whenever a file is replaced.
 * Sounds without a file fall back to development placeholders (dev builds only).
 */
import type { AmbientSoundId } from '../types/theme.ts';

// Only known sound IDs: other files in the folder are not bundled.
const files = import.meta.glob<string>(
  '../assets/audio/ambient/{kitchen,rain,ocean,cafe,office,woodland,library}.mp3',
  {
    eager: true,
    query: '?url',
    import: 'default',
  },
);

/** Measured 2026-12-03 (target lowered to −28 dBFS after listening); see tools/analyze-ambient.mjs. */
const GAIN_DB: Partial<Record<AmbientSoundId, number>> = {
  // Re-measured 2026-12-07 after the owner cut the clangs at 2:58 and 3:17.
  // Kept after the remaining clangs were softened ~8 dB (compression): the
  // tool's RMS figure (+16.8) is skewed by the clangs, and the everyday level
  // in the file is unchanged, so the same trim keeps it sounding as before.
  kitchen: 13.7,
  rain: 5.1,
  ocean: -7.3, // re-measured 2026-12-07 after re-encoding to 128 kbps
  // Re-measured 2026-12-07 after re-encoding to 96 kbps mono.
  cafe: 14.0,
  office: 15.3,
  woodland: 15.3,
  // Measured 2026-12-04 (+15.5 dB to the common level), then lowered 6 dB at the
  // owner's request: a library should sound quieter than an office.
  library: 9.5,
};

/** Loop points that skip quiet intros/outros (seconds). */
const LOOP_POINTS: Partial<Record<AmbientSoundId, { loopStartS: number; loopEndTrimS: number }>> = {
  // ~6 s quiet intro and a ~5 s quiet stretch before the last second.
  kitchen: { loopStartS: 6.5, loopEndTrimS: 6.5 },
};

export interface AmbientFile {
  url: string;
  gainDb: number;
  loopStartS?: number;
  loopEndTrimS?: number;
}

export const AMBIENT_FILES: Partial<Record<AmbientSoundId, AmbientFile>> = Object.fromEntries(
  (Object.keys(GAIN_DB) as AmbientSoundId[]).flatMap((id) => {
    const url = files[`../assets/audio/ambient/${id}.mp3`];
    return url ? [[id, { url, gainDb: GAIN_DB[id] ?? 0, ...LOOP_POINTS[id] }]] : [];
  }),
);
