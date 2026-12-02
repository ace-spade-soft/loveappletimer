import { describe, expect, it } from 'vitest';
import {
  articleNode,
  breadcrumbNode,
  buildGraph,
  serializeJsonLd,
  webApplicationNode,
  webPageNode,
} from '../../src/lib/seo/schema.ts';
import { absoluteUrl, normalizePath } from '../../src/lib/seo/urls.ts';

describe('urls', () => {
  it('normalizes paths without trailing slashes', () => {
    expect(normalizePath('')).toBe('/');
    expect(normalizePath('/')).toBe('/');
    expect(normalizePath('love-apple/')).toBe('/love-apple');
    expect(normalizePath('/love-apple//')).toBe('/love-apple');
  });

  it('builds absolute apex HTTPS URLs', () => {
    expect(absoluteUrl('/')).toBe('https://loveappletimer.com/');
    expect(absoluteUrl('/pomodoro-technique/')).toBe(
      'https://loveappletimer.com/pomodoro-technique',
    );
  });
});

describe('serializeJsonLd', () => {
  it('escapes characters that could break out of a script element', () => {
    const out = serializeJsonLd({ name: '</script><script>alert(1)</script>\u2028' });
    expect(out).not.toContain('<');
    expect(out).not.toContain('\u2028');
    expect(JSON.parse(out)).toEqual({ name: '</script><script>alert(1)</script>\u2028' });
  });
});

describe('schema builders', () => {
  it('describes a free web application without ratings', () => {
    const app = webApplicationNode();
    expect(app['@type']).toBe('WebApplication');
    expect(app['offers']).toEqual({ '@type': 'Offer', price: '0', priceCurrency: 'USD' });
    expect(app).not.toHaveProperty('aggregateRating');
    expect(app).not.toHaveProperty('review');
  });

  it('links tool pages to the single application node', () => {
    const page = webPageNode({ path: '/', title: 't', description: 'd', isToolPage: true });
    expect(page['mainEntity']).toEqual({ '@id': 'https://loveappletimer.com/#application' });
  });

  it('numbers breadcrumb items from 1 with absolute URLs', () => {
    const crumbs = breadcrumbNode('/love-apple', [
      { name: 'Home', path: '/' },
      { name: 'Love Apple', path: '/love-apple' },
    ]);
    expect(crumbs['itemListElement']).toEqual([
      { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://loveappletimer.com/' },
      {
        '@type': 'ListItem',
        position: 2,
        name: 'Love Apple',
        item: 'https://loveappletimer.com/love-apple',
      },
    ]);
  });

  it('defaults article modification date to publication date', () => {
    const date = new Date('2026-12-01T00:00:00Z');
    const article = articleNode({
      path: '/x',
      headline: 'h',
      description: 'd',
      image: '/social/a.jpg',
      datePublished: date,
    });
    expect(article['dateModified']).toBe(date.toISOString());
    expect(article['image']).toBe('https://loveappletimer.com/social/a.jpg');
  });

  it('wraps nodes in a schema.org graph', () => {
    expect(buildGraph([])).toEqual({ '@context': 'https://schema.org', '@graph': [] });
  });
});
