/** Theme domain model (docs/TDD.md §3). */
export type AmbientSoundId =
  | 'none'
  | 'ocean'
  | 'rain'
  | 'office'
  | 'cafe'
  | 'woodland'
  | 'library'
  | 'music-ambient'
  | 'music-piano'
  | 'music-chillout'
  | 'music-lofi'
  | 'kitchen'
  | 'brown-noise'
  | 'pink-noise'
  | 'white-noise';

export type NotificationSoundId = 'none' | 'chime' | 'zen' | 'wood' | 'bell';

export interface ThemeConfig {
  appearance: {
    backgroundId: string;
    backgroundColor: string | null;
    clockFontId: string;
    overlayOpacity: number;
    /** null = automatic: the photo's curated foreground, or highest contrast for Plain. */
    foregroundColor: string | null;
  };
  audio: { ambientSoundId: AmbientSoundId; notificationSoundId: NotificationSoundId };
  timer: {
    focusMinutes: number;
    shortBreakMinutes: number;
    longBreakMinutes: number;
    sessionsPerCycle: number;
  };
}

export type TimingConfig = ThemeConfig['timer'];

export interface ThemeDefinition extends ThemeConfig {
  id: string;
  name: string;
  thumbnailId: string;
}

export interface ThemeOverrides {
  appearance?: Partial<ThemeConfig['appearance']>;
  audio?: Partial<ThemeConfig['audio']>;
  timer?: Partial<ThemeConfig['timer']>;
}

export interface ThemePreferences {
  activeThemeId: string;
  overrides: Record<string, ThemeOverrides>;
}

export interface GlobalPreferences {
  ambientMuted: boolean;
  ambientVolume: number;
  notificationVolume: number;
  keepAwake: boolean;
  notificationEnabled: boolean;
  slogansEnabled: boolean;
  enabledSloganIds: string[];
}
