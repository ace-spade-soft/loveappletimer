/** Shared contract between the timer app and the settings controller. */
import type { PersistedState } from '../lib/storage/schema.ts';
import type { StoreListener } from '../lib/state/store.ts';
import type {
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
  /** Start loading a theme's photo ahead of selection (hover/focus intent). */
  prefetchTheme(themeId: string): void;
  subscribe(listener: StoreListener): () => void;
}
