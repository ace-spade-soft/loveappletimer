import type { TimerLandingPage } from '../types/landing-page.ts';

/**
 * Theme landing page registry (docs/TDD.md §4, docs/SEO.md §4).
 *
 * Nothing is published yet: routes go live only after the SEO validation gates
 * (docs/KEYWORDS.md §5) and, for sound pages, once real licensed audio exists.
 * Unpublished entries are rendered in `astro dev` only, for review.
 */
export const LANDING_PAGES: readonly TimerLandingPage[] = [
  {
    slug: 'pomodoro-timer-with-rain',
    themeId: 'rain',
    seo: {
      title: 'Pomodoro Timer with Rain Sounds | LoveAppleTimer',
      description:
        'Focus with a free online Pomodoro timer, gentle rain sounds and a calming rainy-window background. Customize your focus and break sessions.',
      heading: 'Pomodoro Timer with Rain Sounds',
      socialImage: '/social/pomodoro-timer-with-rain.jpg',
      socialImageAlt:
        'A cozy reading nook with a candle and coffee mug by a rain-streaked window overlooking misty evergreen hills.',
    },
    contentId: 'pomodoro-timer-with-rain',
    relatedSlugs: [],
    // Gate: real rain recording (licensed) + keyword/SERP validation.
    published: false,
  },
];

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

/** Routes to build: published pages, plus unpublished drafts in development for review. */
export function getBuildableLandingPages(includeDrafts: boolean): TimerLandingPage[] {
  return LANDING_PAGES.filter((page) => page.published || includeDrafts);
}
