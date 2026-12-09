/**
 * Timer page entry point: restores state, runs the timer controller and
 * projects state onto the server-rendered markup.
 */
import { getBackground } from '../config/backgrounds.ts';
import { getSloganText } from '../config/slogans.ts';
import { initialSlogan, pickNextSlogan, visibleSloganId } from '../lib/slogans.ts';
import { initializeState, effectiveTiming, type PageContext } from '../lib/state/init.ts';
import { createAppStore } from '../lib/state/store.ts';
import { parseState, STORAGE_KEY, type PersistedState } from '../lib/storage/schema.ts';
import { createStateStorage, getBrowserStorage } from '../lib/storage/storage.ts';
import { isLowContrast, themeCssVars } from '../lib/themes/appearance.ts';
import {
  getThemeDisplayName,
  getThemeOrDefault,
  hasOverrides,
  resolveTheme,
  restoreThemeDefaults,
  updateThemeOverrides,
} from '../lib/themes/index.ts';
import { createTimerController } from '../lib/timer/controller.ts';
import { cycleProgress, sessionStartAnnouncement } from '../lib/timer/cycle-progress.ts';
import {
  formatCountdown,
  isCycleUnderway,
  type SessionCompletion,
  type SessionType,
  type TimerState,
} from '../lib/timer/engine.ts';
import type { TimingConfig } from '../types/theme.ts';
import type { AppActions, ResolvedView } from './app-context.ts';
import { initSettings } from './settings-controller.ts';
import { initPip, type TimerView } from './pip-window.ts';
import { DEFAULT_THEME_ID, defaultGlobalPreferences } from '../config/defaults.ts';
import { ALERT_URLS } from '../config/alert-files.ts';
import { AMBIENT_FILES } from '../config/ambient-files.ts';
import { alertKindFor } from '../lib/audio/alerts.ts';
import { AudioEngine, isAmbientAvailable } from '../lib/audio/engine.ts';
import { MusicPlayer, type MusicPosition } from '../lib/audio/music.ts';
import {
  licenseLabel,
  licenseSymbols,
  musicPlaylistFor,
  musicPlaylistUrl,
  type MusicTrack,
} from '../config/music.ts';
import { getFullscreenApi } from '../lib/browser/fullscreen.ts';
import { createTabOwnership } from '../lib/browser/tab-ownership.ts';
import { createWakeLockController, type WakeLockApi } from '../lib/browser/wake-lock.ts';

const SESSION_LABELS: Record<SessionType, string> = {
  focus: 'Focus',
  'short-break': 'Short Break',
  'long-break': 'Long Break',
};

interface BackgroundData {
  sizes: string;
  portraitSizes: string;
  portraitMedia: string;
  sources: {
    id: string;
    avif: string;
    webp: string;
    fallback: string;
    width: number;
    height: number;
    portrait: { avif: string; webp: string } | null;
  }[];
}

/** Accessible name and matching tooltip for an icon-only control. */
function setLabel(control: HTMLElement, label: string): void {
  control.setAttribute('aria-label', label);
  control.dataset['tooltip'] = label;
}

function required<T extends Element>(root: ParentNode, selector: string): T {
  const element = root.querySelector<T>(selector);
  if (!element) throw new Error(`Missing element ${selector}`);
  return element;
}

const root = required<HTMLElement>(document, '[data-timer-app]');
const page = JSON.parse(root.dataset['page'] ?? '{"kind":"home"}') as PageContext;
const backgroundData = JSON.parse(
  required<HTMLScriptElement>(document, '#background-data').textContent ?? '{}',
) as BackgroundData;

const els = {
  countdown: required<HTMLElement>(root, '[data-countdown]'),
  label: required<HTMLElement>(root, '[data-session-label]'),
  progress: required<HTMLElement>(root, '[data-cycle-progress]'),
  announcer: required<HTMLElement>(root, '[data-session-announcer]'),
  slogan: required<HTMLElement>(root, '[data-slogan]'),
  toggle: required<HTMLButtonElement>(root, '[data-action="toggle"]'),
  skip: required<HTMLButtonElement>(root, '[data-action="skip"]'),
  reset: required<HTMLButtonElement>(root, '[data-action="reset"]'),
  mute: required<HTMLButtonElement>(root, '[data-action="mute"]'),
  volumeControl: required<HTMLElement>(root, '[data-volume-control]'),
  volumeSlider: required<HTMLInputElement>(root, '[data-volume-slider]'),
  settings: required<HTMLButtonElement>(root, '[data-action="settings"]'),
  fullscreen: required<HTMLButtonElement>(root, '[data-action="fullscreen"]'),
  pip: required<HTMLButtonElement>(root, '[data-action="pip"]'),
  musicCredit: required<HTMLElement>(root, '[data-music-credit]'),
  musicCreditText: required<HTMLElement>(root, '[data-music-credit-text]'),
  nextSong: required<HTMLButtonElement>(root, '[data-action="next-song"]'),
  backdrop: required<HTMLElement>(root, '[data-backdrop]'),
  resetDialog: required<HTMLDialogElement>(root, '[data-reset-dialog]'),
};

