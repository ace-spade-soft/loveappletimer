/**
 * Pop-out timer: a small always-on-top Document Picture-in-Picture window
 * (desktop Chromium only; the button stays hidden elsewhere). It is a second
 * view of the tab's timer, not a second timer: the tab keeps running the
 * controller and audio. The window shows a copy of the current photo and theme
 * colors, the session label, cycle pills, countdown, Start/Pause and Skip.
 */
import { getDocumentPip, type DocumentPipApi } from '../lib/browser/document-pip.ts';

/** The elements a timer view renders into (the tab, or the pop-out window). */
export interface TimerView {
  label: HTMLElement;
  progress: HTMLElement;
  countdown: HTMLElement;
  toggle: HTMLButtonElement;
  skip: HTMLButtonElement;
}

export interface PipOptions {
  button: HTMLButtonElement;
  /** The tab's `[data-timer-app]` element: theme data attribute and CSS variables. */
  root: HTMLElement;
  backdrop: HTMLElement;
  core: HTMLElement;
  /** Bind handlers and render the new view. */
  onOpen(view: TimerView): void;
  onClose(view: TimerView): void;
}

/** Initial size request; the browser places the window and remembers user changes. */
const WINDOW_SIZE = { width: 340, height: 220 };

export function initPip(options: PipOptions): void {
  const pip = getDocumentPip();
  if (!pip) return;
  const { button, root, backdrop, core } = options;
  let pipWindow: Window | null = null;

  const renderButton = () => {
    const open = pipWindow !== null;
    const label = open ? 'Close pop-out timer' : 'Open pop-out timer';
    button.setAttribute('aria-label', label);
    button.dataset['tooltip'] = label;
    button.setAttribute('aria-pressed', String(open));
  };

  async function open(api: DocumentPipApi): Promise<void> {
    let win: Window;
    try {
      win = await api.requestWindow(WINDOW_SIZE);
    } catch {
      return; // No user activation, or blocked by the browser.
    }
    const doc = win.document;
    doc.documentElement.lang = document.documentElement.lang || 'en';
    doc.title = 'Love Apple Timer';
    // Production links its CSS; the dev server injects <style> elements instead.
    for (const sheet of document.querySelectorAll('link[rel="stylesheet"], style')) {
      doc.head.append(doc.importNode(sheet, true));
    }
    doc.body.className = 'pip-body';

    const app = doc.createElement('div');
    app.className = 'timer-app pip-app';
    const pipBackdrop = doc.importNode(backdrop, false);
    const pipCore = doc.createElement('section');
    pipCore.className = 'timer-core';
    pipCore.setAttribute('aria-label', 'Timer');
    for (const selector of ['[data-session-label]', '[data-cycle-progress]', '[data-countdown]']) {
      const source = core.querySelector(selector);
      if (source) pipCore.append(doc.importNode(source, true));
    }
    const controls = core.querySelector('.timer-controls');
    if (controls) {
      const copy = doc.importNode(controls, true);
      copy.querySelector('[data-action="reset"]')?.remove();
      pipCore.append(copy);
    }
    app.append(pipBackdrop, pipCore);
    doc.body.append(app);

    const syncTheme = () => {
      app.style.cssText = root.style.cssText;
      if (root.dataset['theme']) app.dataset['theme'] = root.dataset['theme'];
      app.classList.toggle('is-low-contrast', root.classList.contains('is-low-contrast'));
    };
    // Mirror the active photo layer (or none, for solid colors) plus overlay and scrim.
    const syncBackdrop = () => {
      const active = backdrop.querySelector<HTMLElement>('.bg-layer.is-active');
      const shown = pipBackdrop.querySelector<HTMLElement>('.bg-layer');
      if (shown && active && shown.dataset['backgroundId'] === active.dataset['backgroundId']) {
        return;
      }
      const layers = [active, backdrop.querySelector('.backdrop-overlay')];
      layers.push(backdrop.querySelector('.backdrop-scrim'));
      pipBackdrop.replaceChildren(
        ...layers.flatMap((layer) => (layer ? [doc.importNode(layer, true)] : [])),
      );
    };
    syncTheme();
    syncBackdrop();
    const themeObserver = new MutationObserver(syncTheme);
    themeObserver.observe(root, { attributeFilter: ['style', 'class', 'data-theme'] });
    const backdropObserver = new MutationObserver(syncBackdrop);
    backdropObserver.observe(backdrop, {
      subtree: true,
      childList: true,
      attributeFilter: ['class'],
    });

    const query = <T extends Element>(selector: string) => {
      const element = pipCore.querySelector<T>(selector);
      if (!element) throw new Error(`Missing element ${selector}`);
      return element;
    };
    const view: TimerView = {
      label: query('[data-session-label]'),
      progress: query('[data-cycle-progress]'),
      countdown: query('[data-countdown]'),
      toggle: query('[data-action="toggle"]'),
      skip: query('[data-action="skip"]'),
    };

    pipWindow = win;
    win.addEventListener(
      'pagehide',
      () => {
        themeObserver.disconnect();
        backdropObserver.disconnect();
        pipWindow = null;
        options.onClose(view);
        renderButton();
      },
      { once: true },
    );
    options.onOpen(view);
    renderButton();
  }

  button.addEventListener('click', () => {
    if (pipWindow) pipWindow.close();
    else void open(pip);
  });
  button.hidden = false;
  renderButton();
}
