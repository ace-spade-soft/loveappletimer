import { describe, expect, it } from 'vitest';
import { LANDING_PAGES, themeRoutes } from '../../src/config/landing-pages.ts';
import { validateLandingPages } from '../../src/lib/seo/landing-validation.ts';
import type { TimerLandingPage } from '../../src/types/landing-page.ts';

function page(overrides: Partial<TimerLandingPage>): TimerLandingPage {
  return {
    slug: 'focus-timer-with-rain-sounds',
    themeId: 'rain',
    seo: {
      title: 'T',
      description: 'D',
      heading: 'H',
      socialImage: '/social/x.jpg',
      socialImageAlt: 'A',
    },
    navLabel: 'Rain',
    contentId: 'rain',
    relatedSlugs: [],
    published: true,
    ...overrides,
  };
}

describe('landing page registry', () => {
  it('current registry is valid', () => {
    expect(validateLandingPages(LANDING_PAGES)).toEqual([]);
  });

  it('rejects reserved, duplicate and malformed slugs', () => {
    const errors = validateLandingPages([
      page({ slug: 'love-apple' }),
      page({ slug: 'a' }),
      page({ slug: 'a' }),
      page({ slug: 'Bad_Slug' }),
    ]);
    expect(errors).toHaveLength(3);
  });

  it('rejects missing content and unknown themes', () => {
    const errors = validateLandingPages([page({ contentId: 'nope', themeId: 'disco' })], {
      contentIds: new Set(['rain']),
    });
    expect(errors).toEqual([
      '"focus-timer-with-rain-sounds" references missing content "nope".',
      '"focus-timer-with-rain-sounds" references unknown theme "disco".',
    ]);
  });

  it('rejects out-of-range timer presets', () => {
    expect(validateLandingPages([page({ preset: { focusMinutes: 0 } })])).toHaveLength(1);
    expect(validateLandingPages([page({ preset: { focusMinutes: 50 } })])).toEqual([]);
  });

  it('maps every theme to its own page, Love Apple included', () => {
    const published = themeRoutes(false);
    expect(published['love-apple']).toBe('/focus-timer-with-kitchen-sounds');
    const withDrafts = themeRoutes(true);
    expect(withDrafts['love-apple']).toBe('/focus-timer-with-kitchen-sounds');
    expect(withDrafts['rain']).toBe('/focus-timer-with-rain-sounds');
    expect(withDrafts['office']).toBe('/deep-work-timer');
    expect(withDrafts['plain']).toBe('/minimalist-focus-timer');
    expect(withDrafts['library']).toBe('/study-timer');
    expect(withDrafts['attic-study']).toBe('/focus-timer-with-lofi-music');
    expect(Object.keys(withDrafts)).toHaveLength(12);
  });

  it('publishes one page per theme', () => {
    const published = LANDING_PAGES.filter((p) => p.published).map((p) => p.themeId);
    expect(published.sort()).toEqual([
      'attic-study',
      'cafe',
      'forest',
      'golden-hour',
      'library',
      'love-apple',
      'ocean',
      'office',
      'plain',
      'rain',
      'starlight-camping',
      'twilight-bar',
    ]);
  });

  it('rejects related links to unpublished pages', () => {
    const errors = validateLandingPages([
      page({ slug: 'a', relatedSlugs: ['b'] }),
      page({ slug: 'b', published: false }),
    ]);
    expect(errors).toEqual(['"a" links to unpublished or unknown slug "b".']);
  });
});
