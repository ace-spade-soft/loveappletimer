import { describe, expect, it } from 'vitest';
import { SLOGAN_IDS, SLOGANS } from '../../src/config/slogans.ts';
import { defaultGlobalPreferences } from '../../src/config/defaults.ts';
import { initialSlogan, pickNextSlogan, visibleSloganId } from '../../src/lib/slogans.ts';

describe('slogans', () => {
  it('has the six exact slogans', () => {
    expect(SLOGANS.map((s) => s.text)).toEqual([
      'Fall in love with focus.',
      'Make time for what matters.',
      'Focus with a little love.',
      'Love your time.',
      'Little tomato. A lot of focus.',
      'Do what you love. Focus on what matters.',
    ]);
  });

  it('never repeats consecutively when another slogan is enabled', () => {
    let current: string | null = 'fall-in-love';
    for (let i = 0; i < 200; i += 1) {
      const next = pickNextSlogan(SLOGAN_IDS, current);
      expect(next).not.toBe(current);
      current = next;
    }
  });

  it('repeats only when a single slogan is enabled, and returns null when none are', () => {
    expect(pickNextSlogan(['love-your-time'], 'love-your-time')).toBe('love-your-time');
    expect(pickNextSlogan([], 'love-your-time')).toBeNull();
  });

  it('only picks enabled slogans', () => {
    const enabled = ['make-time', 'little-tomato'];
    for (let i = 0; i < 50; i += 1) {
      expect(enabled).toContain(pickNextSlogan(enabled, null));
    }
  });

  it('shows Fall in love with focus first by default', () => {
    expect(initialSlogan(SLOGAN_IDS)).toBe('fall-in-love');
  });

  it('hides slogans when globally disabled or the slogan was disabled', () => {
    const global = defaultGlobalPreferences();
    expect(visibleSloganId(global, 'make-time')).toBe('make-time');
    expect(visibleSloganId({ ...global, slogansEnabled: false }, 'make-time')).toBeNull();
    expect(
      visibleSloganId({ ...global, enabledSloganIds: ['love-your-time'] }, 'make-time'),
    ).toBeNull();
  });
});
