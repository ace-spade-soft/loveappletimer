/**
 * Notification files, fingerprinted by the bundler. Each family is a pair:
 * `*-focus.mp3` plays when focus completes (descending), `*-break.mp3` when a
 * break completes (ascending). PROVISIONAL: original procedural prototypes,
 * mastering and rights review pending (docs/ASSET-LICENSES.md).
 */
import type { AlertUrls } from '../lib/audio/engine.ts';

const files = import.meta.glob<string>('../assets/audio/notifications/*.mp3', {
  eager: true,
  query: '?url',
  import: 'default',
});

function url(name: string): string {
  const found = files[`../assets/audio/notifications/${name}.mp3`];
  if (!found) throw new Error(`Missing notification file ${name}.mp3`);
  return found;
}

export const ALERT_URLS: AlertUrls = Object.fromEntries(
  (['chime', 'zen', 'wood', 'bell'] as const).map((family) => [
    family,
    { 'focus-complete': url(`${family}-focus`), 'break-complete': url(`${family}-break`) },
  ]),
);
