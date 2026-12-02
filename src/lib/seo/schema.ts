import { SITE } from '../../config/site.ts';
import { absoluteUrl } from './urls.ts';

/** Minimal JSON-LD node; builders below produce stable `@id`s. */
export type JsonLdNode = Record<string, unknown> & { '@type': string | string[]; '@id'?: string };

export const SCHEMA_IDS = {
  website: `${SITE.url}/#website`,
  publisher: `${SITE.url}/#publisher`,
  application: `${SITE.url}/#application`,
} as const;

export function websiteNode(): JsonLdNode {
  return {
    '@type': 'WebSite',
    '@id': SCHEMA_IDS.website,
    url: absoluteUrl('/'),
    name: SITE.name,
    inLanguage: SITE.lang,
    publisher: { '@id': SCHEMA_IDS.publisher },
  };
}

export function publisherNode(): JsonLdNode {
  return {
    '@type': SITE.publisher.type,
    '@id': SCHEMA_IDS.publisher,
    name: SITE.publisher.name,
    url: absoluteUrl('/'),
    email: SITE.contactEmail,
  };
}

/** The single underlying application; landing pages reference it rather than redefining it. */
export function webApplicationNode(): JsonLdNode {
  return {
    '@type': 'WebApplication',
    '@id': SCHEMA_IDS.application,
    name: SITE.name,
    url: absoluteUrl('/'),
    applicationCategory: 'ProductivityApplication',
    operatingSystem: 'Any',
    browserRequirements: 'Requires JavaScript and a modern web browser.',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    publisher: { '@id': SCHEMA_IDS.publisher },
  };
}

export interface WebPageInput {
  path: string;
  title: string;
  description: string;
  /** Tool pages point `mainEntity` at the application. */
  isToolPage?: boolean;
  breadcrumb?: boolean;
}

export function webPageNode(input: WebPageInput): JsonLdNode {
  const url = absoluteUrl(input.path);
  return {
    '@type': 'WebPage',
    '@id': `${url}#webpage`,
    url,
    name: input.title,
    description: input.description,
    inLanguage: SITE.lang,
    isPartOf: { '@id': SCHEMA_IDS.website },
    ...(input.isToolPage ? { mainEntity: { '@id': SCHEMA_IDS.application } } : {}),
    ...(input.breadcrumb ? { breadcrumb: { '@id': `${url}#breadcrumb` } } : {}),
  };
}

export interface ArticleInput {
  path: string;
  headline: string;
  description: string;
  image: string;
  datePublished: Date;
  dateModified?: Date | undefined;
}

export function articleNode(input: ArticleInput): JsonLdNode {
  const url = absoluteUrl(input.path);
  return {
    '@type': 'Article',
    '@id': `${url}#article`,
    headline: input.headline,
    description: input.description,
    image: absoluteUrl(input.image),
    datePublished: input.datePublished.toISOString(),
    dateModified: (input.dateModified ?? input.datePublished).toISOString(),
    // No individual author is invented; the publishing organization is credited.
    author: { '@id': SCHEMA_IDS.publisher },
    publisher: { '@id': SCHEMA_IDS.publisher },
    mainEntityOfPage: { '@id': `${url}#webpage` },
    inLanguage: SITE.lang,
  };
}

export interface BreadcrumbItem {
  name: string;
  path: string;
}

export function breadcrumbNode(path: string, items: readonly BreadcrumbItem[]): JsonLdNode {
  return {
    '@type': 'BreadcrumbList',
    '@id': `${absoluteUrl(path)}#breadcrumb`,
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function buildGraph(nodes: readonly JsonLdNode[]): Record<string, unknown> {
  return { '@context': 'https://schema.org', '@graph': nodes };
}

/**
 * Serializes JSON-LD for an inline <script>. Escapes `<` (and U+2028/2029)
 * so content can never close the script element.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}
