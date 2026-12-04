# Love Apple Timer — Audio
Version 2.0 · 2026-12-02

## Catalog
Theme ambient choices: None, Kitchen, Rain, Ocean, Cafe, Office, Woodland, Library, Brown noise, Pink noise, White noise. (Kitchen added for the Love Apple theme by owner decision, 2026-12-03; Library for the Library theme, 2026-12-04.) Five environmental recordings pending; reject first synthesized environmental prototypes (static-like). Prefer authentic field recordings or dedicated AI sound generation with verified commercial web redistribution rights. No music.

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

## Notifications
Four original synthesized families provisionally approved: Chime (melodic), Zen (singing bowl-like), Wood (organic percussion), Bell (traditional metallic); None disables theme notification. Each pair uses descending notes for focus complete and ascending for short/long break complete. No separate pair selectors. Eight reference MP3s included. Defaults per THEMES. Review in actual app before production; normalize levels and ensure tails not cut. Duration ~1–3s. Do not replay missed notifications.

## State and behavior
Theme: ambientSoundId, notificationSoundId. Global: ambientMuted=true, ambientVolume=.5, notificationEnabled=true, notificationVolume=.6. Quick sound icon toggles ambient only. Start/pause/reset do not change ambient preference; ambient continues paused/reset. Selecting theme never bypasses mute. User gesture unlocks playback; rejected autoplay does not block timer. Preview explicit, temporary, does not change mute or trigger timer; use chosen volume, stop on close/new preview; ambient preview temporarily replaces ambient and restores prior playback state. Notification preview may play despite global disable only on explicit user request. One notification at a time; no replay after sleep. Cross-tab audio ownership best effort, avoid duplicate chimes. Audio may stop on navigation, lock or suspension; no guaranteed background alarm.

## Implementation and mastering
Self-host stereo MP3 baseline, 44.1kHz, 96–128kbps, environmental loops 3–5min (~2–5MB), preload none. Fetch only on explicit playback/unmuted authorized session; no initial audio transfer. One steady-state source, max two during ~1s crossfade; fade mute/unmute, cancel stale async loads. Use HTMLAudioElement baseline, Web Audio where needed for procedural noise/precise looping; test gapless MP3 behavior, use alternative supported encoding if necessary. Normalize perceived loudness across tracks, no sudden peaks; test headphones and phone speaker, long listening and loop boundaries. Mobile volume limitations: system volume guidance and mute remain available. Document exact source, license, edits, duration and encoding in ASSET-LICENSES. Do not ship unverified recordings.
