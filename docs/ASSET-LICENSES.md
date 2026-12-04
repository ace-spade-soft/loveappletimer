# Love Apple Timer — Asset inventory and rights
Version 2.0 · 2026-12-02 · Pending verification

No production rights clearance is asserted by this inventory. Keep references separate from public build assets. For each production asset record ID, filename, creator/provider, source URL or generation provenance, acquisition date, license/version, commercial hosting/redistribution permission, attribution, modifications, checksum and approval status. Preserve license text and receipts privately as appropriate.

| Asset group | Provenance | Status |
|---|---|---|
| Visual mockups in references/visual | Generated in ChatGPT during design | Reference only; contains UI, some errors; verify applicable terms |
| Notification MP3 pairs in references/audio | Original procedural synthesis in conversation; copied unmodified to src/assets/audio/notifications/ (mono, 128 kbps, 44.1 kHz) and served fingerprinted | Provisionally approved sound design; production mastering (spec asks for stereo, normalized levels) and provenance/rights review pending |
| Six photo background pairs | AI-generated with Pixelcut and supplied by the owner on 2026-12-03 in src/assets/backgrounds/: landscape 2048x1152 and portrait 1152x2048 for all six themes. Resolution accepted for now; higher-resolution masters recommended later | Verify Pixelcut's terms for commercial use and redistribution on a public website for the plan used; record plan, date and prompts. Rights review pending |
| Social cards public/social/*.jpg | 1200x630 crops of the current Love Apple and Rain landscapes | Interim; replace with dedicated cards before launch |
| Six environmental loops (kitchen, rain, ocean, cafe, office, woodland) | Supplied by the owner on 2026-12-03 in src/assets/audio/ambient/; source, license and edits not yet recorded. Formats and levels in README | Provenance and commercial redistribution rights pending (files are directly downloadable from the site). Listening QA pending. Ocean and cafe exceed the size target |
| Colored noise | Generated at runtime in the browser (src/lib/audio/noise.ts); no files | Implemented; listening QA on headphones and phone speakers pending |
| Environmental placeholders (rain, ocean, cafe, office, woodland) | Runtime synthesis in development builds only; removed from production bundles | Development use only; never published |
| Home-screen icons (public/icons/*, apple-touch-icon.png) | Generated from the placeholder tomato SVG by tools/generate-icons.mjs | Provisional; regenerate from the final mark |
| Inter, Outfit, Cormorant Garamond, IBM Plex Mono, DM Sans | Fontsource 5.3.0 builds (npm @fontsource/*) of the official families, Latin WOFF2 subsets, unmodified; in src/assets/fonts/ with OFL texts in src/assets/fonts/licenses/ | SIL OFL 1.1 verified per package; notices bundled in repo. Before release, make the notices reachable from the site |
| Lucide icons | lucide-static v1.86.0, ISC license; nine SVG paths copied inline in src/components/common/Icon.astro; license at src/components/common/icons/LUCIDE-LICENSE.txt | License verified (ISC); bundle notice before release |
| Tomato symbol, wordmark, favicon | Generated design references; provisional hand-coded SVG placeholder in TomatoMark.astro, public/favicon.svg and the custom tomato utility icon | Final vector and rights review pending |
| Editorial illustrations/social cards | Pomodoro cycle diagram: original SVG made for this project (src/assets/editorial/pomodoro-cycle.svg). Love Apple historical illustration: not yet sourced. Social cards: see the row above | Diagram: original work, no third-party rights. Historical illustration pending. Social cards provisional |

Do not assume royalty-free means unrestricted redistribution; website audio is directly retrievable. Verify provider terms for this use. No hotlinking. Keep source masters outside public build, optimize derivatives, document changes. Release gate: every shipped asset approved, required attribution visible, license notices bundled. Placeholder assets must not be represented as final or published on sound-specific SEO routes.
