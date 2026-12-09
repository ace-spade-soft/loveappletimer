/**
 * Browser audio (docs/AUDIO.md): one AudioContext for ambient and alerts.
 *
 * - Ambient: one steady-state voice, at most two during a 1 s crossfade.
 *   Colored noise is generated locally into bounded looping buffers.
 *   Recordings stream through HTMLAudioElements (never fully decoded into
 *   memory) and loop by crossfading two elements, which hides MP3 padding
 *   gaps and level jumps at the seam. Sounds without a recording use
 *   generated placeholders in development only.
 * - Music (Jamendo playlists) cannot go through Web Audio (no CORS), so the
 *   engine only decides when it plays and hands it to a MusicPlayer.
 * - Alerts: decoded on demand and scheduled on the audio clock at the session
 *   deadline, so they sound on time even when timers are throttled in a
 *   background tab. A completion found late (sleep, suspension) never plays.
 */
import { musicPlaylistFor } from '../../config/music.ts';
import type { AmbientSoundId, NotificationSoundId } from '../../types/theme.ts';
import { LIVE_COMPLETION_WINDOW_MS } from '../timer/engine.ts';
import type { AlertKind } from './alerts.ts';
import { createRandom, generateLoopingNoise, type NoiseColor } from './noise.ts';

export type AlertUrls = Partial<Record<NotificationSoundId, Record<AlertKind, string>>>;

export interface AmbientRecording {
  url: string;
  /** Loudness trim applied before the shared ambient volume. */
  gainDb: number;
  /** Seconds skipped at the start of each pass (e.g. a quiet intro). */
  loopStartS?: number;
  /** Seconds before the end at which the next pass takes over (e.g. a quiet outro). */
  loopEndTrimS?: number;
}

export interface AudioEngineOptions {
  alertUrls: AlertUrls;
  recordings: Partial<Record<AmbientSoundId, AmbientRecording>>;
  /** Development builds synthesize stand-ins for environmental recordings. */
  placeholdersEnabled: boolean;
  /** Plays music choices; without it, music is silent. */
  music?: { play(playlist: string, gain: number): void; stop(): void };
}

interface Voice {
  id: AmbientSoundId;
  output: GainNode;
  stop(): void;
}

interface ScheduledAlert {
  key: string;
  sessionId: number;
  source: AudioBufferSourceNode;
  /** Audio-clock start time. */
  when: number;
  /** Wall-clock deadline the alert belongs to. */
  deadline: number;
}

const CROSSFADE_S = 1;
const MUTE_FADE_S = 0.3;
const NOISE_SECONDS = 8;
const AMBIENT_PREVIEW_MS = 12_000;

const NOISE_FOR: Partial<Record<AmbientSoundId, NoiseColor>> = {
  'white-noise': 'white',
  'pink-noise': 'pink',
  'brown-noise': 'brown',
};

const RECORDINGS: readonly AmbientSoundId[] = [
  'kitchen',
  'rain',
  'ocean',
  'cafe',
  'office',
  'woodland',
  'library',
];

/**
 * Maps a 0–1 volume setting to gain on a perceptual curve: loudness is heard
 * logarithmically, so a linear slider crowds all the useful range at the top.
 * 50% ≈ −12 dB, 25% ≈ −24 dB.
 */
export function perceptualGain(volume: number): number {
  return Math.max(0, Math.min(1, volume)) ** 2;
}

/** Overlap between the end of one pass of a recording and the start of the next. */
const LOOP_CROSSFADE_S = 3;
/** Start loading the next pass this long before the handover, so it is ready in time. */
const LOOP_WARMUP_S = 15;

