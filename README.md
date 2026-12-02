# Love Apple Timer

A free, immersive, browser-based Pomodoro timer: https://loveappletimer.com

Static Astro site with strict TypeScript, native CSS and browser APIs. No backend, no framework runtime, no tracking. Product and technical specifications live in [docs/](docs/); coding-agent instructions are in [AGENTS.md](AGENTS.md).

## Requirements

- Node 24 (pinned in `.nvmrc`; `engines` allows `>=24.11 <25`)
- npm (lockfile committed; install with `npm ci`)

## Commands

| Command                | Purpose                                                        |
| ---------------------- | -------------------------------------------------------------- |
| `npm run dev`          | Local dev server                                               |
| `npm run build`        | Static build to `dist/`                                        |
| `npm run preview`      | Serve `dist/` (Astro 7 may background this in non-TTY shells)  |
| `npm run check`        | `astro check` (strict TypeScript + Astro diagnostics)          |
| `npm run lint`         | ESLint (typescript-eslint strict + eslint-plugin-astro)        |
| `npm run format:check` | Prettier check (`npm run format` to write)                     |
| `npm test`             | Vitest unit tests                                              |
| `npm run test:seo`     | Vitest checks on generated HTML, sitemap, robots (needs build) |
| `npm run test:e2e`     | Playwright E2E + axe on Chromium, Firefox, WebKit, mobile      |
| `npm run lhci`         | Lighthouse CI against the preview server                       |
| `npm run ci`           | Full local pipeline (everything above except Lighthouse)       |

First-time E2E setup: `npx playwright install chromium firefox webkit` (WebKit on Linux needs `sudo npx playwright install-deps`). For local Lighthouse runs, set `CHROME_PATH` to a Chrome binary, e.g. Playwright's Chromium.

## Pinned toolchain (milestone 1, 2026-12-02)

| Package             | Version          | Note                                                          |
| ------------------- | ---------------- | ------------------------------------------------------------- |
| astro               | 7.4.14           |                                                               |
| @astrojs/sitemap    | 3.7.7            |                                                               |
| @astrojs/check      | 0.9.12           |                                                               |
| typescript          | 6.0.3            | TS 7 not yet supported by @astrojs/check or typescript-eslint |
| eslint / @eslint/js | 10.16.0 / 10.0.1 |                                                               |
| typescript-eslint   | 8.74.0           |                                                               |
| eslint-plugin-astro | 3.2.3            |                                                               |
| prettier            | 3.10.1           | with prettier-plugin-astro 1.1.2                              |
| vitest              | 5.1.2            |                                                               |
| @playwright/test    | 1.65.2           | with @axe-core/playwright 4.14.1                              |
| @lhci/cli           | 0.16.1           |                                                               |
| node-html-parser    | 9.0.7            | dev only; parses build output in SEO tests                    |

Runtime dependencies are only `astro` and `@astrojs/sitemap`; the shipped site has zero third-party runtime JS.

## Implementation notes and deviations

Minor defaults and deviations, recorded per AGENTS.md:

