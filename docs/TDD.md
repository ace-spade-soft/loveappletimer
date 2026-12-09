# Love Apple Timer — Technical Design Document

Version 2.0 · 2026-12-02 · MVP specification

## 1. Architecture

Astro static output, strict TypeScript, native CSS and browser APIs. No React/Vue, backend, database, authentication or client router. Deploy static dist/ to a CDN: Cloudflare Pages (owner decision 2026-12-08; free plan, no bandwidth charge; Netlify considered). Use npm lockfile, pinned supported Node version, Astro check, ESLint, Prettier, Vitest, Playwright, axe-core and Lighthouse CI. Select compatible stable versions during implementation. Static HTML must contain all SEO content and metadata; JS enhances timer functionality.

## 2. Repository structure

```text
src/
  assets/{backgrounds,editorial,branding}/
  components/{seo,timer,settings,branding,common}/
  layouts/{BaseLayout,TimerLayout,ArticleLayout}.astro
  pages/index.astro
  pages/[slug].astro
  pages/{pomodoro-technique,love-apple,privacy,terms,404}.astro
  content/articles/
  content/landing-pages/
  content.config.ts
  config/{site,defaults,themes,landing-pages,backgrounds,fonts,sounds,slogans}.ts
  lib/{timer,audio,storage,state,themes,slogans,browser,seo}/
  scripts/{timer-app,article-app,settings-controller}.ts
  styles/{tokens,global,timer,settings,article,typography}.css
  types/
public/{audio,fonts,icons,social}/
public/{robots.txt,site.webmanifest,favicon.svg,favicon.ico,apple-touch-icon.png,_headers,_redirects}
tests/{unit,integration,e2e}/
docs/{PRD,TDD,UI-UX,THEMES,AUDIO,SEO,KEYWORDS,CONTENT,ASSET-LICENSES}.md
AGENTS.md
```

Consolidate modules where practical; avoid empty abstractions. Configure `site: 'https://loveappletimer.com'`, `output: 'static'`, `trailingSlash: 'never'`, @astrojs/sitemap. Verify actual CDN redirect behavior and sitemap URLs; exclude drafts, 404 and nonindexable routes. Use HTTPS and apex canonical host. Unknown routes return real 404.

## 3. Theme domain model

```ts
export type AmbientSoundId = 'none' | 'ocean' | 'rain' | 'office' | 'cafe' | 'woodland' | 'kitchen' | 'library' | 'brown-noise' | 'pink-noise' | 'white-noise' | 'music-ambient' | 'music-piano' | 'music-chillout' | 'music-lofi';
export type NotificationSoundId = 'none' | 'chime' | 'zen' | 'wood' | 'bell';
export interface ThemeConfig {
  appearance: { backgroundId: string; backgroundColor: string | null; clockFontId: string; overlayOpacity: number; foregroundColor: string | null };
  audio: { ambientSoundId: AmbientSoundId; notificationSoundId: NotificationSoundId };
  timer: { focusMinutes: number; shortBreakMinutes: number; longBreakMinutes: number; sessionsPerCycle: number };
}
export interface ThemeDefinition extends ThemeConfig {
  id: string;
  name: string;
  thumbnailId: string;
}
export interface ThemeOverrides {
  appearance?: Partial<ThemeConfig['appearance']>;
  audio?: Partial<ThemeConfig['audio']>;
  timer?: Partial<ThemeConfig['timer']>;
}
export interface ThemePreferences {
  activeThemeId: string;
  overrides: Record<string, ThemeOverrides>;
}
export interface GlobalPreferences {
  ambientMuted: boolean;
  ambientVolume: number;
  notificationVolume: number;
  keepAwake: boolean;
  notificationEnabled: boolean;
  slogansEnabled: boolean;
  enabledSloganIds: string[];
}
```

Registry is immutable, typed and build-time validated. Use stable IDs. Resolve config by merging each nested group with validated overrides, not shallow merging the entire object. Remove fields equal to defaults and empty groups; derive display name from remaining differences. Never persist display name or duplicate default theme objects. Drop invalid/removed asset IDs and fall back to valid defaults. Unknown theme falls back to Love Apple. Global defaults: ambientMuted true, ambientVolume 0.5, notificationVolume 0.6, keepAwake false (proposed), notifications enabled, all six slogans enabled.

