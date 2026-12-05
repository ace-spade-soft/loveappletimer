// Refreshes the music playlists from the owner's curated Jamendo track IDs
// (src/config/music-selection.json): fetches each track's title, artist,
// stream URL, Jamendo page and license, and writes public/music/<playlist>.json.
// The build reads only these files, so it never calls Jamendo or needs the key.
// Re-run periodically (Jamendo's terms ask apps to reflect content changes
// reasonably soon) and commit the result:
//   node --env-file=.env tools/jamendo-refresh.mjs
// The API key is read from .env and never printed or written to the output.
//
// Loudness: tracks range from about −8 to −32 dBFS RMS. Each new track is
// measured once (its first minute, decoded in Chromium, nothing stored) and
// its rmsDb recorded; the player derives each track's gain from it
// (src/lib/audio/music.ts). Earlier measurements are kept; add --remeasure to
// measure every track again.
import { chromium } from '@playwright/test';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const CLIENT_ID = process.env.JAMENDO_CLIENT_ID;
if (!CLIENT_ID) {
  console.error(
    'JAMENDO_CLIENT_ID is missing. Run with: node --env-file=.env tools/jamendo-refresh.mjs',
  );
  process.exit(1);
}

const root = new URL('../', import.meta.url);
const selection = JSON.parse(
  readFileSync(new URL('src/config/music-selection.json', root), 'utf8'),
);
// Jamendo accepts at most 50 values per parameter.
const BATCH = 50;
// About a minute at ~190 kbps VBR; retried larger when cover art fills the start.
const SAMPLE_BYTES = [1_400_000, 4_000_000];
const remeasure = process.argv.includes('--remeasure');

async function lookup(ids) {
  const found = new Map();
  for (let i = 0; i < ids.length; i += BATCH) {
    const batch = ids.slice(i, i + BATCH);
    const url = new URL('https://api.jamendo.com/v3.0/tracks/');
    const params = {
      client_id: CLIENT_ID,
      format: 'json',
      limit: batch.length,
      id: batch.join(' '),
      audioformat: 'mp32',
    };
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, String(value));
    const body = await (await fetch(url)).json();
    if (body.headers.status !== 'success') {
      throw new Error(`Jamendo: ${body.headers.code} ${body.headers.error_message}`);
    }
    for (const t of body.results) found.set(Number(t.id), t);
  }
  return found;
}

/** Previously measured levels, by track ID. */
function previousLevels(outDir) {
  const levels = new Map();
  for (const playlist of Object.keys(selection)) {
    const file = new URL(`${playlist}.json`, outDir);
    if (!existsSync(file)) continue;
    for (const t of JSON.parse(readFileSync(file, 'utf8')).tracks) {
      if (typeof t.rmsDb === 'number') levels.set(t.id, t.rmsDb);
    }
  }
  return levels;
}

/** RMS level (dBFS) of a track's first minute, skipping the first 10% (intros). */
async function measure(page, audioUrl) {
  for (const [attempt, size] of SAMPLE_BYTES.entries()) {
    try {
      return await measureBytes(page, audioUrl, size);
    } catch (error) {
      if (attempt === SAMPLE_BYTES.length - 1) throw error;
    }
  }
  throw new Error('unreachable');
}

async function measureBytes(page, audioUrl, size) {
  const response = await fetch(audioUrl, { headers: { Range: `bytes=0-${size}` } });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer()).toString('base64');
  return page.evaluate(async (b64) => {
    const data = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const audio = await new OfflineAudioContext(2, 44100, 44100).decodeAudioData(data.buffer);
    let sum = 0;
    let count = 0;
    for (let c = 0; c < audio.numberOfChannels; c += 1) {
      const samples = audio.getChannelData(c);
      for (let i = Math.floor(samples.length * 0.1); i < samples.length; i += 1) {
        sum += samples[i] * samples[i];
        count += 1;
      }
    }
    return 10 * Math.log10(sum / count);
  }, bytes);
}

const allIds = [...new Set(Object.values(selection).flat())];
const tracks = await lookup(allIds);
const outDir = new URL('public/music/', root);
mkdirSync(outDir, { recursive: true });
const generated = new Date().toISOString().slice(0, 10);

const levels = remeasure ? new Map() : previousLevels(outDir);
const toMeasure = allIds.filter((id) => tracks.has(id) && !levels.has(id));
if (toMeasure.length > 0) {
  console.log(`Measuring ${toMeasure.length} tracks…`);
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const id of toMeasure) {
    try {
      levels.set(id, Math.round((await measure(page, tracks.get(id).audio)) * 10) / 10);
    } catch (error) {
      console.warn(`  could not measure ${id}: ${error.message}`);
    }
  }
  await browser.close();
}

for (const [playlist, ids] of Object.entries(selection)) {
  const missing = ids.filter((id) => !tracks.has(id));
  const list = ids
    .filter((id) => tracks.has(id))
    .map((id) => {
      const t = tracks.get(id);
      // Names keep Jamendo's HTML entities (e.g. F&Uuml;R); the player decodes them as text.
      return {
        id,
        name: t.name,
        artist: t.artist_name,
        audio: t.audio,
        shareUrl: t.shareurl,
        license: t.license_ccurl,
        durationS: t.duration,
        rmsDb: levels.get(id) ?? null,
      };
    });
  const json = `${JSON.stringify({ playlist, generated, tracks: list }, null, 2)}\n`;
  if (json.includes(CLIENT_ID))
    throw new Error('Refusing to write: output would contain the API key.');
  writeFileSync(new URL(`${playlist}.json`, outDir), json);
  console.log(
    `${playlist.padEnd(9)} ${list.length} tracks${missing.length ? `; no longer on Jamendo: ${missing.join(', ')}` : ''}`,
  );
}