let baseTitle = document.title;
const writerId =
  typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : String(Math.random()).slice(2);
const storage = createStateStorage(getBrowserStorage());
const init = initializeState(storage.load().state, page, Date.now());
let routeThemeId = page.kind === 'landing' ? getThemeOrDefault(page.themeId).id : null;
let routePreset = init.preset;

/** The route preset applies only while its own theme is selected. */
function presetFor(state: PersistedState): Partial<TimingConfig> | undefined {
  return routeThemeId && state.theme.activeThemeId === routeThemeId ? routePreset : undefined;
}

const store = createAppStore({ initial: init.state, storage, writerId });
store.update((s) => ({ ...s })); // persist reconciled/initialized state

function view(state: PersistedState, themeId: string): ResolvedView {
  const overrides = state.theme.overrides[themeId];
  const preset = themeId === state.theme.activeThemeId ? presetFor(state) : undefined;
  const { theme, config } = resolveTheme(themeId, overrides, preset);
  return {
    theme,
    config,
    displayName: getThemeDisplayName(themeId, overrides, preset),
    hasOverrides: hasOverrides(overrides),
  };
}

const initialTimer = init.state.timer;
if (!initialTimer) throw new Error('Timer state was not initialized.');

/** Set when a live completion's transition should be announced. */
let announceNext = false;

const controller = createTimerController({
  state: initialTimer,
  clock: { now: () => Date.now() },
  scheduler: {
    setTimeout: (cb, ms) => window.setTimeout(cb, ms),
    clearTimeout: (handle) => window.clearTimeout(handle as number),
  },
  selectSlogan: (current) => pickNextSlogan(store.get().global.enabledSloganIds, current),
  listeners: {
    onState: (timer, reason) => {
      // Adopted cross-tab state is not written back, avoiding write ping-pong.
      if (reason === 'replace') store.updateLocal((s) => ({ ...s, timer }));
      else store.update((s) => ({ ...s, timer }));
      if (reason === 'skip' || (reason === 'transition' && announceNext)) {
        els.announcer.textContent = sessionStartAnnouncement(timer);
      }
      announceNext = false;
    },
    onTick: (remainingMs, timer) => renderCountdown(remainingMs, timer),
    onCompletions: (_all, live) => {
      // Announced from onState once the next session is in place.
      announceNext = live !== null;
      playCompletionAlert(live);
    },
  },
});

function applyTiming(): void {
  const state = store.get();
  controller.applyConfig(effectiveTiming(state, presetFor(state)));
}

// ---- Audio, tab ownership and wake lock ---------------------------------------

/** Environmental placeholders exist in development builds only. */
const PLACEHOLDERS = import.meta.env.DEV;
/** Notified when a music playlist turns out to be unavailable. */
const availabilityListeners = new Set<() => void>();

/**
 * The song playing when this tab left a page, so the next page (an article and
 * back) continues it instead of starting a new one. Session storage is per tab;
 * positions older than ten minutes are ignored.
 */
const MUSIC_POSITION_KEY = 'loveappletimer:music-position';
const MUSIC_POSITION_MAX_AGE_MS = 10 * 60_000;
function readMusicPosition(): MusicPosition | null {
  try {
    const raw = JSON.parse(sessionStorage.getItem(MUSIC_POSITION_KEY) ?? 'null') as
      (MusicPosition & { savedAt: number }) | null;
    if (!raw || Date.now() - raw.savedAt > MUSIC_POSITION_MAX_AGE_MS) return null;
    if (typeof raw.playlist !== 'string' || !Number.isFinite(raw.trackId)) return null;
    return { playlist: raw.playlist, trackId: raw.trackId, timeS: Number(raw.timeS) || 0 };
  } catch {
    return null;
  }
}
function saveMusicPosition(): void {
  try {
    const position = music.position();
    if (position) {
      sessionStorage.setItem(
        MUSIC_POSITION_KEY,
        JSON.stringify({ ...position, savedAt: Date.now() }),
      );
    } else {
      sessionStorage.removeItem(MUSIC_POSITION_KEY);
    }
  } catch {
    // Storage unavailable: the next page simply starts a new song.
  }
}

const music = new MusicPlayer({
  resumeFrom: readMusicPosition(),
  onPlaybackChange: () => renderSoundButton(store.get()),
  async loadPlaylist(playlist) {
    const response = await fetch(musicPlaylistUrl(playlist));
    if (!response.ok) throw new Error(`Playlist ${playlist}: HTTP ${response.status}`);
    return ((await response.json()) as { tracks: MusicTrack[] }).tracks;
  },
  onTrack: renderMusicCredit,
  onUnavailable: () => {
    for (const listener of availabilityListeners) listener();
  },
});
const audio = AudioEngine.isSupported()
  ? new AudioEngine({
      alertUrls: ALERT_URLS,
      recordings: AMBIENT_FILES,
      placeholdersEnabled: PLACEHOLDERS,
      music,
    })
  : null;

