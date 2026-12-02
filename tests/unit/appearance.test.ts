import { describe, expect, it } from 'vitest';
import { THEMES } from '../../src/config/themes.ts';
import { contrastRatio } from '../../src/lib/color.ts';
import {
  estimatedBackdrop,
  foregroundContrast,
  isLowContrast,
  MIN_TEXT_CONTRAST,
  panelColor,
  themeCssVars,
} from '../../src/lib/themes/appearance.ts';
import { baseConfig, resolveTheme } from '../../src/lib/themes/index.ts';

describe('appearance', () => {
  it('every default theme meets AA text contrast at its default overlay', () => {
    for (const theme of THEMES) {
      expect(foregroundContrast(baseConfig(theme)), theme.id).toBeGreaterThanOrEqual(
        MIN_TEXT_CONTRAST,
      );
    }
  });

  it('darkens the photo tone by the overlay', () => {
    const light = resolveTheme('rain', { appearance: { overlayOpacity: 0 } }).config;
    const dark = resolveTheme('rain', { appearance: { overlayOpacity: 0.8 } }).config;
    expect(contrastRatio(estimatedBackdrop(dark), '#FFFFFF')).toBeGreaterThan(
      contrastRatio(estimatedBackdrop(light), '#FFFFFF'),
    );
  });

  it('flags dark text on dark photos as low contrast', () => {
    const config = resolveTheme('rain', { appearance: { foregroundColor: '#242424' } }).config;
    expect(isLowContrast(config)).toBe(true);
  });

  it('uses the photo panel tint, or a Plain inversion only when dark enough', () => {
    expect(panelColor(resolveTheme('rain').config)).toBe('#182521');
    // #171717 inverts to a light color, so the fallback is used.
    expect(panelColor(resolveTheme('plain').config)).toBe('#202020');
    // Cream inverts to a very dark navy, which is accessible.
    const cream = resolveTheme('plain', { appearance: { backgroundColor: '#FFF4EB' } }).config;
    expect(panelColor(cream)).toBe('#000B14');
  });

  it('exposes CSS variables for the clock font and colors', () => {
    const vars = themeCssVars(resolveTheme('office').config);
    expect(vars['--clock-font']).toContain('IBM Plex Mono');
    expect(vars['--timer-fg']).toBe('#F4F5F6');
    expect(vars['--timer-overlay']).toBe('0.3');
  });
});