Implement pure functions `resolveTheme`, `normalizeOverrides`, `getThemeDisplayName`, `validateThemeConfig`, `restoreThemeDefaults`. Theme switch preserves all other overrides. Restore selected theme clears only its overrides, preserves global preferences and current active session, and applies timing changes prospectively. No global restore UI in MVP.

## 4. Landing page registry and routing

```ts
export interface TimerLandingPage {
  slug: string;
  themeId: string;
  preset?: Partial<ThemeConfig['timer']>;
  seo: { title: string; description: string; heading: string; socialImage: string; socialImageAlt: string };
  contentId: string;
  relatedSlugs: string[];
  published: boolean;
}
```

Astro getStaticPaths generates published routes only. Validate unique slugs, no reserved route collisions, valid theme/content/assets and related links. Render default theme and route preset into static HTML; hydrate shared timer via native TS. Each published route has unique content, metadata and self canonical. No custom theme URLs or query parameter indexing. ~~Theme selection does not change URL.~~ Owner decision 2026-12-04: explicitly selecting a theme in settings moves to that theme's page (Love Apple: home) without a reload. The below-the-fold content, title and sharing metadata are swapped in place and a history entry is added (Back/Forward restore the previous theme and page); timer, audio and the drawer continue. Customizations still never create URLs.

### Initialization precedence (proposed)

1. Validate persisted state and reconcile active timer using its stored scheduling configuration before applying new route preferences.
2. On homepage restore last selected theme and overrides; first visit uses Love Apple.
3. On specialized route select its base theme and apply route timer preset over theme defaults, then user overrides. Provide a visible restore route preset action if saved overrides differ from advertised durations. Route presets are transient and not written as user overrides; edits are explicit overrides. Route entry may update last selected theme but must not silently overwrite saved customizations.
4. If running/paused, preserve session ID, duration, remaining/deadline and current cycle length; new settings apply prospectively. If idle, initialize from effective config.
5. Educational pages never change selected theme or timing config. Native navigation restores state; audio continuity is best effort due to autoplay restrictions.

For fixed-duration landing pages, if saved overrides would undermine the page promise, present the route preset by default and offer a clear action to restore saved custom settings. Resolve this exception explicitly before publishing fixed-duration pages; initial sound-based routes use the general precedence above. Theme label reflects actual deviations from base defaults, including transient route presets if applicable.

## 5. Timer engine

DOM-independent pure scheduling logic with injected clock and event subscribers. Session types focus, short-break, long-break; status idle, running, paused. Persist session ID, cycle ID, current session duration, completed focus count, locked cycle length, current slogan, and either endTimestamp (running) or remainingMs (idle/paused). Also persist the effective timing configuration used for future transitions; this is needed for reconciliation before route/theme changes.

Use `Math.max(0, endTimestamp - Date.now())` and ceil seconds for display. Schedule UI updates at second boundaries, never decrement a counter. Format MM:SS allowing three-digit minutes. On focus completion increment count, choose long break if count reaches locked cycle length, otherwise short. On long break completion reset count and lock latest cycle length. Automatically start next session at previous scheduled deadline, not callback time. Select new slogan on new focus. Reset returns idle focus 1 with latest config; confirm if in progress.

On theme or duration change, reconcile elapsed sessions first, then apply new effective config for subsequent sessions. Preserve current session and cycle length; idle state may be reinitialized. Pausing stores remaining time; resuming creates new deadline. Reconcile on initialization, visibilitychange, pageshow, focus, storage event and scheduled callback. Skip whole expired cycles mathematically where possible; no missed chimes or historical engagement events. Handle wall-clock changes defensively; no guarantee of alarms during device lock, browser suspension or termination.

## 6. State and persistence

Single lightweight AppStore; DOM is a projection, not source of truth. Persist schema-versioned JSON under `loveappletimer:state`: theme preferences, global preferences, timer state, effective scheduling config, active route preset context if needed, revision, updatedAt, writerId. Validate at runtime; migrate previous independent settings to overrides of Love Apple if a prior schema exists. Handle corrupted data, blocked storage and quota errors; keep in-memory operation available. Write on meaningful transitions and settings edits, not each tick. Never rely on beforeunload.

