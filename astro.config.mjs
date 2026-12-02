// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { NON_INDEXABLE_PATHS } from './src/config/indexing.ts';

export default defineConfig({
  site: 'https://loveappletimer.com',
  output: 'static',
  trailingSlash: 'never',
  build: {
    // Emit /page.html so static hosts serve /page without a trailing-slash redirect.
    format: 'file',
    // External stylesheets keep the CSP free of 'unsafe-inline' styles (TDD §11).
    inlineStylesheets: 'never',
  },
  integrations: [
    sitemap({
      filter: (page) => {
        const path = new URL(page).pathname.replace(/\/$/, '') || '/';
        return !NON_INDEXABLE_PATHS.includes(path);
      },
    }),
  ],
});
