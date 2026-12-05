import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import selection from '../../src/config/music-selection.json';
import { musicPlaylistFor, type MusicTrack } from '../../src/config/music.ts';
import { AMBIENT_SOUNDS } from '../../src/config/sounds.ts';

const read = (playlist: string) =>
  JSON.parse(readFileSync(`public/music/${playlist}.json`, 'utf8')) as {
    playlist: string;
    tracks: MusicTrack[];
  };

describe('music playlists', () => {
  const musicSounds = AMBIENT_SOUNDS.filter((s) => s.kind === 'music');

  it('every music sound has a curated playlist', () => {
    const playlists = musicSounds.map((s) => musicPlaylistFor(s.id));
    expect(playlists.sort()).toEqual(Object.keys(selection).sort());
  });

  it.each(Object.entries(selection))('%s: refreshed file matches the selection', (name, ids) => {
    const file = read(name);
    expect(file.playlist).toBe(name);
    // Tracks removed from Jamendo may be missing, but nothing unselected may appear.
    const fileIds = file.tracks.map((t) => t.id);
    expect(ids).toEqual(expect.arrayContaining(fileIds));
    expect(fileIds.length).toBeGreaterThanOrEqual(Math.ceil(ids.length * 0.8));
    for (const track of file.tracks) {
      expect(track.audio).toMatch(/^https:\/\/[a-z0-9-]+\.storage\.jamendo\.com\//);
      expect(track.audio).not.toMatch(/client_id/);
      expect(track.shareUrl).toBe(`https://www.jamendo.com/track/${track.id}`);
      expect(track.license).toMatch(/^https?:\/\/creativecommons\.org\/licenses\//);
      expect(track.name.length).toBeGreaterThan(0);
      expect(track.artist.length).toBeGreaterThan(0);
      expect(track.rmsDb === null || (track.rmsDb < 0 && track.rmsDb > -60)).toBe(true);
    }
  });
});
