# Love Apple Timer — SEO Strategy

Version 2.0 · Theme-first revision · Draft

## 1. Strategy

The timer is the product; useful theme-specific entry points and educational content are the acquisition engine. Target the broad Pomodoro market long term, but prioritize differentiated searches aligned with real features. No guarantee of rapid indexing or rankings. Technical excellence, relevant content, search intent and earned links all matter; social metadata supports sharing rather than directly improving rankings.

## 2. Keyword clusters and candidate URLs

| Cluster | Candidate URL | Theme | Priority hypothesis |
|---|---|---|---|
| Free online Pomodoro timer, aesthetic timer | / | Love Apple initially; last theme on return | Essential |
| Pomodoro Technique, method | /pomodoro-technique | N/A | Essential |
| Love apple meaning, tomato history | /love-apple | N/A | Essential brand story |
| Pomodoro timer with rain sounds | /focus-timer-with-rain-sounds | Rain | High |
| Pomodoro timer with ocean sounds | /focus-timer-with-ocean-sounds | Ocean | High |
| Pomodoro timer with cafe sounds | /focus-timer-with-cafe-sounds | Cafe | High |
| Deep work timer | /deep-work-timer | Office | Candidate |
| Pomodoro timer with forest sounds (was: nature Pomodoro timer) | /focus-timer-with-forest-sounds | Forest | Candidate; renamed 2026-12-04 because "nature" spans several themes |
| Minimalist Pomodoro timer | /minimalist-focus-timer | Plain | Candidate; may overlap homepage |
| Focus timer with kitchen sounds | /focus-timer-with-kitchen-sounds | Love Apple (2026-12-07; `/` remains its front door) | Candidate; mostly navigation, low search demand |
| Focus timer with piano music | /focus-timer-with-piano-music | Twilight Bar (illustrated, 2026-12-06) | Candidate |
| Focus timer with lo-fi music, lofi study timer | /focus-timer-with-lofi-music | Attic Study (illustrated, 2026-12-06) | Candidate; music keywords now backed by real playback |
| Focus timer with chillout music | /focus-timer-with-chillout-music | Golden Hour (illustrated, 2026-12-06) | Candidate |
| Focus timer with ambient music | /focus-timer-with-ambient-music | Starlight Camping (illustrated, 2026-12-06) | Candidate |
| Aesthetic Pomodoro timer | / | Love Apple / all themes | Consolidate into homepage; no separate route at launch |
| Study timer | /study-timer | Library (owner decision 2026-12-04; was Cafe or Forest) | Candidate |
| 50/10 Pomodoro timer | /50-10-pomodoro-timer | Office or other preset | Later |
| 25/5 Pomodoro timer | /25-5-pomodoro-timer | Love Apple | Later; check overlap |

Theme page URLs use "focus" instead of "pomodoro" (owner decision 2026-12-05, prompted by the Pomodoro® trademark guidelines at pomodorotechnique.com). The keyword column still lists the searched phrases; whether titles and copy may target them is a question for the trademark attorney. `/pomodoro-technique` keeps its name: the article describes the technique, credits Francesco Cirillo and carries the trademark notice.

These priorities are hypotheses, not measured KD or search-volume findings. Earlier discussion contained preliminary third-party estimates; do not treat them as validated or current. No fresh keyword or competitor audit was performed for this revision.

## 3. Research and publication gates

Build a sortable inventory of 75–100 candidate keywords with US/global volume, KD, CPC, provider/date, intent, top ranking URLs, SERP overlap, relevance, target URL and priority. Compare actual results for head terms and long tails; consolidate overlapping intent. Audit Pomofocus, StudyWithMe, Flocus, AestheticPomo and other current competitors for page structure, mobile UX, content and backlinks. Verify competitor claims before relying on them. Publish specialized routes only when they offer a distinct useful experience and original supporting content. A theme need not have an SEO page. Do not mass-generate near-identical pages.

## 4. Landing page requirements

One shared Astro timer implementation; typed landing registry references theme and optional timing preset. Each published route renders its intended environment in static HTML, with working timer in first viewport and relevant editorial content below. Include unique H1, title, description, social image, canonical and structured data. Provide useful instructions, explanation of environment/rhythm, practical tips, related links and FAQs when warranted. No arbitrary word minimum; 300–700 words is a planning range, not a requirement. No hidden keyword text. Preserve active timer on entry and allow user control over sound; do not autoplay without permission. Personalization does not create indexable URLs. Route metadata stays consistent even when users customize the environment.

## 5. Metadata examples

