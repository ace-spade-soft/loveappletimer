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

## Pre-launch checklist

Owner decision 2026-12-04: there is no per-page draft state before launch. Every page is a normal, indexable page in the build. These items gate **deployment** instead; clear them all before the site goes live.

**Rights and assets**

- [ ] Pixelcut (free credits, recorded 2026-12-07): save dated copies of the Terms and commercial-use pages and read their AI Generation Policy; optionally ask support to confirm free-credit use. Exclusivity is not a concern (owner decision 2026-12-07; see `docs/ASSET-LICENSES.md`).
- [x] Ambient sound sources recorded and credited on `/licenses` (2026-12-07): six Freesound CC0 recordings and Rain from Pixabay ("Relaxing Rain Sounds" by DRAGON-STUDIO, Pixabay Content License). The alert sounds are original.
- [ ] Jamendo music: refresh the playlists (`node --env-file=.env tools/jamendo-refresh.mjs`) shortly before launch, and consider confirming the build-time list approach with api@jamendo.com. The site must stay free of ads and affiliate income while music is offered.
- [x] Library photos: the garbled "ABSTRN ALGEBRA" spine was brushed out of the landscape by the owner (2026-12-07; the Study social card was regenerated), and the portrait has no university branding. Provenance follows the Pixelcut item above.
- [x] Green apple logo: generated with ChatGPT (Plus subscription) around 2026-12-05, recorded in `docs/ASSET-LICENSES.md`; trademark search done by the owner on 2026-12-07 with no relevant results. After any change to `public/favicon.svg`, regenerate icons with `node tools/generate-icons.mjs`.
- [ ] Licensed historical illustration for the Love Apple story (optional but planned).
- [x] Font and icon license notices reachable from the site: `/licenses` ("Licenses and credits", linked from Terms) with the license texts in `public/license-texts/` (2026-12-07). Add the ambient recordings' credits there once their sources are recorded.

**Content**

- [x] Owner fact-check of `/pomodoro-technique` and `/love-apple`. Love Apple: OED date confirmed (1578) and its review comment removed (2026-12-07). Pomodoro Technique: no `[VERIFY]` notes left; signed off by the owner with the release and its draft comment removed (2026-12-08).
- [x] Launch day 2026-12-08: `publishedDate` set on both articles (Article structured data and visible dates), and the Privacy and Terms effective dates moved to December 8, 2026.
- [ ] Review the seven ambience theme page texts against the final recordings (Cafe: no intelligible speech; Forest: stream and birds; Library: hushed reading room), and the four music pages against their playlists.

**Legal**

- [x] Review of `/privacy` and `/terms`: reviewed by the owner on 2026-12-08; every `[FOLLOW-UP …]` placeholder and review comment removed. A lawyer's review remains optional.
- [x] Contact address `ace@spade-soft.com` (owner decision 2026-12-08, instead of a loveappletimer.com alias); operator name "loveappletimer.com", Washington State, accepted with the owner's review on 2026-12-08.
- [x] Analytics: Cloudflare Web Analytics (owner decision 2026-12-09; cookieless, injected by Cloudflare). Privacy page section "Visitor statistics" added, effective December 9, 2026; CSP allows its script and reporting endpoint.

**Audio listening pass**

