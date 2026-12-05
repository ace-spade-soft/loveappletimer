// Builds a local listening page of Jamendo music candidates so the owner can
// pick tracks for the music playlists. Searches calm instrumental tracks per
// pool (ranked by tag relevance, boosted by all-time popularity), writes
// tools/out/jamendo-review.html (gitignored) and prints counts.
// The API key is read from .env and never printed or written to the page:
//   node --env-file=.env tools/jamendo-candidates.mjs [perPool] [--pools=piano,lofi]
// Open the page in a browser, tick the keepers (saved in the browser), then
// use "Download selection" and hand the JSON file over for the build list.
// Ticks survive regenerating the page, including for pools no longer shown.
import { mkdirSync, writeFileSync } from 'node:fs';

const CLIENT_ID = process.env.JAMENDO_CLIENT_ID;
if (!CLIENT_ID) {
  console.error(
    'JAMENDO_CLIENT_ID is missing. Run with: node --env-file=.env tools/jamendo-candidates.mjs',
  );
  process.exit(1);
}

const args = process.argv.slice(2);
const PER_POOL = Number(args.find((a) => /^\d+$/.test(a)) ?? 40);
const onlyPools = args
  .find((a) => a.startsWith('--pools='))
  ?.slice('--pools='.length)
  .split(',');
const ALL_POOLS = [
  { id: 'ambient', name: 'Ambient', fuzzytags: 'ambient' },
  { id: 'piano', name: 'Piano', fuzzytags: 'piano contemporarypiano' },
  { id: 'chillout', name: 'Chillout', fuzzytags: 'chillout downtempo lounge' },
  { id: 'lofi', name: 'Lo-fi', fuzzytags: 'lofi chillhop' },
];
const POOLS = onlyPools ? ALL_POOLS.filter((p) => onlyPools.includes(p.id)) : ALL_POOLS;

/** Moods that don't suit calm focus (owner, 2026-12-04): matched in titles and tags. */
const EXCLUDED_WORDS = [
  'dark',
  'darkness',
  'scary',
  'horror',
  'creepy',
  'eerie',
  'sinister',
  'spooky',
  'haunted',
  'nightmare',
  'ominous',
];
const EXCLUDED = new RegExp(`\\b(${EXCLUDED_WORDS.join('|')})\\b`, 'i');
/** The first excluded word in a track's title or tags, if any. */
const excludedWord = (t) =>
  [t.name, ...t.genres, ...t.vartags].map((text) => EXCLUDED.exec(text)?.[1]).find(Boolean);
// Calm, instrumental, 2.5–10 minutes, one track per artist for variety.
const COMMON = {
  vocalinstrumental: 'instrumental',
  speed: 'verylow low',
  durationbetween: '150_600',
  groupby: 'artist_id',
  boost: 'popularity_total',
  audioformat: 'mp32',
  include: 'musicinfo licenses',
  type: 'single albumtrack',
};

/** One page of results (Jamendo allows up to 200 per request). */
async function searchPage(pool, offset, limit) {
  const url = new URL('https://api.jamendo.com/v3.0/tracks/');
  const params = {
    client_id: CLIENT_ID,
    format: 'json',
    limit,
    offset,
    fuzzytags: pool.fuzzytags,
    ...COMMON,
  };
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, String(value));
  const body = await (await fetch(url)).json();
  if (body.headers.status !== 'success') {
    throw new Error(`Jamendo ${pool.id}: ${body.headers.code} ${body.headers.error_message}`);
  }
  return body.results.map((t) => ({
    id: t.id,
    name: t.name,
    artist: t.artist_name,
    durationS: t.duration,
    license: t.license_ccurl,
    shareUrl: t.shareurl,
    audio: t.audio,
    genres: t.musicinfo?.tags?.genres ?? [],
    vartags: t.musicinfo?.tags?.vartags ?? [],
  }));
}

/** Fills the pool to PER_POOL, skipping excluded moods; returns the kept and skipped tracks. */
async function search(pool) {
  const kept = [];
  const dropped = [];
  for (let offset = 0; kept.length < PER_POOL && offset < 1000; offset += 200) {
    const page = await searchPage(pool, offset, 200);
    for (const track of page) {
      if (kept.length >= PER_POOL) break;
      const word = excludedWord(track);
      if (word) dropped.push({ track, word });
      else kept.push(track);
    }
    if (page.length < 200) break;
  }
  return { tracks: kept, dropped };
}

const escape = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const minutes = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const licenseName = (url) => url.match(/licenses\/([^/]+)/)?.[1]?.toUpperCase() ?? url;

const results = [];
for (const pool of POOLS) {
  const { tracks, dropped } = await search(pool);
  results.push({ pool, tracks });
  console.log(`${pool.name.padEnd(9)} ${tracks.length} candidates (${dropped.length} skipped)`);
  for (const { track, word } of dropped) {
    console.log(`  skipped ${track.id} "${track.name}" — ${track.artist} [${word}]`);
  }
}