/** Jamendo names may contain HTML entities (e.g. F&Uuml;R): decode them as plain text. */
function decodeEntities(text: string): string {
  return new DOMParser().parseFromString(text, 'text/html').documentElement.textContent ?? text;
}

/**
 * Credit for the track now playing, required by Jamendo's terms and the
 * Creative Commons licenses: title (linked to its Jamendo page), artist,
 * license (linked) and Jamendo as the provider.
 */
function renderMusicCredit(track: MusicTrack | null): void {
  els.musicCredit.hidden = track === null;
  if (!track) {
    els.musicCreditText.replaceChildren();
    return;
  }
  const link = (href: string, text: string) =>
    Object.assign(document.createElement('a'), {
      href,
      textContent: text,
      target: '_blank',
      rel: 'noopener',
    });
  const span = (className: string, ...children: (Node | string)[]) => {
    const element = Object.assign(document.createElement('span'), { className });
    element.append(...children);
    return element;
  };
  const note = span('music-note', '♪ ');
  note.setAttribute('aria-hidden', 'true');
  // License as CC symbols (as on Jamendo), named in full for screen readers and
  // in the tooltip; the plain label is the fallback for unrecognized licenses.
  const label = licenseLabel(track.license);
  const symbols = licenseSymbols(track.license);
  const license = link(track.license, symbols || label);
  if (symbols) {
    // ND (⊜) comes from a math font that sets it lower; it gets its own span.
    license.replaceChildren(
      ...Array.from(symbols, (symbol) =>
        symbol === '\u229C' ? span('cc-nd', symbol) : document.createTextNode(symbol),
      ),
    );
    license.className = 'cc-symbols';
    license.setAttribute('aria-label', `License: ${label}`);
    license.dataset['tooltip'] = `License: ${label}`;
  }
  // Only the title and artist may be shortened; license and provider always show.
  els.musicCreditText.replaceChildren(
    note,
    span(
      'music-track',
      link(track.shareUrl, decodeEntities(track.name)),
      ` by ${decodeEntities(track.artist)}`,
    ),
    span('music-source', ' · ', license, ' · via Jamendo'),
  );
}
const ownership = createTabOwnership({
  tabId: writerId,
  onChange: (owner) => audio?.setOwner(owner),
  canTakeOver: () => audio?.isUnlocked ?? false,
});

// Resuming is asynchronous: schedule the pending alert once audio is running.
if (audio) audio.onRunning = () => syncAlert();
if (audio) audio.onStateChange = () => renderSoundButton(store.get());

/**
 * Sound is on, but the browser has not let it start yet: a new page load (for
 * example coming back from an article) before any interaction. Browsers only
 * allow audio after a user gesture, though some allow it sooner on a site the
 * visitor has already used.
 */
function soundWaiting(): boolean {
  if (!audio || store.get().global.ambientMuted) return false;
  // Music has its own element: it waits while loading, starting or blocked.
  if (musicPlaylistFor(activeAudio().audioConfig.ambientSoundId)) return music.isPending;
  return !audio.isUnlocked;
}

function audioGesture(): void {
  audio?.unlock();
  ownership.claim();
}

function activeAudio() {
  const state = store.get();
  return { state, audioConfig: view(state, state.theme.activeThemeId).config.audio };
}

function syncAmbient(): void {
  const { state, audioConfig } = activeAudio();
  audio?.setAmbient(
    audioConfig.ambientSoundId,
    state.global.ambientVolume,
    state.global.ambientMuted,
  );
}

/** Keep the next alert scheduled on the audio clock for the running session. */
function syncAlert(): void {
  if (!audio) return;
  const timer = controller.getState();
  const { state, audioConfig } = activeAudio();
  const family = audioConfig.notificationSoundId;
  if (
    timer.status === 'running' &&
    timer.endTimestamp !== null &&
    state.global.notificationEnabled &&
    family !== 'none'
  ) {
    audio.scheduleAlert(
      timer.sessionId,
      family,
      alertKindFor(timer.sessionType),
      state.global.notificationVolume,
      timer.endTimestamp,
    );
  } else {
    audio.cancelScheduledAlert();
  }
}

function playCompletionAlert(live: SessionCompletion | null): void {
  if (!audio || !live) return;
  const { state, audioConfig } = activeAudio();
  if (!state.global.notificationEnabled || audioConfig.notificationSoundId === 'none') return;
  audio.handleCompletion(
    live.sessionId,
    audioConfig.notificationSoundId,
    alertKindFor(live.sessionType),
    state.global.notificationVolume,
  );
}

