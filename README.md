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
- **Publisher:** Organization "Love Apple Timer" in JSON-LD; the legal pages name the operator as loveappletimer.com, Washington State, USA.
- **Landing registry** ([src/config/landing-pages.ts](src/config/landing-pages.ts)) is empty: sound-specific routes need real audio and SEO validation first. `[slug].astro` generates nothing until entries are published.
- **Icons:** Lucide SVG paths are copied inline (v1.86.0, ISC; license in `src/components/common/icons/`) instead of adding a dependency.
- **Provisional assets:** the tomato mark/favicon, the six landscape backgrounds and the social card are provisional. See [docs/ASSET-LICENSES.md](docs/ASSET-LICENSES.md).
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

### Milestone 4: timer UI and settings

- **H1 placement:** the H1 ("Free Online Pomodoro Timer") opens the section just below the timer viewport. The first viewport matches the approved references (no heading text over the photo), and the H1 is still visible, static and first in the heading order.
- **Fonts:** Latin WOFF2 files from the Fontsource 5.3.0 builds of the official families (OFL 1.1, licenses in `src/assets/fonts/licenses/`): Inter 300/400/400 italic, Cormorant Garamond 400, Outfit 300, IBM Plex Mono 400, DM Sans 300. The wordmark uses Inter 400 instead of 500 to stay within the 80 KB first-load font budget (about 72 KB on a first visit). Alternative clock fonts download only when used, for example when the theme cards are shown.
- **Office zero:** IBM Plex Mono draws a dotted zero, which is unslashed but not plain, and the font has no plain-zero alternate. Kept pending visual review; switching Office to another monospace font is a small change.
- **Theme variables without inline styles:** `/theme-vars.css` is generated from the registry at build time, holding each theme's default CSS variables and the portrait focal points. The server-rendered page paints the route's theme with no inline `style` attributes (CSP). Customizations are applied with CSSOM `setProperty`, which CSP allows.
- **No theme flash on reload:** `/boot.js` (under 1 KB, generated from the registry, render-blocking, same-origin so CSP-safe) reads the saved state before first paint. It marks `<html>` with the theme and background being restored. CSS then hides the server-rendered default photo, applies the restored theme's colors and hides the countdown until the timer script has restored it (with a 3 s safety timeout). Trade-off: for returning visitors on a non-default theme, the browser may still download the default photo it found in the HTML.
- **Theme switching:** font, colors and photo change together. The switch waits for the new photo to decode, but at most 600 ms. Hovering, focusing or touching a theme card starts loading its photo early. Measured on the production build with a throttled 1.6 Mbps / 150 ms connection: 1.4 s without hover, 0.34 s after a 1 s hover, instant once preloaded. In `astro dev` the first switch is much slower because images are generated on demand.
- **Portrait screens** crop the landscape photos at a per-photo focal point (Love Apple 15%, Office 25%, others centered) until real portrait art exists. Mobile image downloads are therefore larger than they will be with dedicated portrait files.
- **Contrast:** each photo's light-biased average tone behind the clock (precomputed from the provisional images), darkened by the overlay, estimates the backdrop. Below 4.5:1 the drawer shows a warning and a soft local backing appears behind the text and controls. The user's chosen color is never changed. All seven default themes pass, and a unit test checks this.
- **Plain panel:** inverts the background color only when the result reaches 7:1 against white text, otherwise `#202020`.
- **Settings:** native modal `<dialog>` (focus trap, Escape), focus returns to the opener, a backdrop click closes it, and the accordions are `<details name>` with a script fallback for one open at a time. Theme cards are native radio inputs. Changes save immediately; sliders update live while dragging.
- **Restore button** reads "Restore Rain defaults" (and so on) to make clear that only the selected theme is affected.
- **Cross-tab:** `storage`-event sync adopts newer state from another tab without writing it back.
- **E2E** tests use Playwright's fake clock, so full 25-minute sessions and cycles run in milliseconds.

### Milestone 5: audio and browser features

- **One Web Audio context** for ambient sound and alerts, created on the first user gesture (Start, the mute button, a sound setting or a preview). If ambient sound was left on in an earlier visit, the first click or key press anywhere on the page resumes it, because browsers block autoplay.
- **Session alerts** use the provided pairs from `src/assets/audio/notifications/` (fingerprinted). Assumption: `*-focus.mp3` plays when focus completes (falling notes) and `*-break.mp3` when a break completes (rising notes). Use "Preview alerts" to check. Both files of the theme's family download when a session starts, never on page load. Lighthouse confirms no audio requests on first visit.
- **Alerts in background tabs:** the next alert is scheduled on the audio clock at the session deadline, so it sounds on time even when the browser throttles timers in a hidden tab. If the timer code notices the completion first, it plays then, never both. A completion found late (device asleep, tab suspended) never plays: missed alerts are not replayed. If the audio clock itself was suspended, the pending alert is dropped on resume.
- **Mute** affects ambient sound only. Alerts have their own on/off switch and volume (on by default). "Preview alerts" plays even when alerts are off, because the user asked for it.
- **Ambient:** brown, pink and white noise are generated in the browser into 8-second seamless stereo loops: no downloads, levels matched, no click at the loop point (unit-tested). Rain, Ocean, Cafe, Office and Woodland use synthesized placeholders in `astro dev` only. Production builds remove that code entirely, label those options "(coming soon)" and play nothing for them. One sound plays at a time, with at most two during the 1 s crossfade. Ambient keeps playing when the timer is paused or reset.
- **Previews:** "Preview ambient" temporarily replaces the current ambient for up to 12 s, then the previous playback resumes. Previews stop when the drawer closes or another preview starts.
- **Tabs:** only the tab you last interacted with plays sound (BroadcastChannel claim; the latest claim wins, ties go to the higher tab ID), so two open tabs don't double-chime. When the owning tab closes, another tab that already has audio unlocked takes over. Without BroadcastChannel, each tab plays its own sound. Web Locks are not used: state writes are synchronous `localStorage` operations, ordered by revision, timestamp and writer.
- **Fullscreen** appears only where the standard or WebKit-prefixed API exists (iPhone Safari has neither, so it stays hidden there).
- **Keep screen awake** (off by default) holds a screen wake lock only while the timer runs and the page is visible, and reacquires it when you return to the tab. The toggle is disabled with a note where the API is missing.
- **Home-screen install:** `site.webmanifest` (standalone, `start_url /`, 192/512 and maskable icons) plus `apple-touch-icon.png`, all generated from the placeholder tomato by `node tools/generate-icons.mjs`. No service worker and no offline promise. `favicon.ico` is omitted: current browsers use the SVG favicon, and iOS uses the touch icon.

