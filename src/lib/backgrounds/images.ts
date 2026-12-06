/**
 * Build-time responsive sources for photo backgrounds (Astro only).
 * Each background has a landscape master and, ideally, a dedicated portrait
 * master served to tall screens. Without a portrait master, portrait screens
 * crop the landscape image at the background's fallback focal point.
 */
import type { ImageMetadata } from 'astro';
import { getImage } from 'astro:assets';
import { BACKGROUNDS } from '../../config/backgrounds.ts';

const files = import.meta.glob<{ default: ImageMetadata }>(
  '../../assets/backgrounds/*.{jpg,webp}',
  {
    eager: true,
  },
);

const FILE_FOR_BACKGROUND: Record<string, string> = {
  'love-apple-kitchen': 'love-apple',
  'rain-window': 'rain',
  'ocean-coast': 'ocean',
  'cafe-piazza': 'cafe',
  'office-city': 'office',
  'forest-stream': 'forest',
  'library-hall': 'library',
  'twilight-bar': 'twilight-bar',
  'attic-study': 'attic-study',
  'golden-hour': 'golden-hour',
  'starlight-camping': 'starlight-camping',
};

const WIDTHS = [640, 960, 1280, 1920, 2560];
const PORTRAIT_WIDTHS = [640, 960, 1280, 1440];

/** Background covers the viewport: wide enough for the height on tall screens. */
export const BACKGROUND_SIZES = '(max-aspect-ratio: 16/9) calc(100vh * 1.78), 100vw';
/** Portrait art (9:16) also covers the viewport. */
export const PORTRAIT_SIZES = '(max-aspect-ratio: 9/16) calc(100vh * 0.5625), 100vw';
/** Screens at least as tall as 3:4 get the portrait composition. */
export const PORTRAIT_MEDIA = '(max-aspect-ratio: 3/4)';

export interface BackgroundSources {
  id: string;
  avif: string;
  webp: string;
  fallback: string;
  width: number;
  height: number;
  thumbnail: string;
  portrait: { avif: string; webp: string } | null;
}

function imageFor(id: string, orientation: 'landscape' | 'portrait'): ImageMetadata | undefined {
  const name = FILE_FOR_BACKGROUND[id];
  // Masters may be JPEG (photos) or WebP (illustrations).
  return (
    files[`../../assets/backgrounds/${name}-${orientation}.jpg`]?.default ??
    files[`../../assets/backgrounds/${name}-${orientation}.webp`]?.default
  );
}

function widthsFor(src: ImageMetadata, candidates: readonly number[]): number[] {
  const widths = candidates.filter((w) => w <= src.width);
  // A smaller master adds its own width; larger masters (e.g. 3840 px) stay
  // capped at the largest candidate to keep downloads within budget.
  const max = candidates.at(-1) ?? 0;
  if (src.width > (widths.at(-1) ?? 0) && src.width <= max) widths.push(src.width);
  return widths;
}

let cache: Promise<BackgroundSources[]> | undefined;

export function getBackgroundSources(): Promise<BackgroundSources[]> {
  cache ??= Promise.all(
    BACKGROUNDS.filter((bg) => bg.kind === 'photo').map(async (bg) => {
      const src = imageFor(bg.id, 'landscape');
      if (!src) throw new Error(`No landscape image for background "${bg.id}".`);
      const widths = widthsFor(src, WIDTHS);
      const portraitSrc = imageFor(bg.id, 'portrait');
      const portrait = portraitSrc
        ? await Promise.all([
            getImage({
              src: portraitSrc,
              widths: widthsFor(portraitSrc, PORTRAIT_WIDTHS),
              format: 'avif',
              quality: 55,
            }),
            getImage({
              src: portraitSrc,
              widths: widthsFor(portraitSrc, PORTRAIT_WIDTHS),
              format: 'webp',
              quality: 70,
            }),
          ]).then(([a, w]) => ({ avif: a.srcSet.attribute, webp: w.srcSet.attribute }))
        : null;
      const [avif, webp, fallback, thumbnail] = await Promise.all([
        getImage({ src, widths, format: 'avif', quality: 55 }),
        getImage({ src, widths, format: 'webp', quality: 70 }),
        getImage({ src, width: 1280, format: 'jpg', quality: 72 }),
        getImage({ src, width: 320, format: 'webp', quality: 60 }),
      ]);
      return {
        id: bg.id,
        avif: avif.srcSet.attribute,
        webp: webp.srcSet.attribute,
        fallback: fallback.src,
        width: src.width,
        height: src.height,
        thumbnail: thumbnail.src,
        portrait,
      };
    }),
  );
  return cache;
}
