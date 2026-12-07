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
  readonly currentTime: number;
  play(): Promise<void>;
  pause(): void;
  addEventListener(type: 'ended' | 'error' | 'playing' | 'pause', listener: () => void): void;
}

/** Where music was when the page was left, so the next page continues the same song. */
export interface MusicPosition {
  playlist: string;
  trackId: number;
  timeS: number;
}

export interface MusicPlayerOptions {
  loadPlaylist(playlist: string): Promise<MusicTrack[]>;
  createMedia?: () => MediaLike;
  random?: () => number;
  /** The track now playing, or null when music stops. */
  onTrack?(track: MusicTrack | null): void;
  onUnavailable?(playlist: string): void;
  /** Continue this song at this position when its playlist next loads. */
  resumeFrom?: MusicPosition | null;
  /**
   * Called when playback starts, pauses or is blocked by the browser (no user
   * gesture yet, a page restored from the back/forward cache).
   */
  onPlaybackChange?(): void;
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
/** Quicker fade when the listener skips a track. */
const SKIP_FADE_MS = 250;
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
  /** Playlists fetched so far, so a later play() can start synchronously. */
  private readonly lists = new Map<string, MusicTrack[]>();
  private blocked = false;
  /** Our own pause() calls, so the 'pause' event can tell them from the browser's. */
  private expectPause = false;
  private resumeFrom: MusicPosition | null;
  /** Seconds to start the next track at (a resumed song). */
  private pendingSeekS: number | null = null;

  constructor(private readonly options: MusicPlayerOptions) {
    this.resumeFrom = options.resumeFrom ?? null;
  }

  /** Music is wanted but the browser is not playing it (needs a user gesture). */
  get isBlocked(): boolean {
    return this.blocked;
  }

  /**
   * Music is wanted but not audible yet: loading, starting or blocked. A click
   * in this state should start it, never mute it.
   */
  get isPending(): boolean {
    const desired = this.desired;
    if (!desired || this.unavailable.has(desired.playlist)) return false;
    return this.blocked || !this.media || this.media.paused;
  }

  /** The current song and position, to continue it on the next page. */
  position(): MusicPosition | null {
    const track = this.current;
    if (!this.playlist || !track || !this.media || !this.desired) return null;
    return { playlist: this.playlist, trackId: track.id, timeS: this.media.currentTime };
  }

  private setBlocked(blocked: boolean): void {
    if (this.blocked === blocked) return;
    this.blocked = blocked;
    this.options.onPlaybackChange?.();
  }

  private pauseMedia(media: MediaLike | null): void {
    if (!media || media.paused) return;
    this.expectPause = true;
    media.pause();
  }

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
      // A preloaded list starts synchronously, so inside a click play() is
      // called during the click itself (strict browsers require that).
      const cached = this.lists.get(playlist);
      if (!cached) {
        void this.load(playlist);
        return;
      }
      this.loadToken += 1; // supersede any pending load
      this.useList(playlist, cached);
      this.next();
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

  /** Skip to the next track after a short fade; does nothing unless music is playing. */
  skipTrack(): void {
    if (!this.desired || !this.media || !this.current) return;
    this.fadeTo(0, () => this.next(), SKIP_FADE_MS);
  }

  /** Fade out and pause, keeping the position for a later resume. */
  stop(): void {
    if (!this.desired) return;
    this.desired = null;
    this.setBlocked(false);
    this.options.onTrack?.(null);
    const media = this.media;
    if (!media) return;
    this.fadeTo(0, () => this.pauseMedia(media));
  }

  private target(): number {
    const track = this.current;
    const gain = (this.desired?.gain ?? 0) * (track ? trackGain(track) : 0);
    return Math.min(1, Math.max(0, gain));
  }

  /** Fetch a playlist ahead of time (our own small JSON, never Jamendo). */
  preload(playlist: string): void {
    if (this.lists.has(playlist) || this.unavailable.has(playlist)) return;
    void this.fetchList(playlist);
  }

  private async fetchList(playlist: string): Promise<MusicTrack[]> {
    const cached = this.lists.get(playlist);
    if (cached) return cached;
    const tracks = await this.options.loadPlaylist(playlist).catch((): MusicTrack[] => []);
    if (tracks.length > 0) this.lists.set(playlist, tracks);
    return tracks;
  }

  private async load(playlist: string): Promise<void> {
    const token = ++this.loadToken;
    const tracks = await this.fetchList(playlist);
    if (token !== this.loadToken) return;
    if (tracks.length === 0) {
      this.markUnavailable(playlist);
      return;
    }
    this.useList(playlist, tracks);
    if (this.desired?.playlist === playlist) this.next();
  }

  /** Make a loaded list current: shuffled, with a resumed song first. */
  private useList(playlist: string, tracks: readonly MusicTrack[]): void {
    this.pauseMedia(this.media);
    this.playlist = playlist;
    this.queue = shuffle(tracks, this.options.random ?? Math.random);
    this.index = -1;
    this.failures = 0;
    // Continue the song from the previous page: put it first, at its position.
    const resume = this.resumeFrom;
    if (resume?.playlist === playlist) {
      this.resumeFrom = null;
      const at = this.queue.findIndex((track) => track.id === resume.trackId);
      if (at >= 0) {
        this.queue.unshift(...this.queue.splice(at, 1));
        this.pendingSeekS = resume.timeS;
      }
    }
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
    // A media fragment starts a resumed song where it was left.
    const seek = this.pendingSeekS;
    this.pendingSeekS = null;
    media.src = seek !== null && seek >= 1 ? `${track.audio}#t=${Math.floor(seek)}` : track.audio;
    if (!this.desired) return;
    this.start(media);
    this.fadeTo(this.target());
    this.options.onTrack?.(track);
  }

  private start(media: MediaLike): void {
    media.play().then(
      () => this.setBlocked(false),
      (error: unknown) => {
        // Not allowed yet (no user gesture): wait for one; the next play() call
        // from the engine retries. Other rejections (a new source interrupted
        // this one) need nothing.
        if (error instanceof Error && error.name === 'NotAllowedError') this.setBlocked(true);
      },
    );
  }

  private ensureMedia(): MediaLike {
    if (this.media) return this.media;
    const media =
      this.options.createMedia?.() ??
      Object.assign(new Audio(), { preload: 'auto' } satisfies Partial<HTMLAudioElement>);
    media.addEventListener('playing', () => {
      this.failures = 0;
      this.setBlocked(false);
      this.options.onPlaybackChange?.();
    });
    // Paused by the browser while music is wanted (page frozen for the
    // back/forward cache, system interruption): needs a gesture to resume.
    media.addEventListener('pause', () => {
      if (this.expectPause) {
        this.expectPause = false;
        this.options.onPlaybackChange?.();
        return;
      }
      if (this.desired) this.setBlocked(true);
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
      this.pauseMedia(this.media);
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

  private fadeTo(target: number, then?: () => void, durationMs = FADE_MS): void {
    const media = this.media;
    if (!media) return;
    this.clearFade();
    const from = media.volume;
    const steps = Math.max(1, Math.round(durationMs / FADE_STEP_MS));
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
