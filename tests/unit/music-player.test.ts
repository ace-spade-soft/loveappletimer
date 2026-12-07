import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  licenseLabel,
  licenseSymbols,
  musicPlaylistFor,
  type MusicTrack,
} from '../../src/config/music.ts';
import {
  MUSIC_TARGET_DB,
  MusicPlayer,
  shuffle,
  trackGain,
  UNMEASURED_GAIN_DB,
  type MediaLike,
} from '../../src/lib/audio/music.ts';

class FakeMedia implements MediaLike {
  src = '';
  volume = 1;
  paused = true;
  currentTime = 0;
  /** When set, play() is rejected as a browser without a user gesture would. */
  blockPlay = false;
  plays: string[] = [];
  private listeners = new Map<string, (() => void)[]>();
  play(): Promise<void> {
    if (this.blockPlay) {
      return Promise.reject(Object.assign(new Error('blocked'), { name: 'NotAllowedError' }));
    }
    this.paused = false;
    this.plays.push(this.src);
    return Promise.resolve();
  }
  pause(): void {
    if (this.paused) return;
    this.paused = true;
    this.emit('pause');
  }
  addEventListener(type: string, listener: () => void): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
  }
  emit(type: 'ended' | 'error' | 'playing' | 'pause'): void {
    for (const listener of this.listeners.get(type) ?? []) listener();
  }
}

const track = (id: number): MusicTrack => ({
  id,
  name: `Track ${id}`,
  artist: 'Artist',
  audio: `https://audio.test/${id}`,
  shareUrl: `https://www.jamendo.com/track/${id}`,
  license: 'http://creativecommons.org/licenses/by-nc-nd/3.0/',
  durationS: 200,
  rmsDb: MUSIC_TARGET_DB + 6,
});
const TRACKS = [1, 2, 3].map(track);

