# Love Apple Timer — Product Requirements Document

Version 2.0 · 2026-12-02 · MVP specification

Domain: https://loveappletimer.com

## 1. Vision

Fall in love with focus. Love Apple Timer is a free, immersive, browser-based Pomodoro timer. Its distinguishing feature is a collection of curated focus environments that combine photography, clock typography, ambient audio and timer rhythms. Choose an atmosphere, make it yours, and start focusing. No registration, onboarding, dashboard or task management.

## 2. Experience and audience

Designed for students, developers, writers, remote workers and anyone seeking distraction-free focus. Prioritize calmness, immediate usability, mobile usability, accessibility, performance and organic discovery. The timer remains the dominant visual element; themes are the centerpiece of personalization, not a reason to clutter the main screen.

## 3. Pages and navigation

- `/`: full-viewport timer; restore last selected theme on return, Cafe on first visit (owner decision 2026-12-08; previously Love Apple).
- `/pomodoro-technique`: educational guide, accessible through the bottom-right tomato icon.
- `/love-apple`: historical brand story, accessible through the top-left logo.
- Theme landing pages: functional timer with a route-specific initial theme and useful supporting content below the first viewport; see SEO.md.
- `/privacy` and `/terms`: editorial legal pages; Contact is `mailto:ace@spade-soft.com` (owner decision 2026-12-08; originally planned as hello@loveappletimer.com). Links in settings footer and editorial footer; legal links open in the same tab (owner decision 2026-12-06; coming back resumes the timer and its music).
- All navigation uses real links. Educational pages link back to the timer and to relevant themes. No timer reset on navigation.

## 4. Main timer interface

Full-viewport calming background; centered large digital countdown, session label (Focus, Short Break, Long Break), Start, Pause and Reset controls. All three controls remain separate and fixed in position; idle enables Start only, running enables Pause and Reset, paused enables Start and Reset. Top left: clickable LoveApple logo and optional rotating slogan. Bottom right on desktop, bottom center on narrow viewports: fullscreen (where supported), sound mute, settings and tomato information link. No conventional navbar on the timer. The settings drawer opens directly to theme selection. Provide a visible, understated page heading and meaningful accessible product description without keyword stuffing.

## 5. Theme-first personalization

The initial catalog contains Love Apple, Rain, Ocean, Cafe, Office, Forest, Library (added for students, owner decision 2026-12-04) and Minimalist (renamed from Plain, owner decision 2026-12-04), plus four illustrated themes paired with music (owner decision 2026-12-06): Twilight Bar, Attic Study, Golden Hour and Starlight Camping. Theme cards are grouped as Photo, Illustrated and Background (Minimalist, at the bottom); background images as Photo and Illustrated. See THEMES.md for proposed defaults. Each theme includes background, clock font, foreground color, overlay (photo only), ambient and notification sound, focus duration, short break, long break and number of focus sessions per cycle.

- Theme cards show thumbnail, name and focus/break rhythm; selecting a card applies its configuration immediately except for active timer timing rules below.
- Four accordion sections (Appearance, Timing, Sound, Slogans) expose editable fields; theme cards always visible above them. Changes save automatically.
- A modified theme displays `Custom Rain`, `Custom Cafe`, etc. The name is derived from actual differences from the predefined configuration.
- Store one customized variant per base theme. Switching away preserves it; switching back restores it. No Save As or custom naming workflow in MVP.
- Restore theme defaults clears that theme's overrides only. Returning all fields to defaults removes the Custom prefix.
- Global preferences: ambient mute and volume, notification enable and volume, wake-lock preference, slogan visibility and enabled slogans. These never change the theme name.
- Sound choice is editable within a theme; muting is a separate quick action. Default global mute is on for first visits; playback requires user interaction.
- No global restore control in the MVP drawer; restore selected theme only. Never reset an active countdown implicitly.

## 6. Timer behavior

Standard rhythm: 25-minute focus, 5-minute short break, 15-minute long break after every fourth focus. Repeat automatically until paused or reset. A standard complete cycle is 130 minutes. Themes may provide different durations (Office proposes 50/10/20). All durations and cycle length are editable.

- Start begins or resumes; Pause freezes remaining time; Reset returns to first focus, idle, with latest effective configuration. Confirm reset if a cycle is underway.
- Skip (owner decision 2026-12-04) ends the current session immediately and starts the next one running, as if it had completed: a skipped focus counts toward the cycle. No completion sound; the new session is announced. Available while running or paused, no confirmation.
- On focus completion increment focus count and select short or long break. On long break completion reset count and begin next cycle.
- Theme switch while idle applies all settings immediately. While running or paused, update visuals and audio immediately, preserve current session duration and remaining time; new durations apply to subsequent sessions, cycle length at next cycle boundary.
- Timer continues logically across reload, navigation, background tabs and device sleep. Recover using timestamps; do not replay missed alerts. Browser suspension may prevent timely sound playback.
- Pop-out timer (owner decision 2026-12-04): a small always-on-top window showing the background, session label, cycle pills, countdown, Start/Pause and Skip, so users can keep an eye on the clock while working in other apps. It is a second view of the tab's timer. Desktop browsers with Document Picture-in-Picture only (Chrome/Edge 116+, Firefox 151+); hidden elsewhere. A Safari fallback via video Picture-in-Picture is a later option.
- Display countdown in tab title when active. No per-second screen reader announcements; announce session changes.

## 7. Audio

