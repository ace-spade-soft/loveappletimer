/** Which notification file plays for a completed session (docs/AUDIO.md). */
import type { SessionType } from '../timer/engine.ts';

export type AlertKind = 'focus-complete' | 'break-complete';

/** Descending motif when focus completes; ascending when a short or long break completes. */
export function alertKindFor(completedSession: SessionType): AlertKind {
  return completedSession === 'focus' ? 'focus-complete' : 'break-complete';
}