#### Known browser limitations (to verify on real devices in milestone 7)

- **iOS Safari:** Web Audio output follows the ring/silent switch, page volume cannot be set by the site (use the device volume), and audio stops when the screen locks. Alerts cannot sound while the phone is locked.
- **Any browser:** a closed, discarded or suspended tab cannot play alerts. When it comes back, the timer catches up silently.
- **Background tabs:** alerts are scheduled on the audio clock, but a browser may still suspend audio in long-hidden tabs, especially to save power on mobile.
- **Wake lock** may be refused, for example in battery saver mode. The timer works either way.

### Milestone 6: editorial, legal and landing drafts

All drafts. Nothing new is indexable: the editorial and legal pages render with `noindex` and stay out of the sitemap until published.

- **Articles** (`src/content/articles/`): the Pomodoro Technique guide and the Love Apple story are full drafts with numbered sources. The facts were researched on 2026-12-02 from primary or peer-reviewed sources where possible: Cirillo's own 2006/2007 text, the publisher's page, van Andel et al. 2022 (_PeerJ_) and the cited studies. They avoid claims that common web copy gets wrong or that sources don't support: no "1987" or "in Rome" for Cirillo, Mattioli's 1544 first mention versus his 1554 "pomi d'oro", every "why love?" theory presented as unproven, the pewter story called unproven, and research on benefits presented as modest and mixed. Remaining `[VERIFY]` items are listed in HTML comments at the top of each file. The Pomodoro guide includes an original SVG cycle diagram (`src/assets/editorial/pomodoro-cycle.svg`) and a visible FAQ (no FAQ schema). The Love Apple story still needs a licensed historical illustration.
- **Legal** (`privacy.md`, `terms.md`): drafts written from what the code actually stores and sends. Owner decisions on 2026-12-02, all flagged for follow-up in each file's review comment:
  - The operator is listed as "loveappletimer.com", Washington State, USA, with no street address.
  - Governing law is the State of Washington.
  - The interim contact address is `ace.spades.studios@gmail.com` (set in `src/config/site.ts`; replace with a domain alias later).
  - The hosting provider is not named; a generic "Technical data" note says servers receive IP addresses to deliver pages.
  - Analytics are stated as "none" and flagged for update if that changes.
  - Effective date: December 3, 2026. The lawyer's review is still open. The trademark wording follows Cirillo's official sites.
  - The contact email was removed from the JSON-LD publisher node; it is optional there and mostly attracts scrapers. It still appears in the visible Contact links.
- **Homepage** below-the-fold copy now covers how to start, the standard cycle and customization (CONTENT.md brief).
- **Landing routes:** copy lives in a `landingPages` content collection; the typed registry holds SEO metadata and the `published` flag. Build-time validation covers slugs, reserved routes, themes, presets, related links and content references. Unpublished routes are generated **only in `astro dev`**, with a draft banner and `noindex`, for review. The Rain page (`/pomodoro-timer-with-rain`) is drafted and stays unpublished until its gates pass: a licensed rain recording plus keyword/SERP validation (KEYWORDS.md §5). A provisional social card for it is in `public/social/`.

- **Editorial palette:** article, legal and 404 pages use a fixed dark warm palette: Love Apple's panel brown `#30251E`, cream text (13.8:1) and a light tomato link color (7.5:1). Images sit on a light mat so diagrams stay legible. Following the visitor's active theme is a possible later enhancement (option B).

#### Publishing an article or legal page

1. Resolve its `[VERIFY]`/`[PLACEHOLDER]` items and remove the review comment.
2. Set `draft: false` and add a real `publishedDate` (and `modifiedDate` on later edits).
3. Remove its path from `src/config/indexing.ts`. The SEO tests then expect it to be indexable and listed in the sitemap.

#### Publishing a landing route

Pass the SEO.md/KEYWORDS.md gates, make sure the theme's sound is a real licensed recording, set `draft: false` in its content file and `published: true` in the registry, then update the unit test that asserts nothing is published.
