# Love Apple Timer — Themes
Version 2.0 · 2026-12-02

## Registry defaults
All themes have four focus sessions per cycle. IDs are stable; theme display name is `Love Apple` (capitalized by owner decision 2026-12-04; the logo wordmark stays lowercase `love apple`); internal ID `love-apple` replaces `classic`. Default first visit: cafe (owner decision 2026-12-08; previously love-apple). Colors and overlay values are design starting points subject to contrast QA.

| ID / name | Identity | Clock font | Foreground | Overlay | Ambient | Notification | Focus/short/long | Panel |
|---|---|---|---|---|---|---|---|---|
| love-apple / Love Apple | Home | Cormorant Garamond | #FFF4EB | .45 (raised from .25 after contrast QA, 2026-12-03, then .35 → .45 for the brighter high-resolution portrait, 2026-12-06) | kitchen (owner decision 2026-12-03; was none) | bell | 25/5/15 | #30251E |
| rain / Rain | Comfort | Inter Light 300 | #F1F5F2 | .35 | rain | chime | 25/5/15 | #182521 |
| ocean / Ocean | Freedom | Outfit Light | #F5F1E8 | .45 (.25 → .45 for the brighter high-resolution portrait, 2026-12-06) | ocean | chime | 25/5/15 | #182630 |
| cafe / Cafe | Companionship | Cormorant Garamond | #F5EBDD | .35 | cafe | bell | 25/5/15 | #2B211B |
| office / Office | Clarity | IBM Plex Mono Regular | #F4F5F6 | .30 | office | wood | 50/10/20 | #20262C |
| forest / Forest | Stillness | Nunito Sans Light (replaced DM Sans 2026-12-04: no tabular digits) | #E8EDDF | .30 | woodland | zen | 25/5/15 | #1B2920 |
| library / Library (added for students, owner decision 2026-12-04) | Study | Cormorant Garamond | #F7EEE2 | .35 | library | chime | 25/5/15 | #2A221D |
| twilight-bar / Twilight Bar (illustrated, 2026-12-06) | Evening jazz | Cormorant Garamond | #FFF1E6 | .30 | music-piano | chime | 25/5/15 | #2A1C26 |
| attic-study / Attic Study (illustrated, 2026-12-06) | Cozy study | Nunito Sans Light | #FFF0DC | .30 | music-lofi | wood | 25/5/15 | #2B1F19 |
| golden-hour / Golden Hour (illustrated, 2026-12-06) | Unwinding | Outfit Light | #FFF6EA | .40 (bright sunset behind the clock) | music-chillout | zen | 25/5/15 | #33221C |
| starlight-camping / Starlight Camping (illustrated, 2026-12-06) | Night calm | Inter Light | #F1EEFF | .25 | music-ambient | chime | 25/5/15 | #1C1A2B |
| plain / Minimalist (display name renamed from Plain, owner decision 2026-12-04) | Simplicity | Inter Light | auto | 0 | none | wood | 25/5/15 | adaptive |

