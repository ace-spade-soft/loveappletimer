/** Derived appearance values: backdrop estimate, contrast, panel color, clock font stack. */
import { getBackground, PLAIN_PANEL_FALLBACK } from '../../config/backgrounds.ts';
import { getClockFont } from '../../config/fonts.ts';
import type { ThemeConfig } from '../../types/theme.ts';
import { contrastRatio, invert, mix, relativeLuminance } from '../color.ts';
import { resolveForeground } from './index.ts';

/** WCAG AA for normal text (session label, slogan, wordmark). */
export const MIN_TEXT_CONTRAST = 4.5;

/** Estimated color behind the clock: photo tone under the black overlay, or the Plain color. */
export function estimatedBackdrop(config: ThemeConfig): string {
  const { backgroundId, backgroundColor, overlayOpacity } = config.appearance;
  const background = getBackground(backgroundId);
  if (background?.kind === 'photo') return mix(background.tone, '#000000', overlayOpacity);
  return backgroundColor ?? '#171717';
}

export function foregroundContrast(config: ThemeConfig): number {
  return contrastRatio(resolveForeground(config), estimatedBackdrop(config));
}

export function isLowContrast(config: ThemeConfig): boolean {
  return foregroundContrast(config) < MIN_TEXT_CONTRAST;
}

/**
 * Settings panel color. Photo themes use the background's dark tint; Plain
 * inverts its color only when the result is dark enough for light text.
 */
export function panelColor(config: ThemeConfig): string {
  const background = getBackground(config.appearance.backgroundId);
  if (background?.kind === 'photo') return background.panelTint;
  const inverted = invert(config.appearance.backgroundColor ?? '#171717');
  return contrastRatio(inverted, '#FFFFFF') >= 7 ? inverted : PLAIN_PANEL_FALLBACK;
}

export function clockFontStack(clockFontId: string): { family: string; weight: number } {
  const font = getClockFont(clockFontId) ?? getClockFont('inter-light');
  if (!font) return { family: 'system-ui, sans-serif', weight: 300 };
  return { family: `"${font.family}", ${font.fallback}`, weight: font.weight };
}

/** CSS custom properties for a resolved theme configuration. */
export function themeCssVars(config: ThemeConfig): Record<string, string> {
  const font = clockFontStack(config.appearance.clockFontId);
  const foreground = resolveForeground(config);
  return {
    '--timer-fg': foreground,
    // Local backing used behind text and controls when contrast is low.
    '--contrast-scrim':
      relativeLuminance(foreground) > 0.4 ? 'rgb(0 0 0 / 0.5)' : 'rgb(255 255 255 / 0.65)',
    '--timer-overlay': String(config.appearance.overlayOpacity),
    '--timer-bg': config.appearance.backgroundColor ?? panelColor(config),
    '--panel-bg': panelColor(config),
    '--clock-font': font.family,
    '--clock-weight': String(font.weight),
  };
}
