# Coding agent instructions — Love Apple Timer

Version 2.0 · 2026-12-02

Read PRD, TDD, UI-UX, THEMES, AUDIO, SEO, KEYWORDS, CONTENT, ASSET-LICENSES before coding. This file belongs at repository root; move the other Markdown files into docs/ if following TDD layout. Written requirements override mockup artifacts. Do not invent features, keyword metrics, assets, legal claims or product decisions. Ask for material unresolved decisions; document minor implementation defaults and deviations.

Use Astro static SSG, strict TypeScript, native CSS/browser APIs, npm lockfile. No React, backend, DB, auth, client router, tracking or unnecessary dependencies. Use one responsive DOM/state/logic. No separate theme button, About, global restore, or custom theme creation. Do not bake UI into background assets. Use placeholders clearly marked in development only; no fake production audio. Keep reference assets outside public/. No network calls for timer operation beyond static assets; the one exception is opt-in Jamendo music streaming (owner decision 2026-12-04, see AUDIO.md), and the Jamendo API key is used only by tools, never shipped.

## Work sequence

1. Scaffold Astro, lint/typecheck/test/CI, static SEO and route skeleton; record commands and versions.
2. Typed registries, theme overrides, validation, migration, persistence; unit tests.
3. Pure timestamp timer with fake clock, cycle locking, missed transition reconciliation; tests before UI.
4. Responsive timer, settings and theme customization, accessibility, slogans; verify against references.
5. Audio, previews, notification pairs, cross-tab ownership, fullscreen, manifest and optional wake lock; handle browser limitations.
6. Editorial and legal drafts, validated landing routes; no publication until content and asset gates.
7. Real device Android/iOS, desktop browsers, zoom, contrast, audio, SEO, performance, license review and release checklist.
8. Deploy static CDN after approval; verify indexing and canonical redirects.

At each milestone run relevant checks and report files changed, tests actually run, failures, assumptions and next steps. Do not claim passing tests not run. Preserve existing user changes. No deployment, paid service, tracking or new dependency without approval where materially consequential. Definition of done: PRD acceptance, TDD CI, UI/UX and theme QA, asset clearance, legal review, browser limitations documented, SEO publication gates. No unverified metrics or guarantees.