export function isAmbientAvailable(
  id: AmbientSoundId,
  placeholdersEnabled: boolean,
  recordings: Partial<Record<AmbientSoundId, AmbientRecording>> = {},
): boolean {
  if (id === 'none') return true;
  if (NOISE_FOR[id] || recordings[id] || musicPlaylistFor(id)) return true;
  return placeholdersEnabled && RECORDINGS.includes(id);
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private ambientBus: GainNode | null = null;
  private voices: Voice[] = [];
  private noiseBuffers = new Map<NoiseColor, AudioBuffer>();
  private alertBuffers = new Map<string, Promise<AudioBuffer | null>>();
  private scheduled: ScheduledAlert | null = null;
  private pendingKey: string | null = null;
  private activeAlert: AudioBufferSourceNode | null = null;
  private previewSources: AudioBufferSourceNode[] = [];
  private ambientPreview: { id: AmbientSoundId; timer: number } | null = null;
  private desired: { id: AmbientSoundId; volume: number; muted: boolean } = {
    id: 'none',
    volume: 0.5,
    muted: true,
  };
  private owner = true;

  constructor(private readonly options: AudioEngineOptions) {}

  static isSupported(): boolean {
    return typeof window !== 'undefined' && 'AudioContext' in window;
  }

  /** Must be called from a user gesture. Creates/resumes the context. */
  unlock(): void {
    if (!AudioEngine.isSupported()) return;
    if (!this.ctx) {
      this.ctx = new AudioContext({ latencyHint: 'playback' });
      this.ambientBus = this.ctx.createGain();
      this.ambientBus.gain.value = 0;
      this.ambientBus.connect(this.ctx.destination);
      this.ctx.addEventListener('statechange', () => {
        this.applyAmbient();
        if (this.ctx?.state === 'running') this.onRunning?.();
        this.onStateChange?.();
      });
    }
    if (this.ctx.state !== 'running') {
      // A silent buffer helps iOS Safari fully unlock output within the gesture.
      const silent = this.ctx.createBufferSource();
      silent.buffer = this.ctx.createBuffer(1, 1, this.ctx.sampleRate);
      silent.connect(this.ctx.destination);
      silent.start();
      void this.ctx.resume().catch(() => undefined);
    }
    this.applyAmbient();
  }

  /** Called whenever the context starts running (after unlock or a resume). */
  onRunning: (() => void) | null = null;

  /** Called on every audio context state change (running, suspended, interrupted). */
  onStateChange: (() => void) | null = null;

  get isUnlocked(): boolean {
    return this.ctx?.state === 'running';
  }

  /** Only the owning tab produces sound (avoids duplicate chimes across tabs). */
  setOwner(owner: boolean): void {
    if (this.owner === owner) return;
    this.owner = owner;
    if (!owner) {
      this.cancelScheduledAlert();
      this.stopPreviews();
    }
    this.applyAmbient();
  }

  // ---- Ambient --------------------------------------------------------------

  setAmbient(id: AmbientSoundId, volume: number, muted: boolean): void {
    this.desired = { id, volume, muted };
    this.applyAmbient();
  }

  private targetAmbient(): AmbientSoundId {
    if (!this.owner) return 'none';
    if (this.ambientPreview) return this.ambientPreview.id;
    const { id, muted } = this.desired;
    if (
      muted ||
      !isAmbientAvailable(id, this.options.placeholdersEnabled, this.options.recordings)
    ) {
      return 'none';
    }
    return id;
  }

  private applyAmbient(): void {
    const chosen = this.targetAmbient();
    const level =
      this.ambientPreview || !this.desired.muted ? perceptualGain(this.desired.volume) : 0;
    // Music plays outside Web Audio, so it does not wait for the context to
    // run: inside a click its play() call happens synchronously, which strict
    // browsers (Safari) require; on page load it tries and reports when blocked.
    const playlist = musicPlaylistFor(chosen);
    if (playlist) this.options.music?.play(playlist, level);
    else this.options.music?.stop();

    const ctx = this.ctx;
    const bus = this.ambientBus;
    if (!ctx || !bus || ctx.state !== 'running') return;
    // The Web Audio voices fall silent while music plays.
    const target = playlist ? 'none' : chosen;
    bus.gain.setTargetAtTime(target === 'none' ? 0 : level, ctx.currentTime, MUTE_FADE_S / 3);

    const current = this.voices.at(-1);
    if ((current?.id ?? 'none') === target) return;

    // Keep at most two voices: drop anything older than the one fading out.
    while (this.voices.length > 1) this.voices.shift()?.stop();
    const outgoing = this.voices.at(-1);
    if (outgoing) {
      outgoing.output.gain.setTargetAtTime(0, ctx.currentTime, CROSSFADE_S / 4);
      window.setTimeout(
        () => {
          outgoing.stop();
          this.voices = this.voices.filter((v) => v !== outgoing);
        },
        CROSSFADE_S * 1000 + 100,
      );
    }
    if (target === 'none') return;
    const voice = this.createVoice(target);
    if (!voice) return;
    voice.output.gain.value = 0;
    voice.output.gain.setTargetAtTime(1, ctx.currentTime, CROSSFADE_S / 4);
    this.voices.push(voice);
  }

  private noiseBuffer(color: NoiseColor): AudioBuffer {
    const ctx = this.ctx as AudioContext;
    const cached = this.noiseBuffers.get(color);
    if (cached) return cached;
    const length = Math.floor(ctx.sampleRate * NOISE_SECONDS);
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let channel = 0; channel < 2; channel += 1) {
      buffer.copyToChannel(
        generateLoopingNoise(
          color,
          length,
          createRandom(97 + channel),
        ) as Float32Array<ArrayBuffer>,
        channel,
      );
    }
    this.noiseBuffers.set(color, buffer);
    return buffer;
  }

  private createVoice(id: AmbientSoundId): Voice | null {
    const ctx = this.ctx;
    const bus = this.ambientBus;
    if (!ctx || !bus) return null;
    const output = ctx.createGain();
    output.connect(bus);
    const nodes: AudioNode[] = [output];
    const sources: AudioScheduledSourceNode[] = [];

    const loop = (color: NoiseColor) => {
      const source = ctx.createBufferSource();
      source.buffer = this.noiseBuffer(color);
      source.loop = true;
      sources.push(source);
      nodes.push(source);
      return source;
    };
    const filter = (type: BiquadFilterType, frequency: number, q = 0.7) => {
      const node = ctx.createBiquadFilter();
      node.type = type;
      node.frequency.value = frequency;
      node.Q.value = q;
      nodes.push(node);
      return node;
    };
    /** Slow amplitude swell (waves, murmur) via an LFO on a gain stage. */
    const swell = (rate: number, depth: number) => {
      const gain = ctx.createGain();
      gain.gain.value = 1 - depth;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = rate;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = depth;
      lfo.connect(lfoGain).connect(gain.gain);
      sources.push(lfo);
      nodes.push(gain, lfo, lfoGain);
      return gain;
    };
    const chain = (...stages: AudioNode[]) => {
      for (let i = 0; i < stages.length - 1; i += 1) stages[i]?.connect(stages[i + 1] as AudioNode);
      stages.at(-1)?.connect(output);
    };

    const recording = this.options.recordings[id];
    const color = NOISE_FOR[id];
    if (recording) {
      const stopRecording = this.playRecording(recording, output);
      return {
        id,
        output,
        stop: () => {
          stopRecording();
          output.disconnect();
        },
      };
    } else if (color) {
      chain(loop(color));
    } else if (import.meta.env.DEV && this.options.placeholdersEnabled) {
      // DEVELOPMENT PLACEHOLDERS ONLY. `import.meta.env.DEV` is false in
      // production builds, so the bundler removes this branch entirely and
      // environmental sounds stay unavailable until licensed loops exist.
      switch (id) {
        case 'rain':
          chain(loop('white'), filter('highpass', 900), filter('lowpass', 6000), swell(0.07, 0.15));
          break;
        case 'ocean':
          chain(loop('brown'), filter('lowpass', 1100), swell(0.09, 0.7));
          break;
        case 'cafe':
          chain(loop('pink'), filter('bandpass', 700, 0.4), swell(0.23, 0.25));
          break;
        case 'office':
          chain(loop('brown'), filter('lowpass', 380));
          break;
        case 'woodland':
          chain(loop('pink'), filter('bandpass', 3200, 0.6), swell(0.15, 0.3));
          break;
        default:
          return null;
      }
    } else {
      return null;
    }
    for (const source of sources) source.start();
    return {
      id,
      output,
      stop: () => {
        for (const source of sources) {
          try {
            source.stop();
          } catch {
            // Already stopped.
          }
        }
        for (const node of nodes) node.disconnect();
      },
    };
  }

  /**
   * Streams a recording into `output`, looping by alternating two audio
   * elements with an equal-power crossfade. Returns a stop function.
   */
  private playRecording(recording: AmbientRecording, output: GainNode): () => void {
    const ctx = this.ctx as AudioContext;
    // Level trim, then a gentle limiter so boosted quiet files can't clip on peaks.
    const trim = ctx.createGain();
    trim.gain.value = 10 ** (recording.gainDb / 20);
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -6;
    limiter.knee.value = 3;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.25;
    trim.connect(limiter).connect(output);

    const players = [0, 1].map((index) => {
      const element = new Audio();
      // Only the first pass preloads; the second loads at its first handover,
      // normally from the HTTP cache (assets are fingerprinted and immutable).
      element.preload = index === 0 ? 'auto' : 'none';
      element.src = recording.url;
      const gain = ctx.createGain();
      ctx.createMediaElementSource(element).connect(gain).connect(trim);
      return { element, gain };
    });

    const loopStart = recording.loopStartS ?? 0;
    const loopEndTrim = recording.loopEndTrimS ?? 0;
    let current = 0;
    let handingOver = false;
    let stopped = false;
    const play = (element: HTMLAudioElement) => void element.play().catch(() => undefined);
    const steps = 32;
    const fadeIn = new Float32Array(steps);
    const fadeOut = new Float32Array(steps);
    for (let i = 0; i < steps; i += 1) {
      fadeIn[i] = Math.sin(((i / (steps - 1)) * Math.PI) / 2);
      fadeOut[i] = Math.cos(((i / (steps - 1)) * Math.PI) / 2);
    }

    const handOver = () => {
      const from = players[current];
      const to = players[1 - current];
      if (!from || !to) return;
      handingOver = true;
      const t = ctx.currentTime;
      to.element.currentTime = loopStart;
      to.gain.gain.cancelScheduledValues(t);
      to.gain.gain.setValueCurveAtTime(fadeIn, t, LOOP_CROSSFADE_S);
      from.gain.gain.cancelScheduledValues(t);
      from.gain.gain.setValueCurveAtTime(fadeOut, t, LOOP_CROSSFADE_S);
      play(to.element);
      current = 1 - current;
      window.setTimeout(
        () => {
          if (stopped) return;
          from.element.pause();
          handingOver = false;
        },
        LOOP_CROSSFADE_S * 1000 + 100,
      );
    };

    for (const [index, { element, gain }] of players.entries()) {
      gain.gain.value = index === 0 ? 1 : 0;
      // Media events keep firing in background tabs, unlike throttled timers.
      element.addEventListener('timeupdate', () => {
        if (stopped || handingOver || index !== current) return;
        const remaining = element.duration - loopEndTrim - element.currentTime;
        if (!Number.isFinite(remaining)) return;
        // Warm up the next pass first: a player that only starts loading at the
        // handover can leave a gap (slow device or network, dev server).
        const next = players[1 - current]?.element;
        if (next && remaining <= LOOP_WARMUP_S && next.preload !== 'auto') {
          next.preload = 'auto';
          next.load();
        }
        if (remaining <= LOOP_CROSSFADE_S) handOver();
      });
      // Safety net if a handover was missed: restart from the beginning.
      element.addEventListener('ended', () => {
        if (!stopped && index === current) {
          element.currentTime = loopStart;
          play(element);
        }
      });
    }
    const first = players[0];
    if (first) play(first.element);

    return () => {
      stopped = true;
      for (const { element, gain } of players) {
        element.pause();
        element.removeAttribute('src');
        element.load(); // release the network connection and buffers
        gain.disconnect();
      }
      trim.disconnect();
      limiter.disconnect();
    };
  }

  // ---- Alerts ---------------------------------------------------------------

  private loadAlert(url: string): Promise<AudioBuffer | null> {
    const ctx = this.ctx;
    if (!ctx) return Promise.resolve(null);
    let pending = this.alertBuffers.get(url);
    if (!pending) {
      pending = fetch(url)
        .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(response)))
        .then((data) => ctx.decodeAudioData(data))
        .catch(() => {
          this.alertBuffers.delete(url);
          return null;
        });
      this.alertBuffers.set(url, pending);
    }
    return pending;
  }

  /** Warm both files of a family once the user has started a session. */
  preloadAlerts(family: NotificationSoundId): void {
    const urls = this.options.alertUrls[family];
    if (!urls || !this.ctx) return;
    void this.loadAlert(urls['focus-complete']);
    void this.loadAlert(urls['break-complete']);
  }

  private startAlert(buffer: AudioBuffer, volume: number, when = 0): AudioBufferSourceNode | null {
    const ctx = this.ctx;
    if (!ctx) return null;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(gain).connect(ctx.destination);
    source.addEventListener('ended', () => {
      source.disconnect();
      gain.disconnect();
    });
    source.start(when);
    return source;
  }

  /** Schedules the alert for the current session's deadline (replacing any previous one). */
  scheduleAlert(
    sessionId: number,
    family: NotificationSoundId,
    kind: AlertKind,
    volume: number,
    deadline: number,
  ): void {
    const url = this.options.alertUrls[family]?.[kind];
    const key = `${sessionId}|${deadline}|${url ?? ''}|${volume}`;
    if (this.scheduled?.key === key || this.pendingKey === key) return;
    this.cancelScheduledAlert();
    if (!url || !this.owner || !this.isUnlocked) return;
    this.pendingKey = key;
    void this.loadAlert(url).then((buffer) => {
      if (this.pendingKey !== key) return;
      this.pendingKey = null;
      const ctx = this.ctx;
      if (!buffer || !ctx || !this.owner || ctx.state !== 'running') return;
      const delay = (deadline - Date.now()) / 1000;
      if (delay <= 0) return; // the completion handler covers this
      this.cancelScheduledAlert();
      const when = ctx.currentTime + delay;
      const source = this.startAlert(buffer, volume, when);
      if (source) this.scheduled = { key, sessionId, source, when, deadline };
    });
  }

  cancelScheduledAlert(): void {
    this.pendingKey = null;
    const scheduled = this.scheduled;
    this.scheduled = null;
    if (!scheduled || !this.ctx) return;
    if (this.ctx.currentTime < scheduled.when) {
      try {
        scheduled.source.stop();
      } catch {
        // Not started or already stopped.
      }
    }
  }

  /**
   * A live completion was detected. If its pre-scheduled alert already played
   * on the audio clock, do nothing; otherwise play it now (one at a time).
   */
  handleCompletion(
    sessionId: number,
    family: NotificationSoundId,
    kind: AlertKind,
    volume: number,
  ): void {
    const scheduled = this.scheduled;
    if (
      scheduled?.sessionId === sessionId &&
      this.ctx &&
      this.ctx.currentTime >= scheduled.when - 0.05
    ) {
      this.scheduled = null;
      return;
    }
    this.cancelScheduledAlert();
    const url = this.options.alertUrls[family]?.[kind];
    if (!url || !this.owner || !this.isUnlocked) return;
    void this.loadAlert(url).then((buffer) => {
      if (!buffer) return;
      try {
        this.activeAlert?.stop();
      } catch {
        // Already finished.
      }
      this.activeAlert = this.startAlert(buffer, volume);
    });
  }

  /**
   * Called on visibility/resume events. If the audio clock was suspended (for
   * example, device sleep), a scheduled alert would sound late on resume: drop it.
   */
  dropStaleAlert(now = Date.now()): void {
    const scheduled = this.scheduled;
    if (!scheduled || !this.ctx) return;
    if (
      now - scheduled.deadline > LIVE_COMPLETION_WINDOW_MS &&
      this.ctx.currentTime < scheduled.when
    ) {
      this.cancelScheduledAlert();
    }
  }

  // ---- Previews -------------------------------------------------------------

  /** Plays a family's focus-complete then break-complete motif. Ignores the alert on/off switch. */
  previewAlerts(family: NotificationSoundId, volume: number): void {
    const urls = this.options.alertUrls[family];
    this.stopPreviews();
    if (!urls || !this.ctx) return;
    void Promise.all([
      this.whenRunningSoon(),
      this.loadAlert(urls['focus-complete']),
      this.loadAlert(urls['break-complete']),
    ]).then(([running, first, second]) => {
      const ctx = this.ctx;
      if (!running || !ctx || !first || !second) return;
      const start = ctx.currentTime + 0.05;
      const a = this.startAlert(first, volume, start);
      const b = this.startAlert(second, volume, start + first.duration + 0.4);
      this.previewSources = [a, b].filter((s): s is AudioBufferSourceNode => s !== null);
    });
  }

  /**
   * True once the context runs. The click that unlocks audio only starts the
   * switch to running, which can take a moment (slow devices, some Firefox
   * setups), so a preview from that same click waits for it. A context the
   * browser keeps blocked and only allows much later doesn't play it then.
   */
  private whenRunningSoon(): Promise<boolean> {
    const ctx = this.ctx;
    if (!ctx) return Promise.resolve(false);
    if (ctx.state === 'running') return Promise.resolve(true);
    const started = performance.now();
    return ctx.resume().then(
      () => ctx.state === 'running' && performance.now() - started < 2000,
      () => false,
    );
  }

  /** Temporarily replaces ambient with a sample; previous playback resumes afterwards. */
  previewAmbient(id: AmbientSoundId): void {
    this.stopPreviews();
    const available = isAmbientAvailable(
      id,
      this.options.placeholdersEnabled,
      this.options.recordings,
    );
    // Starts with the context if this same click is still switching it on.
    if (!this.ctx || id === 'none' || !available) return;
    const timer = window.setTimeout(() => this.stopAmbientPreview(), AMBIENT_PREVIEW_MS);
    this.ambientPreview = { id, timer };
    this.applyAmbient();
  }

  get isPreviewingAmbient(): boolean {
    return this.ambientPreview !== null;
  }

  stopAmbientPreview(): void {
    if (!this.ambientPreview) return;
    window.clearTimeout(this.ambientPreview.timer);
    this.ambientPreview = null;
    this.applyAmbient();
    this.onPreviewEnd?.();
  }

  /** Notified when an ambient preview ends (timeout or replacement). */
  onPreviewEnd: (() => void) | null = null;

  stopPreviews(): void {
    for (const source of this.previewSources) {
      try {
        source.stop();
      } catch {
        // Already finished.
      }
    }
    this.previewSources = [];
    this.stopAmbientPreview();
  }
}
