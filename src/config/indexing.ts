/**
 * Routes that must render `noindex` and stay out of the sitemap.
 *
 * Owner decision 2026-12-04: no per-page draft gating before launch. Content,
 * rights and legal-review gates apply to deployment instead (see the README's
 * pre-launch checklist). The SEO build test fails if this list and the
 * rendered robots metadata disagree.
 */
export const NON_INDEXABLE_PATHS: readonly string[] = ['/404'];

export function isIndexablePath(path: string): boolean {
  return !NON_INDEXABLE_PATHS.includes(path);
}
