/**
 * Colored noise generation for bounded, reusable loop buffers (docs/AUDIO.md).
 * Pure functions: no Web Audio dependency, so they are unit-testable.
 */

export type NoiseColor = 'white' | 'pink' | 'brown';

/**
 * Target RMS per color, near the −28 dBFS used for recordings. Brown noise is
 * set higher because its low-frequency energy sounds quieter at equal RMS.
 */
const TARGET_RMS: Record<NoiseColor, number> = { white: 0.033, pink: 0.038, brown: 0.055 };

/** Small deterministic PRNG (mulberry32) so buffers are reproducible in tests. */
export function createRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function raw(color: NoiseColor, length: number, random: () => number): Float32Array {
  const out = new Float32Array(length);
  if (color === 'white') {
    for (let i = 0; i < length; i += 1) out[i] = random() * 2 - 1;
    return out;
  }
  if (color === 'pink') {
    // Paul Kellet's refined pink filter.
    let b0 = 0,
      b1 = 0,
      b2 = 0,
      b3 = 0,
      b4 = 0,
      b5 = 0,
      b6 = 0;
    for (let i = 0; i < length; i += 1) {
      const white = random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      out[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
      b6 = white * 0.115926;
    }
    return out;
  }
  // Brown: leaky integration of white noise, DC-safe.
  let last = 0;
  for (let i = 0; i < length; i += 1) {
    last = (last + 0.02 * (random() * 2 - 1)) / 1.02;
    out[i] = last;
  }
  return out;
}

export function rms(samples: Float32Array): number {
  let sum = 0;
  for (const s of samples) sum += s * s;
  return Math.sqrt(sum / samples.length);
}

/**
 * Generates `length` samples of noise that loop seamlessly: the tail is
 * crossfaded into the head with an equal-power fade, so there is no click at
 * the loop boundary. Output is normalized to the color's target RMS and never clips.
 */
export function generateLoopingNoise(
  color: NoiseColor,
  length: number,
  random: () => number,
  fadeLength = Math.min(4096, Math.floor(length / 8)),
): Float32Array {
  const source = raw(color, length + fadeLength, random);
  // Remove DC offset so the seam and the mix are centered.
  let mean = 0;
  for (const s of source) mean += s;
  mean /= source.length;

  const out = new Float32Array(length);
  for (let i = 0; i < length; i += 1) out[i] = (source[i] ?? 0) - mean;
  for (let i = 0; i < fadeLength; i += 1) {
    const t = i / fadeLength;
    const fadeIn = Math.sin((t * Math.PI) / 2);
    const fadeOut = Math.cos((t * Math.PI) / 2);
    out[i] = ((source[i] ?? 0) - mean) * fadeIn + ((source[length + i] ?? 0) - mean) * fadeOut;
  }

  const gain = TARGET_RMS[color] / (rms(out) || 1);
  let peak = 0;
  for (let i = 0; i < length; i += 1) {
    out[i] = (out[i] ?? 0) * gain;
    peak = Math.max(peak, Math.abs(out[i] ?? 0));
  }
  if (peak > 0.98) {
    const limit = 0.98 / peak;
    for (let i = 0; i < length; i += 1) out[i] = (out[i] ?? 0) * limit;
  }
  return out;
}