const sections = results
  .map(
    ({ pool, tracks }) => `
<section>
  <h2>${escape(pool.name)} <small>${tracks.length} candidates · <span data-count="${pool.id}">0</span> kept</small></h2>
  <ol>
${tracks
  .map(
    (t) => `    <li>
      <label><input type="checkbox" data-pool="${pool.id}" value="${t.id}"> Keep</label>
      <div class="meta">
        <strong data-text>${escape(t.name)}</strong> — <span data-text>${escape(t.artist)}</span>
        <span class="tags">${minutes(t.durationS)} · ${escape(licenseName(t.license))} · ${escape([...t.genres, ...t.vartags].join(', '))}</span>
        <a href="${escape(t.shareUrl)}" target="_blank" rel="noopener">Jamendo page</a>
      </div>
      <audio controls preload="none" src="${escape(t.audio)}"></audio>
    </li>`,
  )
  .join('\n')}
  </ol>
</section>`,
  )
  .join('\n');

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Jamendo candidates</title>
<style>
  body { font: 15px/1.5 system-ui, sans-serif; margin: 0 auto; max-width: 60rem; padding: 1rem; background: #1c1a18; color: #f4ede4; }
  a { color: #f0a49c; }
  h2 small { font-weight: 400; font-size: 0.8rem; opacity: 0.7; }
  ol { padding-left: 1.5rem; }
  li { display: grid; grid-template-columns: auto 1fr; gap: 0.25rem 1rem; padding: 0.6rem 0; border-bottom: 1px solid #3a3531; }
  li:has(:checked) { background: #24301f; }
  label { align-self: start; white-space: nowrap; }
  .meta { display: flex; flex-wrap: wrap; gap: 0 0.75rem; align-items: baseline; }
  .tags { opacity: 0.7; font-size: 0.85rem; }
  audio { grid-column: 2; width: 100%; height: 2rem; }
  .bar { position: sticky; top: 0; display: flex; gap: 1rem; align-items: center; padding: 0.5rem 0; background: #1c1a18; z-index: 1; }
  button { font: inherit; padding: 0.4rem 0.9rem; border-radius: 999px; border: 1px solid #f4ede4; background: transparent; color: inherit; cursor: pointer; }
</style>
</head>
<body>
<h1>Jamendo candidates</h1>
<p>Calm instrumental tracks, 2.5–10 min, one per artist, ranked by how well they match the pool's tags with popular tracks favored. Generated ${new Date().toISOString().slice(0, 10)}. Only one track plays at a time. Ticks are saved in this browser.</p>
<p>Skipped: tracks whose title or tags mention ${EXCLUDED_WORDS.join(', ')}.</p>
<div class="bar"><button type="button" data-download>Download selection</button><span data-total></span></div>
<p data-elsewhere hidden></p>
${sections}
<script>
  // Saved ticks are keyed "pool:trackId". Only boxes on this page are changed,
  // so ticks for pools or tracks not shown here are kept and still exported.
  const KEY = 'jamendo-review-selection';
  const boxes = [...document.querySelectorAll('input[type=checkbox]')];
  const shownPools = new Set(boxes.map((box) => box.dataset.pool));
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch {}
  for (const box of boxes) box.checked = Boolean(saved[box.dataset.pool + ':' + box.value]);
  function selection() {
    const out = {};
    for (const key of Object.keys(saved)) {
      const [pool, id] = key.split(':');
      (out[pool] ??= []).push(Number(id));
    }
    return out;
  }
  function update() {
    for (const box of boxes) {
      const key = box.dataset.pool + ':' + box.value;
      if (box.checked) saved[key] = true;
      else delete saved[key];
    }
    try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch {}
    const sel = selection();
    let total = 0;
    for (const n of Object.values(sel)) total += n.length;
    for (const el of document.querySelectorAll('[data-count]')) el.textContent = sel[el.dataset.count]?.length ?? 0;
    document.querySelector('[data-total]').textContent = total + (total === 1 ? ' track kept' : ' tracks kept');
    const elsewhere = Object.entries(sel).filter(([pool]) => !shownPools.has(pool));
    const note = document.querySelector('[data-elsewhere]');
    note.hidden = elsewhere.length === 0;
    note.textContent = 'Also kept from earlier pages: ' + elsewhere.map(([pool, ids]) => pool + ' ' + ids.length).join(', ') + '.';
  }
  // Jamendo returns names with HTML entities (e.g. F&Uuml;R): decode them as text.
  for (const el of document.querySelectorAll('[data-text]')) {
    el.textContent = new DOMParser().parseFromString(el.textContent, 'text/html').documentElement.textContent;
  }
  document.addEventListener('change', update);
  // One player at a time.
  document.addEventListener('play', (e) => {
    for (const a of document.querySelectorAll('audio')) if (a !== e.target) a.pause();
  }, true);
  document.querySelector('[data-download]').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(selection(), null, 2)], { type: 'application/json' });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'music-selection.json' });
    a.click();
    URL.revokeObjectURL(a.href);
  });
  update();
</script>
</body>
</html>
`;

if (html.includes(CLIENT_ID))
  throw new Error('Refusing to write: the page would contain the API key.');
const outDir = new URL('./out/', import.meta.url);
mkdirSync(outDir, { recursive: true });
const outFile = new URL('jamendo-review.html', outDir);
writeFileSync(outFile, html);
console.log(`Wrote ${outFile.pathname}`);
