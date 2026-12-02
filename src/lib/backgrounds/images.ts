/**
 * Build-time responsive sources for photo backgrounds (Astro only).
 * PROVISIONAL: landscape masters from docs/references/theme-images; portrait
 * screens crop them at each background's focal point until dedicated portrait
 * art exists.
 */
import type { ImageMetadata } from 'astro';
import { getImage } from 'astro:assets';
import { BACKGROUNDS } from '../../config/backgrounds.ts';

const files = import.meta.glob<{ default: ImageMetadata }>(
  '../../assets/backgrounds/provisional/*-landscape.jpg',
  { eager: true },
);

const FILE_FOR_BACKGROUND: Record<string, string> = {
  'love-apple-kitchen': 'love-apple',
  'rain-window': 'rain',
  'ocean-coast': 'ocean',
  'cafe-piazza': 'cafe',
  'office-city': 'office',
  'forest-stream': 'forest',
};

const WIDTHS = [640, 960, 1280, 1920];

/** Background covers the viewport: wide enough for the height on tall screens. */
export const BACKGROUND_SIZES = '(max-aspect-ratio: 16/9) calc(100vh * 1.78), 100vw';

export interface BackgroundSources {
  id: string;
  avif: string;
  webp: string;
  fallback: string;
  width: number;
  height: number;
  thumbnail: string;
}

function imageFor(id: string): ImageMetadata {
  const name = FILE_FOR_BACKGROUND[id];
  const module = files[`../../assets/backgrounds/provisional/${name}-landscape.jpg`];
  if (!module) throw new Error(`No image file for background "${id}".`);
  return module.default;
}

let cache: Promise<BackgroundSources[]> | undefined;

export function getBackgroundSources(): Promise<BackgroundSources[]> {
  cache ??= Promise.all(
    BACKGROUNDS.filter((bg) => bg.kind === 'photo').map(async (bg) => {
      const src = imageFor(bg.id);
      const widths = WIDTHS.filter((w) => w <= src.width);
      if (src.width > (widths.at(-1) ?? 0)) widths.push(src.width);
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
      };
    }),
  );
  return cache;
}
