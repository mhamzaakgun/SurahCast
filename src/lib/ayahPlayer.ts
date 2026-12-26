import { getOfflineBlobUrlSync, resolveOfflineAudioSrc } from './offlineCache';

export interface GaplessAyahPlayerCallbacks {
  onAyahChange: (verseIndex: number) => void;
  onBismillahChange?: (isBismillah: boolean) => void;
  onPlayStateChange: (isPlaying: boolean) => void;
  onProgress: (ayahElapsedMs: number, ayahDurationMs: number) => void;
  onSurahEnded: () => void;
  onError: (msg: string) => void;
}

type SlotIndex = 0 | 1;

interface SlotListeners {
  ended: () => void;
  play: () => void;
  pause: () => void;
  error: () => void;
  loadedmetadata: () => void;
  durationchange: () => void;
}

const EVERYAYAH_BASE_URL = 'https://everyayah.com/data';

/**
 * Builds the EveryAyah per-ayah MP3 URL.
 * EveryAyah starts directly at 001 = Ayah 1 (no separate 000 Bismillah file needed).
 */
export function buildEveryAyahUrl(
  folder: string,
  chapterNumber: number,
  verseIndex: number
): string {
  const cleanFolder = folder.replace(/^\/+|\/+$/g, '');
  const sss = String(chapterNumber).padStart(3, '0');
  const aaa = String(verseIndex + 1).padStart(3, '0');
  return `${EVERYAYAH_BASE_URL}/${cleanFolder}/${sss}${aaa}.mp3`;
}

