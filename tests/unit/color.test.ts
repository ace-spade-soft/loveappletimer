import { describe, expect, it } from 'vitest';
import { contrastRatio, highestContrast } from '../../src/lib/color.ts';

describe('color', () => {
  it('computes WCAG contrast ratios', () => {
    expect(contrastRatio('#FFFFFF', '#000000')).toBeCloseTo(21, 5);
    expect(contrastRatio('#777777', '#777777')).toBeCloseTo(1, 5);
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
  });

  it('picks the most legible candidate', () => {
    expect(highestContrast('#FFFFFF', ['#EEEEEE', '#111111'])).toBe('#111111');
  });
});
