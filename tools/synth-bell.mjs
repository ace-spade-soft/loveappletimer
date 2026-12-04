// Synthesizes the "Bell" notification pair (original procedural synthesis, no
// samples). Keeps the shared motif of all alert families: falling major third
// when focus ends ("ding-dong"), rising when a break ends ("dong-ding").
//
//   node tools/synth-bell.mjs
//
// Writes src/assets/audio/notifications/bell-{focus,break}.mp3 (mono, 44.1 kHz,
// 128 kbps, 3 s) via ffmpeg/libmp3lame. Bell sits in its own register (G4/B4)
// between Zen (C4/E4) and Chime/Wood (C5/E5).
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SR = 44100;
const DURATION = 3;
const G4 = 392.0;
const B4 = 493.88;
/** Second strike follows the first after this many seconds. */
const GAP = 0.55;
/** Loudness target over the first 1.5 s (dBFS RMS), close to the other families. */
const TARGET_RMS_DB = -17.5;
const PEAK_LIMIT_DB = -3;

/**
 * Bell partials relative to the strike (nominal) pitch: hum, prime, tierce
 * (minor third: the "bell" colour), quint, nominal octave and upper partials.
 * Higher partials are quieter and die away faster, as in a struck bell.
 */
const PARTIALS = [
  { ratio: 0.5, amp: 0.45, decay: 0.95 }, // hum
  { ratio: 1.0, amp: 1.0, decay: 0.8 }, // strike / nominal
  { ratio: 1.19, amp: 0.42, decay: 0.7 }, // tierce
  { ratio: 1.5, amp: 0.22, decay: 0.55 }, // quint
  { ratio: 2.0, amp: 0.38, decay: 0.45 }, // octave nominal
  { ratio: 2.52, amp: 0.18, decay: 0.32 },
  { ratio: 2.67, amp: 0.14, decay: 0.28 },
  { ratio: 3.01, amp: 0.1, decay: 0.22 },
  { ratio: 4.13, amp: 0.06, decay: 0.15 },
];

/** Deterministic noise for the strike transient. */
function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function strike(out, startS, pitch, gain, seed) {
  const start = Math.round(startS * SR);
  const rand = random(seed);
  for (const [index, p] of PARTIALS.entries()) {
    const f = pitch * p.ratio;
    // Each partial is a slightly detuned pair: the slow beating gives the shimmer.
    const beat = 0.6 + index * 0.35;
    const phaseA = rand() * Math.PI * 2;
    const phaseB = rand() * Math.PI * 2;
    for (let i = start; i < out.length; i++) {
      const t = (i - start) / SR;
      const attack = Math.min(1, t / 0.002);
      const env = attack * Math.exp(-t / p.decay);
      if (t > 0.01 && env < 1e-5) break; // stop once the partial has died away
      const w = 2 * Math.PI * t;
      out[i] +=
        gain *
        p.amp *
        env *
        0.5 *
        (Math.sin(w * (f - beat / 2) + phaseA) + Math.sin(w * (f + beat / 2) + phaseB));
    }
  }
  // Short, bright strike transient (filtered noise burst).
  let low = 0;
  for (let i = 0; i < Math.round(0.03 * SR); i++) {
    const t = i / SR;
    const noise = rand() * 2 - 1;
    low += 0.35 * (noise - low); // crude one-pole low-pass
    out[start + i] += gain * 0.12 * (noise - low) * Math.exp(-t / 0.006);
  }
}

function render(first, second) {
  const out = new Float32Array(SR * DURATION);
  strike(out, 0, first, 1, 1);
  strike(out, GAP, second, 0.9, 2);
  // Gentle fade over the last 0.4 s so the tail ends at silence, never cut.
  const fade = Math.round(0.4 * SR);
  for (let i = 0; i < fade; i++) out[out.length - fade + i] *= Math.cos(((i / fade) * Math.PI) / 2);
  // Loudness match, then a peak ceiling.
  const n = Math.round(1.5 * SR);
  let sum = 0;
  for (let i = 0; i < n; i++) sum += out[i] * out[i];
  let gain = 10 ** (TARGET_RMS_DB / 20) / Math.sqrt(sum / n);
  let peak = 0;
  for (const v of out) peak = Math.max(peak, Math.abs(v));
  gain = Math.min(gain, 10 ** (PEAK_LIMIT_DB / 20) / peak);
  for (let i = 0; i < out.length; i++) out[i] *= gain;
  return out;
}

function wav(samples) {
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((v, i) =>
    data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), i * 2),
  );
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(SR, 24);
  header.writeUInt32LE(SR * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

const outDir = new URL('../src/assets/audio/notifications/', import.meta.url).pathname;
const work = mkdtempSync(join(tmpdir(), 'bell-'));
for (const [name, first, second] of [
  ['bell-focus', B4, G4], // focus ends: falling
  ['bell-break', G4, B4], // break ends: rising
]) {
  const input = join(work, `${name}.wav`);
  writeFileSync(input, wav(render(first, second)));
  execFileSync('ffmpeg', [
    '-v',
    'error',
    '-y',
    '-i',
    input,
    '-codec:a',
    'libmp3lame',
    '-b:a',
    '128k',
    '-ac',
    '1',
    '-ar',
    String(SR),
    join(outDir, `${name}.mp3`),
  ]);
  console.log(`wrote ${name}.mp3`);
}
rmSync(work, { recursive: true, force: true });
