/**
 * Routes that must render `noindex` and stay out of the sitemap.
 *
 * Editorial and legal pages are drafts until they pass the content, fact-check
 * and legal-review gates (docs/CONTENT.md). Remove a path here only when its
 * content is published; the SEO build test fails if this list and the rendered
 * robots metadata disagree.
 */
export const NON_INDEXABLE_PATHS: readonly string[] = [
  '/404',
  '/pomodoro-technique',
  '/love-apple',
  '/privacy',
  '/terms',
];

export function isIndexablePath(path: string): boolean {
  return !NON_INDEXABLE_PATHS.includes(path);
}
