/**
 * Generated stylesheet with each theme's default CSS variables and the
 * portrait focal points, so server-rendered HTML paints the route's theme
 * without inline styles (CSP). Client code overrides these for customizations.
 */
import type { APIRoute } from 'astro';
import { BACKGROUNDS } from '../config/backgrounds.ts';
import { THEMES } from '../config/themes.ts';
import { themeCssVars } from '../lib/themes/appearance.ts';
import { baseConfig } from '../lib/themes/index.ts';
import { getBackgroundSources } from '../lib/backgrounds/images.ts';

export const GET: APIRoute = async () => {
  const sources = await getBackgroundSources();
  const hasPortrait = new Set(sources.filter((s) => s.portrait).map((s) => s.id));
  const themeRules = THEMES.map((theme) => {
    const vars = Object.entries(themeCssVars(baseConfig(theme)))
      .map(([name, value]) => `${name}:${value}`)
      .join(';');
    // The boot selector lets the restored theme's colors apply before hydration.
    return `[data-theme="${theme.id}"],html[data-boot-theme="${theme.id}"] [data-timer-app]{${vars}}`;
  });
  // Hide the server-rendered background when a different one is being restored.
  const photos = BACKGROUNDS.filter((bg) => bg.kind === 'photo');
  const bootRules = photos.map(
    (bg) =>
      `html[data-boot-background]:not([data-boot-background="${bg.id}"]) .bg-layer.is-ssr[data-background-id="${bg.id}"]{visibility:hidden}`,
  );
  // Fallback crop for backgrounds that have no dedicated portrait art yet.
  const focalRules = photos
    .filter((bg) => !hasPortrait.has(bg.id))
    .map((bg) => `[data-background-id="${bg.id}"] img{object-position:${bg.focalX}% 50%}`);
  return new Response([...themeRules, ...bootRules, ...focalRules].join('\n'), {
    headers: { 'Content-Type': 'text/css; charset=utf-8' },
  });
};