- [ ] Kitchen done (2026-12-07: clangs at 2:58 and 3:17 cut, other loud moments softened ~8 dB, approved by the owner; some clutter kept on purpose). Still to listen: Office spikes and seam; the Office loop seam (Woodland's gap on the first loop fixed by preloading the next pass, confirmed by the owner in Chrome, 2026-12-07); overall balance.
- [x] Re-encodes done 2026-12-07: Ocean 128 kbps stereo (6.7 → 2.7 MB), Office and Cafe 96 kbps mono.

**Testing and deployment** (milestones 7–8)

- [ ] Real devices: Android Chrome, iPhone Safari, desktop Safari/Chrome/Firefox; zoom, landscape, background-tab chimes, home-screen install.
- [ ] Push to GitHub so CI runs (including WebKit); consider Git LFS for media first.
- [x] Deployed to Cloudflare Pages (owner decision 2026-12-08) at https://loveappletimer.com, built from GitHub `main`. Verified 2026-12-09: www → apex (Redirect Rule) and http → https (Always Use HTTPS), clean-URL redirects, real 404, audio byte ranges (206 from Cloudflare's cache on the real domain; the pages.dev address ignores ranges), CSP enforced, HSTS added.
- [ ] Search Console and Bing Webmaster Tools with the sitemap.

## Implementation notes and deviations

Minor defaults and deviations, recorded per AGENTS.md:

- **Build format:** `build.format: 'file'` emits `/page.html` so Cloudflare Pages serves `/page` without trailing slashes, matching `trailingSlash: 'never'`. Verified on the live site: `/page/` and `/page.html` redirect (308) to `/page`.
- **Inline CSS disabled:** `inlineStylesheets: 'never'` keeps the CSP free of `'unsafe-inline'` styles. Revisit if the extra stylesheet request hurts LCP.
- **CSP enforced** in `public/_headers` since 2026-12-09, after a report-only check of every page and the main interactions on the live site. It allows Cloudflare Web Analytics (script and reporting endpoint). HSTS: one year with subdomains, no preload.
- **www → apex and http → https** are configured at the Cloudflare zone level (`_redirects` cannot match hostnames): a proxied placeholder `AAAA www 100::`, the "Redirect from WWW to root" Redirect Rule, and Always Use HTTPS. http://www takes two hops.
- **Indexing:** only `/404` is `noindex` ([src/config/indexing.ts](src/config/indexing.ts)); every other page is in the sitemap. The SEO test fails if robots metadata and the sitemap disagree.
- **Article JSON-LD** is emitted only for published guides with real dates. Drafts get WebPage and BreadcrumbList only. The author is the publishing organization; no individual author is invented.
- **Publisher:** Organization "Love Apple Timer" in JSON-LD; the legal pages name the operator as loveappletimer.com, Washington State, USA.
- **Landing registry** ([src/config/landing-pages.ts](src/config/landing-pages.ts)) is empty: sound-specific routes need real audio and SEO validation first. `[slug].astro` generates nothing until entries are published.
- **Icons:** Lucide SVG paths are copied inline (v1.86.0, ISC; license in `src/components/common/icons/`) instead of adding a dependency.
- **Provisional assets:** the social cards are provisional (the green apple logo of 2026-12-05 replaced the provisional tomato mark); the background photos await provenance and rights review. See [docs/ASSET-LICENSES.md](docs/ASSET-LICENSES.md).
- **pages.dev copy:** https://loveappletimer.pages.dev serves the same build without a noindex header; every page's canonical URL points to loveappletimer.com.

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

- **H1 placement:** the H1 ("Free Online Focus Timer", "Pomodoro" removed 2026-12-05) opens the section just below the timer viewport. The first viewport matches the approved references (no heading text over the photo), and the H1 is still visible, static and first in the heading order.
- **Fonts:** Latin WOFF2 files from the Fontsource 5.3.0 builds of the official families (OFL 1.1, licenses in `src/assets/fonts/licenses/`): Inter 300/400/400 italic, Cormorant Garamond 400, Outfit 300, IBM Plex Mono 400, Nunito Sans 300 (replaced DM Sans on 2026-12-04, whose digits are proportional and made the countdown jitter; an E2E test now checks every clock font for tabular digits). The wordmark uses Inter 400 instead of 500 to stay within the 80 KB first-load font budget (about 72 KB on a first visit). Alternative clock fonts download only when used, for example when the theme cards are shown.
- **Office zero:** IBM Plex Mono draws a dotted zero, which is unslashed but not plain, and the font has no plain-zero alternate. Kept pending visual review; switching Office to another monospace font is a small change.
- **Theme variables without inline styles:** `/theme-vars.css` is generated from the registry at build time, holding each theme's default CSS variables and the portrait focal points. The server-rendered page paints the route's theme with no inline `style` attributes (CSP). Customizations are applied with CSSOM `setProperty`, which CSP allows.
- **No theme flash on reload:** `/boot.js` (under 1 KB, generated from the registry, render-blocking, same-origin so CSP-safe) reads the saved state before first paint. It marks `<html>` with the theme and background being restored. CSS then hides the server-rendered default photo, applies the restored theme's colors and hides the countdown until the timer script has restored it (with a 3 s safety timeout). Trade-off: for returning visitors on a non-default theme, the browser may still download the default photo it found in the HTML.
- **Theme switching:** font, colors and photo change together. The switch waits for the new photo to decode, but at most 600 ms. Hovering, focusing or touching a theme card starts loading its photo early. Measured on the production build with a throttled 1.6 Mbps / 150 ms connection: 1.4 s without hover, 0.34 s after a 1 s hover, instant once preloaded. In `astro dev` the first switch is much slower because images are generated on demand.
- **Portrait screens** (3:4 or taller) get a dedicated portrait photo (9:16, served up to 1440 px wide); other screens get the landscape photo (up to 2560 px; all masters are 3840×2160 / 2160×3840 WebP since 2026-12-06). A theme without a portrait file falls back to cropping its landscape photo at the background's `focalX`. All eleven image themes (seven photo, four illustrated) have portrait art.
- **Contrast:** each photo's light-biased average tone behind the clock (precomputed from the background images; the lighter of the landscape and portrait versions is used), darkened by the overlay, estimates the backdrop. Below 4.5:1 the drawer shows a warning and a soft local backing appears behind the text and controls. The user's chosen color is never changed. All seven default themes pass, and a unit test checks this.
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

Originally drafted with `noindex`; since 2026-12-04 all of these pages are published in the build (see the pre-launch checklist).

- **Articles** (`src/content/articles/`): the Pomodoro Technique guide and the Love Apple story are full articles with numbered sources. The facts were researched on 2026-12-02 from primary or peer-reviewed sources where possible: Cirillo's own 2006/2007 text, the publisher's page, van Andel et al. 2022 (_PeerJ_) and the cited studies. They avoid claims that common web copy gets wrong or that sources don't support: no "1987" or "in Rome" for Cirillo, Mattioli's 1544 first mention versus his 1554 "pomi d'oro", every "why love?" theory presented as unproven, the pewter story called unproven, and research on benefits presented as modest and mixed. Remaining `[VERIFY]` items are listed in HTML comments at the top of each file. The Pomodoro guide includes an original SVG cycle diagram (`src/assets/editorial/pomodoro-cycle.svg`) and a visible FAQ (no FAQ schema). The Love Apple story still needs a licensed historical illustration.
- **Legal** (`privacy.md`, `terms.md`): written from what the code actually stores and sends; reviewed by the owner on 2026-12-08, when the follow-up placeholders and review comments were removed. Owner decisions on 2026-12-02, originally flagged for follow-up in each file's review comment:
  - The operator is listed as "loveappletimer.com", Washington State, USA, with no street address.
  - Governing law is the State of Washington.
  - The contact address is `ace@spade-soft.com` (set in `src/config/site.ts`; owner decision 2026-12-08, replacing the interim Gmail address).
  - The hosting provider is not named; a generic "Technical data" note says servers receive IP addresses to deliver pages.
  - Analytics: originally "none"; since 2026-12-09 Cloudflare Web Analytics, described in the "Visitor statistics" section.
  - Effective date: December 8, 2026 (launch day; drafted with December 3). The trademark wording follows Cirillo's official sites.
  - The contact email was removed from the JSON-LD publisher node; it is optional there and mostly attracts scrapers. It still appears in the visible Contact links.
- **Homepage** below-the-fold copy now covers how to start, the standard cycle and customization (CONTENT.md brief).
- **Landing routes:** copy lives in a `landingPages` content collection; the typed registry holds SEO metadata and the `published` flag. Build-time validation covers slugs, reserved routes, themes, presets, related links and content references. The `published` flag remains for future pages (unpublished entries render only in `astro dev`, with a draft banner and `noindex`); all eleven theme pages are published (see "Theme landing pages" below).

- **Editorial palette:** article, legal and 404 pages use a fixed dark palette: the brand charcoal `#242424` (as below the timer on the home page; owner request 2026-12-05, was Love Apple's panel brown `#30251E`), cream text (14.3:1) and underlined light apple green links (`#B4E819`, 10.7:1; was light tomato until 2026-12-05). Images sit on a light mat so diagrams stay legible. Following the visitor's active theme is a possible later enhancement (option B).

### High-resolution photo masters (2026-12-06)

- **New masters:** all seven photo themes now use 3840×2160 / 2160×3840 WebP files, like the illustrations; the old 2048 px JPEGs are gone. Landscapes match the earlier compositions; the portraits are reframed.
- **Contrast:** tones re-measured from the new files. The reframed Love Apple and Ocean portraits are brighter behind the clock, so their dimming rose to 0.45 (from 0.35 and 0.25); the other themes pass unchanged. Dimming is one value per theme, so Love Apple's desktop view is slightly darker than before.
- **Weight (measured):** Love Apple 116 KB desktop / 117 KB phone; Cafe 175 / 183 KB; Ocean 302 KB desktop (within the 200–400 KB desktop budget) but 269 KB on a 3x phone, over the 200 KB mobile target (detailed surf and sand); accepted by the owner (2026-12-06).
- **Source:** the existing photos upscaled with Upscayl.

### Background photo update (2026-12-03)

- **New set:** the owner supplied matching landscape (2048×1152) and portrait (1152×2048) photos for all six themes in `src/assets/backgrounds/`, generated with Pixelcut. The old provisional folder is gone.
- **Resolution:** below the recommended masters (3840×2160 landscape, at least 1440×3200 portrait); accepted by the owner for now. The pipeline already generates up to 2560 px landscape and 1440 px portrait, so larger files will simply drop in. Measured transfer: 106 KB (1440×900 desktop), 115 KB (Retina laptop), 122 KB (phone at 3×), all within budget.
- **Contrast QA:** tones were re-measured. The new Love Apple kitchen is lighter behind the clock, so its default overlay rose from 0.25 to 0.35 (the cream text now meets 4.5:1). The other themes pass at their proposed overlays.
- **Art-direction notes for a future pass:** the Love Apple clock sits over the busiest part of the scene (pot, stove, tiles), where THEMES.md asks for calm space. Ocean is a daytime scene rather than dawn. The Cafe pair shows small figures in the piazza (none prominent), and the landscape has a readable "Gelato Pasticceria" shop sign (THEMES.md asks for no text).
- **Social cards** were regenerated from the new Love Apple and Rain landscapes.

### Ambient recordings (2026-12-03)

- **Files:** `src/assets/audio/ambient/{kitchen,rain,ocean,cafe,office,woodland}.mp3`, supplied by the owner. They play in every build, so the "(dev placeholder)" and "(coming soon)" labels apply only to sounds without a file. Other files in that folder are ignored and not bundled.
- **Kitchen** (owner decision 2026-12-03) is a new tenth ambient sound and the Love Apple theme's default (THEMES.md had none; THEMES, AUDIO and PRD are updated). The file has a ~6 s quiet intro and a ~5 s quiet stretch near the end, so it loops from 6.5 s to 6.5 s before the end (`loopStartS`/`loopEndTrimS` in `src/config/ambient-files.ts`). Its loudest moments (around 2:58 and 3:17) are about 25 dB above average; the limiter softens them, but they need a listening check. Ambient is muted by default, so first-time visitors don't hear it until they unmute. Users who never customized Love Apple's sound get Kitchen; anyone who chose another sound keeps it.
- **Streaming loop:** recordings are never fully decoded into memory, which would take about 60–100 MB for a 3–5 minute stereo file on a phone. Each streams through an HTMLAudioElement into Web Audio. Two elements alternate, with a 3 s equal-power crossfade at the loop point. That hides MP3 encoder padding gaps and level jumps at the seam. Only the first element preloads; the second loads at its first handover, normally from the HTTP cache. Loop handovers are driven by media `timeupdate` events, which keep firing in background tabs. Since 2026-12-07 the next player starts loading 15 s before the handover (owner heard a short gap at the end of Woodland; the file itself is seamless and the handover tested clean, so this guards against a late-loading second player).
- **Loudness:** each file has a measured gain trim to −28 dBFS RMS (lowered from −22 after the first listening test) (`src/config/ambient-files.ts`), followed by a gentle limiter (−6 dB threshold) so boosted quiet files can't clip on peaks. The generated noises were lowered to the same range. The ambient volume slider uses a perceptual curve (gain = volume²), so the default 40% (lowered from 50% on 2026-12-07) is about −16 dB. Re-measure with `node tools/analyze-ambient.mjs` after replacing a file. Levels are RMS-based, not perceptual, so confirm by listening.
- **Measured 2026-12-03:**

  | File     | Length | Format               | Level    | Peak     | Trim     | Notes                                                                                                                                                                                                                                                                                                          |
  | -------- | ------ | -------------------- | -------- | -------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | kitchen  | 5:22   | stereo ~109 kbps VBR | −44.8 dB | −10.1 dB | +13.7 dB | Quiet intro/outro skipped by loop points. Clangs at 2:58 and 3:17 cut by the owner; the remaining loud moments (0:43, 4:27, 0:55, 1:44…) softened ~8 dB by gentle compression (threshold −22 dB, 3:1), everyday level unchanged (2026-12-07). Trim kept at +13.7 (the RMS-based +16.8 is skewed by the clangs) |
  | rain     | 3:00   | stereo 128 kbps      | −33.1 dB | −1.6 dB  | +5.1 dB  | On spec                                                                                                                                                                                                                                                                                                        |
  | woodland | 2:07   | stereo ~128 kbps VBR | −43.3 dB | −21.0 dB | +15.3 dB | Shorter than the 3–5 min spec                                                                                                                                                                                                                                                                                  |
  | office   | 1:41   | mono 96 kbps         | −43.3 dB | −3.9 dB  | +15.3 dB | Short. Peaks 40 dB above average (sudden sounds?) and an 8 dB level jump at the seam. Re-encoded 2026-12-07 (2.4 → 1.2 MB)                                                                                                                                                                                     |
  | ocean    | 2:47   | stereo 128 kbps      | −20.7 dB | −3.0 dB  | −7.3 dB  | Re-encoded 2026-12-07 (6.7 → 2.7 MB)                                                                                                                                                                                                                                                                           |
  | cafe     | 4:56   | mono 96 kbps         | −42.0 dB | −23.3 dB | +14.0 dB | Re-encoded 2026-12-07 (7.1 → 3.6 MB)                                                                                                                                                                                                                                                                           |

- **Gates:** the Rain landing page's "real sound" requirement is met technically, pending the recordings' rights review.

### Library theme and /study-timer (2026-12-04)

- **Why:** students are a named audience and "study timer" is the largest verified keyword in the study cluster. Owner decision 2026-12-04: a Library theme backs `/study-timer` instead of reusing Cafe or Forest.
- **Defaults:** Cormorant Garamond, foreground `#F7EEE2`, overlay 0.35, panel `#2A221D`, Library ambience, Chime alerts, 25/5/15 × 4. The font is reused rather than adding a new one; a dedicated serif is a possible later option.
- **Contrast:** tone `#906F5C` (re-measured after the portrait update, 2026-12-04) measured from the region behind the clock with the same light-biased method as the other photos (about 1.33× the region mean of the lighter image). 0.30 already passed AA; 0.35 was chosen so the hollow cycle pills stay legible over the bright rose window on desktop.
- **Ambient:** `library.mp3`, stereo 128 kbps, 3:04, −43.5 dB RMS, peak −25.2 dB, trim +15.5 dB, seam levels matched (−43.7/−43.4 dB), so no loop points are needed. Owner decision 2026-12-04: Library plays 6 dB below the common level (trim +9.5 dB, about −34 dBFS), because a library should sound quieter than an office. Level approved by the owner after listening (2026-12-04).
- **Page:** `/study-timer` with original copy, social card cropped from the landscape photo, linked from every other theme page's Explore list.
- **Art direction:** see the Library row in `docs/ASSET-LICENSES.md` (students in the scene, readable text, UW backpack).

### Explore links (2026-12-06)

The Explore section below the timer has three groups: **Focus environments** (theme pages with photo or solid backgrounds), **Focus with music** (illustrated themes) and **Learn & discover** (the two articles). Each page leaves out its own link, and empty groups are hidden (`src/components/common/ExploreLinks.astro`, which takes the page's `currentPath`). Links use one-word labels (`navLabel` in the landing page registry: Rain, Office, Lo-fi…) in a centered three-column grid, one column on phones, each row one 44 px touch target; the page headings keep the full descriptive titles.

### Illustrated themes (2026-12-06)

- **What:** Twilight Bar (Piano music), Attic Study (Lo-fi), Golden Hour (Chillout) and Starlight Camping (Ambient), from owner-supplied anime-style WebP masters (3840x2160 / 2160x3840). Theme cards are grouped as Photo, Illustrated and Background (Minimalist, at the bottom); the background picker as Photo and Illustrated (`style` on each image background). Each has a landing page named after its music (`/focus-timer-with-piano-music`, `-lofi-music`, `-chillout-music`, `-ambient-music`), with original copy and a social card cropped from the landscape image.
- **Defaults:** see the THEMES.md table. Tones measured like the photos; Golden Hour needs 0.40 dimming for its bright sunset, the others 0.25–0.30.
- **Weight:** variants are capped at 2560 px (landscape) and 1440 px (portrait), as for the photos; larger masters no longer add a full-size variant. Measured on a 390 px phone at 3x: 182–205 KB per background, similar to the Library photo (193 KB). Starlight Camping is 5 KB over the 200 KB mobile target; accepted by the owner (2026-12-06). Desktop 1440x900: about 200–230 KB.
- **Provenance:** generated with ChatGPT and upscaled with Upscayl (see ASSET-LICENSES).
- **Accepted:** on phones the Attic Study student's head sits behind the clock. Still legible; the owner prefers this over moving the clock or regenerating the image (2026-12-06).

### Music from Jamendo (2026-12-04)

- **What:** four opt-in music choices in Settings → Sound ("Music (via Jamendo)"): Ambient, Piano, Chillout and Lo-fi music, 22–33 owner-picked tracks each (about 1.5–2 hours per playlist). The four illustrated themes (2026-12-06) default to one playlist each; sound stays muted until the visitor turns it on. Details and terms in `docs/AUDIO.md`.
- **Curating:** `node --env-file=.env tools/jamendo-candidates.mjs [perPool] [--pools=piano,lofi]` builds a listening page at `tools/out/jamendo-review.html` (gitignored; open it as a file). It searches calm instrumental tracks and skips titles or tags that mention dark, scary, horror and similar moods. Ticks are saved in the browser and exported with "Download selection"; the chosen IDs go in `src/config/music-selection.json`.
- **Refreshing:** `node --env-file=.env tools/jamendo-refresh.mjs` writes `public/music/<playlist>.json`, measuring the loudness of new tracks (`--remeasure` for all). Commit the result. The build never calls Jamendo, so CI needs no key. Tracks removed from Jamendo are reported and dropped; a unit test checks the files against the selection.
- **Key:** `JAMENDO_CLIENT_ID` in `.env` (gitignored). Jamendo's terms call it private. Both tools refuse to write output that contains it. Audio URLs carry only an opaque, unvalidated `from=` token.
- **Playback:** a plain media element, because Jamendo's audio server sends no CORS headers (Web Audio would be silent). Shuffled without repeats, fades, resumes where paused, per-track loudness (each track's measured `rmsDb` turned down to a −20 dBFS music target; tune `MUSIC_TARGET_DB` in `src/lib/audio/music.ts` by ear, no re-measuring needed), skips failed tracks and reports a fully failed playlist as unavailable. iOS ignores element volume, so music there follows the device volume. The settings note says so.
- **Next song (2026-12-06):** a small fast-forward button at the end of the credit line (tooltip "Next song") skips to the next track with a 0.25 s fade. It shows only while music plays; there are no other player controls.
- **Credit and privacy:** the timer shows "♪ Title by Artist · CC symbols · via Jamendo" while music plays. The license appears as Unicode CC symbols in the text color (4–6 KB font subsets of Noto Sans Symbols 2 and Noto Sans Math), since CC's Trademark Policy allows its marks through Unicode but not as recolored icon files; the tooltip and accessible name spell it out. The privacy policy has a "Music from Jamendo" section, and the CSP allows `media-src https://*.storage.jamendo.com`.

### Pop-out timer (2026-12-04)

- **What:** a utility button (left of fullscreen, grouped with it by a small gap) opens an always-on-top Document Picture-in-Picture window with the current photo and theme colors, session label, cycle pills, countdown, Start/Pause and Skip. Reset stays in the tab (its confirmation dialog doesn't fit a small window).
- **How:** `src/scripts/pip-window.ts` builds the window from copies of the tab's elements and stylesheets. It is a second view, not a second timer: the tab's controller renders into every open view, and the window's buttons call the same handlers. Theme variables and the active photo layer are mirrored with MutationObservers, so theme switches follow into the window. Audio stays in the tab. Closing the tab closes the window.
- **Size:** requests 340×220; the browser chooses the position (bottom right by default in Chrome) and remembers user moves and resizes. The clock scales to the window; tested down to 240×160. Window buttons are 36 px (desktop-only window; above WCAG's 24 px minimum, below the 44 px touch target used elsewhere).
- **Support:** Chrome/Edge/Opera 116+ and Firefox 151+ on desktop. Hidden on Safari and mobile, like fullscreen where unsupported. A video Picture-in-Picture fallback for Safari is a later option.

### Sound after navigation (2026-12-06)

Going to an article is a full page load, which always ends the old page's audio. On returning with sound on, `tryResumeSound()` in `timer-app.ts` (also on back/forward-cache restores) starts it right away where the browser allows: Chromium does after a click on the previous same-site page, such as the article's "Timer" link. Otherwise the sound button shows a waiting state (gentle pulse, tooltip and name "Resume sound"), and the first click or key press anywhere resumes the sound. A click on the sound button itself resumes instead of muting. Music continues the same song: on `pagehide` the player's position (playlist, track, seconds) goes to session storage, and the next page starts that track there with a media fragment (`#t=`), ignoring positions older than ten minutes. The player also reports when the browser pauses or blocks it (back/forward cache, no gesture yet), which shows the waiting state instead of a silent "playing" button; a restored page re-applies sound on `pageshow`. Music does not wait for the Web Audio context (it uses its own media element), and the active theme's playlist JSON is preloaded, so a click calls `play()` synchronously inside the click: one click resumes it even in strict browsers (Safari) and after a back/forward-cache restore. A resume click doesn't open the volume slider. E2E tests cover both paths (Firefox waits, Chromium resumes), the same song after an article round trip, browser Back, and a simulated back/forward-cache restore (automated browsers skip that cache).

### Volume control on the timer (2026-12-03)

The sound button stays a one-tap mute toggle (PRD: muting is a quick action). A small ambient volume slider floats above it and never shifts the layout. It appears on hover (pointer devices only), whenever the button or slider has keyboard focus (Tab moves from the button to the slider), and for 4 s after a tap on touch screens. Moving the slider while muted unmutes, as in most players. As on YouTube, dragging to 0 mutes (muted icon), muting with the button shows the slider at 0, and unmuting restores the last level you settled on, or the 40% default if that level was under 10%. Keyboard focus keeps the slider open; after a mouse or touch adjustment it hides 4 s after the last change. The slider and the Settings → Sound volume control the same global setting.

### Theme landing pages (2026-12-04)

Owner decision: one route per theme (Love Apple added 2026-12-07 as `/focus-timer-with-kitchen-sounds`; `/` is the default theme's front door), published **all together or not at all**, with no per-theme keyword gate. Measured volumes are tiny (for example "pomodoro rain": 10–60 a month globally, KD 45, results dominated by YouTube), so these pages are a low-cost long tail, not a traffic engine.

| Route                              | Theme             | Angle                                                                    |
| ---------------------------------- | ----------------- | ------------------------------------------------------------------------ |
| `/focus-timer-with-kitchen-sounds` | Love Apple        | Sunlit Italian kitchen, simmering sounds; the love apple name            |
| `/focus-timer-with-rain-sounds`    | Rain              | More than a rain video: real timer, own lengths, rain through breaks     |
| `/focus-timer-with-ocean-sounds`   | Ocean             | Rhythm of waves; good-for list                                           |
| `/focus-timer-with-cafe-sounds`    | Cafe              | Cafe feeling at home, no music or conversation                           |
| `/deep-work-timer`                 | Office            | 50/10/20 longer sessions and why                                         |
| `/focus-timer-with-forest-sounds`  | Forest            | Forest scene and sounds; break ideas; not affiliated with the Forest app |
| `/minimalist-focus-timer`          | Minimalist        | Nothing but the time; color choices; no image download                   |
| `/focus-timer-with-piano-music`    | Twilight Bar      | Illustrated jazz café at dusk; calm piano playlist; Jamendo credit       |
| `/focus-timer-with-lofi-music`     | Attic Study       | Illustrated attic study at night; lo-fi playlist with breaks built in    |
| `/focus-timer-with-chillout-music` | Golden Hour       | Illustrated sunset terrace; chillout playlist                            |
| `/focus-timer-with-ambient-music`  | Starlight Camping | Illustrated lakeside camp under the stars; ambient playlist              |

Each page has unique copy (about 330–400 words, its own structure, a short FAQ), metadata and a 1200×630 social image (crops of the theme photo; Minimalist uses a generated solid card). All six are published in the build and linked from the "Explore" section.

- **URLs (2026-12-05):** theme pages moved from `pomodoro-…` to `focus-…` addresses (`/focus-timer-with-rain-sounds`, `-ocean-sounds`, `-cafe-sounds`, `-forest-sounds`, `/minimalist-focus-timer`) to reduce use of the Pomodoro® trademark. Not launched yet, so no redirects. `/pomodoro-technique` is unchanged.
- **Naming (2026-12-04):** the Plain theme's display name is now **Minimalist** (its internal ID stays `plain`, so saved customizations carry over). The Forest page moved from `/nature-pomodoro-timer` to `/focus-timer-with-forest-sounds`, matching the Rain/Ocean/Cafe pattern. "Nature" describes several themes (and any future ones), not one. Theme names describe the scene; URLs describe what people search.

- **Selecting a theme moves to its page (2026-12-04, owner decision, overriding TDD §4):** choosing a theme in settings replaces the URL with that theme's page (Love Apple → `/`). The below-the-fold content, tab title and sharing metadata are swapped in place by fetching the static page, so there is no reload: timer, sound and the open drawer continue. Each selection adds a history entry, so Back and Forward return to the previous theme and page (the entry stores its theme ID; `popstate` restores it). Only buildable pages are targeted. Changes adopted from other tabs and restoring defaults don't navigate. If the fetch fails (offline), the theme still changes and the URL stays.

- **Default theme Cafe (2026-12-08):** first visits open with Cafe (`DEFAULT_THEME_ID`), and `/` is now Cafe's front door: returning Cafe visitors stay on `/`, and choosing Cafe on `/` doesn't navigate. Love Apple is a regular theme with its Kitchen page. Saved themes are unaffected. Social cards (2026-12-08): every theme page's card is cropped from its own current background, and the default card (homepage, articles, legal pages) from Cafe's.
- **Love Apple page (2026-12-07):** `/focus-timer-with-kitchen-sounds`, listed first as "Kitchen" under Focus environments, so every theme has a page and an Explore link. (It was also `/`'s front-door theme until 2026-12-08; see the Cafe default above.)
- **Homepage opens the saved theme's page (2026-12-04):** on `/`, if the restored theme has its own page, that page is swapped in place and the history entry replaced (`history.replaceState`), so Back doesn't bounce through `/`. Love Apple and first visits stay on `/`. Theme pages opened directly keep their own theme. Crawlers have no saved state and always see the regular homepage.

- **Links to theme pages switch in place (2026-12-04):** clicking a theme page link (for example in "Explore") is handled like choosing that theme in settings: no reload, so the timer and ambient sound continue, a history entry is added and the view scrolls back to the top. Ctrl/Cmd/Shift/Alt-click, middle-click and links with a `target` keep normal browser behavior. Without JavaScript these are ordinary links.

### Bell alert regenerated (2026-12-04)

Bell and Chime played the same notes in nearly the same timbre. Bell is now a struck metallic bell generated by `node tools/synth-bell.mjs` (original synthesis, needs ffmpeg). It uses inharmonic bell partials (hum, tierce, nominal and upper partials, each decaying at its own rate), detuned pairs for shimmer and a short strike transient, in its own register (G4/B4, between Zen's C4/E4 and Chime/Wood's C5/E5). It keeps the shared motif: falling third when focus ends, rising when a break ends. It is loudness-matched to Chime and fades to silence in 3 s. Mono MP3, 128 kbps, 44.1 kHz, like the other alerts.
