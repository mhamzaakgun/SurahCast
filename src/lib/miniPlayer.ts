import type { ThemeMode, WordItem } from '../types';
import { isLafzatullah } from './quranHighlight';

export interface MiniPlayerState {
  theme: ThemeMode;
  accentHex: string;
  surahLabel: string;
  ayahLabel: string;
  reciterName: string;
  words: WordItem[];
  activeWordPos: number | null;
  highlightLafzatullah: boolean;
  mealText: string;
  isRtlMeal: boolean;
  isPlaying: boolean;
  progressRatio: number;
  elapsedLabel: string;
  durationLabel: string;
}

export interface MiniPlayerCallbacks {
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onWordClick: (wordPos: number) => void;
  onClose: () => void;
}

interface MiniPalette {
  bg: string;
  surface: string;
  border: string;
  text: string;
  muted: string;
  lafza: string;
  playBg: string;
  playFg: string;
}

const MINI_PALETTES: Record<ThemeMode, MiniPalette> = {
  kiswah: {
    bg: '#0A0908',
    surface: '#13100C',
    border: 'rgba(218, 178, 96, 0.28)',
    text: '#F4EFE2',
    muted: '#9D8E73',
    lafza: '#D43F3A',
    playBg: '#DAB260',
    playFg: '#0A0908'
  },
  oled: {
    bg: '#000000',
    surface: '#0E0E11',
    border: 'rgba(255, 255, 255, 0.14)',
    text: '#ECE8DE',
    muted: '#8A8A92',
    lafza: '#D43F3A',
    playBg: '#ECE8DE',
    playFg: '#000000'
  },
  midnight: {
    bg: '#0F141E',
    surface: '#151C29',
    border: 'rgba(244, 240, 232, 0.14)',
    text: '#EEEAE0',
    muted: '#8F99AA',
    lafza: '#D43F3A',
    playBg: '#EEEAE0',
    playFg: '#0F141E'
  },
  emerald: {
    bg: '#091814',
    surface: '#102720',
    border: 'rgba(235, 244, 238, 0.16)',
    text: '#EEF1EC',
    muted: '#8BA89C',
    lafza: '#D43F3A',
    playBg: '#EEF1EC',
    playFg: '#091814'
  },
  espresso: {
    bg: '#15110D',
    surface: '#1F1812',
    border: 'rgba(247, 235, 215, 0.16)',
    text: '#F0EADF',
    muted: '#A69783',
    lafza: '#D43F3A',
    playBg: '#F0EADF',
    playFg: '#15110D'
  },
  burgundy: {
    bg: '#180E12',
    surface: '#23131A',
    border: 'rgba(248, 234, 238, 0.16)',
    text: '#F2EBED',
    muted: '#AA939B',
    lafza: '#E04E3E',
    playBg: '#F2EBED',
    playFg: '#180E12'
  },
  mushaf: {
    bg: '#F5F0E4',
    surface: '#FCF9F2',
    border: 'rgba(34, 28, 19, 0.16)',
    text: '#1C1914',
    muted: '#6C6457',
    lafza: '#9E1F1F',
    playBg: '#1C1914',
    playFg: '#F5F0E4'
  },
  ivory: {
    bg: '#F8F8F7',
    surface: '#FFFFFF',
    border: 'rgba(20, 22, 26, 0.14)',
    text: '#14161A',
    muted: '#69707C',
    lafza: '#9E1F1F',
    playBg: '#14161A',
    playFg: '#FFFFFF'
  }
};

type DocumentPiPWindow = Window & {
  documentPictureInPicture?: {
    requestWindow: (opts: { width: number; height: number }) => Promise<Window>;
  };
};

/**
 * Always-on-top Desktop Mini Player powered by the Document Picture-in-Picture API
 * (with automatic compact popup fallback for browsers without Document PiP).
 */
export class DesktopMiniPlayer {
  private win: Window | null = null;
  private callbacks: MiniPlayerCallbacks;
  private lastWordsSig = '';
  private lastActivePos: number | null = null;
  private wordSpans = new Map<number, HTMLSpanElement>();

  constructor(callbacks: MiniPlayerCallbacks) {
    this.callbacks = callbacks;
  }

  public isOpen(): boolean {
    return Boolean(this.win && !this.win.closed);
  }

  public async open(initialState: MiniPlayerState): Promise<boolean> {
    if (this.isOpen()) {
      this.win?.focus();
      this.render(initialState);
      return true;
    }

    let w: Window | null = null;
    const pipApi = (window as DocumentPiPWindow).documentPictureInPicture;
    if (pipApi && typeof pipApi.requestWindow === 'function') {
      try {
        w = await pipApi.requestWindow({ width: 440, height: 224 });
      } catch {
        w = null;
      }
    }

    if (!w) {
      w = window.open(
        '',
        'surahcast-mini-player',
        'width=440,height=230,menubar=no,toolbar=no,location=no,status=no,resizable=yes'
      );
    }

    if (!w) return false;

    this.win = w;
    this.lastWordsSig = '';
    this.lastActivePos = null;
    this.setupDocument(w);

    w.addEventListener('pagehide', () => {
      this.win = null;
      this.wordSpans.clear();
      this.callbacks.onClose();
    });
    w.addEventListener('beforeunload', () => {
      this.win = null;
      this.wordSpans.clear();
      this.callbacks.onClose();
    });

    this.render(initialState);
    return true;
  }

