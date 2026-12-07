import type { TimerLandingPage } from '../types/landing-page.ts';

/**
 * Theme landing page registry (docs/TDD.md §4, docs/SEO.md §4).
 *
 * One route per theme, Love Apple included since 2026-12-07 (it also stays the
 * homepage's theme), all published (owner
 * decision 2026-12-04: no per-page draft gating before launch; rights and copy
 * review are pre-launch checklist items). The `published` flag remains for
 * future pages: unpublished entries render in `astro dev` only.
 */
export const LANDING_PAGES: readonly TimerLandingPage[] = [
  {
    // Love Apple's own page (owner decision 2026-12-07); the homepage stays its front door.
    slug: 'focus-timer-with-kitchen-sounds',
    themeId: 'love-apple',
    seo: {
      title: 'Focus Timer with Kitchen Sounds | LoveAppleTimer',
      description:
        'Focus in a sunlit Italian kitchen with a free online focus timer and the gentle sounds of a simmering pot. Customize every interval.',
      heading: 'Focus Timer with Kitchen Sounds',
      socialImage: '/social/focus-timer-with-kitchen-sounds.jpg',
      socialImageAlt:
        'A sunlit Italian home kitchen with blue-and-white tiles, a pot simmering on the stove, sliced tomatoes, basil, garlic and olive oil.',
    },
    navLabel: 'Kitchen',
    contentId: 'focus-timer-with-kitchen-sounds',
    relatedSlugs: [
      'focus-timer-with-rain-sounds',
      'focus-timer-with-ocean-sounds',
      'focus-timer-with-cafe-sounds',
      'deep-work-timer',
      'focus-timer-with-forest-sounds',
      'study-timer',
      'minimalist-focus-timer',
      'focus-timer-with-piano-music',
      'focus-timer-with-lofi-music',
      'focus-timer-with-chillout-music',
      'focus-timer-with-ambient-music',
    ],
    published: true,
  },
  {
    slug: 'focus-timer-with-rain-sounds',
    themeId: 'rain',
    seo: {
      title: 'Focus Timer with Rain Sounds | LoveAppleTimer',
      description:
        'Work with a free online focus timer, gentle rain sounds and a calming rainy-window background. Customize your focus and break sessions.',
      heading: 'Focus Timer with Rain Sounds',
      socialImage: '/social/focus-timer-with-rain-sounds.jpg',
      socialImageAlt:
        'A cozy reading nook with a candle and coffee mug by a rain-streaked window overlooking misty evergreen hills.',
    },
    navLabel: 'Rain',
    contentId: 'focus-timer-with-rain-sounds',
    relatedSlugs: [
      'focus-timer-with-kitchen-sounds',
      'focus-timer-with-ocean-sounds',
      'focus-timer-with-cafe-sounds',
      'deep-work-timer',
      'focus-timer-with-forest-sounds',
      'minimalist-focus-timer',
      'study-timer',
      'focus-timer-with-piano-music',
      'focus-timer-with-lofi-music',
      'focus-timer-with-chillout-music',
      'focus-timer-with-ambient-music',
    ],
    published: true,
  },
  {
    slug: 'focus-timer-with-ocean-sounds',
    themeId: 'ocean',
    seo: {
      title: 'Focus Timer with Ocean Sounds | LoveAppleTimer',
      description:
        'A free online focus timer with the sound of gentle waves and a view over a rugged, tree-lined coast. Set your own focus and break lengths.',
      heading: 'Focus Timer with Ocean Sounds',
      socialImage: '/social/focus-timer-with-ocean-sounds.jpg',
      socialImageAlt:
        'A sandy cove with sea stacks and rolling surf, framed by mossy cliffs and evergreen trees.',
    },
    navLabel: 'Ocean',
    contentId: 'focus-timer-with-ocean-sounds',
    relatedSlugs: [
      'focus-timer-with-kitchen-sounds',
      'focus-timer-with-rain-sounds',
      'focus-timer-with-cafe-sounds',
      'deep-work-timer',
      'focus-timer-with-forest-sounds',
      'minimalist-focus-timer',
      'study-timer',
      'focus-timer-with-piano-music',
      'focus-timer-with-lofi-music',
      'focus-timer-with-chillout-music',
      'focus-timer-with-ambient-music',
    ],
    published: true,
  },
  {
    slug: 'focus-timer-with-cafe-sounds',
    themeId: 'cafe',
    seo: {
      title: 'Focus Timer with Cafe Sounds | LoveAppleTimer',
      description:
        'Work to the soft murmur of an Italian cafe with a free online focus timer, a cappuccino by the window and a sunny piazza outside.',
      heading: 'Focus Timer with Cafe Sounds',
      socialImage: '/social/focus-timer-with-cafe-sounds.jpg',
      socialImageAlt:
        'A cappuccino and croissant on a cafe table by an open window looking onto a sunny Italian piazza with a fountain.',
    },
    navLabel: 'Cafe',
    contentId: 'focus-timer-with-cafe-sounds',
    relatedSlugs: [
      'focus-timer-with-kitchen-sounds',
      'focus-timer-with-rain-sounds',
      'focus-timer-with-ocean-sounds',
      'deep-work-timer',
      'focus-timer-with-forest-sounds',
      'minimalist-focus-timer',
      'study-timer',
      'focus-timer-with-piano-music',
      'focus-timer-with-lofi-music',
      'focus-timer-with-chillout-music',
      'focus-timer-with-ambient-music',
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
    navLabel: 'Office',
    contentId: 'deep-work-timer',
    relatedSlugs: [
      'focus-timer-with-kitchen-sounds',
      'focus-timer-with-rain-sounds',
      'focus-timer-with-ocean-sounds',
      'focus-timer-with-cafe-sounds',
      'focus-timer-with-forest-sounds',
      'minimalist-focus-timer',
      'study-timer',
      'focus-timer-with-piano-music',
      'focus-timer-with-lofi-music',
      'focus-timer-with-chillout-music',
      'focus-timer-with-ambient-music',
    ],
    published: true,
  },
  {
    slug: 'focus-timer-with-forest-sounds',
    themeId: 'forest',
    seo: {
      title: 'Focus Timer with Forest Sounds | LoveAppleTimer',
      description:
        'Focus in a misty evergreen forest with a free online timer and the sound of a gentle stream and distant birds. Customize your sessions.',
      heading: 'Focus Timer with Forest Sounds',
      socialImage: '/social/focus-timer-with-forest-sounds.jpg',
      socialImageAlt: 'Sunlight streaming through a misty evergreen forest onto a mossy stream.',
    },
    navLabel: 'Forest',
    contentId: 'focus-timer-with-forest-sounds',
    relatedSlugs: [
      'focus-timer-with-kitchen-sounds',
      'focus-timer-with-rain-sounds',
      'focus-timer-with-ocean-sounds',
      'focus-timer-with-cafe-sounds',
      'deep-work-timer',
      'minimalist-focus-timer',
      'study-timer',
      'focus-timer-with-piano-music',
      'focus-timer-with-lofi-music',
      'focus-timer-with-chillout-music',
      'focus-timer-with-ambient-music',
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
        'A free online study timer with timed focus sessions and breaks, quiet library ambience and a grand reading room view. Adjust focus and break lengths to fit your studying.',
      heading: 'Study Timer with Library Sounds',
      socialImage: '/social/study-timer.jpg',
      socialImageAlt:
        'A study desk with notebooks, books and a coffee in a grand library reading room with stained-glass windows and long rows of bookshelves.',
    },
    navLabel: 'Library',
    contentId: 'study-timer',
    relatedSlugs: [
      'focus-timer-with-kitchen-sounds',
      'focus-timer-with-rain-sounds',
      'focus-timer-with-ocean-sounds',
      'focus-timer-with-cafe-sounds',
      'deep-work-timer',
      'focus-timer-with-forest-sounds',
      'minimalist-focus-timer',
      'focus-timer-with-piano-music',
      'focus-timer-with-lofi-music',
      'focus-timer-with-chillout-music',
      'focus-timer-with-ambient-music',
    ],
    published: true,
  },
  {
    slug: 'minimalist-focus-timer',
    themeId: 'plain',
    seo: {
      title: 'Minimalist Focus Timer | LoveAppleTimer',
      description:
        'A simple, distraction-free online focus timer: a solid color, a clear clock and nothing else. Pick your color, font and session lengths.',
      heading: 'Minimalist Focus Timer',
      socialImage: '/social/minimalist-focus-timer.jpg',
      socialImageAlt: 'A large 25:00 countdown in light text on a plain near-black background.',
    },
    navLabel: 'Minimalist',
    contentId: 'minimalist-focus-timer',
    relatedSlugs: [
      'focus-timer-with-kitchen-sounds',
      'focus-timer-with-rain-sounds',
      'focus-timer-with-ocean-sounds',
      'focus-timer-with-cafe-sounds',
      'deep-work-timer',
      'focus-timer-with-forest-sounds',
      'study-timer',
      'focus-timer-with-piano-music',
      'focus-timer-with-lofi-music',
      'focus-timer-with-chillout-music',
      'focus-timer-with-ambient-music',
    ],
    published: true,
  },
  // Illustrated themes with music (owner decision 2026-12-06).
  {
    slug: 'focus-timer-with-piano-music',
    themeId: 'twilight-bar',
    seo: {
      title: 'Focus Timer with Piano Music | LoveAppleTimer',
      description:
        'A free online focus timer with calm piano music and an illustrated Parisian jazz café at dusk. Set your own focus and break lengths.',
      heading: 'Focus Timer with Piano Music',
      socialImage: '/social/focus-timer-with-piano-music.jpg',
      socialImageAlt:
        'An illustrated Parisian corner café at dusk, warm windows with a pianist and bassist inside, wet cobblestones and flower boxes.',
    },
    navLabel: 'Piano',
    contentId: 'focus-timer-with-piano-music',
    relatedSlugs: [
      'focus-timer-with-kitchen-sounds',
      'focus-timer-with-rain-sounds',
      'focus-timer-with-ocean-sounds',
      'focus-timer-with-cafe-sounds',
      'deep-work-timer',
      'focus-timer-with-forest-sounds',
      'study-timer',
      'minimalist-focus-timer',
      'focus-timer-with-lofi-music',
      'focus-timer-with-chillout-music',
      'focus-timer-with-ambient-music',
    ],
    published: true,
  },
  {
    slug: 'focus-timer-with-lofi-music',
    themeId: 'attic-study',
    seo: {
      title: 'Focus Timer with Lo-fi Music | LoveAppleTimer',
      description:
        'A free online focus timer with lo-fi music and a cozy illustrated attic study at night. Customize your focus sessions and breaks.',
      heading: 'Focus Timer with Lo-fi Music',
      socialImage: '/social/focus-timer-with-lofi-music.jpg',
      socialImageAlt:
        'An illustrated attic study at night: a student with headphones writing at a desk under a lamp, a record player and a city skyline through the window.',
    },
    navLabel: 'Lo-fi',
    contentId: 'focus-timer-with-lofi-music',
    relatedSlugs: [
      'focus-timer-with-kitchen-sounds',
      'focus-timer-with-rain-sounds',
      'focus-timer-with-ocean-sounds',
      'focus-timer-with-cafe-sounds',
      'deep-work-timer',
      'focus-timer-with-forest-sounds',
      'study-timer',
      'minimalist-focus-timer',
      'focus-timer-with-piano-music',
      'focus-timer-with-chillout-music',
      'focus-timer-with-ambient-music',
    ],
    published: true,
  },
  {
    slug: 'focus-timer-with-chillout-music',
    themeId: 'golden-hour',
    seo: {
      title: 'Focus Timer with Chillout Music | LoveAppleTimer',
      description:
        'A free online focus timer with chillout music and an illustrated terrace above a sunset bay. Adjust every interval to your rhythm.',
      heading: 'Focus Timer with Chillout Music',
      socialImage: '/social/focus-timer-with-chillout-music.jpg',
      socialImageAlt:
        'An illustrated terrace at sunset: a couple on a white sofa looking out over a bay with sailboats and a hillside village.',
    },
    navLabel: 'Chillout',
    contentId: 'focus-timer-with-chillout-music',
    relatedSlugs: [
      'focus-timer-with-kitchen-sounds',
      'focus-timer-with-rain-sounds',
      'focus-timer-with-ocean-sounds',
      'focus-timer-with-cafe-sounds',
      'deep-work-timer',
      'focus-timer-with-forest-sounds',
      'study-timer',
      'minimalist-focus-timer',
      'focus-timer-with-piano-music',
      'focus-timer-with-lofi-music',
      'focus-timer-with-ambient-music',
    ],
    published: true,
  },
  {
    slug: 'focus-timer-with-ambient-music',
    themeId: 'starlight-camping',
    seo: {
      title: 'Focus Timer with Ambient Music | LoveAppleTimer',
      description:
        'A free online focus timer with ambient music and an illustrated lakeside camp under the Milky Way. Set your own sessions and breaks.',
      heading: 'Focus Timer with Ambient Music',
      socialImage: '/social/focus-timer-with-ambient-music.jpg',
      socialImageAlt:
        'An illustrated lakeside camp at night: two campers by a fire beside a glowing tent, mountains and the Milky Way above the water.',
    },
    navLabel: 'Ambient',
    contentId: 'focus-timer-with-ambient-music',
    relatedSlugs: [
      'focus-timer-with-kitchen-sounds',
      'focus-timer-with-rain-sounds',
      'focus-timer-with-ocean-sounds',
      'focus-timer-with-cafe-sounds',
      'deep-work-timer',
      'focus-timer-with-forest-sounds',
      'study-timer',
      'minimalist-focus-timer',
      'focus-timer-with-piano-music',
      'focus-timer-with-lofi-music',
      'focus-timer-with-chillout-music',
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
  'licenses',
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
  // Love Apple has its own page too (owner decision 2026-12-07), but stays the
  // homepage's theme: see the "/" exceptions in timer-app.ts.
  const routes: Record<string, string> = {};
  for (const page of getBuildableLandingPages(includeDrafts)) {
    routes[page.themeId] ??= `/${page.slug}`;
  }
  return routes;
}

/** Routes to build: published pages, plus unpublished drafts in development for review. */
export function getBuildableLandingPages(includeDrafts: boolean): TimerLandingPage[] {
  return LANDING_PAGES.filter((page) => page.published || includeDrafts);
}
