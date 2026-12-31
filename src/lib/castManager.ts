export interface CastResult {
  ok: boolean;
  method: 'airplay' | 'remote' | 'unsupported';
  reason?: string;
}

interface RemotePlaybackLike {
  state?: 'connecting' | 'connected' | 'disconnected';
  prompt?: () => Promise<void>;
  watchAvailability?: (cb: (available: boolean) => void) => Promise<number>;
}

type CastableAudio = HTMLAudioElement & {
  remote?: RemotePlaybackLike;
  webkitShowPlaybackTargetPicker?: () => void;
  disableRemotePlayback?: boolean;
};

export function canPromptNativeCast(audio: HTMLAudioElement | null): boolean {
  if (!audio) return false;
  const el = audio as CastableAudio;
  return Boolean(
    typeof el.webkitShowPlaybackTargetPicker === 'function' ||
      typeof el.remote?.prompt === 'function'
  );
}

export async function triggerNativeCast(audio: HTMLAudioElement | null): Promise<CastResult> {
  if (!audio) return { ok: false, method: 'unsupported', reason: 'no-audio' };
  const el = audio as CastableAudio;
  try {
    el.disableRemotePlayback = false;
  } catch {
    // Ignore readonly property
  }

  // 1. Safari AirPlay picker
  if (typeof el.webkitShowPlaybackTargetPicker === 'function') {
    try {
      el.webkitShowPlaybackTargetPicker();
      return { ok: true, method: 'airplay' };
    } catch (err) {
      return {
        ok: false,
        method: 'airplay',
        reason: err instanceof Error ? err.message : 'cancelled'
      };
    }
  }

  // 2. W3C Remote Playback API (Chrome / Edge Chromecast & Cast audio targets)
  if (typeof el.remote?.prompt === 'function') {
    if (el.currentSrc?.startsWith('blob:') || el.src?.startsWith('blob:')) {
      return { ok: false, method: 'remote', reason: 'blob-src' };
    }
    try {
      await el.remote.prompt();
      return { ok: true, method: 'remote' };
    } catch (err) {
      const name = err instanceof Error ? err.name : 'error';
      if (name === 'NotFoundError') {
        return { ok: false, method: 'remote', reason: 'not-found' };
      }
      if (name === 'AbortError') {
        return { ok: false, method: 'remote', reason: 'cancelled' };
      }
      return { ok: false, method: 'remote', reason: name };
    }
  }

  return { ok: false, method: 'unsupported', reason: 'unsupported' };
}

/** Screen Wake Lock wrapper so TV / tablet screens stay awake in Ambient Mode */
export class ScreenWakeLockController {
  private sentinel: WakeLockSentinel | null = null;
  private wanted = false;

  constructor() {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.handleVisibilityChange);
    }
  }

  private handleVisibilityChange = () => {
    if (document.visibilityState === 'visible' && this.wanted && !this.sentinel) {
      void this.acquire();
    }
  };

  async enable(): Promise<boolean> {
    this.wanted = true;
    return this.acquire();
  }

  private async acquire(): Promise<boolean> {
    if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) return false;
    try {
      this.sentinel = await navigator.wakeLock.request('screen');
      this.sentinel.addEventListener('release', () => {
        this.sentinel = null;
      });
      return true;
    } catch {
      return false;
    }
  }

  async disable(): Promise<void> {
    this.wanted = false;
    if (this.sentinel) {
      try {
        await this.sentinel.release();
      } catch {
        // Ignore release errors
      }
      this.sentinel = null;
    }
  }

  destroy(): void {
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    }
    void this.disable();
  }
}

/** Update OS / Cast / Lock-screen Media Session metadata & controls */
export function updateMediaSessionMetadata(params: {
  title: string;
  artist: string;
  isPlaying: boolean;
  onPlay: () => void;
  onPause: () => void;
  onPrev: () => void;
  onNext: () => void;
}): void {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
  try {
    const ms = navigator.mediaSession;
    if (typeof MediaMetadata !== 'undefined') {
      ms.metadata = new MediaMetadata({
        title: params.title,
        artist: params.artist,
        album: 'SurahCast',
        artwork: [
          { src: '/icon-192.png?v=3', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png?v=3', sizes: '512x512', type: 'image/png' }
        ]
      });
    }
    ms.playbackState = params.isPlaying ? 'playing' : 'paused';
    ms.setActionHandler('play', params.onPlay);
    ms.setActionHandler('pause', params.onPause);
    ms.setActionHandler('previoustrack', params.onPrev);
    ms.setActionHandler('nexttrack', params.onNext);
  } catch {
    // Ignore unsupported media session actions
  }
}
