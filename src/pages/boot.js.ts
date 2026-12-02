/**
 * Tiny render-blocking script for timer pages. Before first paint it reads the
 * saved state and marks <html> with the theme and background that will be
 * restored, so CSS can hide the server-rendered default background and the
 * countdown until the timer script takes over (no flash of the wrong theme).
 * Generated from the registries; never throws.
 */
import type { APIRoute } from 'astro';
import { BACKGROUNDS } from '../config/backgrounds.ts';
import { DEFAULT_THEME_ID } from '../config/defaults.ts';
import { THEMES } from '../config/themes.ts';
import { STORAGE_KEY } from '../lib/storage/schema.ts';
import { LEGACY_THEME_IDS } from '../lib/themes/index.ts';

export const GET: APIRoute = () => {
  const themeBackgrounds = Object.fromEntries(
    THEMES.map((theme) => [theme.id, theme.appearance.backgroundId]),
  );
  const photos = BACKGROUNDS.filter((bg) => bg.kind === 'photo').map((bg) => bg.id);
  const data = JSON.stringify({
    key: STORAGE_KEY,
    fallback: DEFAULT_THEME_ID,
    themes: themeBackgrounds,
    legacy: LEGACY_THEME_IDS,
    photos,
  });
  const source = `(function(){try{
var c=${data},d=document.documentElement,s=JSON.parse(localStorage.getItem(c.key)||'null');
if(!s||typeof s!=='object')return;
var t=s.theme||{},id=d.getAttribute('data-route-theme')||t.activeThemeId;
id=c.legacy[id]||id;if(!c.themes[id])id=c.fallback;
var o=t.overrides&&t.overrides[id],a=o&&o.appearance,bg=c.themes[id];
if(a&&c.photos.indexOf(a.backgroundId)>=0&&bg!=='solid')bg=a.backgroundId;
d.setAttribute('data-boot-theme',id);d.setAttribute('data-boot-background',bg);
d.setAttribute('data-restoring','');
setTimeout(function(){d.removeAttribute('data-restoring')},3000);
}catch(e){}})();`;
  return new Response(source, {
    headers: { 'Content-Type': 'text/javascript; charset=utf-8' },
  });
};
