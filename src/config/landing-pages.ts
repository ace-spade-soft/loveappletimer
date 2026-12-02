import type { TimerLandingPage } from '../types/landing-page.ts';

/**
 * Theme landing page registry (docs/TDD.md §4, docs/SEO.md §4).
 *
 * Empty until routes pass the SEO publication gates and real sound assets exist:
 * sound-specific pages must not be published with placeholder audio.
 */
export const LANDING_PAGES: readonly TimerLandingPage[] = [];

/** Top-level routes owned by dedicated page files; landing slugs must not collide. */
export const RESERVED_SLUGS: readonly string[] = [
  '',
  'index',
  'pomodoro-technique',
  'love-apple',
  'privacy',
  'terms',
  '404',
];

export function getPublishedLandingPages(): TimerLandingPage[] {
  return LANDING_PAGES.filter((page) => page.published);
}
