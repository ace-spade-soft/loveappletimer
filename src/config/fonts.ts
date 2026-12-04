/** Clock font registry. WOFF2 files and @font-face rules arrive in milestone 4. */
export interface ClockFont {
  id: string;
  name: string;
  family: string;
  weight: number;
  /** CSS fallback stack used until (or if) the web font loads. */
  fallback: string;
}

export const CLOCK_FONTS = [
  {
    id: 'cormorant-garamond',
    name: 'Cormorant Garamond',
    family: 'Cormorant Garamond',
    weight: 400,
    fallback: 'Georgia, "Times New Roman", serif',
  },
  {
    id: 'inter-light',
    name: 'Inter Light',
    family: 'Inter',
    weight: 300,
    fallback: 'system-ui, sans-serif',
  },
  {
    id: 'outfit-light',
    name: 'Outfit Light',
    family: 'Outfit',
    weight: 300,
    fallback: 'system-ui, sans-serif',
  },
  {
    id: 'ibm-plex-mono',
    name: 'IBM Plex Mono',
    family: 'IBM Plex Mono',
    weight: 400,
    fallback: 'ui-monospace, "SFMono-Regular", Menlo, monospace',
  },
  {
    // Replaced DM Sans (2026-12-04): its digits are proportional, which made
    // the countdown jitter. Every clock font must have tabular digits (E2E test).
    id: 'nunito-sans-light',
    name: 'Nunito Sans Light',
    family: 'Nunito Sans',
    weight: 300,
    fallback: 'system-ui, sans-serif',
  },
] as const satisfies readonly ClockFont[];

export type ClockFontId = (typeof CLOCK_FONTS)[number]['id'];

export function getClockFont(id: string): ClockFont | undefined {
  return (CLOCK_FONTS as readonly ClockFont[]).find((font) => font.id === id);
}
