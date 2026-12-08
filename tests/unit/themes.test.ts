import { backgroundStyle } from '../../src/config/backgrounds.ts';
import { describe, expect, it } from 'vitest';
import { THEMES } from '../../src/config/themes.ts';
import type { ThemePreferences } from '../../src/types/theme.ts';
import {
  getThemeDisplayName,
  getThemeOrDefault,
  normalizeOverrides,
  resolveForeground,
  resolveTheme,
  restoreThemeDefaults,
  updateThemeOverrides,
  validateThemeConfig,
  validateThemeRegistry,
} from '../../src/lib/themes/index.ts';

const prefs = (overrides: ThemePreferences['overrides'] = {}): ThemePreferences => ({
  activeThemeId: 'rain',
  overrides,
});

describe('theme registry', () => {
  it('is valid', () => {
    expect(validateThemeRegistry()).toEqual([]);
  });

  it('groups themes by background style: photo, illustrated, solid', () => {
    const style = (id: string) => backgroundStyle(getThemeOrDefault(id).appearance.backgroundId);
    expect(style('rain')).toBe('photo');
    expect(style('plain')).toBe('solid');
    expect(style('golden-hour')).toBe('illustrated');
    expect(getThemeOrDefault('starlight-camping').audio.ambientSoundId).toBe('music-ambient');
  });

  it('contains the launch themes with THEMES.md defaults', () => {
    expect(THEMES.map((t) => t.id)).toEqual([
      'love-apple',
      'rain',
      'ocean',
      'cafe',
      'office',
      'forest',
      'library',
      'twilight-bar',
      'attic-study',
      'golden-hour',
      'starlight-camping',
      'plain',
    ]);
    expect(getThemeOrDefault('love-apple').name).toBe('Love Apple');
    expect(getThemeOrDefault('office').timer).toEqual({
      focusMinutes: 50,
      shortBreakMinutes: 10,
      longBreakMinutes: 20,
      sessionsPerCycle: 4,
    });
    expect(getThemeOrDefault('forest').audio).toEqual({
      ambientSoundId: 'woodland',
      notificationSoundId: 'zen',
    });
    for (const theme of THEMES) expect(theme.timer.sessionsPerCycle).toBe(4);
  });

  it('is deeply immutable', () => {
    const rain = getThemeOrDefault('rain');
    expect(Object.isFrozen(rain.timer)).toBe(true);
    expect(() => {
      (rain.timer as { focusMinutes: number }).focusMinutes = 1;
    }).toThrow();
  });

  it('falls back to the default theme (Cafe) for unknown IDs and maps legacy classic', () => {
    expect(getThemeOrDefault('nope').id).toBe('cafe');
    expect(getThemeOrDefault('classic').id).toBe('love-apple');
  });

  it('flags invalid configurations', () => {
    const plain = getThemeOrDefault('plain');
    const bad = { ...plain, appearance: { ...plain.appearance, overlayOpacity: 0.3 } };
    expect(validateThemeConfig('plain', bad)).toContain('plain: Plain overlay must be 0.');
    const rain = getThemeOrDefault('rain');
    const badRain = { ...rain, timer: { ...rain.timer, focusMinutes: 181 } };
    expect(validateThemeConfig('rain', badRain)).toContain('rain: Invalid focusMinutes.');
  });
});

describe('normalizeOverrides', () => {
  it('removes values equal to defaults and empty groups', () => {
    expect(
      normalizeOverrides('rain', {
        timer: { focusMinutes: 25, shortBreakMinutes: 7 },
        audio: { ambientSoundId: 'rain' },
      }),
    ).toEqual({ timer: { shortBreakMinutes: 7 } });
  });

  it('drops invalid values, unknown fields and removed asset IDs', () => {
    expect(
      normalizeOverrides('rain', {
        appearance: {
          backgroundId: 'deleted-photo',
          clockFontId: 'comic-sans',
          overlayOpacity: 0.95,
          foregroundColor: 'red',
          extra: 1,
        },
        audio: { ambientSoundId: 'thunder', notificationSoundId: 'zen' },
        timer: { focusMinutes: 12.5, longBreakMinutes: 0, sessionsPerCycle: 13 },
        bogus: {},
      }),
    ).toEqual({ audio: { notificationSoundId: 'zen' } });
  });

  it('enforces Plain-only and photo-only appearance fields', () => {
    expect(
      normalizeOverrides('plain', {
        appearance: {
          backgroundId: 'rain-window',
          overlayOpacity: 0.3,
          backgroundColor: '#172436',
        },
      }),
    ).toEqual({ appearance: { backgroundColor: '#172436' } });
    expect(normalizeOverrides('rain', { appearance: { backgroundColor: '#172436' } })).toEqual({});
  });

  it('canonicalizes hex colors so case differences are not customizations', () => {
    expect(normalizeOverrides('plain', { appearance: { backgroundColor: '#171717' } })).toEqual({});
    expect(normalizeOverrides('rain', { appearance: { foregroundColor: '#fff4eb' } })).toEqual({
      appearance: { foregroundColor: '#FFF4EB' },
    });
  });

  it('treats null foreground as the automatic default', () => {
    expect(normalizeOverrides('rain', { appearance: { foregroundColor: null } })).toEqual({});
  });

  it('ignores non-object input', () => {
    expect(normalizeOverrides('rain', 'garbage')).toEqual({});
    expect(normalizeOverrides('rain', null)).toEqual({});
  });
});

