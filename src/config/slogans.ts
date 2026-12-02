/** Exact slogans (docs/CONTENT.md). Stable IDs are persisted; text is not. */
export const SLOGANS = [
  { id: 'fall-in-love', text: 'Fall in love with focus.' },
  { id: 'make-time', text: 'Make time for what matters.' },
  { id: 'little-love', text: 'Focus with a little love.' },
  { id: 'love-your-time', text: 'Love your time.' },
  { id: 'little-tomato', text: 'Little tomato. A lot of focus.' },
  { id: 'do-what-you-love', text: 'Do what you love. Focus on what matters.' },
] as const;

export type SloganId = (typeof SLOGANS)[number]['id'];

export const SLOGAN_IDS: readonly string[] = SLOGANS.map((slogan) => slogan.id);

export function getSloganText(id: string | null): string | null {
  return SLOGANS.find((slogan) => slogan.id === id)?.text ?? null;
}