  public close(): void {
    if (this.win && !this.win.closed) {
      try {
        this.win.close();
      } catch {
        // ignore
      }
    }
    this.win = null;
    this.wordSpans.clear();
  }

  private setupDocument(w: Window): void {
    const doc = w.document;
    doc.title = 'SurahCast · Mini';

    // Copy Google Fonts & @font-face links from main document so Arabic calligraphy matches identically!
    const head = doc.head;
    head.innerHTML = '';

    const charset = doc.createElement('meta');
    charset.setAttribute('charset', 'UTF-8');
    head.appendChild(charset);

    document.querySelectorAll('link[rel="stylesheet"], style').forEach((node) => {
      if (node.tagName === 'LINK') {
        const href = (node as HTMLLinkElement).href;
        if (href && href.includes('fonts.googleapis.com')) {
          const clone = doc.createElement('link');
          clone.rel = 'stylesheet';
          clone.href = href;
          head.appendChild(clone);
        }
      }
    });

    const style = doc.createElement('style');
    style.textContent = `
      @font-face { font-family: 'UthmanTaha'; src: url('${window.location.origin}/fonts/uthman-taha.woff2') format('woff2'); font-display: swap; }
      * { box-sizing: border-box; margin: 0; padding: 0; }
      html, body {
        width: 100%; height: 100%; overflow: hidden;
        font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
        background: var(--mp-bg); color: var(--mp-text);
        user-select: none; -webkit-font-smoothing: antialiased;
      }
      .mp-wrap {
        display: flex; flex-direction: column; justify-content: space-between;
        height: 100%; padding: 12px 16px 12px; gap: 6px;
      }
      .mp-top {
        display: flex; align-items: center; justify-content: space-between; gap: 10px;
        font-size: 12px; color: var(--mp-muted); font-weight: 500;
      }
      .mp-top strong { color: var(--mp-text); font-weight: 600; }
      .mp-reciter { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 52%; text-align: right; }
      .mp-stage {
        flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center;
        gap: 6px; text-align: center; min-height: 0; overflow: hidden;
      }
      .mp-arabic {
        direction: rtl; unicode-bidi: isolate;
        font-family: 'Scheherazade New', 'UthmanTaha', 'Amiri Quran', serif;
        font-size: clamp(22px, 5.2vw, 31px); line-height: 1.78;
        color: var(--mp-text); width: 100%; word-spacing: 0.08em;
      }
      .mp-word { cursor: pointer; display: inline-block; padding: 0 2px; transition: color 160ms ease; }
      .mp-word.is-lafza { color: var(--mp-lafza); }
      .mp-word.is-active, .mp-word.is-lafza.is-active { color: var(--mp-accent); }
      .mp-meal {
        font-size: 12.5px; line-height: 1.38; color: var(--mp-muted);
        display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical;
        overflow: hidden; max-width: 100%;
      }
      .mp-bottom { display: flex; flex-direction: column; gap: 7px; }
      .mp-prog-row { display: flex; align-items: center; gap: 8px; font-size: 11px; color: var(--mp-muted); font-variant-numeric: tabular-nums; }
      .mp-rail { flex: 1; height: 3.5px; border-radius: 99px; background: var(--mp-border); overflow: hidden; }
      .mp-fill { height: 100%; width: 0%; background: var(--mp-accent); border-radius: 99px; }
      .mp-ctrls { display: flex; align-items: center; justify-content: center; gap: 14px; }
      .mp-btn {
        width: 32px; height: 32px; border-radius: 999px; border: 1px solid var(--mp-border);
        background: var(--mp-surface); color: var(--mp-text);
        display: inline-flex; align-items: center; justify-content: center; cursor: pointer;
      }
      .mp-btn:hover { border-color: var(--mp-accent); color: var(--mp-accent); }
      .mp-play {
        width: 36px; height: 36px; border: none;
        background: var(--mp-play-bg); color: var(--mp-play-fg);
      }
      .mp-play:hover { opacity: 0.92; color: var(--mp-play-fg); }
    `;
    head.appendChild(style);

    doc.body.innerHTML = `
      <div class="mp-wrap">
        <div class="mp-top">
          <span><strong id="mpSurah"></strong> · <span id="mpAyah"></span></span>
          <span class="mp-reciter" id="mpReciter"></span>
        </div>
        <div class="mp-stage">
          <div class="mp-arabic" id="mpArabic" dir="rtl" lang="ar"></div>
          <div class="mp-meal" id="mpMeal"></div>
        </div>
        <div class="mp-bottom">
          <div class="mp-prog-row">
            <span id="mpElapsed">0:00</span>
            <div class="mp-rail"><div class="mp-fill" id="mpFill"></div></div>
            <span id="mpDur">0:00</span>
          </div>
          <div class="mp-ctrls">
            <button type="button" class="mp-btn" id="mpPrev" aria-label="Previous">&#9664;</button>
            <button type="button" class="mp-btn mp-play" id="mpPlay" aria-label="Play/Pause">&#9654;</button>
            <button type="button" class="mp-btn" id="mpNext" aria-label="Next">&#9654;</button>
          </div>
        </div>
      </div>
    `;

    doc.getElementById('mpPrev')?.addEventListener('click', () => this.callbacks.onPrev());
    doc.getElementById('mpPlay')?.addEventListener('click', () => this.callbacks.onTogglePlay());
    doc.getElementById('mpNext')?.addEventListener('click', () => this.callbacks.onNext());
    doc.addEventListener('keydown', (e) => {
      if (e.code === 'Space') {
        e.preventDefault();
        this.callbacks.onTogglePlay();
      } else if (e.key === 'ArrowRight') {
        this.callbacks.onNext();
      } else if (e.key === 'ArrowLeft') {
        this.callbacks.onPrev();
      }
    });
  }