const wakeLock = createWakeLockController(
  'wakeLock' in navigator ? (navigator.wakeLock as unknown as WakeLockApi) : undefined,
);

function syncWakeLock(): void {
  wakeLock.update(
    store.get().global.keepAwake &&
      controller.getState().status === 'running' &&
      document.visibilityState === 'visible',
  );
}

// Browsers block audio until the user interacts. If sound was left on, the
// first interaction anywhere on the page resumes it.
/** Set when the gesture that resumes sound lands on the sound button: it must not also mute. */
let resumingFromSoundButton = false;
const resumeOnInteraction = (event: Event) => {
  // Decided fresh on every press, so a press without a click can't leave it set.
  resumingFromSoundButton = false;
  if (!soundWaiting()) return;
  resumingFromSoundButton = event.target instanceof Node && els.mute.contains(event.target);
  audioGesture();
};
document.addEventListener('pointerdown', resumeOnInteraction, true);
document.addEventListener('keydown', resumeOnInteraction, true);

/** Below this, unmuting restores the default instead, so it is always audible. */
const MIN_RESTORE_VOLUME = 0.1;
/** Volume to restore on unmute: the last level settled on before reaching 0. */
let settledVolume = store.get().global.ambientVolume;

function restoreVolume(): number {
  return settledVolume >= MIN_RESTORE_VOLUME
    ? settledVolume
    : defaultGlobalPreferences().ambientVolume;
}

// ---- Rendering --------------------------------------------------------------

/** The tab's timer, plus the pop-out window's while it is open. */
const views = new Set<TimerView>([
  {
    label: els.label,
    progress: els.progress,
    countdown: els.countdown,
    toggle: els.toggle,
    skip: els.skip,
  },
]);

function renderCountdown(remainingMs: number, timer: TimerState): void {
  const text = formatCountdown(remainingMs);
  for (const view of views) {
    view.countdown.textContent = text;
    view.countdown.classList.toggle('is-long', text.length > 5);
    renderProgress(view.progress, remainingMs, timer);
  }
  document.title =
    timer.status === 'idle'
      ? baseTitle
      : `${text} · ${SESSION_LABELS[timer.sessionType]} | Love Apple Timer`;
}

function renderTimer(timer: TimerState): void {
  // One Start/Pause control: its icon and name show what a press will do.
  const running = timer.status === 'running';
  for (const view of views) {
    view.label.textContent = SESSION_LABELS[timer.sessionType];
    view.toggle.disabled = false;
    setLabel(view.toggle, running ? 'Pause' : 'Start');
    required<HTMLElement>(view.toggle, '[data-icon-start]').hidden = running;
    required<HTMLElement>(view.toggle, '[data-icon-pause]').hidden = !running;
    view.skip.disabled = timer.status === 'idle';
  }
  els.reset.disabled = timer.status === 'idle';
  renderCountdown(controller.getRemainingMs(), timer);
}

function renderProgress(progress: HTMLElement, remainingMs: number, timer: TimerState): void {
  const { fills, label } = cycleProgress(timer, remainingMs);
  const pills = progress.children;
  while (pills.length < fills.length) {
    const pill = progress.ownerDocument.createElement('span');
    pill.className = 'cycle-pill';
    progress.append(pill);
  }
  while (pills.length > fills.length) pills[pills.length - 1]?.remove();
  fills.forEach((fill, i) => {
    (pills[i] as HTMLElement).style.setProperty('--fill', `${(fill * 100).toFixed(2)}%`);
  });
  if (progress.getAttribute('aria-label') !== label) {
    progress.setAttribute('aria-label', label);
  }
}

let backgroundToken = 0;
/** Photos loading or loaded in hidden layers (prefetched on theme-card hover/focus). */
const prepared = new Map<string, { picture: HTMLPictureElement; ready: Promise<void> }>();

/** Wait at most this long for a new photo so font, colors and photo change together. */
const THEME_SWAP_WAIT_MS = 600;

function buildPicture(id: string): HTMLPictureElement | null {
  const source = backgroundData.sources.find((s) => s.id === id);
  if (!source) return null;
  const picture = document.createElement('picture');
  picture.className = 'bg-layer';
  picture.dataset['backgroundId'] = id;
  const variants: { type: string; srcset: string; sizes: string; media?: string }[] = [];
  if (source.portrait) {
    const { portraitMedia: media, portraitSizes: sizes } = backgroundData;
    variants.push({ type: 'image/avif', srcset: source.portrait.avif, sizes, media });
    variants.push({ type: 'image/webp', srcset: source.portrait.webp, sizes, media });
  }
  variants.push({ type: 'image/avif', srcset: source.avif, sizes: backgroundData.sizes });
  variants.push({ type: 'image/webp', srcset: source.webp, sizes: backgroundData.sizes });
  for (const variant of variants) {
    const el = document.createElement('source');
    el.type = variant.type;
    el.srcset = variant.srcset;
    el.sizes = variant.sizes;
    if (variant.media) el.media = variant.media;
    picture.append(el);
  }
  const img = document.createElement('img');
  img.alt = '';
  img.width = source.width;
  img.height = source.height;
  img.decoding = 'async';
  img.src = source.fallback;
  picture.append(img);
  return picture;
}

