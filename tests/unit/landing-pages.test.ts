import { describe, expect, it } from 'vitest';
import { LANDING_PAGES } from '../../src/config/landing-pages.ts';
import { validateLandingPages } from '../../src/lib/seo/landing-validation.ts';
import type { TimerLandingPage } from '../../src/types/landing-page.ts';

function page(overrides: Partial<TimerLandingPage>): TimerLandingPage {
  return {
    slug: 'pomodoro-timer-with-rain',
    themeId: 'rain',
    seo: {
      title: 'T',
      description: 'D',
      heading: 'H',
      socialImage: '/social/x.jpg',
      socialImageAlt: 'A',
    },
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

  it('rejects related links to unpublished pages', () => {
    const errors = validateLandingPages([
      page({ slug: 'a', relatedSlugs: ['b'] }),
      page({ slug: 'b', published: false }),
    ]);
    expect(errors).toEqual(['"a" links to unpublished or unknown slug "b".']);
  });
});
