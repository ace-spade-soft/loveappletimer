/** Fullscreen with feature detection (including the WebKit prefix on iPadOS). */

interface FullscreenDocument extends Document {
  webkitFullscreenEnabled?: boolean;
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
}

interface FullscreenElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

export interface FullscreenApi {
  readonly supported: boolean;
  isActive(): boolean;
  toggle(): void;
  onChange(listener: () => void): void;
}

export function getFullscreenApi(
  doc: FullscreenDocument = document,
  target: FullscreenElement = document.documentElement,
): FullscreenApi {
  const standard = doc.fullscreenEnabled === true && typeof target.requestFullscreen === 'function';
  const webkit =
    !standard &&
    doc.webkitFullscreenEnabled === true &&
    typeof target.webkitRequestFullscreen === 'function';

  const isActive = () => Boolean(doc.fullscreenElement ?? doc.webkitFullscreenElement);

  return {
    supported: standard || webkit,
    isActive,
    toggle() {
      try {
        if (isActive()) {
          void (standard ? doc.exitFullscreen() : doc.webkitExitFullscreen?.());
        } else {
          void (standard ? target.requestFullscreen() : target.webkitRequestFullscreen?.());
        }
      } catch {
        // Rejected (no user activation, permissions policy): leave state as is.
      }
    },
    onChange(listener) {
      doc.addEventListener('fullscreenchange', listener);
      doc.addEventListener('webkitfullscreenchange', listener);
    },
  };
}
