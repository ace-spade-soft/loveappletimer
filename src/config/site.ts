/** Site-wide constants. Single source for URLs, identity and contact. */
export const SITE = {
  url: 'https://loveappletimer.com',
  name: 'Love Apple Timer',
  wordmark: 'love apple',
  lang: 'en',
  locale: 'en_US',
  // FOLLOW-UP: interim contact address (owner decision 2026-12-02). Replace with
  // a domain alias (e.g. hello@loveappletimer.com) once configured.
  contactEmail: 'ace.spades.studios@gmail.com',
  /** Default email subjects per page (owner decision 2026-12-06). */
  emailSubjects: {
    contact: 'Love Apple contact',
    privacy: 'Love Apple privacy',
    terms: 'Love Apple Terms',
  },
  /** Charcoal from the brand palette; used for the browser UI theme color. */
  themeColor: '#242424',
  publisher: {
    type: 'Organization',
    name: 'Love Apple Timer',
  },
  /**
   * 1200x630 social card cropped from the Love Apple background. Interim until a
   * dedicated card is designed (see docs/ASSET-LICENSES.md).
   */
  defaultSocialImage: {
    src: '/social/love-apple-timer.jpg',
    width: 1200,
    height: 630,
    type: 'image/jpeg',
    alt: 'Love Apple Timer: a sunlit Italian kitchen with blue-and-white tiles, a pot on the stove, a tomato kitchen timer and sliced tomatoes.',
  },
} as const;

export const BRAND_COLORS = {
  tomato: '#E75246',
  leaf: '#43845B',
  cream: '#FFF4EB',
  charcoal: '#242424',
} as const;

/** mailto: link to the contact address with a prefilled subject. */
export function mailtoHref(subject: string): string {
  return `mailto:${SITE.contactEmail}?subject=${encodeURIComponent(subject)}`;
}
