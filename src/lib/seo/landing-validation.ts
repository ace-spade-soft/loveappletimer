import { RESERVED_SLUGS } from '../../config/landing-pages.ts';
import type { TimerLandingPage } from '../../types/landing-page.ts';
import type { TimingConfig } from '../../types/theme.ts';
import { TIMING_BOUNDS } from '../../config/defaults.ts';
import { getTheme } from '../themes/index.ts';
import { isTimingField } from '../validation.ts';

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Build-time validation for the landing registry: slugs, reserved routes,
 * themes, timer presets, related links and (when provided) content references.
 * Social images are checked against the built output by the SEO tests.
 */
export function validateLandingPages(
  pages: readonly TimerLandingPage[],
  refs: { contentIds?: ReadonlySet<string> } = {},
): string[] {
  const errors: string[] = [];
  const slugs = new Set<string>();
  const published = new Set(pages.filter((p) => p.published).map((p) => p.slug));

  for (const page of pages) {
    if (!SLUG_PATTERN.test(page.slug)) errors.push(`Invalid slug "${page.slug}".`);
    if (RESERVED_SLUGS.includes(page.slug))
      errors.push(`Slug "${page.slug}" collides with a reserved route.`);
    if (slugs.has(page.slug)) errors.push(`Duplicate slug "${page.slug}".`);
    slugs.add(page.slug);
    if (refs.contentIds && !refs.contentIds.has(page.contentId)) {
      errors.push(`"${page.slug}" references missing content "${page.contentId}".`);
    }
    if (!page.navLabel.trim()) errors.push(`"${page.slug}" has an empty navLabel.`);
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

export function assertValidLandingPages(
  pages: readonly TimerLandingPage[],
  refs: { contentIds?: ReadonlySet<string> } = {},
): void {
  const errors = validateLandingPages(pages, refs);
  if (errors.length > 0) throw new Error(`Invalid landing page registry:\n${errors.join('\n')}`);
}
