import { RESERVED_SLUGS } from '../../config/landing-pages.ts';
import type { TimerLandingPage } from '../../types/landing-page.ts';
import type { TimingConfig } from '../../types/theme.ts';
import { TIMING_BOUNDS } from '../../config/defaults.ts';
import { getTheme } from '../themes/index.ts';
import { isTimingField } from '../validation.ts';

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Build-time validation for the landing registry. Content and social asset
 * reference checks are added with the editorial work (milestone 6).
 */
export function validateLandingPages(pages: readonly TimerLandingPage[]): string[] {
  const errors: string[] = [];
  const slugs = new Set<string>();
  const published = new Set(pages.filter((p) => p.published).map((p) => p.slug));

  for (const page of pages) {
    if (!SLUG_PATTERN.test(page.slug)) errors.push(`Invalid slug "${page.slug}".`);
    if (RESERVED_SLUGS.includes(page.slug))
      errors.push(`Slug "${page.slug}" collides with a reserved route.`);
    if (slugs.has(page.slug)) errors.push(`Duplicate slug "${page.slug}".`);
    slugs.add(page.slug);
    if (!getTheme(page.themeId))
      errors.push(`"${page.slug}" references unknown theme "${page.themeId}".`);
    for (const [field, value] of Object.entries(page.preset ?? {})) {
      if (!(field in TIMING_BOUNDS) || !isTimingField(field as keyof TimingConfig, value)) {
        errors.push(`"${page.slug}" has an invalid timer preset value for ${field}.`);
      }
    }
    for (const related of page.relatedSlugs) {
      if (page.published && !published.has(related)) {
        errors.push(`"${page.slug}" links to unpublished or unknown slug "${related}".`);
      }
    }
  }
  return errors;
}

export function assertValidLandingPages(pages: readonly TimerLandingPage[]): void {
  const errors = validateLandingPages(pages);
  if (errors.length > 0) throw new Error(`Invalid landing page registry:\n${errors.join('\n')}`);
}