/** Inserts a hidden layer for a photo and starts loading it. */
function prepare(id: string): { picture: HTMLPictureElement; ready: Promise<void> } | null {
  const existing = prepared.get(id);
  if (existing) return existing;
  const picture = buildPicture(id);
  if (!picture) return null;
  els.backdrop.insertBefore(picture, els.backdrop.querySelector('.backdrop-overlay'));
  const ready = (picture.querySelector('img')?.decode() ?? Promise.resolve()).catch(() => {
    // Decoding can fail transiently; the image still displays once loaded.
  });
  const entry = { picture, ready };
  prepared.set(id, entry);
  return entry;
}

function prefetchBackground(id: string): void {
  const active = els.backdrop.querySelector<HTMLElement>('.bg-layer.is-active');
  if (getBackground(id)?.kind === 'photo' && active?.dataset['backgroundId'] !== id) prepare(id);
}

function retire(layer: HTMLElement | null): void {
  if (!layer) return;
  layer.classList.remove('is-active');
  window.setTimeout(() => layer.remove(), 450);
}

/** Crossfades to a background; resolves once the new photo is decoded (or immediately). */
function showBackground(backgroundId: string): Promise<void> {
  const current = els.backdrop.querySelector<HTMLElement>('.bg-layer.is-active');
  const isPhoto = getBackground(backgroundId)?.kind === 'photo';
  if (current?.dataset['backgroundId'] === backgroundId) return Promise.resolve();
  const token = ++backgroundToken;

  if (!isPhoto) {
    retire(current);
    return Promise.resolve();
  }
  const entry = prepare(backgroundId);
  if (!entry) return Promise.resolve();
  return entry.ready.then(() => {
    if (token !== backgroundToken) return;
    prepared.delete(backgroundId);
    requestAnimationFrame(() => {
      entry.picture.classList.add('is-active');
      retire(current);
    });
  });
}

let themeToken = 0;
let hydrated = false;

function applyThemeVars(state: PersistedState): void {
  const { config } = view(state, state.theme.activeThemeId);
  root.dataset['theme'] = state.theme.activeThemeId;
  for (const [name, value] of Object.entries(themeCssVars(config))) {
    root.style.setProperty(name, value);
  }
  root.classList.toggle('is-low-contrast', isLowContrast(config));
}

function renderTheme(state: PersistedState): void {
  const backgroundId = view(state, state.theme.activeThemeId).config.appearance.backgroundId;

  if (!hydrated) {
    // Restoring: drop a server-rendered default photo that is not the saved one
    // (it was hidden by the boot script), apply colors now and reveal the text.
    hydrated = true;
    const ssr = els.backdrop.querySelector<HTMLElement>('.bg-layer.is-ssr');
    if (ssr && ssr.dataset['backgroundId'] !== backgroundId) ssr.remove();
    applyThemeVars(state);
    void showBackground(backgroundId);
    const html = document.documentElement;
    html.removeAttribute('data-restoring');
    html.removeAttribute('data-boot-theme');
    html.removeAttribute('data-boot-background');
    return;
  }

  const token = ++themeToken;
  const ready = showBackground(backgroundId).then(() => true);
  const timeout = new Promise<boolean>((resolve) =>
    window.setTimeout(() => resolve(false), THEME_SWAP_WAIT_MS),
  );
  void Promise.race([ready, timeout]).then((photoReady) => {
    if (token !== themeToken) return;
    applyThemeVars(store.get());
    if (!photoReady) {
      // Never show the previous theme's photo under the new theme: fade to the
      // new theme's color until its photo arrives.
      const active = els.backdrop.querySelector<HTMLElement>('.bg-layer.is-active');
      if (active && active.dataset['backgroundId'] !== backgroundId) retire(active);
    }
  });
}

/** Sound button: muted, playing, or waiting for the browser to allow sound. */
function renderSoundButton(state: PersistedState): void {
  const muted = state.global.ambientMuted;
  const waiting = soundWaiting();
  els.mute.setAttribute('aria-pressed', String(muted));
  els.mute.setAttribute('aria-label', waiting ? 'Resume ambient sound' : 'Mute ambient sound');
  els.mute.classList.toggle('is-waiting', waiting);
  // Muted, the tooltip names the click action; unmuted, the button both mutes
  // and opens the volume slider; waiting, a click starts the sound.
  els.mute.dataset['tooltip'] = waiting
    ? 'Resume sound'
    : muted
      ? 'Unmute ambient sound'
      : 'Control ambient sound';
}

