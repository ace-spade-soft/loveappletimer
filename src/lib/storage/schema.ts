/**
 * Persisted application state under `loveappletimer:state` (docs/TDD.md §6, §14).
 * Everything read from storage is untrusted: validate, migrate, and fall back
 * to defaults field by field.
 */
import { DEFAULT_THEME_ID, defaultGlobalPreferences } from '../../config/defaults.ts';
import { SLOGAN_IDS } from '../../config/slogans.ts';
import type { GlobalPreferences, ThemeOverrides, ThemePreferences } from '../../types/theme.ts';
import { getTheme, hasOverrides, LEGACY_THEME_IDS, normalizeOverrides } from '../themes/index.ts';
import { normalizeTimerState, type TimerState } from '../timer/engine.ts';
import { isRecord, isVolume } from '../validation.ts';

export const STORAGE_KEY = 'loveappletimer:state';
export const SCHEMA_VERSION = 2;

export interface PersistedState {
  schemaVersion: typeof SCHEMA_VERSION;
  /** Monotonic per-write counter; with updatedAt and writerId gives deterministic cross-tab ordering. */
  revision: number;
  updatedAt: number;
  writerId: string;
  theme: ThemePreferences;
  global: GlobalPreferences;
  timer: TimerState | null;
}

export type LoadStatus = 'ok' | 'migrated' | 'empty' | 'corrupt' | 'unavailable';

export function defaultState(): PersistedState {
  return {
    schemaVersion: SCHEMA_VERSION,
    revision: 0,
    updatedAt: 0,
    writerId: '',
    theme: { activeThemeId: DEFAULT_THEME_ID, overrides: {} },
    global: defaultGlobalPreferences(),
    timer: null,
  };
}

const isKnownSlogan = (id: string) => SLOGAN_IDS.includes(id);

function canonicalThemeId(id: unknown): string | null {
  if (typeof id !== 'string') return null;
  const mapped = LEGACY_THEME_IDS[id] ?? id;
  return getTheme(mapped) ? mapped : null;
}

export function normalizeThemePreferences(raw: unknown): ThemePreferences {
  const prefs: ThemePreferences = { activeThemeId: DEFAULT_THEME_ID, overrides: {} };
  if (!isRecord(raw)) return prefs;
  prefs.activeThemeId = canonicalThemeId(raw['activeThemeId']) ?? DEFAULT_THEME_ID;
  const overrides = raw['overrides'];
  if (isRecord(overrides)) {
    for (const [key, value] of Object.entries(overrides)) {
      const id = canonicalThemeId(key);
      if (!id) continue;
      // A current-ID entry wins over a legacy alias for the same theme.
      if (id !== key && key in LEGACY_THEME_IDS && id in overrides) continue;
      const normalized: ThemeOverrides = normalizeOverrides(id, value);
      if (hasOverrides(normalized)) prefs.overrides[id] = normalized;
    }
  }
  return prefs;
}

/** Slogans replaced by a new one keep their on/off setting (2026-12-05). */
const RENAMED_SLOGANS: Record<string, string> = { 'little-tomato': 'small-apple' };
const renamedSlogan = (id: unknown) => (typeof id === 'string' ? (RENAMED_SLOGANS[id] ?? id) : id);

export function normalizeGlobalPreferences(raw: unknown): GlobalPreferences {
  const defaults = defaultGlobalPreferences();
  if (!isRecord(raw)) return defaults;
  const bool = (key: keyof GlobalPreferences, fallback: boolean) =>
    typeof raw[key] === 'boolean' ? (raw[key] as boolean) : fallback;
  const enabled = raw['enabledSloganIds'];
  return {
    ambientMuted: bool('ambientMuted', defaults.ambientMuted),
    ambientVolume: isVolume(raw['ambientVolume']) ? raw['ambientVolume'] : defaults.ambientVolume,
    notificationVolume: isVolume(raw['notificationVolume'])
      ? raw['notificationVolume']
      : defaults.notificationVolume,
    keepAwake: bool('keepAwake', defaults.keepAwake),
    notificationEnabled: bool('notificationEnabled', defaults.notificationEnabled),
    slogansEnabled: bool('slogansEnabled', defaults.slogansEnabled),
    enabledSloganIds: Array.isArray(enabled)
      ? SLOGAN_IDS.filter((id) => enabled.map(renamedSlogan).includes(id))
      : defaults.enabledSloganIds,
  };
}

