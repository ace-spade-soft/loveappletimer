/**
 * Pure theme functions (docs/TDD.md §3): registry lookup, override
 * normalization, resolution, derived display names and restore.
 */
import { AUTO_FOREGROUND, getBackground, isPhotoBackgroundId } from '../../config/backgrounds.ts';
import { DEFAULT_THEME_ID, TIMING_BOUNDS } from '../../config/defaults.ts';
import { getClockFont } from '../../config/fonts.ts';
import { isAmbientSoundId, isNotificationSoundId } from '../../config/sounds.ts';
import { PLAIN_THEME_ID, THEMES } from '../../config/themes.ts';
import type {
  ThemeConfig,
  ThemeDefinition,
  ThemeOverrides,
  ThemePreferences,
  TimingConfig,
} from '../../types/theme.ts';
import { highestContrast } from '../color.ts';
import {
  isHexColor,
  isOverlayOpacity,
  isRecord,
  isTimingField,
  normalizeHexColor,
} from '../validation.ts';

type Group = keyof ThemeConfig;
const GROUPS: readonly Group[] = ['appearance', 'audio', 'timer'];

/** IDs that earlier schemas used for a theme, mapped to the current ID. */
export const LEGACY_THEME_IDS: Readonly<Record<string, string>> = { classic: 'love-apple' };

export function getTheme(id: string): ThemeDefinition | undefined {
  return THEMES.find((theme) => theme.id === id);
}

/** Unknown or removed theme IDs fall back to Love Apple. */
export function getThemeOrDefault(id: string): ThemeDefinition {
  const theme = getTheme(LEGACY_THEME_IDS[id] ?? id) ?? getTheme(DEFAULT_THEME_ID);
  if (!theme) throw new Error(`Default theme "${DEFAULT_THEME_ID}" is missing from the registry.`);
  return theme;
}

export function isPlainTheme(themeId: string): boolean {
  return themeId === PLAIN_THEME_ID;
}

export function baseConfig(theme: ThemeDefinition): ThemeConfig {
  return {
    appearance: { ...theme.appearance },
    audio: { ...theme.audio },
    timer: { ...theme.timer },
  };
}

/** Validates one field's value for a given theme. Returns the canonical value or undefined. */
function validField(themeId: string, group: Group, field: string, value: unknown): unknown {
  const plain = isPlainTheme(themeId);
  if (group === 'appearance') {
    switch (field) {
      case 'backgroundId':
        return !plain && typeof value === 'string' && isPhotoBackgroundId(value)
          ? value
          : undefined;
      case 'backgroundColor':
        return plain && isHexColor(value) ? normalizeHexColor(value) : undefined;
      case 'clockFontId':
        return typeof value === 'string' && getClockFont(value) ? value : undefined;
      case 'overlayOpacity':
        return !plain && isOverlayOpacity(value) ? value : undefined;
      case 'foregroundColor':
        if (value === null) return null;
        return isHexColor(value) ? normalizeHexColor(value) : undefined;
      default:
        return undefined;
    }
  }
  if (group === 'audio') {
    if (field === 'ambientSoundId') return isAmbientSoundId(value) ? value : undefined;
    if (field === 'notificationSoundId') return isNotificationSoundId(value) ? value : undefined;
    return undefined;
  }
  return field in TIMING_BOUNDS && isTimingField(field as keyof TimingConfig, value)
    ? value
    : undefined;
}

/**
 * Validates untrusted overrides for a theme: drops unknown/invalid fields and
 * removed asset IDs, then removes fields equal to the theme default and empty
 * groups. Result is the sparse canonical form that gets persisted.
 */
export function normalizeOverrides(themeId: string, raw: unknown): ThemeOverrides {
  const theme = getThemeOrDefault(themeId);
  const result: ThemeOverrides = {};
  if (!isRecord(raw)) return result;

  for (const group of GROUPS) {
    const source = raw[group];
    if (!isRecord(source)) continue;
    const defaults = theme[group] as Record<string, unknown>;
    const kept: Record<string, unknown> = {};
    for (const field of Object.keys(defaults)) {
      if (!(field in source)) continue;
      const value = validField(theme.id, group, field, source[field]);
      if (value === undefined || value === defaults[field]) continue;
      kept[field] = value;
    }
    if (Object.keys(kept).length > 0) {
      (result as Record<string, unknown>)[group] = kept;
    }
  }
  return result;
}

export function hasOverrides(overrides: ThemeOverrides | undefined): boolean {
  return overrides !== undefined && GROUPS.some((group) => overrides[group] !== undefined);
}

/**
 * Effective configuration: theme defaults, then an optional transient route
 * timer preset, then validated user overrides. Each group is merged separately.
 */
export function resolveTheme(
  themeId: string,
  overrides?: unknown,
  preset?: Partial<TimingConfig>,
): { theme: ThemeDefinition; config: ThemeConfig } {
  const theme = getThemeOrDefault(themeId);
  const base = baseConfig(theme);
  const presetTimer = preset ? normalizeOverrides(theme.id, { timer: preset }).timer : undefined;
  const normalized = normalizeOverrides(theme.id, overrides);
  return {
    theme,
    config: {
      appearance: { ...base.appearance, ...normalized.appearance },
      audio: { ...base.audio, ...normalized.audio },
      timer: { ...base.timer, ...presetTimer, ...normalized.timer },
    },
  };
}

