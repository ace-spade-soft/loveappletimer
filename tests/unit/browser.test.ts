import { describe, expect, it, vi } from 'vitest';
import { alertKindFor } from '../../src/lib/audio/alerts.ts';
import { isAmbientAvailable, perceptualGain } from '../../src/lib/audio/engine.ts';
import { getDocumentPip } from '../../src/lib/browser/document-pip.ts';
import { getFullscreenApi } from '../../src/lib/browser/fullscreen.ts';
import { createTabOwnership, winningClaim } from '../../src/lib/browser/tab-ownership.ts';
import { createWakeLockController } from '../../src/lib/browser/wake-lock.ts';

describe('alerts and availability', () => {
  it('maps completed sessions to descending/ascending motifs', () => {
    expect(alertKindFor('focus')).toBe('focus-complete');
    expect(alertKindFor('short-break')).toBe('break-complete');
    expect(alertKindFor('long-break')).toBe('break-complete');
  });

  it('offers recordings that have files, in every build', () => {
    const recordings = { rain: { url: '/rain.mp3', gainDb: 0 } };
    expect(isAmbientAvailable('rain', false, recordings)).toBe(true);
    expect(isAmbientAvailable('ocean', false, recordings)).toBe(false);
  });

  it('never offers environmental placeholders in production', () => {
    expect(isAmbientAvailable('brown-noise', false)).toBe(true);
    expect(isAmbientAvailable('rain', false)).toBe(false);
    expect(isAmbientAvailable('rain', true)).toBe(true);
    expect(isAmbientAvailable('none', false)).toBe(true);
  });
});

describe('perceptual volume', () => {
  it('maps the slider on a curve and clamps it', () => {
    expect(perceptualGain(1)).toBe(1);
    expect(perceptualGain(0.5)).toBeCloseTo(0.25);
    expect(20 * Math.log10(perceptualGain(0.5))).toBeCloseTo(-12, 0);
    expect(perceptualGain(-1)).toBe(0);
    expect(perceptualGain(2)).toBe(1);
  });
});

describe('tab ownership', () => {
  it('later claims win, ties break on tab ID', () => {
    const a = { tabId: 'a', at: 1 };
    const b = { tabId: 'b', at: 2 };
    expect(winningClaim(a, b)).toBe(b);
    expect(winningClaim({ tabId: 'z', at: 2 }, b).tabId).toBe('z');
  });

  /** In-memory BroadcastChannel bus. */
  function bus() {
    const listeners = new Map<object, (e: MessageEvent) => void>();
    return () =>
      ({
        postMessage(data: unknown) {
          for (const [owner, fn] of listeners) if (owner !== this) fn({ data } as MessageEvent);
        },
        addEventListener(_t: string, fn: (e: MessageEvent) => void) {
          listeners.set(this, fn);
        },
        removeEventListener() {
          listeners.delete(this);
        },
        close() {},
      }) as unknown as BroadcastChannel;
  }

  it('the last tab to claim owns audio', () => {
    const channelFactory = bus();
    let time = 0;
    const changes: string[] = [];
    const make = (tabId: string) =>
      createTabOwnership({
        tabId,
        now: () => ++time,
        canTakeOver: () => true,
        onChange: (owner) => changes.push(`${tabId}:${owner}`),
        channelFactory,
      });
    const a = make('a');
    const b = make('b');
    a.claim();
    expect(b.isOwner).toBe(false);
    b.claim();
    expect(a.isOwner).toBe(false);
    expect(b.isOwner).toBe(true);
    expect(changes).toEqual(['b:false', 'a:false', 'b:true']);
  });

  it('falls back to owning itself without BroadcastChannel', () => {
    const t = createTabOwnership({
      tabId: 'solo',
      canTakeOver: () => true,
      onChange: () => {},
      channelFactory: () => null,
    });
    expect(t.isOwner).toBe(true);
  });
});

describe('wake lock', () => {
  function fakeApi() {
    const sentinels: {
      released: boolean;
      release: () => Promise<void>;
      listeners: (() => void)[];
    }[] = [];
    return {
      sentinels,
      request: vi.fn(async () => {
        const s = {
          released: false,
          listeners: [] as (() => void)[],
          async release() {
            s.released = true;
            s.listeners.forEach((l) => l());
          },
          addEventListener(_t: 'release', l: () => void) {
            s.listeners.push(l);
          },
        };
        sentinels.push(s);
        return s;
      }),
    };
  }

  it('acquires when wanted and releases otherwise', async () => {
    const api = fakeApi();
    const lock = createWakeLockController(api);
    lock.update(true);
    await vi.waitFor(() => expect(lock.held).toBe(true));
    lock.update(false);
    expect(lock.held).toBe(false);
    expect(api.sentinels[0]?.released).toBe(true);
  });

  it('reacquires after the browser releases it (page hidden)', async () => {
    const api = fakeApi();
    const lock = createWakeLockController(api);
    lock.update(true);
    await vi.waitFor(() => expect(lock.held).toBe(true));
    await api.sentinels[0]?.release();
    expect(lock.held).toBe(false);
    lock.update(true);
    await vi.waitFor(() => expect(api.request).toHaveBeenCalledTimes(2));
  });

  it('ignores rejection and unsupported browsers', async () => {
    const lock = createWakeLockController({ request: () => Promise.reject(new Error('denied')) });
    lock.update(true);
    await Promise.resolve();
    expect(lock.held).toBe(false);
    expect(createWakeLockController(undefined).supported).toBe(false);
  });

  it('releases a lock that arrives after it is no longer wanted', async () => {
    const api = fakeApi();
    const lock = createWakeLockController(api);
    lock.update(true);
    lock.update(false);
    await vi.waitFor(() => expect(api.sentinels[0]?.released).toBe(true));
    expect(lock.held).toBe(false);
  });
});

describe('fullscreen detection', () => {
  it('is unsupported without the API', () => {
    const doc = { fullscreenEnabled: false } as unknown as Document;
    expect(getFullscreenApi(doc, {} as HTMLElement).supported).toBe(false);
  });

  it('supports the WebKit-prefixed API', () => {
    const doc = { webkitFullscreenEnabled: true } as unknown as Document;
    const el = { webkitRequestFullscreen: () => {} } as unknown as HTMLElement;
    expect(getFullscreenApi(doc, el).supported).toBe(true);
  });
});

describe('document picture-in-picture', () => {
  it('is detected only when requestWindow exists', () => {
    const api = { requestWindow: vi.fn(), window: null };
    const win = (pip: unknown) => ({ documentPictureInPicture: pip }) as unknown as Window;
    expect(getDocumentPip(win(api))).toBe(api);
    expect(getDocumentPip(win(undefined))).toBeNull();
    expect(getDocumentPip(win({}))).toBeNull();
  });
});