  public render(state: MiniPlayerState): void {
    if (!this.isOpen() || !this.win) return;
    const doc = this.win.document;
    const pal = MINI_PALETTES[state.theme] || MINI_PALETTES.midnight;
    const rootStyle = doc.documentElement.style;
    rootStyle.setProperty('--mp-bg', pal.bg);
    rootStyle.setProperty('--mp-surface', pal.surface);
    rootStyle.setProperty('--mp-border', pal.border);
    rootStyle.setProperty('--mp-text', pal.text);
    rootStyle.setProperty('--mp-muted', pal.muted);
    rootStyle.setProperty('--mp-lafza', pal.lafza);
    rootStyle.setProperty('--mp-accent', state.accentHex);
    rootStyle.setProperty('--mp-play-bg', pal.playBg);
    rootStyle.setProperty('--mp-play-fg', pal.playFg);

    const elSurah = doc.getElementById('mpSurah');
    const elAyah = doc.getElementById('mpAyah');
    const elRec = doc.getElementById('mpReciter');
    const elMeal = doc.getElementById('mpMeal');
    const elPlay = doc.getElementById('mpPlay');
    const elArabic = doc.getElementById('mpArabic');

    if (elSurah) elSurah.textContent = state.surahLabel;
    if (elAyah) elAyah.textContent = state.ayahLabel;
    if (elRec) elRec.textContent = state.reciterName;
    if (elMeal) {
      elMeal.textContent = state.mealText;
      elMeal.style.direction = state.isRtlMeal ? 'rtl' : 'ltr';
    }
    if (elPlay) {
      elPlay.innerHTML = state.isPlaying ? '&#10074;&#10074;' : '&#9654;';
    }

    const sig = `${state.surahLabel}|${state.ayahLabel}|${state.highlightLafzatullah}|${state.words.map((w) => w.position).join(',')}`;
    if (elArabic && sig !== this.lastWordsSig) {
      this.lastWordsSig = sig;
      this.wordSpans.clear();
      elArabic.innerHTML = '';
      state.words.forEach((w, idx) => {
        const sp = doc.createElement('span');
        const isLafza = state.highlightLafzatullah && isLafzatullah(w.text);
        sp.className = `mp-word${isLafza ? ' is-lafza' : ''}`;
        sp.textContent = w.text;
        sp.addEventListener('click', () => this.callbacks.onWordClick(w.position));
        this.wordSpans.set(w.position, sp);
        elArabic.appendChild(sp);
        if (idx < state.words.length - 1) {
          elArabic.appendChild(doc.createTextNode(' '));
        }
      });
      this.lastActivePos = null;
    }

    this.updateHighlight(state.activeWordPos);
    this.updateProgress(state.progressRatio, state.elapsedLabel, state.durationLabel);
  }

  public updateHighlight(activeWordPos: number | null): void {
    if (!this.isOpen() || activeWordPos === this.lastActivePos) return;
    if (this.lastActivePos !== null) {
      this.wordSpans.get(this.lastActivePos)?.classList.remove('is-active');
    }
    if (activeWordPos !== null) {
      this.wordSpans.get(activeWordPos)?.classList.add('is-active');
    }
    this.lastActivePos = activeWordPos;
  }

  public updateProgress(ratio: number, elapsedLabel: string, durationLabel: string): void {
    if (!this.isOpen() || !this.win) return;
    const doc = this.win.document;
    const fill = doc.getElementById('mpFill');
    const el = doc.getElementById('mpElapsed');
    const dur = doc.getElementById('mpDur');
    if (fill) fill.style.width = `${Math.min(100, Math.max(0, ratio * 100))}%`;
    if (el && el.textContent !== elapsedLabel) el.textContent = elapsedLabel;
    if (dur && dur.textContent !== durationLabel) dur.textContent = durationLabel;
  }
}