None, Kitchen, Rain, Ocean, Cafe, Office, Woodland, Library, Brown noise, Pink noise and White noise (Kitchen added for Love Apple, owner decision 2026-12-03; Library for the Library theme, 2026-12-04). Loop licensed local tracks or generate colored noise locally; load on demand. Ambient continues when paused or reset. Ambient mute and volume are global; notification family is theme-specific, enable and volume global. Four families: Chime, Zen, Wood, Bell, plus None. Music (owner decision 2026-12-04): four opt-in Jamendo playlists (Ambient, Piano, Chillout, Lo-fi music) as additional ambient choices, credited on the timer while playing; the site stays non-commercial while they are offered (see AUDIO.md). Descending notes signal focus completion, ascending notes break completion. See AUDIO.md. Handle browser autoplay restrictions without blocking timer operation. Full-page navigation may interrupt audio; allow explicit resume.

## 8. Branding and slogans

Stylish clickable love apple logo (a green heart-shaped apple, owner decision 2026-12-05, replacing the tomato), favicon and warm minimalist identity. Proposed palette: tomato red #E75246, leaf green #43845B, warm cream #FFF4EB, charcoal #242424. Display a slogan on first load and rotate at each new focus session, retaining it through the following break. Avoid consecutive repeats when possible. Global toggles for each slogan and all slogans; logo remains visible.

- Fall in love with focus.
- Make time for what matters.
- Focus with a little love.
- Love your time.
- Small apple. Big focus. (replaced "Little tomato. A lot of focus.", owner decision 2026-12-05)
- Do what you love. Focus on what matters.

## 9. Settings drawer

Header “Make it yours.”; theme cards first, then Appearance, Timing, Sound, Slogans accordions; restore selected theme and compact Privacy · Terms of Service · Contact footer. No About or separate theme navigation. See UI-UX.md. Provide previews, accessible controls, immediate feedback and restore actions. Right-side modal drawer on desktop; full-width on mobile; scrollable, Escape/close button, focus restoration, no interruption to timer. Settings save automatically.

## 10. Educational content

Pomodoro guide: origin (Francesco Cirillo, tomato-shaped kitchen timer), how to use the technique, standard cycle, practical examples, benefits and limitations, FAQ, links to official resources/Wikipedia as appropriate, relevant images and timer CTA. Briefly connect pomodoro (Italian for tomato) to love apple.

Love Apple story: historical term for tomato, European history, French pomme d'amour, distinguish documented history from disputed etymology, connect to Pomodoro and brand. Include licensed historical illustrations, sources and timer CTA. Both pages use readable editorial layout, visible navigation, cross-links and optional active timer indicator. Verify facts before publication.

## 11. Nonfunctional requirements

Mobile-first portrait and landscape; desktop/tablet support; safe areas, dynamic viewport, zoom, 44px touch targets; WCAG 2.2 AA target. Static HTML, complete metadata, social cards, JSON-LD, sitemap, canonical URLs and crawlable links. Responsive images, self-hosted fonts, on-demand audio. Core Web Vitals targets: LCP <=2.5s, INP <=200ms, CLS <=0.1 at p75. Local preferences and timer state, no account or backend. See TDD.md and SEO.md.

## 12. MVP and exclusions

MVP: twelve themes (eight photo themes, Minimalist and, since 2026-12-06, four illustrated themes with music), per-theme overrides, shared timer, audio, slogans, settings, fullscreen, local persistence, educational pages, validated theme landing pages, technical SEO, responsive/accessibility testing. Exclude accounts, cloud sync, dashboards, tasks, leaderboards, subscriptions, ads within timer, native apps and custom theme creation. MVP also includes lightweight home-screen installation and optional wake lock where supported. Future: seasonal themes, full offline support, additional SEO presets, embeds, user-defined slogans.

## 13. Acceptance criteria

- [ ] First visit can start a standard Pomodoro in one click; four focus sessions lead to a long break.
- [ ] Each theme applies its full configuration; customization changes the derived name; reverting removes it.
- [ ] Customizations survive reload and theme switches; restoring one theme leaves others intact.
- [ ] Mute, volume and slogans remain global and do not rename themes.
- [ ] Switching themes preserves active/paused countdown; subsequent timing follows documented rules.
- [ ] Route-specific theme is available on direct entry without resetting an active timer.
- [ ] Timer restores after refresh and reconciles elapsed time; missed sounds are not replayed.
- [ ] All eleven ambient choices (nine originally, plus Kitchen and Library), four notification families plus None, six slogans and independent notification controls work.
- [ ] Logo and tomato links reach the correct articles; navigation does not reset timer.
- [ ] Settings and controls work with keyboard, touch, screen readers and mobile landscape.
- [ ] Indexable pages contain static content, correct metadata, structured data and links.
- [ ] No account is required; assets are licensed; privacy disclosures are accurate.

## 14. Success metrics

Organic impressions/clicks, indexed pages, rankings, returning visitors, timer starts and completions, theme selection/customization, performance and error rates. Analytics optional and privacy-conscious; reconstructed missed sessions are not counted as observed engagement.

## 15. v2 release gates
- [ ] Separate controls and identical responsive navigation; portrait assets and mobile settings per UI-UX.
- [ ] Plain color and all-theme foreground customization with accessible fallback.
- [ ] Theme notification selection, paired motifs, global independent volumes and preview.
- [ ] Legal pages and configured contact alias; actual privacy practices verified.
- [ ] Home-screen manifest and optional wake lock tested where supported; no background alarm guarantee.
- [ ] Clean production assets, not generated UI mockups; ambient quality and rights approved.
