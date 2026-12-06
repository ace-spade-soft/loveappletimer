import type { TimingConfig } from './theme.ts';

export interface TimerLandingPage {
  slug: string;
  themeId: string;
  preset?: Partial<TimingConfig>;
  seo: {
    title: string;
    description: string;
    heading: string;
    socialImage: string;
    socialImageAlt: string;
  };
  /** One-word link label in the Explore section, e.g. "Rain" (owner decision 2026-12-06). */
  navLabel: string;
  contentId: string;
  relatedSlugs: string[];
  published: boolean;
}
