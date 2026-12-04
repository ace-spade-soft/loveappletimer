// Measures ambient MP3s in src/assets/audio/ambient/ by decoding them in
// Chromium (via Playwright): duration, channels, RMS/peak level and loop-seam
// levels, plus the gain trim that brings each file to the target RMS.
// Re-run after replacing a file, then update src/config/ambient-files.ts:
//   node tools/analyze-ambient.mjs
import { chromium } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';

const TARGET_DB = -28;
const dir = new URL('../src/assets/audio/ambient/', import.meta.url).pathname;
const browser = await chromium.launch();
const page = await browser.newPage();
await page.route('https://audio.test/**', (route) => {
  const name = route.request().url().split('/').pop();
  if (!name.endsWith('.mp3'))
    return route.fulfill({ body: '<html></html>', contentType: 'text/html' });
  return route.fulfill({ body: readFileSync(dir + name), contentType: 'audio/mpeg' });
});
await page.goto('https://audio.test/index.html');

console.log('file            dur   ch  rms dB  peak dB  start/end 200ms dB  trim dB');
for (const file of readdirSync(dir)
  .filter((f) => f.endsWith('.mp3'))
  .sort()) {
  const r = await page.evaluate(async (file) => {
    const data = await (await fetch('https://audio.test/' + file)).arrayBuffer();
    const buffer = await new OfflineAudioContext(2, 44100, 44100).decodeAudioData(data);
    const ch = buffer.getChannelData(0);
    const n = ch.length;
    const win = (a, b) => {
      let s = 0;
      for (let i = a; i < b; i++) s += ch[i] * ch[i];
      return Math.sqrt(s / (b - a));
    };
    let peak = 0;
    for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(ch[i]));
    const w = Math.round(buffer.sampleRate * 0.2);
    return {
      dur: buffer.duration,
      ch: buffer.numberOfChannels,
      rms: win(0, n),
      peak,
      start: win(0, w),
      end: win(n - w, n),
    };
  }, file);
  const db = (v) => 20 * Math.log10(v);
  console.log(
    `${file.padEnd(15)} ${r.dur.toFixed(0).padStart(4)}s  ${r.ch}  ${db(r.rms).toFixed(1).padStart(6)}  ${db(r.peak).toFixed(1).padStart(7)}  ${db(r.start).toFixed(1).padStart(8)} /${db(r.end).toFixed(1).padStart(6)}  ${(TARGET_DB - db(r.rms)).toFixed(1).padStart(7)}`,
  );
}
await browser.close();
