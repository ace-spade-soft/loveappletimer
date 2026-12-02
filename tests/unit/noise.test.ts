import { describe, expect, it } from 'vitest';
import {
  createRandom,
  generateLoopingNoise,
  rms,
  type NoiseColor,
} from '../../src/lib/audio/noise.ts';

const LENGTH = 48_000;

describe('looping noise', () => {
  for (const color of ['white', 'pink', 'brown'] as NoiseColor[]) {
    it(`${color}: bounded, normalized and seamless at the loop point`, () => {
      const samples = generateLoopingNoise(color, LENGTH, createRandom(1));
      expect(samples).toHaveLength(LENGTH);
      expect(Math.max(...samples.map(Math.abs))).toBeLessThanOrEqual(0.98);
      expect(rms(samples)).toBeGreaterThan(0.05);
      expect(rms(samples)).toBeLessThan(0.2);
      // The jump from the last sample back to the first is no larger than a typical step.
      const steps: number[] = [];
      for (let i = 1; i < LENGTH; i += 1) steps.push(Math.abs(samples[i]! - samples[i - 1]!));
      steps.sort((a, b) => a - b);
      const p99 = steps[Math.floor(steps.length * 0.99)]!;
      expect(Math.abs(samples[0]! - samples[LENGTH - 1]!)).toBeLessThanOrEqual(p99);
    });
  }

  it('brown noise has more low-frequency energy than white noise', () => {
    const brown = generateLoopingNoise('brown', LENGTH, createRandom(2));
    const white = generateLoopingNoise('white', LENGTH, createRandom(2));
    const meanStep = (s: Float32Array) => {
      let sum = 0;
      for (let i = 1; i < s.length; i += 1) sum += Math.abs(s[i]! - s[i - 1]!);
      return sum / (s.length - 1) / rms(s);
    };
    expect(meanStep(brown)).toBeLessThan(meanStep(white) / 5);
  });

  it('is deterministic for a seed', () => {
    const a = generateLoopingNoise('pink', 1000, createRandom(7));
    const b = generateLoopingNoise('pink', 1000, createRandom(7));
    expect(Array.from(a)).toEqual(Array.from(b));
  });
});
