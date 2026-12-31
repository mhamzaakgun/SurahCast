export interface MediaMetadataParams {
  title: string;
  artist: string;
  album: string;
}

export type MediaSessionPlaybackState = 'playing' | 'paused' | 'none';

export interface MediaSessionHandlers {
  onPlay: () => void;
  onPause: () => void;
  onPrev: () => void;
  onNext: () => void;
}

function getMediaSession(): MediaSession | null {
  if (typeof navigator === 'undefined') return null;
  if (!('mediaSession' in navigator) || !navigator.mediaSession) {
    return null;
  }
  return navigator.mediaSession;
}

export function updateMediaMetadata(params: MediaMetadataParams): void {
  const session = getMediaSession();
  if (!session || typeof MediaMetadata === 'undefined') return;

  try {
    session.metadata = new MediaMetadata({
      title: params.title,
      artist: params.artist,
      album: params.album,
      artwork: [
        { src: '/icon-192.png?v=3', sizes: '192x192', type: 'image/png' },
        { src: '/icon-512.png?v=3', sizes: '512x512', type: 'image/png' }
      ]
    });
  } catch {
    // Ignore browsers/WebViews that expose a partial MediaSession API.
  }
}

export function updateMediaPlaybackState(state: MediaSessionPlaybackState): void {
  const session = getMediaSession();
  if (!session) return;

  try {
    session.playbackState = state;
  } catch {
    // Ignore unsupported playbackState assignments.
  }
}

export function bindMediaSessionHandlers(handlers: MediaSessionHandlers): () => void {
  const session = getMediaSession();
  if (!session) {
    return () => {};
  }

  const bindings: Array<[MediaSessionAction, MediaSessionActionHandler]> = [
    ['play', () => handlers.onPlay()],
    ['pause', () => handlers.onPause()],
    ['previoustrack', () => handlers.onPrev()],
    ['nexttrack', () => handlers.onNext()]
  ];

  const registered: MediaSessionAction[] = [];

  for (const [action, callback] of bindings) {
    try {
      session.setActionHandler(action, callback);
      registered.push(action);
    } catch {
      // Individual actions may be unsupported on some platforms (e.g. Smart TVs).
    }
  }

  let cleanedUp = false;
  return () => {
    if (cleanedUp) return;
    cleanedUp = true;

    const currentSession = getMediaSession();
    if (!currentSession) return;

    for (const action of registered) {
      try {
        currentSession.setActionHandler(action, null);
      } catch {
        // Ignore cleanup errors on unsupported platforms.
      }
    }
  };
}
