import { DEFAULT_THEME_ID } from './defaults.ts';
import type { TimerLandingPage } from '../types/landing-page.ts';

/**
 * Theme landing page registry (docs/TDD.md §4, docs/SEO.md §4).
 *
 * One route per theme except Love Apple (the homepage), all published (owner
 * decision 2026-12-04: no per-page draft gating before launch; rights and copy
 * review are pre-launch checklist items). The `published` flag remains for
 * future pages: unpublished entries render in `astro dev` only.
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
    relatedSlugs: [
      'pomodoro-timer-with-ocean-sounds',
      'pomodoro-timer-with-cafe-sounds',
      'deep-work-timer',
      'pomodoro-timer-with-forest-sounds',
      'minimalist-pomodoro-timer',
      'study-timer',
    ],
    published: true,
  },
  {
    slug: 'pomodoro-timer-with-ocean-sounds',
    themeId: 'ocean',
    seo: {
      title: 'Pomodoro Timer with Ocean Sounds | LoveAppleTimer',
      description:
        'A free online Pomodoro timer with the sound of gentle waves and a view over a rugged, tree-lined coast. Set your own focus and break lengths.',
      heading: 'Pomodoro Timer with Ocean Sounds',
      socialImage: '/social/pomodoro-timer-with-ocean-sounds.jpg',
      socialImageAlt:
        'A sandy cove with sea stacks and rolling surf, framed by mossy cliffs and evergreen trees.',
    },
    contentId: 'pomodoro-timer-with-ocean-sounds',
    relatedSlugs: [
      'pomodoro-timer-with-rain',
      'pomodoro-timer-with-cafe-sounds',
      'deep-work-timer',
      'pomodoro-timer-with-forest-sounds',
      'minimalist-pomodoro-timer',
      'study-timer',
    ],
    published: true,
  },
  {
    slug: 'pomodoro-timer-with-cafe-sounds',
    themeId: 'cafe',
    seo: {
      title: 'Pomodoro Timer with Cafe Sounds | LoveAppleTimer',
      description:
        'Work to the soft murmur of an Italian cafe with a free online Pomodoro timer, a cappuccino by the window and a sunny piazza outside.',
      heading: 'Pomodoro Timer with Cafe Sounds',
      socialImage: '/social/pomodoro-timer-with-cafe-sounds.jpg',
      socialImageAlt:
        'A cappuccino and croissant on a cafe table by an open window looking onto a sunny Italian piazza with a fountain.',
    },
    contentId: 'pomodoro-timer-with-cafe-sounds',
    relatedSlugs: [
      'pomodoro-timer-with-rain',
      'pomodoro-timer-with-ocean-sounds',
      'deep-work-timer',
      'pomodoro-timer-with-forest-sounds',
      'minimalist-pomodoro-timer',
      'study-timer',
    ],
    published: true,
  },
  {
    slug: 'deep-work-timer',
    themeId: 'office',
    seo: {
      title: 'Deep Work Timer | LoveAppleTimer',
      description:
        'A free online timer for deep work: 50-minute focus sessions with 10-minute breaks, quiet office ambience and a calm city view. Adjust every interval.',
      heading: 'Deep Work Timer',
      socialImage: '/social/deep-work-timer.jpg',
      socialImageAlt:
        'A quiet private office with a wooden desk, closed laptop and coffee mug in front of floor-to-ceiling windows overlooking city towers.',
    },
    contentId: 'deep-work-timer',
    relatedSlugs: [
      'pomodoro-timer-with-rain',
      'pomodoro-timer-with-ocean-sounds',
      'pomodoro-timer-with-cafe-sounds',
      'pomodoro-timer-with-forest-sounds',
      'minimalist-pomodoro-timer',
      'study-timer',
    ],
    published: true,
  },
  {
    slug: 'pomodoro-timer-with-forest-sounds',
    themeId: 'forest',
    seo: {
      title: 'Pomodoro Timer with Forest Sounds | LoveAppleTimer',
      description:
        'Focus in a misty evergreen forest with a free online Pomodoro timer and the sound of a gentle stream and distant birds. Customize your sessions.',
      heading: 'Pomodoro Timer with Forest Sounds',
      socialImage: '/social/pomodoro-timer-with-forest-sounds.jpg',
      socialImageAlt: 'Sunlight streaming through a misty evergreen forest onto a mossy stream.',
    },
    contentId: 'pomodoro-timer-with-forest-sounds',
    relatedSlugs: [
      'pomodoro-timer-with-rain',
      'pomodoro-timer-with-ocean-sounds',
      'pomodoro-timer-with-cafe-sounds',
      'deep-work-timer',
      'minimalist-pomodoro-timer',
      'study-timer',
    ],
    published: true,
  },
  {
    // Library theme for students (owner decision 2026-12-04; SEO.md planned Cafe or Forest).
    slug: 'study-timer',
    themeId: 'library',
    seo: {
      title: 'Study Timer with Library Sounds | LoveAppleTimer',
      description:
        'A free online study timer with Pomodoro sessions, quiet library ambience and a grand reading room view. Adjust focus and break lengths to fit your studying.',
      heading: 'Study Timer with Library Sounds',
      socialImage: '/social/study-timer.jpg',
      socialImageAlt:
        'A study desk with notebooks, books and a coffee in a grand library reading room with stained-glass windows and long rows of bookshelves.',
    },
    contentId: 'study-timer',
    relatedSlugs: [
      'pomodoro-timer-with-rain',
      'pomodoro-timer-with-ocean-sounds',
      'pomodoro-timer-with-cafe-sounds',
      'deep-work-timer',
      'pomodoro-timer-with-forest-sounds',
      'minimalist-pomodoro-timer',
    ],
    published: true,
  },
  {
    slug: 'minimalist-pomodoro-timer',
    themeId: 'plain',
    seo: {
      title: 'Minimalist Pomodoro Timer | LoveAppleTimer',
      description:
        'A simple, distraction-free online Pomodoro timer: a solid color, a clear clock and nothing else. Pick your color, font and session lengths.',
      heading: 'Minimalist Pomodoro Timer',
      socialImage: '/social/minimalist-pomodoro-timer.jpg',
      socialImageAlt: 'A large 25:00 countdown in light text on a plain near-black background.',
    },
    contentId: 'minimalist-pomodoro-timer',
    relatedSlugs: [
      'pomodoro-timer-with-rain',
      'pomodoro-timer-with-ocean-sounds',
      'pomodoro-timer-with-cafe-sounds',
      'deep-work-timer',
      'pomodoro-timer-with-forest-sounds',
      'study-timer',
    ],
    published: true,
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

/**
 * Where selecting a theme should take the browser: Love Apple → home, each
 * theme with a buildable landing page → that page. Themes without a page are
 * absent (the URL stays as it is).
 */
export function themeRoutes(includeDrafts: boolean): Record<string, string> {
  const routes: Record<string, string> = { [DEFAULT_THEME_ID]: '/' };
  for (const page of getBuildableLandingPages(includeDrafts)) {
    routes[page.themeId] ??= `/${page.slug}`;
  }
  return routes;
}

/** Routes to build: published pages, plus unpublished drafts in development for review. */
export function getBuildableLandingPages(includeDrafts: boolean): TimerLandingPage[] {
  return LANDING_PAGES.filter((page) => page.published || includeDrafts);
}
