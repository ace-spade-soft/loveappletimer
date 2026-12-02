/** WCAG color math for #RRGGBB values. */

export function hexToRgb(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((channel) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const [light, dark] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x) as [
    number,
    number,
  ];
  return (light + 0.05) / (dark + 0.05);
}

/** Picks whichever candidate has the higher contrast against the background. */
export function highestContrast(background: string, candidates: readonly string[]): string {
  let best = candidates[0] ?? '#FFFFFF';
  for (const candidate of candidates) {
    if (contrastRatio(candidate, background) > contrastRatio(best, background)) best = candidate;
  }
  return best;
}

function toHex(channels: readonly number[]): string {
  return `#${channels
    .map((c) =>
      Math.round(Math.min(255, Math.max(0, c)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')
    .toUpperCase()}`;
}

/** Composites `top` over `base` at the given opacity (0–1). */
export function mix(base: string, top: string, opacity: number): string {
  const a = hexToRgb(base);
  const b = hexToRgb(top);
  return toHex(a.map((c, i) => c * (1 - opacity) + (b[i] ?? 0) * opacity));
}

export function invert(hex: string): string {
  return toHex(hexToRgb(hex).map((c) => 255 - c));
}
