/**
 * Static SEO checks against the generated dist/ output. Run after `npm run build`.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { parse, type HTMLElement } from 'node-html-parser';
import { describe, expect, it } from 'vitest';
import { NON_INDEXABLE_PATHS } from '../../../src/config/indexing.ts';

const DIST = join(process.cwd(), 'dist');
const ORIGIN = 'https://loveappletimer.com';

function htmlFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return htmlFiles(full);
    return name.endsWith('.html') ? [full] : [];
  });
}

function routeFor(file: string): string {
  const rel = relative(DIST, file)
    .replace(/\\/g, '/')
    .replace(/\.html$/, '');
  if (rel === 'index') return '/';
  return `/${rel.replace(/\/index$/, '')}`;
}

function meta(root: HTMLElement, key: string): string | undefined {
  const el =
    root.querySelector(`meta[name="${key}"]`) ?? root.querySelector(`meta[property="${key}"]`);
  return el?.getAttribute('content');
}

if (!existsSync(DIST)) throw new Error('dist/ not found. Run `npm run build` first.');

const pages = htmlFiles(DIST).map((file) => {
  const root = parse(readFileSync(file, 'utf8'));
  return { file, route: routeFor(file), root };
});

const sitemapXml = readFileSync(join(DIST, 'sitemap-0.xml'), 'utf8');
const sitemapUrls = [...sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1] ?? '');
const routes = new Set(pages.map((p) => p.route));
const publicFile = (path: string) => existsSync(join(DIST, path));

describe('generated HTML', () => {
  it('builds the expected skeleton routes', () => {
    for (const route of ['/', '/pomodoro-technique', '/love-apple', '/privacy', '/terms', '/404']) {
      expect(routes, route).toContain(route);
    }
  });

  it('uses unique titles and descriptions', () => {
    const titles = pages.map((p) => p.root.querySelector('title')?.text);
    const descriptions = pages.map((p) => meta(p.root, 'description'));
    expect(new Set(titles).size).toBe(pages.length);
    expect(new Set(descriptions).size).toBe(pages.length);
  });

  for (const { route, root } of pages) {
    describe(route, () => {
      it('has core document metadata', () => {
        expect(root.querySelector('html')?.getAttribute('lang')).toBe('en');
        expect(root.querySelector('meta[charset]')).not.toBeNull();
        expect(meta(root, 'viewport')).toContain('viewport-fit=cover');
        expect(meta(root, 'viewport')).not.toMatch(/user-scalable=no|maximum-scale=1(?!\d)/);
        expect(meta(root, 'theme-color')).toBeTruthy();
        expect(meta(root, 'keywords')).toBeUndefined();
        expect(root.querySelectorAll('h1')).toHaveLength(1);
      });

      it('has an absolute self canonical', () => {
        const canonical = root.querySelector('link[rel="canonical"]')?.getAttribute('href');
        const expected = route === '/' ? `${ORIGIN}/` : `${ORIGIN}${route}`;
        expect(canonical).toBe(expected);
      });

      it('has robots metadata consistent with the indexing policy', () => {
        const robots = meta(root, 'robots') ?? '';
        if (NON_INDEXABLE_PATHS.includes(route)) {
          expect(robots).toContain('noindex');
        } else {
          expect(robots).toBe('index, follow, max-image-preview:large');
        }
      });

      it('has complete Open Graph and Twitter cards with existing images', () => {
        for (const key of [
          'og:type',
          'og:site_name',
          'og:title',
          'og:description',
          'og:url',
          'og:locale',
          'og:image:alt',
        ]) {
          expect(meta(root, key), key).toBeTruthy();
        }
        const image = meta(root, 'og:image') ?? '';
        expect(image.startsWith(`${ORIGIN}/`)).toBe(true);
        expect(meta(root, 'og:image:secure_url')).toBe(image);
        expect(meta(root, 'og:image:width')).toBe('1200');
        expect(meta(root, 'og:image:height')).toBe('630');
        expect(publicFile(image.slice(ORIGIN.length))).toBe(true);
        expect(meta(root, 'twitter:card')).toBe('summary_large_image');
        expect(meta(root, 'twitter:image')).toBe(image);
        expect(meta(root, 'twitter:image:alt')).toBeTruthy();
      });

      it('has valid JSON-LD without ratings', () => {
        const scripts = root.querySelectorAll('script[type="application/ld+json"]');
        for (const script of scripts) {
          expect(script.innerHTML).not.toContain('<');
          const data = JSON.parse(script.innerHTML) as { '@graph': Array<Record<string, unknown>> };
          expect(Array.isArray(data['@graph'])).toBe(true);
          const serialized = JSON.stringify(data);
          expect(serialized).not.toMatch(/aggregateRating|"review"/);
        }
        if (route !== '/404') expect(scripts.length).toBe(1);
      });

      it('links only to existing internal routes', () => {
        for (const a of root.querySelectorAll('a[href]')) {
          const href = a.getAttribute('href') ?? '';
          if (!href.startsWith('/') || href.startsWith('//')) continue;
          const path = href.split(/[?#]/)[0] ?? href;
          expect(routes.has(path) || publicFile(path), `${route} -> ${href}`).toBe(true);
        }
      });
    });
  }
});

describe('home-screen installation', () => {
  it('links a valid manifest with existing icons on every page', () => {
    for (const { route, root } of pages) {
      expect(root.querySelector('link[rel="manifest"]')?.getAttribute('href'), route).toBe(
        '/site.webmanifest',
      );
      expect(root.querySelector('link[rel="apple-touch-icon"]'), route).not.toBeNull();
    }
    const manifest = JSON.parse(readFileSync(join(DIST, 'site.webmanifest'), 'utf8')) as {
      start_url: string;
      scope: string;
      display: string;
      icons: { src: string; sizes: string; purpose?: string }[];
    };
    expect(manifest).toMatchObject({ start_url: '/', scope: '/', display: 'standalone' });
    const sizes = manifest.icons.map((i) => i.sizes);
    expect(sizes).toContain('192x192');
    expect(sizes).toContain('512x512');
    expect(manifest.icons.some((i) => i.purpose === 'maskable')).toBe(true);
    for (const icon of manifest.icons) expect(publicFile(icon.src), icon.src).toBe(true);
    expect(publicFile('apple-touch-icon.png')).toBe(true);
  });
});

describe('sitemap and robots', () => {
  it('robots.txt references the generated sitemap', () => {
    const robots = readFileSync(join(DIST, 'robots.txt'), 'utf8');
    expect(robots).toContain(`Sitemap: ${ORIGIN}/sitemap-index.xml`);
    expect(publicFile('sitemap-index.xml')).toBe(true);
  });

  it('lists exactly the indexable pages', () => {
    const indexable = pages
      .filter((p) => !(meta(p.root, 'robots') ?? '').includes('noindex'))
      .map((p) => (p.route === '/' ? `${ORIGIN}/` : `${ORIGIN}${p.route}`))
      .sort();
    expect([...sitemapUrls].sort()).toEqual(indexable);
  });

  it('uses canonical apex HTTPS URLs without trailing slashes', () => {
    for (const url of sitemapUrls) {
      expect(url).toMatch(/^https:\/\/loveappletimer\.com\//);
      if (url !== `${ORIGIN}/`) expect(url.endsWith('/')).toBe(false);
    }
  });
});
