import { SITE } from '../../config/site.ts';

/** Normalizes a site path: leading slash, no trailing slash (except root). */
export function normalizePath(path: string): string {
  const withLeading = path.startsWith('/') ? path : `/${path}`;
  const trimmed = withLeading.replace(/\/+$/, '');
  return trimmed === '' ? '/' : trimmed;
}

/** Absolute HTTPS URL on the canonical apex host. */
export function absoluteUrl(path: string): string {
  const normalized = normalizePath(path);
  return normalized === '/' ? `${SITE.url}/` : `${SITE.url}${normalized}`;
}
