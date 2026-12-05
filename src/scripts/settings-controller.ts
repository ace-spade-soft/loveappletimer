/**
 * Settings drawer: native modal <dialog> (focus trap, Escape) with focus
 * restoration and outside-click close. Projects state onto controls and
 * writes edits through AppActions; changes save automatically.
 */
import { TIMING_BOUNDS } from '../config/defaults.ts';
import { musicPlaylistFor } from '../config/music.ts';
import type { PersistedState } from '../lib/storage/schema.ts';
import { isPlainTheme } from '../lib/themes/index.ts';
import { isLowContrast } from '../lib/themes/appearance.ts';
import { themeCssVars } from '../lib/themes/appearance.ts';
import { cycleDurationMs, MINUTE_MS } from '../lib/timer/engine.ts';
import type { TimingConfig } from '../types/theme.ts';
import type { AppActions } from './app-context.ts';

interface SettingsOptions {
  dialog: HTMLDialogElement;
  opener: HTMLButtonElement;
  actions: AppActions;
}

type FormControl = HTMLInputElement | HTMLSelectElement;

const TIMING_FIELDS = Object.keys(TIMING_BOUNDS) as (keyof TimingConfig)[];
const SOUND_FIELDS = new Set([
  'ambientSoundId',
  'ambientMuted',
  'ambientVolume',
  'notificationSoundId',
  'notificationEnabled',
  'notificationVolume',
]);
const RECORDING_IDS = new Set([
  'kitchen',
  'rain',
  'ocean',
  'cafe',
  'office',
  'woodland',
  'library',
]);

