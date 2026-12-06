// Generates the home-screen icons from public/favicon.svg (the Love Apple mark,
// a green heart-shaped apple). Re-run after replacing the SVG:
//   node tools/generate-icons.mjs
// Uses sharp, which Astro already installs for image processing.
import sharp from 'sharp';
import { readFile } from 'node:fs/promises';

const svg = await readFile(new URL('../public/favicon.svg', import.meta.url));
const CREAM = '#FFF4EB';

async function icon(
  size,
  file,
  { padding = 0.12, background = { r: 0, g: 0, b: 0, alpha: 0 } } = {},
) {
  const inner = Math.round(size * (1 - padding * 2));
  const mark = await sharp(svg, { density: 1024 }).resize(inner, inner).png().toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background } })
    .composite([{ input: mark, gravity: 'center' }])
    .png({ compressionLevel: 9 })
    .toFile(new URL(`../public/${file}`, import.meta.url).pathname);
  console.log(file);
}

await icon(192, 'icons/icon-192.png');
await icon(512, 'icons/icon-512.png');
// Maskable: keep the mark inside the 80% safe zone on a solid background.
await icon(512, 'icons/icon-maskable-512.png', { padding: 0.2, background: CREAM });
// iOS ignores transparency; use a solid background.
await icon(180, 'apple-touch-icon.png', { padding: 0.14, background: CREAM });