function normalizeV2(raw: Record<string, unknown>): PersistedState {
  const revision = raw['revision'];
  const updatedAt = raw['updatedAt'];
  const writerId = raw['writerId'];
  return {
    schemaVersion: SCHEMA_VERSION,
    revision:
      Number.isSafeInteger(revision) && (revision as number) >= 0 ? (revision as number) : 0,
    updatedAt: typeof updatedAt === 'number' && Number.isFinite(updatedAt) ? updatedAt : 0,
    writerId: typeof writerId === 'string' ? writerId : '',
    theme: normalizeThemePreferences(raw['theme']),
    global: normalizeGlobalPreferences(raw['global']),
    timer: normalizeTimerState(raw['timer'], isKnownSlogan),
  };
}

/**
 * Schema 1 → 2. Schema 1 never shipped publicly; this handles the shape
 * described in TDD §14: a `classic` theme ID, global `muted`/`volume`, and
 * optionally pre-theme independent `settings` that become Love Apple overrides.
 */
export function migrateV1(raw: Record<string, unknown>): Record<string, unknown> {
  const theme = isRecord(raw['theme']) ? { ...raw['theme'] } : {};
  const overrides = isRecord(theme['overrides']) ? { ...theme['overrides'] } : {};

  const settings = raw['settings'];
  if (isRecord(settings) && !('love-apple' in overrides) && !('classic' in overrides)) {
    overrides['love-apple'] = {
      appearance: {
        clockFontId: settings['clockFontId'],
        overlayOpacity: settings['overlayOpacity'],
        foregroundColor: settings['foregroundColor'],
        backgroundId: settings['backgroundId'],
      },
      audio: {
        ambientSoundId: settings['ambientSoundId'],
        notificationSoundId: settings['notificationSoundId'],
      },
      timer: {
        focusMinutes: settings['focusMinutes'],
        shortBreakMinutes: settings['shortBreakMinutes'],
        longBreakMinutes: settings['longBreakMinutes'],
        sessionsPerCycle: settings['sessionsPerCycle'],
      },
    };
  }

  const oldGlobal = isRecord(raw['global']) ? raw['global'] : {};
  const global: Record<string, unknown> = { ...oldGlobal };
  if ('muted' in oldGlobal && !('ambientMuted' in oldGlobal))
    global['ambientMuted'] = oldGlobal['muted'];
  if ('volume' in oldGlobal && !('ambientVolume' in oldGlobal))
    global['ambientVolume'] = oldGlobal['volume'];

  return {
    ...raw,
    schemaVersion: SCHEMA_VERSION,
    theme: { ...theme, overrides },
    global,
    // Timer deadlines carry over unchanged; normalization validates them.
    timer: raw['timer'],
  };
}

/** Parses a raw storage value. Never throws. */
export function parseState(raw: string | null): { state: PersistedState; status: LoadStatus } {
  if (raw === null || raw === '') return { state: defaultState(), status: 'empty' };
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return { state: defaultState(), status: 'corrupt' };
  }
  if (!isRecord(data)) return { state: defaultState(), status: 'corrupt' };
  if (data['schemaVersion'] === SCHEMA_VERSION) return { state: normalizeV2(data), status: 'ok' };
  if (data['schemaVersion'] === 1)
    return { state: normalizeV2(migrateV1(data)), status: 'migrated' };
  return { state: defaultState(), status: 'corrupt' };
}

export function serializeState(state: PersistedState): string {
  return JSON.stringify(state);
}

/** Stamps a state for writing: next revision, timestamp and this tab's writer ID. */
export function stampForWrite(
  state: PersistedState,
  writerId: string,
  now: number,
): PersistedState {
  return { ...state, revision: state.revision + 1, updatedAt: now, writerId };
}

/** Deterministic ordering for cross-tab conflict resolution: revision, then time, then writer. */
export function isNewer(a: PersistedState, b: PersistedState): boolean {
  if (a.revision !== b.revision) return a.revision > b.revision;
  if (a.updatedAt !== b.updatedAt) return a.updatedAt > b.updatedAt;
  return a.writerId > b.writerId;
}