Cross-tab: storage events, optional BroadcastChannel, deterministic revision/timestamp/writer ordering. Re-read latest state before mutation; use Web Locks where supported to serialize shared state changes and coordinate audio ownership. Fallback is best effort, not exactly-once. Avoid recursive writes. Explicit theme selection in another tab synchronizes the shared environment; route metadata remains static. Test simultaneous edits and stale tabs.

Validation: focus 1–180 minutes, short 1–60, long 1–120, cycle length 1–12, whole integers; volume 0–1, overlay 0–0.8 subject to contrast safeguards. Centralize validation and defaults.

## 7. Audio, backgrounds and fonts

HTMLAudioElement, local licensed MP3 baseline, preload none, loop, handle rejected play promises. One steady-state ambient source; at most two during a one-second crossfade. Notification independent. Ambient mute and both volumes global; ambient and notification family theme-specific. See AUDIO.md. Start or explicit sound action unlocks audio where permitted; selecting theme never bypasses mute. Crossfade then stop old track on switch, handle asynchronous race conditions. Mobile volume control may be restricted by platform; provide mute and system volume guidance as needed.

Astro asset processing generates responsive AVIF/WebP/fallback variants (suggested widths 640, 960, 1280, 1920, 2560). Use picture with object-fit cover, focal point, dedicated portrait compositions, empty alt for decorative images. Initial default image in HTML, eager/high priority; alternative assets load on demand; decode before swapping, ignore stale requests. Lazy thumbnails. Avoid downloading default plus restored image unnecessarily where practical without delaying initial render. Plain uses solid color and needs no image download. Self-host WOFF2, subset, tabular digits, font-display swap, lazy alternative fonts. Ensure 180:00 fits small screens. Document all asset licenses.

## 8. UI and mobile

Native CSS Grid/Flexbox, fluid typography, 100vh fallback plus 100dvh, safe-area insets, viewport-fit=cover. No zoom disabling. Minimum 44px touch targets; no hover dependency. Use height queries for landscape; allow scrolling under zoom/constrained height rather than clipping. Settings native dialog, right drawer desktop/full-width mobile, focus trap/restoration, Escape, scrollable, timer continues. Theme cards always visible, four accordions, selected-theme restore, compact legal footer. See UI-UX.md. Fullscreen feature detection; hide unsupported control. Respect reduced motion. WCAG 2.2 AA target: normal text 4.5:1, large text and essential controls 3:1, screen reader session announcements not per-second. Test contrast across every theme and allowed overlay.

## 9. SEO implementation

Reusable SEOHead.astro and typed schema builders generate metadata at build time. Every indexable page: unique title, description, absolute canonical, lang, charset, viewport, robots index/follow/max-image-preview:large, theme color, favicon, manifest. Open Graph: type, site_name, title, description, url, locale, image absolute HTTPS, secure_url, type, dimensions, alt; article publication/modification/author when factual. Twitter: summary_large_image, title, description, image, image alt; handles only if real. Dedicated 1200x630 social images. No meta keywords, fictitious authors, ratings or social IDs.

JSON-LD graph: WebSite, actual publisher (Organization or Person as appropriate), WebPage and WebApplication for tool pages; Article and visible BreadcrumbList for editorial pages. Stable @ids, actual free Offer (price 0 USD), truthful features, browser requirements. Landing pages describe same underlying application, not fictitious separate apps. FAQ schema only if valid and visible; no expectation of FAQ rich results. Escape less-than characters in serialized JSON-LD. Validate schema and applicable Google eligibility. No invented ratings or reviews.

Static semantic H1, meaningful visible copy, real anchors, descriptive image alt for editorial assets, accurate dates, canonical HTTPS URLs. Article Markdown content collections validate frontmatter and exclude drafts. Homepage remains immersive; specialized pages include useful below-fold content. See SEO.md. Robots references generated sitemap. Preview deployments access-protected or noindex via headers; robots disallow alone insufficient. Production no unintended noindex. Sitemap lastmod only when accurate. Manifest/icons support home-screen installation where available; feature-detect browser install prompt, do not promise offline use. Service worker out of scope unless proven necessary for target installation support and separately approved.