## Art direction
Each photo needs independently composed landscape and portrait versions, no baked UI, people, text, logos or animation. Reserve negative space behind clock; portrait foreground interest primarily lower third. Static photography, soft light, realistic materials. References are composition guides, not production assets.
- Love Apple: warm Italian home kitchen, countertop with tomato timer (kept by owner decision 2026-12-05: a kitchen timer belongs in the kitchen scene; it is not part of the brand mark), sliced tomatoes, basil, garlic, olive oil, spaghetti; desktop stove/pot and blue-white tiles; portrait warm window and countertop. No people.
- Rain: warm wood interior, coffee mug, rainy window overlooking misty evergreen forest, muted green/slate, no seasonal decorations or thunder. Avoid excessive indoor plants.
- Ocean: rugged coast at dawn, muted peach, ocean blue and sand; portrait sky and horizon with waves below.
- Cafe: Italian espresso bar, dry sunny morning, historic stone buildings, cobblestone piazza and fountain through open window, espresso cup; no prominent people.
- Office: contemporary private office, oak, slate/blue, city buildings balanced with trees and sky, coffee mug; no cubicles.
- Forest: Pacific Northwest evergreen forest, moss, gentle stream and soft golden light; no furniture, buildings or mug.
- Library: grand Gothic reading room with stained-glass windows, bookshelves and lamps; study desk in the foreground with notes, books and coffee. Supplied images show students at the tables and readable text (book titles, sticky notes, portrait replaced 2026-12-04 to remove a university-branded backpack); see ASSET-LICENSES.
- Illustrated set (owner decision 2026-12-06): four anime-style illustrations, 3840x2160 and 2160x3840 WebP masters, each paired with a Jamendo playlist. Unlike the photo direction they show people (small or seated figures), accepted by the owner for this set. Twilight Bar: Parisian corner café with jazz musicians at dusk. Attic Study: student with headphones at a desk under the eaves, city at night through the window. Golden Hour: couple on a terrace above a sunset bay. Starlight Camping: lakeside camp under the Milky Way.
- Plain: default #171717, no image or overlay. Presets #171717, #FFF4EB, #172436, #B8C5B1, #18382C, #91D400 (apple green replaced tomato red, owner decision 2026-12-05). Native hex color picker.

## Customization
All themes: clock font, foreground, ambient sound, notification family, timing. Photo themes: curated background selector and dimming; Plain: background color instead. No arbitrary uploads or custom names. Background choices are curated photo assets; Plain stays solid. Foreground null = automatic (curated photo default or highest-contrast light/dark for Plain); explicit #RRGGBB applies to clock, session label, wordmark, slogan and controls; colored tomato unchanged. Presets #FFFFFF, #FFF4EB, #242424, #51392B, #18382C, #172436, #91D400 (apple green, replaced tomato red 2026-12-05), #64748B. Warn about low contrast; use local scrims or accessible fallback for essential controls/text. Never silently overwrite user's saved choice. Plain panel inversion only when resulting panel is dark and accessible, otherwise #202020. Photo panel uses dark theme tint at ~97% opacity; independent accessible text. UI font Inter. Verify tabular digits and unslashed zero for Office; choose suitable fallback if necessary.

Sparse nested overrides; normalize equal-to-default fields away. One custom variant per base, label `Custom Rain`, `Custom Love Apple`, etc. Restore selected theme only; no global changes. Global volumes, mute, notification enable, slogans and wake lock never affect theme identity. Active session timing and locked cycle length preserved as in TDD.

## Deliverables and QA
Six clean landscape/portrait pairs, responsive AVIF/WebP/fallback, thumbnails, focal points and contrast tests; WOFF2 font subsets and licenses; notification pairs and five ambient loops; social cards per published route. Test 180:00, font loading, all overrides, restore, low contrast, orientation, audio and asset request budgets. See AUDIO, UI-UX and ASSET-LICENSES.

## Candidate routes
Love Apple `/focus-timer-with-kitchen-sounds` (owner decision 2026-12-07; `/` stays its front door). Theme page URLs use "focus" instead of "pomodoro" (owner decision 2026-12-05, Pomodoro® trademark guidelines). Rain `/focus-timer-with-rain-sounds`; Ocean `/focus-timer-with-ocean-sounds`; Cafe `/focus-timer-with-cafe-sounds`; Office `/deep-work-timer`; Forest `/focus-timer-with-forest-sounds` (renamed from /nature-pomodoro-timer, owner decision 2026-12-04: "nature" is a category, not one theme); Minimalist `/minimalist-focus-timer`; Library `/study-timer` (owner decision 2026-12-04); Twilight Bar `/focus-timer-with-piano-music`; Attic Study `/focus-timer-with-lofi-music`; Golden Hour `/focus-timer-with-chillout-music`; Starlight Camping `/focus-timer-with-ambient-music` (illustrated themes, owner decision 2026-12-06); Love Apple `/` and candidate `/25-5-pomodoro-timer`. Publish only after SEO gates; no separate aesthetic page initially.