function clamp(value: number, min: number, max: number): number {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

function describeMediaError(audio: HTMLAudioElement): string {
  const err = audio.error;
  if (!err) return 'Audio playback failed.';
  switch (err.code) {
    case MediaError.MEDIA_ERR_ABORTED:
      return 'Audio playback was aborted.';
    case MediaError.MEDIA_ERR_NETWORK:
      return 'Network error while loading recitation audio.';
    case MediaError.MEDIA_ERR_DECODE:
      return 'Audio decoding error for this ayah.';
    case MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED:
      return 'Recitation audio source is unavailable or unsupported.';
    default:
      return 'Unexpected audio playback error.';
  }
}

/**
 * Dual-buffer gapless ayah-by-ayah audio engine for Tier 2 EveryAyah reciters.
 * While slot A plays ayah N, slot B preloads ayah N+1 so transitions have zero audible gap.
 */
export class GaplessAyahPlayer {
  private readonly callbacks: GaplessAyahPlayerCallbacks;
  private readonly slots: [HTMLAudioElement, HTMLAudioElement];
  private readonly listeners: [SlotListeners, SlotListeners];
  private readonly slotUrls: [string, string] = ['', ''];

  private activeSlot: SlotIndex = 0;
  private folder = '';
  private chapterNumber = 1;
  private totalVerses = 0;
  private currentIndex = 0;

  private playbackRate = 1;
  private volume = 1;
  private muted = false;
  /** 1 = normal (off), 2 = 2x, 3 = 3x, 0 = infinite */
  private repeatCount: 1 | 2 | 3 = 1;
  private repeatsPlayed = 0;
  private playing = false;
  private playingBismillah = false;
  private transitioning = false;
  private destroyed = false;

  private operationSeq = 0;
  private rafId: number | null = null;

  constructor(callbacks: GaplessAyahPlayerCallbacks) {
    this.callbacks = callbacks;
    this.slots = [this.createAudioElement(), this.createAudioElement()];
    this.listeners = [this.attachSlotListeners(0), this.attachSlotListeners(1)];
  }

  public configure(
    folder: string,
    chapterNumber: number,
    totalVerses: number,
    startIndex = 0,
    bismillahPre = false
  ): void {
    if (this.destroyed) return;

    this.operationSeq += 1;
    this.stopProgressLoop();
    this.transitioning = false;

    const wasPlaying = this.playing;
    this.playing = false;

    this.resetSlot(0);
    this.resetSlot(1);
    this.activeSlot = 0;

    this.folder = folder.trim();
    this.chapterNumber = Math.max(1, Math.floor(chapterNumber));
    this.totalVerses = Math.max(0, Math.floor(totalVerses));
    this.currentIndex =
      this.totalVerses > 0
        ? clamp(Math.floor(startIndex), 0, this.totalVerses - 1)
        : 0;
    this.repeatsPlayed = 0;

    // Play the reciter's own Bismillah (001001.mp3) before Ayah 1 when starting at the beginning of a Bismillah surah
    this.playingBismillah = Boolean(
      bismillahPre &&
        this.chapterNumber !== 1 &&
        this.chapterNumber !== 9 &&
        this.currentIndex === 0 &&
        this.totalVerses > 0
    );

    if (wasPlaying) {
      this.callbacks.onPlayStateChange(false);
    }

    if (this.totalVerses > 0 && this.folder.length > 0) {
      if (this.playingBismillah) {
        this.loadUrlIntoSlot(this.activeSlot, buildEveryAyahUrl(this.folder, 1, 0));
        this.loadIntoSlot(this.getStandbySlot(), 0);
      } else {
        this.loadIntoSlot(this.activeSlot, this.currentIndex);
        this.preloadNext();
      }
    }

    this.callbacks.onBismillahChange?.(this.playingBismillah);
    this.callbacks.onAyahChange(this.currentIndex);
    this.callbacks.onProgress(0, 0);
  }

  public async play(): Promise<void> {
    if (this.destroyed) return;
    if (this.totalVerses <= 0 || this.folder.length === 0) {
      return;
    }

    const expectedUrl = this.playingBismillah
      ? buildEveryAyahUrl(this.folder, 1, 0)
      : this.urlFor(this.currentIndex);
    if (this.slotUrls[this.activeSlot] !== expectedUrl || this.getActiveAudio().error !== null) {
      if (this.playingBismillah) {
        this.loadUrlIntoSlot(this.activeSlot, expectedUrl);
        this.loadIntoSlot(this.getStandbySlot(), 0);
      } else {
        this.loadIntoSlot(this.activeSlot, this.currentIndex);
      }
    }

    if (!this.playingBismillah) {
      this.preloadNext();
    }
    await this.startActivePlayback();
  }

  public pause(): void {
    if (this.destroyed) return;

    this.operationSeq += 1;
    this.transitioning = false;
    this.stopProgressLoop();

    const active = this.getActiveAudio();
    active.pause();

    if (this.playing) {
      this.playing = false;
      this.callbacks.onPlayStateChange(false);
    }
  }

  public async toggle(): Promise<void> {
    if (this.destroyed) return;
    if (this.playing) {
      this.pause();
    } else {
      await this.play();
    }
  }

  public jumpTo(verseIndex: number, autoPlay?: boolean, startOffsetMs = 0): void {
    if (this.destroyed || this.totalVerses <= 0 || this.folder.length === 0) {
      return;
    }

    const targetIndex = clamp(Math.floor(verseIndex), 0, this.totalVerses - 1);
    const shouldPlay = autoPlay !== undefined ? autoPlay : this.playing;

    this.operationSeq += 1;
    const seq = this.operationSeq;
    this.stopProgressLoop();
    this.transitioning = shouldPlay;
    if (this.playingBismillah) {
      this.playingBismillah = false;
      this.callbacks.onBismillahChange?.(false);
    }

    const targetUrl = this.urlFor(targetIndex);
    const prevActiveSlot = this.activeSlot;
    const standbySlot = this.getStandbySlot();
    const prevActive = this.slots[prevActiveSlot];
    const standby = this.slots[standbySlot];

    if (this.slotUrls[standbySlot] === targetUrl && standby.error === null) {
      // Reuse the already-buffered standby slot immediately.
      prevActive.pause();
      this.activeSlot = standbySlot;
      if (standby.currentTime !== 0) {
        this.safeResetTime(standby);
      }
      this.applyPlaybackSettings(standby);
    } else if (this.slotUrls[prevActiveSlot] === targetUrl && prevActive.error === null) {
      prevActive.pause();
      this.safeResetTime(prevActive);
      this.applyPlaybackSettings(prevActive);
    } else {
      prevActive.pause();
      this.loadIntoSlot(prevActiveSlot, targetIndex);
    }

    if (startOffsetMs > 0) {
      const active = this.getActiveAudio();
      const applySeek = () => {
        if (this.destroyed || seq !== this.operationSeq) return;
        const dur = Number.isFinite(active.duration) && active.duration > 0 ? active.duration : 0;
        const sec = dur > 0 ? clamp(startOffsetMs / 1000, 0, Math.max(0, dur - 0.05)) : startOffsetMs / 1000;
        try {
          active.currentTime = sec;
        } catch {
          // Ignore seek errors before buffer ready
        }
      };
      if (active.readyState >= 1) {
        applySeek();
      } else {
        active.addEventListener('loadedmetadata', applySeek, { once: true });
      }
    }

    this.currentIndex = targetIndex;
    this.repeatsPlayed = 0;
    this.callbacks.onAyahChange(this.currentIndex);
    this.emitCurrentProgress();
    this.preloadNext();

    if (shouldPlay) {
      void this.startActivePlayback();
    } else {
      this.transitioning = false;
      if (this.playing) {
        this.playing = false;
        this.callbacks.onPlayStateChange(false);
      }
    }
  }

  public seekWithinAyah(ratio: number): void {
    if (this.destroyed || !Number.isFinite(ratio)) return;

    const active = this.getActiveAudio();
    const duration = active.duration;
    if (!Number.isFinite(duration) || duration <= 0) return;

    const clampedRatio = clamp(ratio, 0, 1);
    const targetSec = clampedRatio * duration;
    try {
      active.currentTime = targetSec;
    } catch {
      return;
    }

    this.callbacks.onProgress(targetSec * 1000, duration * 1000);
  }

  public seekToMs(targetMs: number): void {
    if (this.destroyed || !Number.isFinite(targetMs)) return;
    if (this.playingBismillah) {
      this.playingBismillah = false;
      this.callbacks.onBismillahChange?.(false);
      this.jumpTo(0, false);
    }
    const active = this.getActiveAudio();
    const targetSec = Math.max(0, targetMs / 1000);
    try {
      active.currentTime = targetSec;
    } catch {
      return;
    }
    const dur = Number.isFinite(active.duration) && active.duration > 0 ? active.duration * 1000 : 0;
    this.callbacks.onProgress(targetSec * 1000, dur);
  }

  public setPlaybackRate(rate: number): void {
    if (this.destroyed || !Number.isFinite(rate) || rate <= 0) return;
    this.playbackRate = clamp(rate, 0.25, 4);
    this.applyPlaybackSettings(this.slots[0]);
    this.applyPlaybackSettings(this.slots[1]);
  }

  public setVolume(volume: number, muted: boolean): void {
    if (this.destroyed) return;
    this.volume = clamp(Number.isFinite(volume) ? volume : 1, 0, 1);
    this.muted = Boolean(muted);
    this.applyPlaybackSettings(this.slots[0]);
    this.applyPlaybackSettings(this.slots[1]);
  }

  public getActiveAudioElement(): HTMLAudioElement | null {
    if (this.destroyed) return null;
    return this.getActiveAudio();
  }

  public setRepeatCount(count: 1 | 2 | 3): void {
    this.repeatCount = count;
    this.repeatsPlayed = 0;
  }

  public isPlaying(): boolean {
    return this.playing;
  }

  public getCurrentIndex(): number {
    return this.currentIndex;
  }

  public destroy(): void {
    if (this.destroyed) return;

    this.destroyed = true;
    this.operationSeq += 1;
    this.transitioning = false;
    this.playing = false;
    this.stopProgressLoop();

    for (let i = 0; i < 2; i += 1) {
      const slot = i as SlotIndex;
      const audio = this.slots[slot];
      const l = this.listeners[slot];
      audio.removeEventListener('ended', l.ended);
      audio.removeEventListener('play', l.play);
      audio.removeEventListener('pause', l.pause);
      audio.removeEventListener('error', l.error);
      audio.removeEventListener('loadedmetadata', l.loadedmetadata);
      audio.removeEventListener('durationchange', l.durationchange);
      this.resetSlot(slot);
    }
  }

  private createAudioElement(): HTMLAudioElement {
    const audio = new Audio();
    audio.preload = 'auto';
    this.applyPlaybackSettings(audio);
    return audio;
  }

  private applyPlaybackSettings(audio: HTMLAudioElement): void {
    audio.playbackRate = this.playbackRate;
    audio.volume = this.volume;
    audio.muted = this.muted;
    if ('preservesPitch' in audio) {
      audio.preservesPitch = true;
    }
  }

  private attachSlotListeners(slot: SlotIndex): SlotListeners {
    const audio = this.slots[slot];

    const ended = (): void => {
      if (this.destroyed || slot !== this.activeSlot) return;
      this.handleActiveEnded();
    };

    const play = (): void => {
      if (this.destroyed || slot !== this.activeSlot) return;
      this.applyPlaybackSettings(audio);
      this.transitioning = false;
      if (!this.playing) {
        this.playing = true;
        this.callbacks.onPlayStateChange(true);
      }
      this.startProgressLoop();
    };

    const pause = (): void => {
      if (this.destroyed || slot !== this.activeSlot) return;
      // Ignore natural pause fired immediately before 'ended' or during seamless swaps.
      if (audio.ended || this.transitioning) return;
      this.stopProgressLoop();
      if (this.playing) {
        this.playing = false;
        this.callbacks.onPlayStateChange(false);
      }
    };

    const error = (): void => {
      if (this.destroyed) return;
      // Ignore intentional empty-src resets.
      if (!this.slotUrls[slot]) return;

      if (slot !== this.activeSlot) {
        // Standby preload failed; mark standby empty so active will reload fresh when needed.
        this.slotUrls[slot] = '';
        return;
      }

      this.transitioning = false;
      this.stopProgressLoop();
      if (this.playing) {
        this.playing = false;
        this.callbacks.onPlayStateChange(false);
      }
      this.callbacks.onError(describeMediaError(audio));
    };

    const loadedmetadata = (): void => {
      if (this.destroyed) return;
      this.applyPlaybackSettings(audio);
      if (slot === this.activeSlot) {
        this.emitCurrentProgress();
      }
    };

    const durationchange = (): void => {
      if (this.destroyed || slot !== this.activeSlot) return;
      this.emitCurrentProgress();
    };

    audio.addEventListener('ended', ended);
    audio.addEventListener('play', play);
    audio.addEventListener('pause', pause);
    audio.addEventListener('error', error);
    audio.addEventListener('loadedmetadata', loadedmetadata);
    audio.addEventListener('durationchange', durationchange);

    return { ended, play, pause, error, loadedmetadata, durationchange };
  }

  private getActiveAudio(): HTMLAudioElement {
    return this.slots[this.activeSlot];
  }

  private getStandbySlot(): SlotIndex {
    return this.activeSlot === 0 ? 1 : 0;
  }

  private urlFor(verseIndex: number): string {
    return buildEveryAyahUrl(this.folder, this.chapterNumber, verseIndex);
  }

  private loadUrlIntoSlot(slot: SlotIndex, url: string): void {
    const audio = this.slots[slot];
    audio.pause();
    audio.preload = 'auto';
    this.slotUrls[slot] = url;
    const syncBlob = getOfflineBlobUrlSync(url);
    audio.src = syncBlob || url;
    this.applyPlaybackSettings(audio);
    audio.load();

    // If not yet in sync blob memo, check offline Cache Storage and upgrade to local blob: URL seamlessly
    if (!syncBlob) {
      void resolveOfflineAudioSrc(url).then((resolved) => {
        if (this.destroyed || resolved === url) return;
        if (this.slotUrls[slot] !== url) return;
        const el = this.slots[slot];
        if (el.src === resolved) return;
        const wasPlaying = this.playing && this.activeSlot === slot;
        const savedTime = Number.isFinite(el.currentTime) ? el.currentTime : 0;
        el.src = resolved;
        this.applyPlaybackSettings(el);
        el.load();
        if (savedTime > 0) {
          el.addEventListener(
            'loadedmetadata',
            () => {
              try {
                el.currentTime = savedTime;
              } catch {
                // ignore
              }
            },
            { once: true }
          );
        }
        if (wasPlaying) {
          el.play().catch(() => {});
        }
      });
    }
  }

  private loadIntoSlot(slot: SlotIndex, verseIndex: number): void {
    this.loadUrlIntoSlot(slot, this.urlFor(verseIndex));
  }

  private resetSlot(slot: SlotIndex): void {
    const audio = this.slots[slot];
    this.slotUrls[slot] = '';
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
  }

  private preloadNext(): void {
    if (this.destroyed || this.folder.length === 0) return;

    const standbySlot = this.getStandbySlot();
    const nextIndex = this.currentIndex + 1;

    if (nextIndex >= this.totalVerses) {
      if (this.slotUrls[standbySlot] !== '') {
        this.resetSlot(standbySlot);
      }
      return;
    }

    const nextUrl = this.urlFor(nextIndex);
    if (this.slotUrls[standbySlot] !== nextUrl || this.slots[standbySlot].error !== null) {
      this.loadIntoSlot(standbySlot, nextIndex);
    }

    // Also warm the browser HTTP cache for ayah N+2 when online
    const lookaheadIndex = this.currentIndex + 2;
    if (lookaheadIndex < this.totalVerses) {
      const lookaheadUrl = this.urlFor(lookaheadIndex);
      void resolveOfflineAudioSrc(lookaheadUrl);
      if (typeof navigator === 'undefined' || navigator.onLine !== false) {
        fetch(lookaheadUrl, { mode: 'no-cors' }).catch(() => {});
      }
    }
  }

  private handleActiveEnded(): void {
    const active = this.getActiveAudio();
    if (Number.isFinite(active.duration) && active.duration > 0) {
      const durationMs = active.duration * 1000;
      this.callbacks.onProgress(durationMs, durationMs);
    }

    // Finished opening Bismillah -> seamlessly swap to already-buffered Ayah 1 (index 0)
    if (this.playingBismillah) {
      this.playingBismillah = false;
      this.callbacks.onBismillahChange?.(false);
      this.transitioning = true;
      const prevSlot = this.activeSlot;
      const nextSlot = this.getStandbySlot();
      const firstUrl = this.urlFor(0);

      this.activeSlot = nextSlot;
      this.currentIndex = 0;

      const firstAudio = this.slots[nextSlot];
      if (this.slotUrls[nextSlot] !== firstUrl || firstAudio.error !== null) {
        this.loadIntoSlot(nextSlot, 0);
      } else {
        if (firstAudio.currentTime !== 0) {
          this.safeResetTime(firstAudio);
        }
        this.applyPlaybackSettings(firstAudio);
      }

      this.callbacks.onAyahChange(0);
      this.emitCurrentProgress();
      void this.startActivePlayback();

      this.slots[prevSlot].pause();
      this.preloadNext();
      return;
    }

    // Repeat logic: 1 = off, 2 = 2x total plays, 3 = 3x total plays
    const shouldRepeatNow =
      this.repeatCount > 1 && this.repeatsPlayed + 1 < this.repeatCount;

    if (shouldRepeatNow) {
      this.repeatsPlayed += 1;
      this.transitioning = true;
      this.safeResetTime(active);
      this.applyPlaybackSettings(active);
      void this.startActivePlayback();
      return;
    }

    this.repeatsPlayed = 0;
    const nextIndex = this.currentIndex + 1;
    if (nextIndex < this.totalVerses) {
      this.transitioning = true;
      const prevSlot = this.activeSlot;
      const nextSlot = this.getStandbySlot();
      const nextUrl = this.urlFor(nextIndex);

      this.activeSlot = nextSlot;
      this.currentIndex = nextIndex;

      const nextAudio = this.slots[nextSlot];
      if (this.slotUrls[nextSlot] !== nextUrl || nextAudio.error !== null) {
        this.loadIntoSlot(nextSlot, nextIndex);
      } else {
        if (nextAudio.currentTime !== 0) {
          this.safeResetTime(nextAudio);
        }
        this.applyPlaybackSettings(nextAudio);
      }

      this.callbacks.onAyahChange(this.currentIndex);
      this.emitCurrentProgress();
      void this.startActivePlayback();

      // Immediately reuse the previous slot to preload verse N+2.
      const prevAudio = this.slots[prevSlot];
      prevAudio.pause();
      this.preloadNext();
      return;
    }

    // Reached the end of the surah.
    this.transitioning = false;
    this.stopProgressLoop();
    if (this.playing) {
      this.playing = false;
      this.callbacks.onPlayStateChange(false);
    }
    this.callbacks.onSurahEnded();
  }

  private async startActivePlayback(): Promise<void> {
    if (this.destroyed) return;

    const seq = ++this.operationSeq;
    const active = this.getActiveAudio();
    this.applyPlaybackSettings(active);

    try {
      await active.play();
      if (this.destroyed || seq !== this.operationSeq) {
        return;
      }
      this.transitioning = false;
      if (!this.playing) {
        this.playing = true;
        this.callbacks.onPlayStateChange(true);
      }
      this.startProgressLoop();
      if (!this.playingBismillah) {
        this.preloadNext();
      }
    } catch (err: unknown) {
      if (this.destroyed || seq !== this.operationSeq) {
        return;
      }
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }

      this.transitioning = false;
      this.stopProgressLoop();
      if (this.playing) {
        this.playing = false;
        this.callbacks.onPlayStateChange(false);
      }

      if (err instanceof DOMException && err.name === 'NotAllowedError') {
        this.callbacks.onError('Playback blocked by browser autoplay policy. Press play to start.');
      } else if (err instanceof Error && err.message) {
        this.callbacks.onError(err.message);
      } else {
        this.callbacks.onError('Unable to start audio playback.');
      }
    }
  }

  private safeResetTime(audio: HTMLAudioElement): void {
    try {
      audio.currentTime = 0;
    } catch {
      // Ignore if media is not yet seekable; it will start at 0 once loaded.
    }
  }

  private emitCurrentProgress(): void {
    const active = this.getActiveAudio();
    const duration = active.duration;
    const elapsedMs = Math.max(0, active.currentTime * 1000);

    if (Number.isFinite(duration) && duration > 0) {
      const durationMs = duration * 1000;
      this.callbacks.onProgress(Math.min(elapsedMs, durationMs), durationMs);
    } else {
      this.callbacks.onProgress(elapsedMs, 0);
    }
  }

  private startProgressLoop(): void {
    if (this.destroyed || this.rafId !== null) return;
    if (typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') {
      return;
    }

    const tick = (): void => {
      if (this.destroyed || !this.playing) {
        this.rafId = null;
        return;
      }
      const active = this.getActiveAudio();
      const willRepeat =
        this.repeatCount > 1 && this.repeatsPlayed + 1 < this.repeatCount;
      // Early seamless handoff in the last 45ms when standby is already buffered -> eliminates audible stutter!
      if (
        !this.transitioning &&
        !willRepeat &&
        Number.isFinite(active.duration) &&
        active.duration > 0.3 &&
        active.duration - active.currentTime <= 0.045
      ) {
        const standby = this.slots[this.getStandbySlot()];
        if (standby.readyState >= 3) {
          active.pause();
          this.handleActiveEnded();
          this.rafId = window.requestAnimationFrame(tick);
          return;
        }
      }
      this.emitCurrentProgress();
      this.rafId = window.requestAnimationFrame(tick);
    };

    this.rafId = window.requestAnimationFrame(tick);
  }

  private stopProgressLoop(): void {
    if (this.rafId !== null) {
      if (typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
        window.cancelAnimationFrame(this.rafId);
      }
      this.rafId = null;
    }
  }
}