## 10. Performance budgets

Good CWV at p75: LCP <=2.5s, INP <=200ms, CLS <=0.1. Stretch 1.5s/100ms/0.02. Lighthouse targets performance 95+, accessibility/best practices/SEO 100, measured under repeatable conditions. Initial compressed HTML <30KB, JS <35KB, CSS <20KB, fonts <80KB, mobile image <200KB, total mobile transfer <400KB, audio 0KB. Desktop background 200–400KB, large desktop <600KB, thumbnails <20KB. Targets, not measured results. No third-party runtime dependency. Selective preload only; avoid duplicate requests. Update DOM only when displayed seconds change. Cache fingerprinted assets immutable, version public assets before long caching; HTML revalidate, sitemap/robots short-lived.

## 11. Hosting, security and privacy

Static CDN, HTTPS, canonical redirects, actual 404, compression, audio byte ranges, preview deployments. Security headers nosniff, strict-origin-when-cross-origin, deny framing, disable unused camera/mic/geolocation. HSTS after HTTPS verification. CSP tested against Astro output in report-only before enforcement; prefer hashes/self-hosted assets and avoid unjustified unsafe-inline. Use textContent for untrusted values. Privacy page describes localStorage, hosting logs and actual analytics. No accounts or tracking by default; optional privacy-conscious analytics isolated from timer. No personal identifiers or full stored state sent. If future embeds are added, revisit frame policy on dedicated embed route only.

## 12. Testing and CI

Unit: fake clock, all transitions, long inactivity, pause/resume/reset, settings changes, cycle-length locking, invalid data, migrations, override normalization, global mute, route precedence, slogan rotation. Integration: state/store/persistence, cross-tab races, audio ownership, asset switch races. E2E Chromium/Firefox/WebKit: first visit, all themes, edits/reverts, reload, route entry, active timer preservation, settings keyboard/touch, audio rejection, storage failure, mobile portrait/landscape, zoom. Real Android and iOS testing required; emulation not sufficient. Test 320x568, 390x844, 844x390, tablet and desktop through 2560x1440. SEO tests parse generated HTML, validate metadata, canonical, JSON-LD, social assets, links, sitemap and noindex. Performance tests ensure no unnecessary audio/background downloads. CI npm ci, astro check, lint, format check, unit, build, static SEO checks, E2E, axe and performance checks. Block release for critical failures.

## 13. Implementation order

1. Astro foundation, strict TS, CI and SEO components.
2. Theme/asset registries, global settings and override resolution with tests.
3. Timer engine, scheduling and persistence.
4. Responsive timer UI and theme-first settings drawer.
5. Audio, slogans, fullscreen and cross-tab coordination.
6. Educational content and validated landing routes.
7. Real-device QA, licensing, performance and SEO validation.
8. Production deployment and search monitoring.

AGENTS.md must instruct coding agents to read all documents in docs/ and AGENTS.md, preserve static architecture, avoid unapproved dependencies, implement incrementally with tests, document deviations and never fabricate SEO data. Definition of done: PRD acceptance criteria, theme QA, all critical tests, validated static SEO, production deployment and documented mobile browser limitations.

## 14. v2 implementation details
Use stable theme ID `love-apple`; migrate legacy `classic` keys and active ID if present. Schema version increment; map old muted/volume to ambientMuted/ambientVolume; preserve timer deadlines and overrides. Foreground null = automatic; validate hex #RRGGBB, backgroundColor only for Plain, overlay 0 for Plain; validate against registries. Photo background choices curated; no arbitrary URL. Notification volume 0–1. Keep awake global default false (proposed); request screen wake lock only running and visible when enabled; release on pause/reset/hidden, reacquire on visibility, handle rejection/release. Manifest standalone display, start_url /, scope /, icons 192/512 including maskable; no offline guarantee. Feature detect fullscreen/install, no UA branching. Add tests for separate controls, notification pairs and scope, preview cleanup, color contrast, wake lock lifecycle, legal anchors and mobile drawer. See UI-UX and AUDIO for normative behavior.
