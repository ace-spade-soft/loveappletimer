/**
 * Document Picture-in-Picture: an always-on-top window that can hold page
 * content (desktop Chromium 116+). Feature-detected; absent elsewhere.
 */

export interface DocumentPipApi {
  requestWindow(options?: { width?: number; height?: number }): Promise<Window>;
  readonly window: Window | null;
}

export function getDocumentPip(
  win: Window & { documentPictureInPicture?: Partial<DocumentPipApi> } = window,
): DocumentPipApi | null {
  const api = win.documentPictureInPicture;
  return api && typeof api.requestWindow === 'function' ? (api as DocumentPipApi) : null;
}