describe('resolveTheme', () => {
  it('merges each group separately', () => {
    const { config } = resolveTheme('office', { timer: { shortBreakMinutes: 15 } });
    expect(config.timer).toEqual({
      focusMinutes: 50,
      shortBreakMinutes: 15,
      longBreakMinutes: 20,
      sessionsPerCycle: 4,
    });
    expect(config.audio.ambientSoundId).toBe('office');
  });

  it('layers theme defaults, then route preset, then user overrides', () => {
    const preset = { focusMinutes: 50, shortBreakMinutes: 10 };
    const { config } = resolveTheme('rain', { timer: { shortBreakMinutes: 8 } }, preset);
    expect(config.timer.focusMinutes).toBe(50);
    expect(config.timer.shortBreakMinutes).toBe(8);
  });
});

describe('getThemeDisplayName', () => {
  it('derives Custom names from actual differences', () => {
    expect(getThemeDisplayName('rain')).toBe('Rain');
    expect(getThemeDisplayName('rain', { timer: { focusMinutes: 30 } })).toBe('Custom Rain');
    expect(getThemeDisplayName('love-apple')).toBe('Love Apple');
    expect(getThemeDisplayName('love-apple', { audio: { ambientSoundId: 'rain' } })).toBe(
      'Custom Love Apple',
    );
  });

  it('is not custom when overrides equal defaults', () => {
    expect(getThemeDisplayName('rain', { timer: { focusMinutes: 25 } })).toBe('Rain');
  });

  it('counts transient route presets as deviations', () => {
    expect(getThemeDisplayName('love-apple', undefined, { focusMinutes: 50 })).toBe(
      'Custom Love Apple',
    );
  });
});

describe('updateThemeOverrides and restoreThemeDefaults', () => {
  it('stores one sparse variant per theme and preserves others', () => {
    let p = updateThemeOverrides(prefs(), 'rain', { timer: { focusMinutes: 30 } });
    p = updateThemeOverrides(p, 'cafe', { audio: { ambientSoundId: 'brown-noise' } });
    expect(p.overrides).toEqual({
      rain: { timer: { focusMinutes: 30 } },
      cafe: { audio: { ambientSoundId: 'brown-noise' } },
    });
    p = restoreThemeDefaults(p, 'rain');
    expect(p.overrides).toEqual({ cafe: { audio: { ambientSoundId: 'brown-noise' } } });
  });

  it('removes the override when a field returns to its default', () => {
    let p = updateThemeOverrides(prefs(), 'rain', { timer: { focusMinutes: 30 } });
    p = updateThemeOverrides(p, 'rain', { timer: { focusMinutes: 25 } });
    expect(p.overrides).toEqual({});
    expect(getThemeDisplayName('rain', p.overrides['rain'])).toBe('Rain');
  });

  it('does not mutate the input', () => {
    const original = prefs({ rain: { timer: { focusMinutes: 30 } } });
    restoreThemeDefaults(original, 'rain');
    expect(original.overrides['rain']).toEqual({ timer: { focusMinutes: 30 } });
  });
});

describe('resolveForeground', () => {
  it('uses the curated photo foreground when automatic', () => {
    expect(resolveForeground(resolveTheme('rain').config)).toBe('#F1F5F2');
    const swapped = resolveTheme('rain', { appearance: { backgroundId: 'ocean-coast' } }).config;
    expect(resolveForeground(swapped)).toBe('#F5F1E8');
  });

  it('picks the highest-contrast foreground on Plain', () => {
    expect(resolveForeground(resolveTheme('plain').config)).toBe('#FFF4EB');
    const light = resolveTheme('plain', { appearance: { backgroundColor: '#FFF4EB' } }).config;
    expect(resolveForeground(light)).toBe('#242424');
  });

  it('honors an explicit foreground', () => {
    const config = resolveTheme('rain', { appearance: { foregroundColor: '#E75246' } }).config;
    expect(resolveForeground(config)).toBe('#E75246');
  });
});