function titleCase(name: string): string {
  return name.replace(/\b\p{L}/gu, (letter) => letter.toUpperCase());
}

/**
 * Display name derived from actual differences from the predefined theme,
 * including transient route presets: `Rain` or `Custom Rain`.
 */
export function getThemeDisplayName(
  themeId: string,
  overrides?: unknown,
  preset?: Partial<TimingConfig>,
): string {
  const { theme, config } = resolveTheme(themeId, overrides, preset);
  const base = baseConfig(theme);
  const customized = GROUPS.some((group) => {
    const a = config[group] as Record<string, unknown>;
    const b = base[group] as Record<string, unknown>;
    return Object.keys(b).some((field) => a[field] !== b[field]);
  });
  return customized ? `Custom ${titleCase(theme.name)}` : theme.name;
}

/** Applies a patch of user edits to one theme; values equal to defaults clear the override. */
export function updateThemeOverrides(
  prefs: ThemePreferences,
  themeId: string,
  patch: ThemeOverrides,
): ThemePreferences {
  const theme = getThemeOrDefault(themeId);
  const current = prefs.overrides[theme.id] ?? {};
  const merged: ThemeOverrides = {
    appearance: { ...current.appearance, ...patch.appearance },
    audio: { ...current.audio, ...patch.audio },
    timer: { ...current.timer, ...patch.timer },
  };
  return withThemeOverrides(prefs, theme.id, normalizeOverrides(theme.id, merged));
}

/** Clears only the given theme's overrides; other themes are untouched. */
export function restoreThemeDefaults(prefs: ThemePreferences, themeId: string): ThemePreferences {
  return withThemeOverrides(prefs, getThemeOrDefault(themeId).id, {});
}

function withThemeOverrides(
  prefs: ThemePreferences,
  themeId: string,
  overrides: ThemeOverrides,
): ThemePreferences {
  const next = Object.fromEntries(Object.entries(prefs.overrides).filter(([id]) => id !== themeId));
  if (hasOverrides(overrides)) next[themeId] = overrides;
  return { ...prefs, overrides: next };
}

/** Foreground actually rendered: explicit color, photo default, or highest contrast on Plain. */
export function resolveForeground(config: ThemeConfig): string {
  const { foregroundColor, backgroundId, backgroundColor } = config.appearance;
  if (foregroundColor) return foregroundColor;
  const background = getBackground(backgroundId);
  if (background?.kind === 'photo') return background.foreground;
  return highestContrast(backgroundColor ?? '#171717', [
    AUTO_FOREGROUND.light,
    AUTO_FOREGROUND.dark,
  ]);
}

/** Full-config validation, used for the registry at build time and in tests. */
export function validateThemeConfig(themeId: string, config: ThemeConfig): string[] {
  const errors: string[] = [];
  const plain = isPlainTheme(themeId);
  const { appearance, audio, timer } = config;

  if (plain) {
    if (appearance.backgroundId !== 'solid') errors.push('Plain must use the solid background.');
    if (!isHexColor(appearance.backgroundColor))
      errors.push('Plain needs a #RRGGBB background color.');
    if (appearance.overlayOpacity !== 0) errors.push('Plain overlay must be 0.');
  } else {
    if (!isPhotoBackgroundId(appearance.backgroundId)) {
      errors.push(`Unknown photo background "${appearance.backgroundId}".`);
    }
    if (appearance.backgroundColor !== null) errors.push('backgroundColor is only for Plain.');
    if (!isOverlayOpacity(appearance.overlayOpacity)) errors.push('Overlay must be within 0–0.8.');
  }
  if (!getClockFont(appearance.clockFontId)) {
    errors.push(`Unknown clock font "${appearance.clockFontId}".`);
  }
  if (appearance.foregroundColor !== null && !isHexColor(appearance.foregroundColor)) {
    errors.push('Foreground must be null or #RRGGBB.');
  }
  if (!isAmbientSoundId(audio.ambientSoundId)) errors.push('Unknown ambient sound.');
  if (!isNotificationSoundId(audio.notificationSoundId)) errors.push('Unknown notification sound.');
  for (const field of Object.keys(TIMING_BOUNDS) as (keyof TimingConfig)[]) {
    if (!isTimingField(field, timer[field])) errors.push(`Invalid ${field}.`);
  }
  return errors.map((error) => `${themeId}: ${error}`);
}

/** Registry-level checks: unique IDs, valid configs, known thumbnails, default present. */
export function validateThemeRegistry(themes: readonly ThemeDefinition[] = THEMES): string[] {
  const errors: string[] = [];
  const ids = new Set<string>();
  for (const theme of themes) {
    if (ids.has(theme.id)) errors.push(`Duplicate theme id "${theme.id}".`);
    ids.add(theme.id);
    if (!getBackground(theme.thumbnailId)) errors.push(`${theme.id}: unknown thumbnail.`);
    errors.push(...validateThemeConfig(theme.id, theme));
  }
  if (!ids.has(DEFAULT_THEME_ID)) errors.push(`Default theme "${DEFAULT_THEME_ID}" missing.`);
  return errors;
}
