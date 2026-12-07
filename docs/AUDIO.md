# Love Apple Timer — Audio
Version 2.0 · 2026-12-02

## Catalog
Theme ambient choices: None, Kitchen, Rain, Ocean, Cafe, Office, Woodland, Library, Brown noise, Pink noise, White noise. (Kitchen added for the Love Apple theme by owner decision, 2026-12-03; Library for the Library theme, 2026-12-04.) Five environmental recordings pending; reject first synthesized environmental prototypes (static-like). Prefer authentic field recordings or dedicated AI sound generation with verified commercial web redistribution rights. No music in themes or recordings; music exists only as the opt-in Jamendo choices below (owner decision 2026-12-04).

| ID | Direction |
|---|---|
| kitchen | Warm home kitchen: gentle simmering and cooking sounds, occasional soft utensil sounds, no speech/music, no loud clatter (added 2026-12-03) |
| rain | Soft rainfall heard indoors against window, natural variation, no thunder/gusts |
| ocean | Gentle rhythmic waves at comfortable distance, no gulls or crashing peaks |
| cafe | Italian cafe murmurs, occasional porcelain, no intelligible speech/music/loud espresso machine |
| office | Quiet room tone, distant soft keyboard and ventilation, no phones or speech |
| woodland | Gentle stream dominant, occasional distant birds, no abrupt calls |
| library | Hushed reading-room atmosphere, quiet room tone with occasional soft movement, no speech/music (added 2026-12-04) |
| brown-noise | Deep low-frequency noise |
| pink-noise | Balanced softer broadband noise |
| white-noise | Consistent broadband noise |

Colored noise may use Web Audio with bounded reusable buffers or AudioWorklet if justified; no third-party runtime dependency. Avoid clipping, clicks and obvious repetition. Prototype noise files not approved production assets.

## Music (Jamendo)
Owner decision 2026-12-04. Four extra ambient choices, grouped as "Music (via Jamendo)": Ambient music, Piano music, Chillout music, Lo-fi music. In the Sound settings the list reads None, then the groups Ambience (recordings), Music (via Jamendo) and Noise, with noise last (owner request 2026-12-04). The four illustrated themes (owner decision 2026-12-06) default to music: Twilight Bar → Piano, Attic Study → Lo-fi, Golden Hour → Chillout, Starlight Camping → Ambient. Ambient sound is muted on first visits, so the browser contacts Jamendo only after a visitor chooses music or one of these themes and turns sound on.

- **Curation:** the owner picks calm instrumental tracks (2.5–10 min, nothing dark or scary) on a listening page built by `tools/jamendo-candidates.mjs`. The chosen IDs live in `src/config/music-selection.json`.
- **Refresh:** `tools/jamendo-refresh.mjs` looks the IDs up with the private API key (`.env`, never committed or shipped) and writes `public/music/<playlist>.json`. The build reads only these files. Re-run periodically, since Jamendo's terms ask apps to reflect removals reasonably soon.
- **Playback:** Jamendo's audio server sends no CORS headers, so music cannot use Web Audio. One plain media element plays a shuffled playlist (no repeats until exhausted), fades with element volume and resumes where it paused. Tracks range from about −9 to −33 dBFS RMS, so the refresh tool measures each one (first minute, nothing stored) and the player turns it down to a −20 dBFS music target. Quieter tracks play at full element volume, since a media element cannot boost. The target sits above the ambient −28 because sparse music sounds quieter than dense noise at the same RMS; owner reported −12 dB fixed trims as far too quiet (2026-12-04). There is no limiter, and iOS ignores element volume (device volume only). Failed tracks are skipped; a playlist where every track fails shows as unavailable.
- **Terms:** Jamendo API use is free for non-commercial sites only (ads or affiliate income count as commercial); most tracks are CC BY-NC or BY-NC-ND. While music is offered the site stays non-commercial; any paid plan needs licensing@jamendo.com first. Never self-host or cache Jamendo audio.
- **Credit:** while music plays, the timer shows "♪ Title by Artist · CC symbols · via Jamendo", with the title linked to the track's Jamendo page and the symbols to the license's Creative Commons deed (accessible name and tooltip "License: CC BY-NC-ND 3.0" etc.). The symbols are the Unicode CC characters in a small self-hosted font subset, so they take the theme's text color: CC's Trademark Policy allows trademarks applied through Unicode, but not recolored copies of its icon files. Title and artist may be shortened; license and provider always show. A "Next song" button at the end of the credit line skips to the next track with a short fade (owner request 2026-12-06); there are no other player controls.

## Notifications
Four original synthesized families provisionally approved: Chime (melodic), Zen (singing bowl-like), Wood (organic percussion), Bell (traditional metallic); None disables theme notification. Each pair uses descending notes for focus complete and ascending for short/long break complete. No separate pair selectors. Eight reference MP3s included. Defaults per THEMES. Review in actual app before production; normalize levels and ensure tails not cut. Duration ~1–3s. Do not replay missed notifications.

## State and behavior
Theme: ambientSoundId, notificationSoundId. Global: ambientMuted=true, ambientVolume=.4 (owner decision 2026-12-07; was .5), notificationEnabled=true, notificationVolume=.6. Quick sound icon toggles ambient only. Start/pause/reset do not change ambient preference; ambient continues paused/reset. Selecting theme never bypasses mute. User gesture unlocks playback; rejected autoplay does not block timer. Preview explicit, temporary, does not change mute or trigger timer; use chosen volume, stop on close/new preview; ambient preview temporarily replaces ambient and restores prior playback state. Notification preview may play despite global disable only on explicit user request. One notification at a time; no replay after sleep. Cross-tab audio ownership best effort, avoid duplicate chimes. Audio may stop on navigation, lock or suspension; no guaranteed background alarm. Coming back with sound on (owner request 2026-12-06): the page tries to start sound immediately (Chromium allows it after a click on the previous same-site page, e.g. the article's Timer link); where the browser blocks it (Firefox, Safari, browser Back), the sound button pulses with the tooltip "Resume sound" and the first click anywhere, including on that button, resumes it without muting. Music continues the same song at the same position across such page loads (per tab, within ten minutes).

## Implementation and mastering
Self-host stereo MP3 baseline, 44.1kHz, 96–128kbps, environmental loops 3–5min (~2–5MB), preload none. Fetch only on explicit playback/unmuted authorized session; no initial audio transfer. One steady-state source, max two during ~1s crossfade; fade mute/unmute, cancel stale async loads. Use HTMLAudioElement baseline, Web Audio where needed for procedural noise/precise looping; test gapless MP3 behavior, use alternative supported encoding if necessary. Normalize perceived loudness across tracks, no sudden peaks; test headphones and phone speaker, long listening and loop boundaries. Mobile volume limitations: system volume guidance and mute remain available. Document exact source, license, edits, duration and encoding in ASSET-LICENSES. Do not ship unverified recordings.
