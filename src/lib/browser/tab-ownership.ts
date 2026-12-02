/**
 * Best-effort audio ownership across tabs (docs/TDD.md §6): the tab the user
 * last interacted with plays sound; others stay silent to avoid duplicate
 * chimes. BroadcastChannel where available; otherwise every tab owns itself.
 */

export interface Claim {
  tabId: string;
  at: number;
}

/** Deterministic winner between two claims: later time wins, then higher tab ID. */
export function winningClaim(a: Claim, b: Claim): Claim {
  if (a.at !== b.at) return a.at > b.at ? a : b;
  return a.tabId > b.tabId ? a : b;
}

type Message = { type: 'claim'; claim: Claim } | { type: 'release'; tabId: string };

export interface TabOwnership {
  readonly isOwner: boolean;
  /** Take ownership (call on explicit user interaction). */
  claim(): void;
  dispose(): void;
}

export interface TabOwnershipOptions {
  tabId: string;
  onChange(isOwner: boolean): void;
  /** Whether this tab may take over when the owner leaves (e.g. audio is unlocked). */
  canTakeOver(): boolean;
  now?: () => number;
  channelFactory?: (name: string) => BroadcastChannel | null;
}

export function createTabOwnership(options: TabOwnershipOptions): TabOwnership {
  const { tabId, onChange, canTakeOver, now = Date.now } = options;
  const channel =
    options.channelFactory?.('loveappletimer:audio') ??
    (typeof BroadcastChannel === 'function' ? new BroadcastChannel('loveappletimer:audio') : null);

  let mine: Claim | null = null;
  let isOwner = true;

  function set(owner: boolean): void {
    if (owner === isOwner) return;
    isOwner = owner;
    onChange(owner);
  }

  function claim(): void {
    mine = { tabId, at: now() };
    channel?.postMessage({ type: 'claim', claim: mine } satisfies Message);
    set(true);
  }

  const onMessage = (event: MessageEvent<Message>) => {
    const message = event.data;
    if (message.type === 'claim') {
      if (!mine || winningClaim(mine, message.claim) === message.claim) set(false);
    } else if (message.type === 'release' && !isOwner && canTakeOver()) {
      claim();
    }
  };
  const onPageHide = () => {
    if (isOwner) channel?.postMessage({ type: 'release', tabId } satisfies Message);
  };

  channel?.addEventListener('message', onMessage);
  globalThis.addEventListener?.('pagehide', onPageHide);

  return {
    get isOwner() {
      return isOwner;
    },
    claim,
    dispose() {
      channel?.removeEventListener('message', onMessage);
      globalThis.removeEventListener?.('pagehide', onPageHide);
      channel?.close();
    },
  };
}
