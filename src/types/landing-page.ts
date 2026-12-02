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
  contentId: string;
  relatedSlugs: string[];
  published: boolean;
}