- **Build format:** `build.format: 'file'` emits `/page.html` so Cloudflare Pages serves `/page` without trailing slashes, matching `trailingSlash: 'never'`. Verify redirect behavior on the first preview deployment.
- **Inline CSS disabled:** `inlineStylesheets: 'never'` keeps the CSP free of `'unsafe-inline'` styles. Revisit if the extra stylesheet request hurts LCP.
- **CSP is report-only** in `public/_headers` until tested against real output. HSTS is deferred until HTTPS on the apex is verified.
- **www → apex and http → https** must be configured at the Cloudflare zone level; `_redirects` cannot match hostnames.
- **Draft pages:** `/pomodoro-technique`, `/love-apple`, `/privacy` and `/terms` exist so the logo, tomato and legal links work, but they render placeholder text, `noindex`, and are excluded from the sitemap via [src/config/indexing.ts](src/config/indexing.ts). Remove a path there when its content passes review; the SEO test fails if robots metadata and the sitemap disagree. Lighthouse reports SEO < 100 on these pages until then (configured as a warning).
- **Article JSON-LD** is emitted only for published guides with real dates. Drafts get WebPage and BreadcrumbList only. The author is the publishing organization; no individual author is invented.
- **Publisher:** Organization "Love Apple Timer" (no legal entity details yet).
- **Landing registry** ([src/config/landing-pages.ts](src/config/landing-pages.ts)) is empty: sound-specific routes need real audio and SEO validation first. `[slug].astro` generates nothing until entries are published.
- **Timer shell:** static markup only. Start, Pause, Reset, mute and settings are rendered `disabled` until the timer script exists (milestones 3–5). Fullscreen is `hidden` until feature detection.
- **H1 placement:** the homepage H1 ("Free Online Pomodoro Timer") is a small, muted line above the session label. To be reviewed against the references in milestone 4.
- **Fonts:** system font stack for now; self-hosted WOFF2 subsets arrive with the themes (milestone 4).
- **Icons:** Lucide SVG paths are copied inline (v1.86.0, ISC; license in `src/components/common/icons/`) instead of adding a dependency.
- **Provisional assets:** the tomato mark/favicon, the six landscape backgrounds and the social card are provisional. See [docs/ASSET-LICENSES.md](docs/ASSET-LICENSES.md).
- **Manifest, apple-touch icon and favicon.ico** are deferred to milestone 5 along with the PWA work.
- **Not yet configured:** CDN deployment and preview-deployment noindex headers (verify that Cloudflare Pages adds `X-Robots-Tag: noindex` on `*.pages.dev` previews).

### Milestones 2–3: themes, persistence, timer engine

Code: registries in [src/config/](src/config/); pure logic in [src/lib/themes](src/lib/themes/index.ts), [src/lib/timer](src/lib/timer/engine.ts), [src/lib/storage](src/lib/storage/schema.ts) and [src/lib/state](src/lib/state/init.ts). None of it touches the DOM yet.

- **Automatic foreground for photo themes.** Photo themes default to `foregroundColor: null` (automatic). Automatic resolves to the curated color of the _selected background_, using the values in the THEMES.md table. If a user switches Rain to the ocean photo, the text color follows the photo. An explicit color is stored only when the user chooses one.
- **Panel tints live on the background entries,** not the theme definition, which keeps `ThemeDefinition` exactly as specified in TDD §3.
- **Background IDs:** `love-apple-kitchen`, `rain-window`, `ocean-coast`, `cafe-piazza`, `office-city`, `forest-stream`, plus `solid` for Plain. Photo themes can choose any photo; Plain is fixed to `solid` and edits `backgroundColor`.
- **Cormorant Garamond weight** is 400; THEMES.md does not give a weight.
- **Schema version 2.** Schema 1 never shipped, so its migration handles the shape implied by TDD §14: a `classic` ID, global `muted`/`volume`, and optional pre-theme `settings`, which become Love Apple overrides. Unknown versions or corrupted JSON fall back to defaults. Otherwise validation is field by field, so one bad value doesn't wipe the rest.
- **Missed notifications:** a completion counts as "live" (eligible for sound and announcement) only if it ended within the last 5 seconds (`LIVE_COMPLETION_WINDOW_MS`). Anything older was missed and is never replayed.
- **Skipping cycles:** after long inactivity, whole cycles are skipped arithmetically. A test checks that the result is identical to stepping one session at a time.
- **Clock changes:** if the wall clock moves backwards, remaining time is clamped to the session length.
- **Slogans:** first visit shows the first enabled slogan ("Fall in love with focus."). A new random slogan, never the same one twice in a row, is picked whenever a focus session begins, and it stays through the following break.
- **Landing route entry** updates the last selected theme but never writes the route preset as an override. A later homepage visit uses the theme's own timing, applied to the next session, not the current one.
- **Cross-tab:** the state carries `revision`, `updatedAt` and `writerId`, and `isNewer` gives deterministic ordering. The sync itself (storage events, BroadcastChannel, Web Locks) is milestone 5.