function renderGlobal(state: PersistedState): void {
  const muted = state.global.ambientMuted;
  renderSoundButton(state);
  required<HTMLElement>(els.mute, '[data-icon-muted]').hidden = !muted;
  required<HTMLElement>(els.mute, '[data-icon-unmuted]').hidden = muted;
  // Like most players, the slider reads 0 while muted.
  const volume = muted ? 0 : Math.round(state.global.ambientVolume * 100);
  if (document.activeElement !== els.volumeSlider) els.volumeSlider.value = String(volume);
  els.volumeSlider.setAttribute('aria-valuetext', muted ? 'Muted' : `${volume}%`);
  if (!muted && document.activeElement !== els.volumeSlider)
    settledVolume = state.global.ambientVolume;

  const { global, timer } = state;
  const enabled = global.enabledSloganIds;
  const sloganId =
    visibleSloganId(global, timer?.sloganId ?? null) ??
    (global.slogansEnabled ? initialSlogan(enabled) : null);
  const text = getSloganText(sloganId);
  els.slogan.hidden = text === null;
  if (text !== null && els.slogan.textContent !== text) els.slogan.textContent = text;
}

function render(state: PersistedState, previous?: PersistedState): void {
  if (!previous || state.theme !== previous.theme) {
    renderTheme(state);
  }
  if (
    !previous ||
    state.global !== previous.global ||
    state.timer?.sloganId !== previous.timer?.sloganId
  ) {
    renderGlobal(state);
  }
  if (state.timer && (!previous || state.timer !== previous.timer)) renderTimer(state.timer);
}

store.subscribe(render);
store.subscribe(() => {
  syncAmbient();
  syncAlert();
  syncWakeLock();
});
render(store.get());
syncAmbient();
syncAlert();
syncWakeLock();

// ---- Actions ----------------------------------------------------------------

function toggleTimer(): void {
  if (controller.getState().status === 'running') {
    controller.pause();
    return;
  }
  audioGesture();
  const { state, audioConfig } = activeAudio();
  if (state.global.notificationEnabled) audio?.preloadAlerts(audioConfig.notificationSoundId);
  controller.start();
}
const skipSession = () => controller.skip();
els.toggle.addEventListener('click', toggleTimer);
els.skip.addEventListener('click', skipSession);
// Shown only while music plays (it sits in the credit line).
els.nextSong.addEventListener('click', () => music.skipTrack());
els.reset.addEventListener('click', () => {
  if (isCycleUnderway(controller.getState())) {
    els.resetDialog.returnValue = '';
    els.resetDialog.showModal();
  } else {
    doReset();
  }
});
els.resetDialog.addEventListener('close', () => {
  if (els.resetDialog.returnValue === 'reset') doReset();
});

function doReset(): void {
  const state = store.get();
  controller.reset(effectiveTiming(state, presetFor(state)));
}

// Reveal the volume slider for a few seconds after a tap or an adjustment
// (touch has no hover; keyboard focus keeps it open via :focus-visible).
let volumeTimer = 0;
function revealVolume(): void {
  els.volumeControl.classList.add('is-open');
  window.clearTimeout(volumeTimer);
  volumeTimer = window.setTimeout(() => els.volumeControl.classList.remove('is-open'), 4000);
}

els.mute.addEventListener('click', () => {
  if (resumingFromSoundButton) {
    // This click resumed waiting sound (see resumeOnInteraction); don't mute it.
    resumingFromSoundButton = false;
    return;
  }
  audioGesture();
  const { ambientMuted } = store.get().global;
  actions.editGlobal(
    ambientMuted ? { ambientMuted: false, ambientVolume: restoreVolume() } : { ambientMuted: true },
  );
  revealVolume();
});

els.volumeSlider.addEventListener('input', () => {
  audioGesture();
  revealVolume();
  const volume = Number(els.volumeSlider.value) / 100;
  // 0 means muted (YouTube-style); the previous level is kept for unmuting.
  // Any other value unmutes, as in most players.
  actions.editGlobal(
    volume === 0
      ? { ambientMuted: true, ambientVolume: settledVolume }
      : { ambientMuted: false, ambientVolume: volume },
  );
});

// A finished drag or key press is a level worth restoring later.
els.volumeSlider.addEventListener('change', () => {
  const volume = Number(els.volumeSlider.value) / 100;
  if (volume > 0) settledVolume = volume;
});

initPip({
  button: els.pip,
  root,
  backdrop: els.backdrop,
  core: required<HTMLElement>(root, '.timer-core'),
  onOpen(view) {
    view.toggle.addEventListener('click', toggleTimer);
    view.skip.addEventListener('click', skipSession);
    views.add(view);
    renderTimer(controller.getState());
  },
  onClose(view) {
    views.delete(view);
  },
});

