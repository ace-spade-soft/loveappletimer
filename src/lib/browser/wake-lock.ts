/**
 * Optional screen wake lock (docs/TDD.md §14): held only while the timer runs,
 * the page is visible and the user enabled it. Released on pause/reset/hidden,
 * reacquired on visibility. Unsupported or rejected requests are ignored.
 */

interface SentinelLike {
  released: boolean;
  release(): Promise<void>;
  addEventListener(type: 'release', listener: () => void): void;
}

export interface WakeLockApi {
  request(type: 'screen'): Promise<SentinelLike>;
}

export interface WakeLockController {
  readonly supported: boolean;
  /** Re-evaluate; call on timer state, preference and visibility changes. */
  update(wanted: boolean): void;
  readonly held: boolean;
}

export function createWakeLockController(api: WakeLockApi | undefined): WakeLockController {
  let sentinel: SentinelLike | null = null;
  let wanted = false;
  let pending = false;

  async function acquire(): Promise<void> {
    if (!api || sentinel || pending) return;
    pending = true;
    try {
      const lock = await api.request('screen');
      if (!wanted) {
        await lock.release();
        return;
      }
      sentinel = lock;
      // The browser releases the lock when the page is hidden.
      lock.addEventListener('release', () => {
        if (sentinel === lock) sentinel = null;
      });
    } catch {
      // Denied (battery saver, permissions policy, not visible): ignore.
    } finally {
      pending = false;
    }
  }

  function release(): void {
    const lock = sentinel;
    sentinel = null;
    if (lock && !lock.released) void lock.release().catch(() => undefined);
  }

  return {
    supported: api !== undefined,
    get held() {
      return sentinel !== null;
    },
    update(next) {
      wanted = next;
      if (wanted) void acquire();
      else release();
    },
  };
}