| Page | Proposed title | H1 |
|---|---|---|
| Home | Free Online Focus Timer \| Love Apple Timer | Free Online Focus Timer |
| Rain | Focus Timer with Rain Sounds \| Love Apple Timer | Focus Timer with Rain Sounds |
| Ocean | Focus Timer with Ocean Sounds \| Love Apple Timer | Focus Timer with Ocean Sounds |
| Cafe | Focus Timer with Cafe Sounds \| Love Apple Timer | Focus Timer with Cafe Sounds |
| Technique | What Is the Pomodoro Technique? A Complete Guide | The Pomodoro Technique |
| Love Apple | Why Is a Tomato Called a Love Apple? | The Story of the Love Apple |

Home description: Fall in love with focus. A free, aesthetic online focus timer with calming backgrounds, ambient sounds and customizable sessions and breaks. No signup.

Rain description: Work with a free online focus timer, gentle rain sounds and a calming rainy-window background. Customize your focus and break sessions.

Write distinct descriptions for every published route. Titles and descriptions should be natural, not forced to exact character limits.

## 6. Technical SEO release checklist

- [ ] Static HTML, semantic headings and crawlable anchor links on every indexable route.
- [ ] Unique titles, descriptions, absolute self canonicals, language and robots metadata.
- [ ] Complete Facebook/Open Graph and Twitter/X large-image cards, dedicated 1200x630 images and alt text.
- [ ] Accurate JSON-LD WebSite, WebPage, WebApplication, publisher, Article and BreadcrumbList as applicable; no fake ratings.
- [ ] HTTPS, apex hostname, consistent trailing slash redirects, actual 404, no duplicate indexable URLs.
- [ ] XML sitemap contains only canonical indexable pages; accurate lastmod where available; robots.txt references actual sitemap.
- [ ] Preview access protection/noindex; production indexability verified.
- [ ] Responsive editorial images, descriptive filenames, alt text and licensing; decorative backgrounds empty alt.
- [ ] Mobile usability, Core Web Vitals and Lighthouse targets tested; audio loaded on demand.
- [ ] Build-time tests validate metadata, schema JSON, links, sitemap, social assets and indexability.

See TDD.md for exact implementation requirements. Structured data validity does not guarantee rich results; Open Graph and Twitter Cards are not direct ranking shortcuts.

## 7. Internal linking

Homepage links to both educational pages via logo and tomato; provide Explore timers links below the timer viewport and in editorial navigation, not in settings. Educational pages link to homepage and relevant published environments; landing pages link to related themes and Pomodoro guide. All links are real anchors in static HTML, accessible to users. No orphan pages, no reliance on sitemap alone. Keep main timer uncluttered.

## 8. Content plan

Pomodoro Technique: verified origins, standard cycle, examples, customization, limitations, FAQs, sources and cycle illustration. Love Apple: historical tomato terminology, documented history versus folklore, brief connection to technique and brand, historical illustrations and sources. Theme pages: original descriptions and practical use cases specific to each environment, no unsupported productivity/health claims. Future guides: 25 vs 50 minute sessions, break ideas, studying, deep work; publish based on validated demand. Maintain real publication/modification dates and attribution.

## 9. Launch and promotion

Before launch validate production HTML, schema, redirects, mobile performance, sitemap and social previews. Verify Google Search Console and Bing Webmaster Tools via DNS; submit sitemap; inspect and request indexing for primary routes. IndexNow optional for participating engines, not Google's restricted Indexing API. Promote through relevant productivity directories, student resources, study creators, newsletters and visual social posts; respect community rules. Earn editorial links, avoid spam purchases, automated exchanges, fake reviews and mass directory submissions. Embeddable timer is a future opportunity, not MVP.

## 10. Monitoring and growth

Month 0: validate keywords, build and publish core pages plus validated theme routes. Month 1: monitor discovery/indexing and begin outreach. Months 2–3: review Search Console queries, CTR, positions and overlap; improve content and add validated presets. Months 4–6: expand successful clusters and earn relevant links. Months 6–12: evaluate new themes, localization and embeds based on evidence.

Track indexed pages, impressions, clicks, CTR, query/page rankings, canonical issues, CWV, referral traffic and optional privacy-conscious engagement. First substantial planning milestone: 5,000 monthly organic visits, not a forecast. Avoid treating search volumes as additive without deduplication. No ranking guarantee or validated traffic forecast at this stage.

## 11. v2 additions
Privacy and Terms routes and Contact link appear in static settings/footer markup; no separate About route. Legal pages are not keyword acquisition targets; decide sitemap/indexing based on actual content and canonical policy. Plain is the minimalist theme, Love Apple is the signature default. Candidate noise timer and dedicated desk timer topics are unmeasured hypotheses; validate before adding routes. Do not publish sound-specific landing pages with placeholder audio. Existing keyword research retained without fresh measurement; see KEYWORDS.md.