function setup(
  tracks: MusicTrack[] | Error = TRACKS,
  extra: Partial<ConstructorParameters<typeof MusicPlayer>[0]> = {},
) {
  const media = new FakeMedia();
  const onTrack = vi.fn();
  const onUnavailable = vi.fn();
  const player = new MusicPlayer({
    ...extra,
    loadPlaylist: () =>
      tracks instanceof Error ? Promise.reject(tracks) : Promise.resolve(tracks),
    createMedia: () => media,
    random: () => 0.5,
    onTrack,
    onUnavailable,
  });
  return { player, media, onTrack, onUnavailable };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('music config', () => {
  it('maps music sounds to playlists and labels licenses', () => {
    expect(musicPlaylistFor('music-lofi')).toBe('lofi');
    expect(musicPlaylistFor('rain')).toBeNull();
    expect(licenseLabel('http://creativecommons.org/licenses/by-nc-nd/3.0/')).toBe(
      'CC BY-NC-ND 3.0',
    );
    expect(licenseLabel('http://creativecommons.org/licenses/by-nc-sa/2.0/fr/')).toBe(
      'CC BY-NC-SA 2.0',
    );
  });

  it('turns license elements into Unicode CC symbols', () => {
    expect(licenseSymbols('http://creativecommons.org/licenses/by-nc-nd/3.0/')).toBe(
      '\u{1F16D}\u{1F16F}\u{1F10F}\u229C',
    );
    expect(licenseSymbols('http://creativecommons.org/licenses/by-sa/3.0/')).toBe(
      '\u{1F16D}\u{1F16F}\u{1F10E}',
    );
    expect(licenseSymbols('http://artlibre.org/licence/lal/')).toBe('');
  });
});

describe('track gain', () => {
  it('turns loud tracks down to the target and leaves quiet ones at full volume', () => {
    expect(trackGain({ rmsDb: MUSIC_TARGET_DB + 10 })).toBeCloseTo(10 ** (-10 / 20));
    expect(trackGain({ rmsDb: MUSIC_TARGET_DB - 5 })).toBe(1);
    expect(trackGain({ rmsDb: null })).toBeCloseTo(10 ** (UNMEASURED_GAIN_DB / 20));
  });
});

describe('shuffle', () => {
  it('keeps every item and avoids repeating the last one first', () => {
    const out = shuffle([1, 2, 3, 4], () => 0, 2);
    expect([...out].sort()).toEqual([1, 2, 3, 4]);
    expect(out[0]).not.toBe(2);
  });
});

describe('music player', () => {
  it('starts a shuffled track, fades to the trimmed volume and reports it', async () => {
    const { player, media, onTrack } = setup();
    player.play('ambient', 0.5);
    await vi.waitFor(() => expect(media.plays).toHaveLength(1));
    expect(onTrack).toHaveBeenLastCalledWith(player.current);
    vi.advanceTimersByTime(1000);
    expect(media.volume).toBeCloseTo(0.5 * 10 ** (-6 / 20));
  });

  it('plays every track before repeating, then reshuffles', async () => {
    const { player, media } = setup();
    player.play('ambient', 1);
    await vi.waitFor(() => expect(media.plays).toHaveLength(1));
    media.emit('ended');
    media.emit('ended');
    expect(new Set(media.plays).size).toBe(3);
    media.emit('ended');
    expect(media.plays).toHaveLength(4);
    expect(media.plays[3]).not.toBe(media.plays[2]);
  });

  it('skips to the next track after a short fade, and only while playing', async () => {
    const { player, media, onTrack } = setup();
    player.skipTrack(); // nothing playing yet
    expect(media.plays).toHaveLength(0);
    player.play('ambient', 1);
    await vi.waitFor(() => expect(media.plays).toHaveLength(1));
    const first = player.current;
    player.skipTrack();
    vi.advanceTimersByTime(300);
    expect(media.plays).toHaveLength(2);
    expect(player.current).not.toBe(first);
    expect(onTrack).toHaveBeenLastCalledWith(player.current);
    player.stop();
    player.skipTrack(); // stopped: no-op
    vi.advanceTimersByTime(1000);
    expect(media.plays).toHaveLength(2);
  });

  it('pauses on stop and resumes the same track', async () => {
    const { player, media, onTrack } = setup();
    player.play('ambient', 1);
    await vi.waitFor(() => expect(media.plays).toHaveLength(1));
    player.stop();
    expect(onTrack).toHaveBeenLastCalledWith(null);
    vi.advanceTimersByTime(1000);
    expect(media.paused).toBe(true);
    expect(media.volume).toBe(0);
    player.play('ambient', 1);
    expect(media.plays).toEqual([media.plays[0], media.plays[0]]);
    expect(media.paused).toBe(false);
  });

  it('a quick stop and play never pauses', async () => {
    const { player, media } = setup();
    player.play('ambient', 1);
    await vi.waitFor(() => expect(media.plays).toHaveLength(1));
    player.stop();
    vi.advanceTimersByTime(200);
    player.play('ambient', 1);
    vi.advanceTimersByTime(1000);
    expect(media.paused).toBe(false);
  });

  it('skips a track that fails and reports a playlist where all fail', async () => {
    const { player, media, onUnavailable } = setup();
    player.play('ambient', 1);
    await vi.waitFor(() => expect(media.plays).toHaveLength(1));
    media.emit('error');
    expect(media.plays).toHaveLength(2);
    media.emit('error');
    media.emit('error');
    expect(onUnavailable).toHaveBeenCalledWith('ambient');
    expect(player.isUnavailable('ambient')).toBe(true);
    expect(media.paused).toBe(true);
  });

  it('reports a playlist that cannot be loaded', async () => {
    const { player, onUnavailable } = setup(new Error('offline'));
    player.play('piano', 1);
    await vi.waitFor(() => expect(onUnavailable).toHaveBeenCalledWith('piano'));
  });

  it('does not start a playlist that finished loading after stop, until asked again', async () => {
    const { player, media } = setup();
    player.play('ambient', 1);
    player.stop();
    await Promise.resolve();
    await Promise.resolve();
    expect(media.plays).toHaveLength(0);
    player.play('ambient', 1);
    expect(media.plays).toHaveLength(1);
  });

  it('continues the song from the previous page at its position', async () => {
    const { player, media } = setup(TRACKS, {
      resumeFrom: { playlist: 'ambient', trackId: 3, timeS: 83.6 },
    });
    player.play('ambient', 1);
    await vi.waitFor(() => expect(media.plays).toHaveLength(1));
    expect(player.current?.id).toBe(3);
    expect(media.plays[0]).toBe('https://audio.test/3#t=83');
    media.currentTime = 90;
    expect(player.position()).toEqual({ playlist: 'ambient', trackId: 3, timeS: 90 });
    // The next song starts from the beginning.
    media.emit('ended');
    expect(media.plays[1]).not.toContain('#t=');
  });

  it('reports a blocked start and clears it once playing', async () => {
    const onPlaybackChange = vi.fn();
    const { player, media } = setup(TRACKS, { onPlaybackChange });
    media.blockPlay = true;
    player.play('ambient', 1);
    await vi.waitFor(() => expect(player.isBlocked).toBe(true));
    expect(onPlaybackChange).toHaveBeenCalled();
    expect(player.isPending).toBe(true);
    media.blockPlay = false;
    player.play('ambient', 1); // retried after a gesture
    await vi.waitFor(() => expect(player.isBlocked).toBe(false));
  });

  it('treats a pause by the browser as blocked, but not its own pauses', async () => {
    const { player, media } = setup();
    player.play('ambient', 1);
    await vi.waitFor(() => expect(media.plays).toHaveLength(1));
    media.pause(); // e.g. the page entered the back/forward cache
    expect(player.isBlocked).toBe(true);
    player.play('ambient', 1);
    await vi.waitFor(() => expect(player.isBlocked).toBe(false));
    player.stop();
    vi.advanceTimersByTime(1000);
    expect(media.paused).toBe(true);
    expect(player.isBlocked).toBe(false);
  });

  it('starts a preloaded playlist synchronously (inside the click)', async () => {
    const { player, media } = setup();
    player.preload('ambient');
    await Promise.resolve();
    await Promise.resolve();
    player.play('ambient', 1);
    expect(media.plays).toHaveLength(1); // no await: same call stack
  });

  it('is pending while wanted but not yet playing, and not once stopped', async () => {
    const { player, media } = setup();
    expect(player.isPending).toBe(false);
    player.play('ambient', 1);
    expect(player.isPending).toBe(true); // playlist still loading
    await vi.waitFor(() => expect(media.plays).toHaveLength(1));
    expect(player.isPending).toBe(false);
    player.stop();
    expect(player.isPending).toBe(false);
  });
});