const fullscreen = getFullscreenApi();
if (fullscreen.supported) {
  const renderFullscreen = () => {
    const active = fullscreen.isActive();
    setLabel(els.fullscreen, active ? 'Exit fullscreen' : 'Enter fullscreen');
    required<HTMLElement>(els.fullscreen, '[data-icon-enter]').hidden = active;
    required<HTMLElement>(els.fullscreen, '[data-icon-exit]').hidden = !active;
  };
  fullscreen.onChange(renderFullscreen);
  els.fullscreen.addEventListener('click', () => fullscreen.toggle());
  els.fullscreen.hidden = false;
  renderFullscreen();
}

const actions: AppActions = {
  getState: () => store.get(),
  resolveActive: () => view(store.get(), store.get().theme.activeThemeId),
  resolveTheme: (themeId) => view(store.get(), themeId),
  selectTheme(themeId) {
    const id = applyThemeSelection(themeId);
    void showThemePage(id, 'push');
  },
  editTheme(patch) {
    store.update((s) => ({
      ...s,
      theme: updateThemeOverrides(s.theme, s.theme.activeThemeId, patch),
    }));
    if (patch.timer) applyTiming();
  },
  restoreTheme() {
    store.update((s) => ({ ...s, theme: restoreThemeDefaults(s.theme, s.theme.activeThemeId) }));
    applyTiming();
  },
  editGlobal(patch) {
    store.update((s) => ({ ...s, global: { ...s.global, ...patch } }));
  },
  unlockAudio: audioGesture,
  previewAlerts() {
    audioGesture();
    const { state, audioConfig } = activeAudio();
    audio?.previewAlerts(audioConfig.notificationSoundId, state.global.notificationVolume);
  },
  toggleAmbientPreview() {
    if (!audio) return false;
    audioGesture();
    if (audio.isPreviewingAmbient) {
      audio.stopAmbientPreview();
      return false;
    }
    audio.previewAmbient(activeAudio().audioConfig.ambientSoundId);
    return audio.isPreviewingAmbient;
  },
  stopPreviews: () => audio?.stopPreviews(),
  onAmbientPreviewEnd(listener) {
    if (audio) audio.onPreviewEnd = listener;
  },
  isAmbientAvailable: (id) => {
    const playlist = musicPlaylistFor(id);
    if (playlist && music.isUnavailable(playlist)) return false;
    return isAmbientAvailable(id, PLACEHOLDERS, AMBIENT_FILES);
  },
  onAvailabilityChange(listener) {
    availabilityListeners.add(listener);
  },
  hasRecording: (id) => AMBIENT_FILES[id] !== undefined,
  wakeLockSupported: wakeLock.supported,
  prefetchTheme(themeId) {
    prefetchBackground(view(store.get(), themeId).config.appearance.backgroundId);
  },
  subscribe: (listener) => store.subscribe(listener),
};

initSettings({
  dialog: required<HTMLDialogElement>(root, '[data-settings]'),
  opener: els.settings,
  actions,
});

for (const control of [els.mute, els.settings, els.volumeSlider]) control.disabled = false;

// ---- Theme pages ------------------------------------------------------------

/**
 * Explicitly selecting a theme moves to that theme's page (owner decision
 * 2026-12-04) without a reload: the page's below-the-fold content, title and
 * sharing metadata are swapped in place and a history entry is added. Back and
 * Forward restore the theme of that entry. Timer, audio and the settings drawer
 * are untouched. A reload then serves the same page.
 */
const routes = JSON.parse(root.dataset['themeRoutes'] ?? '{}') as Record<string, string>;
const HEAD_SELECTORS = [
  'meta[name="description"]',
  'link[rel="canonical"]',
  'meta[name="robots"]',
  'meta[property="og:title"]',
  'meta[property="og:description"]',
  'meta[property="og:url"]',
  'meta[property="og:image"]',
  'meta[property="og:image:secure_url"]',
  'meta[property="og:image:alt"]',
  'meta[name="twitter:title"]',
  'meta[name="twitter:description"]',
  'meta[name="twitter:image"]',
  'meta[name="twitter:image:alt"]',
];
let navigationToken = 0;

interface ThemeHistoryState {
  themeId: string;
}

function applyThemeSelection(themeId: string): string {
  const id = getThemeOrDefault(themeId).id;
  store.update((s) =>
    s.theme.activeThemeId === id ? s : { ...s, theme: { ...s.theme, activeThemeId: id } },
  );
  applyTiming();
  return id;
}

/**
 * Swaps in the page for `themeId`. 'push' adds a history entry (user picked a
 * theme); 'replace' swaps the current entry (homepage opening a saved theme);
 * 'restore' renders the page already in the address bar (Back/Forward).
 */
