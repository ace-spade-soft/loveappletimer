/**
 * Plays a Jamendo playlist (docs/AUDIO.md, music). Jamendo's audio server
 * sends no CORS headers, so music cannot go through Web Audio (it would be
 * silent); it plays through one plain media element instead. Consequences:
 * volume and fades use element.volume (ignored by iOS Safari), and there is no
 * limiter or gain boost: each track is only turned down to a common level.
 *
 * One element is reused for every track, which keeps it allowed to play after
 * the first user gesture (iOS). Tracks play in shuffled order without repeats
 * until the list is exhausted. Pausing keeps the position; a track that fails
 * to load is skipped, and a playlist where every track fails is reported
 * unavailable.
 */
import type { MusicTrack } from '../../config/music.ts';

/** The subset of HTMLMediaElement the player uses (injectable for tests). */
export interface MediaLike {
  src: string;
  volume: number;
  readonly paused: boolean;
  play(): Promise<void>;
  pause(): void;
  addEventListener(type: 'ended' | 'error' | 'playing', listener: () => void): void;
}

export interface MusicPlayerOptions {
  loadPlaylist(playlist: string): Promise<MusicTrack[]>;
  createMedia?: () => MediaLike;
  random?: () => number;
  /** The track now playing, or null when music stops. */
  onTrack?(track: MusicTrack | null): void;
  onUnavailable?(playlist: string): void;
}

/**
 * Loudness target for music (dBFS RMS). Tracks vary from about −8 to −32, so
 * each is turned down to this level from its measured rmsDb. Quieter tracks
 * stay at full element volume (a media element cannot boost). Higher than the
 * ambient recordings' −28: sparse music sounds quieter than dense noise at the
 * same RMS. Tune by ear.
 */
export const MUSIC_TARGET_DB = -20;
/** For a track without a measurement: a typical trim for mastered music. */
export const UNMEASURED_GAIN_DB = -8;

/** Element gain (0–1) that brings a track to the music target. */
export function trackGain(track: Pick<MusicTrack, 'rmsDb'>): number {
  const db = track.rmsDb === null ? UNMEASURED_GAIN_DB : Math.min(0, MUSIC_TARGET_DB - track.rmsDb);
  return 10 ** (db / 20);
}
const FADE_MS = 600;
const FADE_STEP_MS = 50;

export function shuffle<T>(items: readonly T[], random: () => number, avoidFirst?: T): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  // Don't start a new round with the track that just ended.
  if (out.length > 1 && avoidFirst !== undefined && out[0] === avoidFirst) {
    [out[0], out[1]] = [out[1] as T, out[0] as T];
  }
  return out;
}

export class MusicPlayer {
  private media: MediaLike | null = null;
  private playlist: string | null = null;
  private queue: MusicTrack[] = [];
  private index = -1;
  private desired: { playlist: string; gain: number } | null = null;
  private failures = 0;
  private fade: ReturnType<typeof setInterval> | null = null;
  private loadToken = 0;
  private readonly unavailable = new Set<string>();

  constructor(private readonly options: MusicPlayerOptions) {}

  isUnavailable(playlist: string): boolean {
    return this.unavailable.has(playlist);
  }

  get current(): MusicTrack | null {
    return this.queue[this.index] ?? null;
  }

  /** Play (or keep playing) a playlist at a 0–1 gain; resumes where it paused. */
  play(playlist: string, gain: number): void {
    this.desired = { playlist, gain };
    if (this.unavailable.has(playlist)) return;
    if (this.playlist !== playlist) {
      void this.load(playlist);
      return;
    }
    const media = this.media;
    if (!media || !this.current) {
      // Loaded while stopped: nothing has started yet.
      this.next();
      return;
    }
    if (media.paused) {
      this.start(media);
      this.options.onTrack?.(this.current);
    }
    this.fadeTo(this.target());
  }

  /** Fade out and pause, keeping the position for a later resume. */
  stop(): void {
    if (!this.desired) return;
    this.desired = null;
    this.options.onTrack?.(null);
    const media = this.media;
    if (!media) return;
    this.fadeTo(0, () => media.pause());
  }

  private target(): number {
    const track = this.current;
    const gain = (this.desired?.gain ?? 0) * (track ? trackGain(track) : 0);
    return Math.min(1, Math.max(0, gain));
  }

  private async load(playlist: string): Promise<void> {
    const token = ++this.loadToken;
    const tracks = await this.options.loadPlaylist(playlist).catch((): MusicTrack[] => []);
    if (token !== this.loadToken) return;
    if (tracks.length === 0) {
      this.markUnavailable(playlist);
      return;
    }
    this.media?.pause();
    this.playlist = playlist;
    this.queue = shuffle(tracks, this.options.random ?? Math.random);
    this.index = -1;
    this.failures = 0;
    if (this.desired?.playlist === playlist) this.next();
  }

  private next(): void {
    const previous = this.current;
    this.index += 1;
    if (this.index >= this.queue.length) {
      this.queue = shuffle(this.queue, this.options.random ?? Math.random, previous ?? undefined);
      this.index = 0;
    }
    const track = this.current;
    if (!track) return;
    const media = this.ensureMedia();
    this.clearFade();
    media.volume = 0;
    media.src = track.audio;
    if (!this.desired) return;
    this.start(media);
    this.fadeTo(this.target());
    this.options.onTrack?.(track);
  }

  private start(media: MediaLike): void {
    media.play().catch(() => {
      // Not allowed yet (no user gesture) or interrupted by a new source:
      // the next play() call from the engine retries.
    });
  }

  private ensureMedia(): MediaLike {
    if (this.media) return this.media;
    const media =
      this.options.createMedia?.() ??
      Object.assign(new Audio(), { preload: 'auto' } satisfies Partial<HTMLAudioElement>);
    media.addEventListener('playing', () => {
      this.failures = 0;
    });
    media.addEventListener('ended', () => {
      if (this.desired) this.next();
    });
    media.addEventListener('error', () => {
      this.failures += 1;
      if (this.failures >= this.queue.length) {
        if (this.playlist) this.markUnavailable(this.playlist);
      } else if (this.desired) {
        this.next();
      }
    });
    this.media = media;
    return media;
  }

  private markUnavailable(playlist: string): void {
    this.unavailable.add(playlist);
    if (this.playlist === playlist) {
      this.media?.pause();
      this.playlist = null;
      this.queue = [];
      this.index = -1;
    }
    if (this.desired?.playlist === playlist) this.options.onTrack?.(null);
    this.options.onUnavailable?.(playlist);
  }

  private clearFade(): void {
    if (this.fade !== null) clearInterval(this.fade);
    this.fade = null;
  }

  private fadeTo(target: number, then?: () => void): void {
    const media = this.media;
    if (!media) return;
    this.clearFade();
    const from = media.volume;
    const steps = Math.max(1, Math.round(FADE_MS / FADE_STEP_MS));
    let step = 0;
    this.fade = setInterval(() => {
      step += 1;
      media.volume = from + ((target - from) * step) / steps;
      if (step >= steps) {
        this.clearFade();
        then?.();
      }
    }, FADE_STEP_MS);
  }
}