function formatDuration(ms: number): string {
  const minutes = Math.round(ms / MINUTE_MS);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

export function initSettings({ dialog, opener, actions }: SettingsOptions): void {
  const controls = (name: string) =>
    Array.from(dialog.querySelectorAll<FormControl>(`[name="${name}"]`));
  const control = <T extends FormControl>(name: string) =>
    dialog.querySelector<T>(`[name="${name}"]`);

  for (const swatch of dialog.querySelectorAll<HTMLElement>('[data-swatch]')) {
    swatch.style.backgroundColor = swatch.dataset['swatch'] ?? '';
  }

  // ---- Open / close ---------------------------------------------------------
  let returnFocus: HTMLElement | null = null;
  opener.addEventListener('click', () => {
    returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : opener;
    render(actions.getState());
    dialog.showModal();
    dialog.querySelector<HTMLInputElement>('input[name="theme"]:checked')?.focus();
  });
  dialog.querySelector('[data-settings-close]')?.addEventListener('click', () => dialog.close());
  // Close on a genuine backdrop click only: the press and the release must both
  // land outside the panel. A slider drag or text selection that ends over the
  // backdrop also produces a click targeting the dialog, and must not close it.
  const isOutsidePanel = (event: MouseEvent) => {
    const rect = dialog.getBoundingClientRect();
    return (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    );
  };
  let pressedOutside = false;
  dialog.addEventListener('pointerdown', (event) => {
    pressedOutside = event.target === dialog && isOutsidePanel(event);
  });
  dialog.addEventListener('click', (event) => {
    if (pressedOutside && event.target === dialog && isOutsidePanel(event)) dialog.close();
    pressedOutside = false;
  });
  dialog.addEventListener('close', () => {
    actions.stopPreviews();
    (returnFocus ?? opener).focus();
  });

  // ---- Sound previews -------------------------------------------------------
  const ambientPreview = dialog.querySelector<HTMLButtonElement>('[data-preview-ambient]');
  const setAmbientPreview = (playing: boolean) => {
    if (!ambientPreview) return;
    ambientPreview.setAttribute('aria-pressed', String(playing));
    ambientPreview.textContent = playing ? 'Stop preview' : 'Preview ambient';
  };
  ambientPreview?.addEventListener('click', () =>
    setAmbientPreview(actions.toggleAmbientPreview()),
  );
  actions.onAmbientPreviewEnd(() => setAmbientPreview(false));
  dialog
    .querySelector('[data-preview-alerts]')
    ?.addEventListener('click', () => actions.previewAlerts());

  // One accordion open at a time (fallback where <details name> is unsupported).
  const sections = Array.from(dialog.querySelectorAll<HTMLDetailsElement>('details[name]'));
  for (const section of sections) {
    section.addEventListener('toggle', () => {
      if (!section.open) return;
      for (const other of sections) if (other !== section) other.open = false;
    });
  }

  // ---- Writes ---------------------------------------------------------------
  dialog.addEventListener('change', (event) => {
    const target = event.target as FormControl;
    const name = target.name;
    if (SOUND_FIELDS.has(name)) actions.unlockAudio(); // this change is a user gesture
    const value = target.value;
    const checked = target instanceof HTMLInputElement && target.checked;

    switch (name) {
      case 'theme':
        actions.selectTheme(value);
        break;
      case 'backgroundId':
        actions.editTheme({ appearance: { backgroundId: value } });
        break;
      case 'backgroundColor':
      case 'backgroundColorCustom':
        actions.editTheme({ appearance: { backgroundColor: value.toUpperCase() } });
        break;
      case 'clockFontId':
        actions.editTheme({ appearance: { clockFontId: value } });
        break;
      case 'overlayOpacity':
        actions.editTheme({ appearance: { overlayOpacity: Number(value) / 100 } });
        break;
      case 'foregroundColor':
        actions.editTheme({
          appearance: { foregroundColor: value === 'auto' ? null : value.toUpperCase() },
        });
        break;
      case 'foregroundColorCustom':
        actions.editTheme({ appearance: { foregroundColor: value.toUpperCase() } });
        break;
      case 'ambientSoundId':
      case 'notificationSoundId':
        actions.editTheme({ audio: { [name]: value } });
        break;
      case 'ambientMuted':
      case 'notificationEnabled':
      case 'keepAwake':
      case 'slogansEnabled':
        actions.editGlobal({ [name]: checked });
        break;
      case 'ambientVolume':
      case 'notificationVolume':
        actions.editGlobal({ [name]: Number(value) / 100 });
        break;
      case 'slogan': {
        const enabled = controls('slogan')
          .filter((input) => (input as HTMLInputElement).checked)
          .map((input) => input.value);
        actions.editGlobal({ enabledSloganIds: enabled });
        break;
      }
      default:
        if (TIMING_FIELDS.includes(name as keyof TimingConfig))
          commitTiming(target as HTMLInputElement);
    }
  });

  // Live preview while dragging sliders.
  dialog.addEventListener('input', (event) => {
    const target = event.target as HTMLInputElement;
    if (target.type === 'range' || target.type === 'color') {
      target.dispatchEvent(new Event('change', { bubbles: true }));
    }
  });

  function commitTiming(input: HTMLInputElement, value = Number(input.value)): void {
    const field = input.name as keyof TimingConfig;
    const { min, max } = TIMING_BOUNDS[field];
    if (Number.isInteger(value) && value >= min && value <= max) {
      actions.editTheme({ timer: { [field]: value } });
    } else {
      // Invalid entry: restore the current value rather than saving it.
      render(actions.getState());
    }
  }

  dialog.addEventListener('click', (event) => {
    const button = (event.target as Element).closest<HTMLButtonElement>('[data-step]');
    if (!button) return;
    const field = button.dataset['step'] as keyof TimingConfig;
    const input = control<HTMLInputElement>(field);
    if (!input) return;
    const { min, max } = TIMING_BOUNDS[field];
    const next = Math.min(
      max,
      Math.max(min, Number(input.value) + Number(button.dataset['delta'])),
    );
    commitTiming(input, next);
  });

  dialog
    .querySelector('[data-restore-theme]')
    ?.addEventListener('click', () => actions.restoreTheme());

  // Start loading a theme's photo as soon as the user shows intent to pick it.
  const prefetch = (event: Event) => {
    const card = (event.target as Element).closest<HTMLElement>('[data-theme-card]');
    if (card?.dataset['themeCard']) actions.prefetchTheme(card.dataset['themeCard']);
  };
  for (const type of ['pointerover', 'focusin', 'touchstart']) {
    dialog.addEventListener(type, prefetch, { passive: true });
  }

  // ---- Projection -----------------------------------------------------------
  function setChecked(name: string, value: string): void {
    for (const input of controls(name)) {
      if (input instanceof HTMLInputElement && input.type === 'radio')
        input.checked = input.value === value;
    }
  }

  function setValue(name: string, value: string): void {
    const el = control(name);
    if (el && document.activeElement !== el) el.value = value;
  }

  function setBool(name: string, value: boolean): void {
    const el = control<HTMLInputElement>(name);
    if (el) el.checked = value;
  }

  function setOutput(selector: string, text: string): void {
    const el = dialog.querySelector(selector);
    if (el) el.textContent = text;
  }

  function renderCards(state: PersistedState): void {
    for (const card of dialog.querySelectorAll<HTMLElement>('[data-theme-card]')) {
      const id = card.dataset['themeCard'] ?? '';
      const { config, displayName, theme } = actions.resolveTheme(id);
      const vars = themeCssVars(config);
      for (const [name, value] of Object.entries(vars)) card.style.setProperty(name, value);
      const { focusMinutes, shortBreakMinutes, longBreakMinutes } = config.timer;
      const name = card.querySelector('[data-card-name]');
      if (name) name.textContent = displayName;
      const rhythm = card.querySelector('[data-card-rhythm]');
      if (rhythm) {
        rhythm.textContent = `${focusMinutes} · ${shortBreakMinutes} · ${longBreakMinutes}`;
        rhythm.setAttribute(
          'aria-label',
          `${focusMinutes} minute focus, ${shortBreakMinutes} minute short break, ${longBreakMinutes} minute long break`,
        );
      }
      const clock = card.querySelector('[data-card-clock]');
      if (clock) clock.textContent = `${String(focusMinutes).padStart(2, '0')}:00`;
      const thumb = card.querySelector<HTMLImageElement>('[data-card-thumb]');
      const option = dialog.querySelector<HTMLImageElement>(
        `input[name="backgroundId"][value="${config.appearance.backgroundId}"] + img`,
      );
      if (thumb && option && thumb.getAttribute('src') !== option.getAttribute('src')) {
        thumb.src = option.getAttribute('src') ?? thumb.src;
      }
      card.classList.toggle('is-selected', theme.id === state.theme.activeThemeId);
    }
    setChecked('theme', state.theme.activeThemeId);
  }

  function render(state: PersistedState): void {
    const active = actions.resolveActive();
    const { appearance, audio, timer } = active.config;
    const plain = isPlainTheme(active.theme.id);

    dialog.style.setProperty('--panel-bg', themeCssVars(active.config)['--panel-bg'] ?? '');
    renderCards(state);

    for (const el of dialog.querySelectorAll<HTMLElement>('[data-photo-only]')) el.hidden = plain;
    for (const el of dialog.querySelectorAll<HTMLElement>('[data-plain-only]')) el.hidden = !plain;

    setChecked('backgroundId', appearance.backgroundId);
    setChecked('backgroundColor', appearance.backgroundColor ?? '');
    setValue('backgroundColorCustom', appearance.backgroundColor ?? '#171717');
    setValue('clockFontId', appearance.clockFontId);
    setValue('overlayOpacity', String(Math.round(appearance.overlayOpacity * 100)));
    setOutput('[data-overlay-output]', `${Math.round(appearance.overlayOpacity * 100)}%`);
    setChecked('foregroundColor', appearance.foregroundColor ?? 'auto');
    if (appearance.foregroundColor) setValue('foregroundColorCustom', appearance.foregroundColor);
    const warning = dialog.querySelector<HTMLElement>('[data-contrast-warning]');
    if (warning) warning.hidden = !isLowContrast(active.config);

    for (const field of TIMING_FIELDS) setValue(field, String(timer[field]));
    setOutput(
      '[data-cycle-total]',
      `Full cycle: ${formatDuration(cycleDurationMs(timer))} (${timer.sessionsPerCycle} focus sessions, then a long break)`,
    );
    setBool('keepAwake', state.global.keepAwake);
    const keepAwake = control<HTMLInputElement>('keepAwake');
    if (keepAwake) keepAwake.disabled = !actions.wakeLockSupported;
    setOutput(
      '[data-keep-awake-note]',
      actions.wakeLockSupported
        ? 'Where your browser supports it.'
        : 'Not supported in this browser.',
    );

    setValue('ambientSoundId', audio.ambientSoundId);
    const ambientNote = dialog.querySelector<HTMLElement>('[data-ambient-note]');
    const available = actions.isAmbientAvailable(audio.ambientSoundId);
    const placeholder =
      import.meta.env.DEV &&
      RECORDING_IDS.has(audio.ambientSoundId) &&
      !actions.hasRecording(audio.ambientSoundId);
    const isMusic = musicPlaylistFor(audio.ambientSoundId) !== null;
    if (ambientNote) {
      ambientNote.hidden = available && !placeholder && !isMusic;
      ambientNote.textContent = !available
        ? isMusic
          ? 'This music is unavailable right now. Please try again later.'
          : 'This sound is not available yet.'
        : isMusic
          ? 'Streamed from Jamendo, with each track credited on the timer. On iPhone, use the device volume.'
          : import.meta.env.DEV
            ? 'Development placeholder, not the final recording.'
            : '';
    }
    if (ambientPreview) ambientPreview.disabled = !available || audio.ambientSoundId === 'none';
    setValue('notificationSoundId', audio.notificationSoundId);
    setBool('ambientMuted', state.global.ambientMuted);
    setBool('notificationEnabled', state.global.notificationEnabled);
    setValue('ambientVolume', String(Math.round(state.global.ambientVolume * 100)));
    setValue('notificationVolume', String(Math.round(state.global.notificationVolume * 100)));
    setOutput('[data-ambient-volume-output]', `${Math.round(state.global.ambientVolume * 100)}%`);
    setOutput(
      '[data-notification-volume-output]',
      `${Math.round(state.global.notificationVolume * 100)}%`,
    );

    setBool('slogansEnabled', state.global.slogansEnabled);
    for (const input of controls('slogan') as HTMLInputElement[]) {
      input.checked = state.global.enabledSloganIds.includes(input.value);
      input.disabled = !state.global.slogansEnabled;
    }

    const restore = dialog.querySelector<HTMLButtonElement>('[data-restore-theme]');
    if (restore) {
      restore.disabled = !active.hasOverrides;
      restore.textContent = `Restore ${active.theme.name} defaults`;
    }
  }

  actions.subscribe((state) => {
    if (dialog.open) render(state);
  });
  actions.onAvailabilityChange(() => {
    if (dialog.open) render(actions.getState());
  });
}