async function showThemePage(themeId: string, mode: 'push' | 'replace' | 'restore'): Promise<void> {
  const path = mode === 'restore' ? location.pathname : routes[themeId];
  if (!path) return;
  // "/" is the default theme's front door (Cafe since 2026-12-08): choosing it there stays home.
  if (mode !== 'restore' && themeId === DEFAULT_THEME_ID && location.pathname === '/') {
    history.replaceState({ themeId } satisfies ThemeHistoryState, '');
    return;
  }
  if (mode !== 'restore' && path === location.pathname) {
    history.replaceState({ themeId } satisfies ThemeHistoryState, '');
    return;
  }
  const token = ++navigationToken;
  const state = { themeId } satisfies ThemeHistoryState;
  if (mode === 'push') history.pushState(state, '', path);
  if (mode === 'replace') history.replaceState(state, '', path);
  try {
    const response = await fetch(path, { headers: { Accept: 'text/html' } });
    if (!response.ok) return;
    const next = new DOMParser().parseFromString(await response.text(), 'text/html');
    if (token !== navigationToken) return;
    const incoming = next.querySelector('.below-fold');
    const current = document.querySelector('.below-fold');
    if (!incoming || !current) return;
    current.replaceWith(document.importNode(incoming, true));
    for (const selector of HEAD_SELECTORS) {
      const from = next.head.querySelector(selector);
      const to = document.head.querySelector(selector);
      const attribute = selector.startsWith('link') ? 'href' : 'content';
      const value = from?.getAttribute(attribute);
      if (to && value !== null && value !== undefined) to.setAttribute(attribute, value);
    }
    baseTitle = next.title;
    routeThemeId = path === '/' ? null : themeId;
    routePreset = undefined; // landing routes currently define no timer presets
    renderCountdown(controller.getRemainingMs(), controller.getState());
  } catch {
    // Offline or blocked: keep the current page; the theme itself already changed.
  }
}

// Record the current theme on the initial entry so Back can return to it.
if (!(history.state as ThemeHistoryState | null)?.themeId) {
  history.replaceState(
    { themeId: store.get().theme.activeThemeId } satisfies ThemeHistoryState,
    '',
  );
}

// The homepage opens the saved theme's own page (owner decision 2026-12-04).
// Replacing the entry keeps Back from bouncing through `/`. Theme pages opened
// directly keep their own theme (initialization precedence, TDD §4).
if (page.kind === 'home') {
  const saved = store.get().theme.activeThemeId;
  // The default theme (also every first visit) stays on the homepage.
  if (saved !== DEFAULT_THEME_ID && routes[saved]) void showThemePage(saved, 'replace');
}

// Links to theme pages (e.g. "Explore") switch in place like choosing the theme
// in settings: no reload, so the timer and ambient sound continue. Modified
// clicks (new tab/window) keep their normal browser behavior.
document.addEventListener('click', (event) => {
  if (event.defaultPrevented || event.button !== 0) return;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = (event.target as Element | null)?.closest<HTMLAnchorElement>('a[href]');
  if (!link || link.target || link.hasAttribute('download')) return;
  const url = new URL(link.href, location.href);
  if (url.origin !== location.origin) return;
  const themeId = Object.entries(routes).find(([, path]) => path === url.pathname)?.[0];
  if (!themeId) return;
  event.preventDefault();
  actions.selectTheme(themeId);
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

window.addEventListener('popstate', (event) => {
  const state = event.state as ThemeHistoryState | null;
  const themeId =
    state?.themeId ?? Object.entries(routes).find(([, path]) => path === location.pathname)?.[0];
  if (!themeId) return;
  applyThemeSelection(themeId);
  void showThemePage(themeId, 'restore');
});

// ---- Reconciliation and cross-tab sync --------------------------------------

const reconcile = () => {
  audio?.dropStaleAlert();
  controller.reconcile();
};
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') reconcile();
  syncWakeLock();
});
window.addEventListener('pageshow', (event) => {
  reconcile();
  // Restored from the back/forward cache: the browser paused the media on the
  // way out. Re-apply sound: it plays where allowed, otherwise the sound
  // button waits for a click.
  if (event.persisted && audio && !store.get().global.ambientMuted) {
    audio.unlock();
    renderSoundButton(store.get());
  }
});
window.addEventListener('pagehide', saveMusicPosition);

/**
 * Start sound without waiting for a gesture where the browser allows it (it
 * may, on a site the visitor has used). Otherwise the sound button shows
 * "Resume sound" and the first interaction starts it.
 */
function tryResumeSound(): void {
  if (!soundWaiting()) return;
  audio?.unlock();
  renderSoundButton(store.get());
}
tryResumeSound();

// Keep the active theme's playlist (our own small JSON) ready, so turning
// music on can start it inside the click.
function preloadActiveMusic(): void {
  const playlist = musicPlaylistFor(activeAudio().audioConfig.ambientSoundId);
  if (playlist) music.preload(playlist);
}
preloadActiveMusic();
store.subscribe(preloadActiveMusic);
window.addEventListener('focus', reconcile);
window.addEventListener('storage', (event) => {
  if (event.key !== STORAGE_KEY) return;
  const { state, status } = parseState(event.newValue);
  if (status !== 'ok' || !store.adoptExternal(state)) return;
  if (state.timer) controller.replaceState(state.timer);
});
