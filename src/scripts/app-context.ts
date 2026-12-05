/** Shared contract between the timer app and the settings controller. */
import type { PersistedState } from '../lib/storage/schema.ts';
import type { StoreListener } from '../lib/state/store.ts';
import type {
  AmbientSoundId,
  GlobalPreferences,
  ThemeConfig,
  ThemeDefinition,
  ThemeOverrides,
} from '../types/theme.ts';

export interface ResolvedView {
  theme: ThemeDefinition;
  config: ThemeConfig;
  displayName: string;
  hasOverrides: boolean;
}

export interface AppActions {
  getState(): PersistedState;
  resolveActive(): ResolvedView;
  resolveTheme(themeId: string): ResolvedView;
  selectTheme(themeId: string): void;
  editTheme(patch: ThemeOverrides): void;
  restoreTheme(): void;
  editGlobal(patch: Partial<GlobalPreferences>): void;
  /** Call from user gestures that relate to sound: unlocks audio and claims tab ownership. */
  unlockAudio(): void;
  previewAlerts(): void;
  /** Toggles an ambient sample of the selected sound; returns whether it is now playing. */
  toggleAmbientPreview(): boolean;
  stopPreviews(): void;
  onAmbientPreviewEnd(listener: () => void): void;
  isAmbientAvailable(id: AmbientSoundId): boolean;
  /** Notified when a sound's availability changes (a music playlist failed). */
  onAvailabilityChange(listener: () => void): void;
  /** Whether a real recording exists (vs. a development placeholder). */
  hasRecording(id: AmbientSoundId): boolean;
  readonly wakeLockSupported: boolean;
  /** Start loading a theme's photo ahead of selection (hover/focus intent). */
  prefetchTheme(themeId: string): void;
  subscribe(listener: StoreListener): () => void;
}
