/** Centralized primitive validation (docs/TDD.md §6). */
import { OVERLAY_BOUNDS, TIMING_BOUNDS } from '../config/defaults.ts';
import type { TimingConfig } from '../types/theme.ts';

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isIntInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}

export function isNumberInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

export function isVolume(value: unknown): value is number {
  return isNumberInRange(value, 0, 1);
}

export function isOverlayOpacity(value: unknown): value is number {
  return isNumberInRange(value, OVERLAY_BOUNDS.min, OVERLAY_BOUNDS.max);
}

export function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && HEX_COLOR.test(value);
}

/** Canonical uppercase #RRGGBB, so equal colors compare equal. */
export function normalizeHexColor(value: string): string {
  return value.toUpperCase();
}

export function isTimingField(field: keyof TimingConfig, value: unknown): value is number {
  const bounds = TIMING_BOUNDS[field];
  return isIntInRange(value, bounds.min, bounds.max);
}

export function isValidTimingConfig(value: unknown): value is TimingConfig {
  if (!isRecord(value)) return false;
  return (Object.keys(TIMING_BOUNDS) as (keyof TimingConfig)[]).every((field) =>
    isTimingField(field, value[field]),
  );
}
