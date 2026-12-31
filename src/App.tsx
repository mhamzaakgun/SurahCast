import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Cast,
  ChevronDown,
  Flag,
  Globe,
  List,
  Maximize2,
  Mic2,
  Minimize2,
  Moon,
  Pause,
  PictureInPicture2,
  Play,
  Repeat,
  Share2,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Sun,
  Volume1,
  Volume2,
  VolumeX,
  WifiOff
} from 'lucide-react';
import type {
  AppSettings,
  Chapter,
  EaTimingMap,
  QueueItem,
  ReciterInfo,
  ReciterTiming,
  SurahBundle,
  ThemeMode
} from './types';
import {
  buildSurahStreamUrl,
  FALLBACK_RECITERS,
  formatTime,
  getChapterDisplayName,
  getTranslationOption,
  getUiStrings,
  reciterHasSurah,
  TRANSLATIONS
} from './lib/catalog';
import {
  loadChapters,
  loadEaWordTimings,
  loadMp3qReciterTiming,
  loadReciters,
  loadReciterTiming,
  loadSurahBundle,
  loadTranslation,
  loadWordMeanings
} from './lib/dataLoader';
import {
  findActiveWordInSegments,
  findSegmentStartMs,
  findSyncPosition,
  findWordStartMs
} from './lib/syncEngine';
import { findChunkIndexForWord, getTranslationSliceForChunk, splitVerseIntoChunks, type AyahChunk } from './lib/chunker';
import { GaplessAyahPlayer } from './lib/ayahPlayer';
import {
  isBookmarked,
  loadBookmarks,
  loadFavoriteReciters,
  loadQueue,
  loadResumeState,
  readUrlRouteState,
  saveQueue,
  saveResumeState,
  syncUrlRoute,
  toggleBookmark,
  toggleFavoriteReciter,
  type BookmarkItem
} from './lib/userStore';
import {
  bindMediaSessionHandlers,
  updateMediaMetadata,
  updateMediaPlaybackState
} from './lib/mediaSession';
import { AyahStage } from './components/AyahStage';
import { AyahStrip } from './components/AyahStrip';
import { SelectorModal, type ModalMode } from './components/SelectorModal';
import { SettingsPopover } from './components/SettingsPopover';
import { ShareCardModal } from './components/ShareCardModal';
import { ReportModal } from './components/ReportModal';
import { OnboardingTour } from './components/OnboardingTour';
import { AmbientOverlay } from './components/AmbientOverlay';
import { CastPopover } from './components/CastPopover';
import { AboutModal } from './components/AboutModal';
import { ScreenWakeLockController, triggerNativeCast } from './lib/castManager';
import { DesktopMiniPlayer, type MiniPlayerState } from './lib/miniPlayer';
import {
  clearAllOfflineCache,
  getOfflineUsageMb,
  isOfflineSupported,
  loadOfflineRecords,
  makeOfflineKey,
  removeOfflineSurah,
  resolveOfflineAudioSrc,
  saveSurahForOffline,
  type OfflineSurahRecord
} from './lib/offlineCache';

const STORAGE_KEY = 'tilavet_settings_v6';
const TOUR_SEEN_KEY = 'surahcast_tour_seen_v1';

const THEME_META_COLORS: Record<ThemeMode, string> = {
  kiswah: '#0A0908',
  oled: '#000000',
  midnight: '#0F141E',
  emerald: '#091814',
  espresso: '#15110D',
  burgundy: '#180E12',
  mushaf: '#F5F0E4',
  ivory: '#F8F8F7'
};

const DEFAULT_SETTINGS: AppSettings = {
  theme: 'midnight',
  accent: 'gold',
  arabicFont: 'scheherazade',
  mealFont: 'jakarta',
  translationId: 'tr-elmalili',
  showTranslation: true,
  showTransliteration: false,
  showWordTooltip: true,
  highlightLafzatullah: true,
  showPattern: false,
  patternStyle: 'none',
  showAyahStrip: true,
  autoNextSurah: true,
  tvMode: false,
  fontScale: 1,
  mealFontScale: 1,
  playbackRate: 1,
  volume: 1,
  muted: false,
  repeatCount: 1,
  syncOffsetMs: 0
};

function getMiniAccentHex(accent: AppSettings['accent'], theme: ThemeMode): string {
  if (theme === 'mushaf' || theme === 'ivory') {
    if (accent === 'emerald') return '#0f7652';
    if (accent === 'sky') return '#0e6ba8';
    if (accent === 'amber') return '#b45309';
    return '#9a6510';
  }
  if (theme === 'kiswah' && accent === 'gold') return '#dab260';
  if (accent === 'emerald') return '#7bbf9e';
  if (accent === 'sky') return '#88bbd6';
  if (accent === 'amber') return '#d89f72';
  return '#d4b475';
}

function readInitialSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const rawObj = JSON.parse(raw);
    const parsed: AppSettings = { ...DEFAULT_SETTINGS, ...rawObj };
    if (!rawObj.patternStyle) {
      parsed.patternStyle = parsed.showPattern ? 'girih' : 'none';
    }
    if ((parsed.patternStyle as unknown) === 'andalus' || (parsed.patternStyle as unknown) === 'frame') {
      parsed.patternStyle = 'none';
      parsed.showPattern = false;
    }
    if ((parsed.repeatCount as unknown) === 0) parsed.repeatCount = 'surah';
    return parsed;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function readInitialNavigation(): { reciterId: string; chapterId: number; startVerseIdx: number } {
  const route = readUrlRouteState();
  if (route.chapterId || route.reciterId) {
    return {
      reciterId: route.reciterId || 'qdc-97',
      chapterId: route.chapterId || 36,
      startVerseIdx: route.verseNumber ? Math.max(0, route.verseNumber - 1) : 0
    };
  }
  const resume = loadResumeState();
  if (resume) {
    return {
      reciterId: resume.reciterId || 'qdc-97',
      chapterId: resume.chapterId || 36,
      startVerseIdx: Math.max(0, resume.verseIndex || 0)
    };
  }
  return { reciterId: 'qdc-97', chapterId: 36, startVerseIdx: 0 };
}

export function App() {
  const initialNav = useMemo(() => readInitialNavigation(), []);

  const [settings, setSettings] = useState<AppSettings>(readInitialSettings);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [reciters, setReciters] = useState<ReciterInfo[]>(FALLBACK_RECITERS);
  const [chapterId, setChapterId] = useState<number>(initialNav.chapterId);
  const [reciterId, setReciterId] = useState<string>(initialNav.reciterId);

  const [surah, setSurah] = useState<SurahBundle | null>(null);
  const [timing, setTiming] = useState<ReciterTiming | null>(null);
  const [translationMap, setTranslationMap] = useState<Record<number, string>>({});
  const [translitMap, setTranslitMap] = useState<Record<number, string>>({});
  const [wordMeaningsMap, setWordMeaningsMap] = useState<
    Record<number, Record<number, string>>
  >({});

  const [activeVerseIndex, setActiveVerseIndex] = useState<number>(initialNav.startVerseIdx);
  const [activeChunkIndex, setActiveChunkIndex] = useState<number>(0);
  const [isBismillahIntro, setIsBismillahIntro] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [durationMs, setDurationMs] = useState<number>(0);

  const [modalMode, setModalMode] = useState<ModalMode>(null);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [hudIdle, setHudIdle] = useState<boolean>(false);

  const [favoriteReciters, setFavoriteReciters] = useState<string[]>(() => loadFavoriteReciters());
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>(() => loadBookmarks());
  const [queue, setQueue] = useState<QueueItem[]>(() => loadQueue());
  const [queueProgress, setQueueProgress] = useState<{
    itemIndex: number;
    playNumber: number;
  } | null>(null);
  const [replayNonce, setReplayNonce] = useState<number>(0);
  const [shareOpen, setShareOpen] = useState<boolean>(false);
  const [reportOpen, setReportOpen] = useState<boolean>(false);
  const [aboutOpen, setAboutOpen] = useState<boolean>(false);
  const [ambientMode, setAmbientMode] = useState<boolean>(false);
  const [miniPlayerOpen, setMiniPlayerOpen] = useState<boolean>(false);
  const [castMenuOpen, setCastMenuOpen] = useState<boolean>(false);
  const [castStatusMsg, setCastStatusMsg] = useState<string | null>(null);
  const [wakeLockActive, setWakeLockActive] = useState<boolean>(false);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [offlineRecords, setOfflineRecords] = useState<OfflineSurahRecord[]>(() =>
    loadOfflineRecords()
  );
  const [offlineProgress, setOfflineProgress] = useState<{ done: number; total: number } | null>(
    null
  );
  const [offlineUsageMb, setOfflineUsageMb] = useState<number | null>(null);
  const wakeLockRef = useRef<ScreenWakeLockController | null>(null);
  const miniPlayerRef = useRef<DesktopMiniPlayer | null>(null);
  const miniTogglePlayRef = useRef<() => void>(() => {});
  const miniJumpVerseRef = useRef<(idx: number) => void>(() => {});
  const miniWordClickRef = useRef<(pos: number) => void>(() => {});
  const [tourOpen, setTourOpen] = useState<boolean>(() => {
    try {
      return !localStorage.getItem(TOUR_SEEN_KEY);
    } catch {
      return false;
    }
  });
  const [shareSnapshot, setShareSnapshot] = useState<{
    activeWordPos: number | null;
    progressRatio: number;
    elapsedMs: number;
    durationMs: number;
    isPlaying: boolean;
  }>({
    activeWordPos: null,
    progressRatio: 0.35,
    elapsedMs: 0,
    durationMs: 0,
    isPlaying: false
  });

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ayahPlayerRef = useRef<GaplessAyahPlayer | null>(null);
  const wordNodesRef = useRef<Map<number, HTMLSpanElement>>(new Map());
  const progressFillRef = useRef<HTMLDivElement | null>(null);
  const currentTimeLabelRef = useRef<HTMLSpanElement | null>(null);
  const lastAppliedWordRef = useRef<number | null>(null);
  const lastSpokenUpToRef = useRef<number>(0);
  const activeVerseIdxRef = useRef<number>(initialNav.startVerseIdx);
  const activeChunkIdxRef = useRef<number>(0);
  const qdcRepeatsDoneRef = useRef<number>(0);
  const currentChunksRef = useRef<AyahChunk[]>([]);
  const isBismillahRef = useRef<boolean>(false);
  const settingsRef = useRef<AppSettings>(settings);
  const timingRef = useRef<ReciterTiming | null>(null);
  const eaTimingRef = useRef<EaTimingMap | null>(null);
  const eaSurahTimelineRef = useRef<{
    startsMs: number[];
    durationsMs: number[];
    totalMs: number;
  } | null>(null);
  const durationMsRef = useRef<number>(0);
  const elapsedMsRef = useRef<number>(0);
  const chapterIdRef = useRef<number>(chapterId);
  const queueRef = useRef<QueueItem[]>(queue);
  const queueProgressRef = useRef<{ itemIndex: number; playNumber: number } | null>(queueProgress);
  const handleSurahFinishedRef = useRef<() => void>(() => {});
  const currentReciterRef = useRef<ReciterInfo>(FALLBACK_RECITERS[0]);
  const applyWordHighlightRef = useRef<
    (activeWordPos: number | null, spokenUpToPos: number, force?: boolean) => void
  >(() => {});
  const idleTimerRef = useRef<number | null>(null);
  const shouldAutoPlayRef = useRef<boolean>(false);
  const pendingStartVerseRef = useRef<number | null>(initialNav.startVerseIdx);
  const wantChapterPlayRef = useRef<boolean>(false);
  const chapterRetryCountRef = useRef<number>(0);
  const chapterRetryTimerRef = useRef<number | null>(null);
  const chapterLastTimeRef = useRef<number>(-1);
  const chapterLastProgressAtRef = useRef<number>(0);

  settingsRef.current = settings;
  timingRef.current = timing;
  chapterIdRef.current = chapterId;
  queueRef.current = queue;
  queueProgressRef.current = queueProgress;

  const currentTranslation = useMemo(
    () => getTranslationOption(settings.translationId),
    [settings.translationId]
  );
  const ui = useMemo(() => getUiStrings(currentTranslation.langCode), [currentTranslation.langCode]);
  const uiAudioErrorRef = useRef<string>(ui.audioError);
  uiAudioErrorRef.current = ui.audioError;
  const currentChapter = useMemo(
    () => chapters.find((c) => c.id === chapterId) || null,
    [chapters, chapterId]
  );
  const currentSurahLabel = useMemo(
    () => getChapterDisplayName(currentChapter, currentTranslation.langCode, chapterId),
    [currentChapter, currentTranslation.langCode, chapterId]
  );
  const currentReciter = useMemo(
    () => reciters.find((r) => r.id === reciterId) || reciters[0] || FALLBACK_RECITERS[0],
    [reciters, reciterId]
  );
  currentReciterRef.current = currentReciter;

  const activeVerse = surah?.verses[activeVerseIndex] || null;
  const maxChunkWords = settings.tvMode ? 8 : 12;
  const activeChunks = useMemo(
    () => (activeVerse ? splitVerseIntoChunks(activeVerse.words, maxChunkWords) : []),
    [activeVerse, maxChunkWords]
  );
  currentChunksRef.current = activeChunks;

  const currentVerseBookmarked = useMemo(
    () => (activeVerse ? isBookmarked(bookmarks, chapterId, activeVerse.verseNumber) : false),
    [bookmarks, chapterId, activeVerse]
  );

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const cycleTheme = useCallback(() => {
    const order: ThemeMode[] = [
      'kiswah',
      'midnight',
      'oled',
      'emerald',
      'espresso',
      'burgundy',
      'mushaf',
      'ivory'
    ];
    const idx = order.indexOf(settings.theme);
    updateSettings({ theme: order[(idx + 1) % order.length] });
  }, [settings.theme, updateSettings]);

  // Sync document title & html lang attribute to user's chosen language
  useEffect(() => {
    document.title = `SurahCast — ${ui.appTagline}`;
    document.documentElement.lang = currentTranslation.langCode;
  }, [ui.appTagline, currentTranslation.langCode]);

  // Apply theme, accent, font, pattern & TV mode attributes to documentElement
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', settings.theme);
    document.documentElement.setAttribute('data-accent', settings.accent);
    document.documentElement.setAttribute('data-font', settings.arabicFont);
    document.documentElement.setAttribute('data-meal-font', settings.mealFont || 'jakarta');
    document.documentElement.setAttribute(
      'data-pattern',
      settings.patternStyle || (settings.showPattern ? 'girih' : 'none')
    );
    document.documentElement.setAttribute('data-tv', settings.tvMode ? 'on' : 'off');
    document.documentElement.style.setProperty('--font-scale', String(settings.fontScale));
    document.documentElement.style.setProperty(
      '--meal-font-scale',
      String(settings.mealFontScale ?? 1)
    );
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', THEME_META_COLORS[settings.theme] || '#0F1520');
    }
  }, [
    settings.theme,
    settings.accent,
    settings.arabicFont,
    settings.mealFont,
    settings.showPattern,
    settings.patternStyle,
    settings.tvMode,
    settings.fontScale,
    settings.mealFontScale
  ]);

  // Sync playbackRate, volume & repeatAyah to both audio engines
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = settings.playbackRate;
    }
    ayahPlayerRef.current?.setPlaybackRate(settings.playbackRate);
  }, [settings.playbackRate]);

  useEffect(() => {
    const safeVol = Math.min(1, Math.max(0, settings.volume));
    if (audioRef.current) {
      audioRef.current.volume = safeVol;
      audioRef.current.muted = settings.muted;
    }
    ayahPlayerRef.current?.setVolume(safeVol, settings.muted);
  }, [settings.volume, settings.muted]);

  useEffect(() => {
    qdcRepeatsDoneRef.current = 0;
    const ayahRep = settings.repeatCount === 'surah' ? 1 : settings.repeatCount;
    ayahPlayerRef.current?.setRepeatCount(ayahRep);
  }, [settings.repeatCount]);

  // Load 114 chapters + 128 verified reciters once on boot
  useEffect(() => {
    loadChapters().then(setChapters).catch(console.error);
    loadReciters().then(setReciters).catch(console.error);
  }, []);

  // Helper: uses GaplessAyahPlayer for EveryAyah reciters; full-surah chapter word-sync for QDC & MP3Quran timed reciters
  const usesAyahEngine = (r: ReciterInfo) => Boolean(r.everyAyahFolder);
  const isChapterWordSync = (r: ReciterInfo) =>
    r.mode === 'word-sync' && (r.qdcId !== null || Boolean(r.surahTimingFile));

  // Initialize GaplessAyahPlayer once (for EveryAyah word-sync + ayah-sync reciters)
  useEffect(() => {
    const player = new GaplessAyahPlayer({
      onAyahChange: (verseIdx) => {
        activeVerseIdxRef.current = verseIdx;
        activeChunkIdxRef.current = 0;
        lastAppliedWordRef.current = null;
        lastSpokenUpToRef.current = 0;
        setActiveVerseIndex(verseIdx);
        setActiveChunkIndex(0);

        const tl = eaSurahTimelineRef.current;
        if (tl && tl.totalMs > 0) {
          const vStart = isBismillahRef.current ? 0 : (tl.startsMs[verseIdx] ?? 0);
          elapsedMsRef.current = vStart;
          if (progressFillRef.current) {
            progressFillRef.current.style.width = `${Math.min(100, (vStart / tl.totalMs) * 100)}%`;
          }
          if (currentTimeLabelRef.current) {
            currentTimeLabelRef.current.textContent = formatTime(vStart);
          }
        }
      },
      onBismillahChange: (isBis) => {
        isBismillahRef.current = isBis;
        setIsBismillahIntro(isBis);
      },
      onPlayStateChange: (playing) => {
        if (usesAyahEngine(currentReciterRef.current)) {
          setIsPlaying(playing);
        }
      },
      onProgress: (elapsedMs, totalMs) => {
        const rec = currentReciterRef.current;
        if (!usesAyahEngine(rec)) return;

        const tl = eaSurahTimelineRef.current;
        let displayElapsed = elapsedMs;
        let displayTotal = totalMs;

        if (tl && tl.totalMs > 0) {
          displayTotal = tl.totalMs;
          if (isBismillahRef.current) {
            displayElapsed = 0;
          } else {
            const vIdx = activeVerseIdxRef.current;
            const vStart = tl.startsMs[vIdx] ?? 0;
            const vDur = tl.durationsMs[vIdx] ?? totalMs;
            const localClamped = vDur > 0 ? Math.min(elapsedMs, vDur) : elapsedMs;
            displayElapsed = Math.min(tl.totalMs, vStart + localClamped);
          }
        }

        elapsedMsRef.current = displayElapsed;
        if (displayTotal > 0 && Math.abs(displayTotal - durationMsRef.current) > 250) {
          durationMsRef.current = displayTotal;
          setDurationMs(displayTotal);
        }
        if (progressFillRef.current && displayTotal > 0) {
          const pct = Math.min(100, Math.max(0, (displayElapsed / displayTotal) * 100));
          progressFillRef.current.style.width = `${pct}%`;
        }
        if (currentTimeLabelRef.current) {
          const sec = Math.floor(displayElapsed / 1000);
          const nextLabel = formatTime(sec * 1000);
          if (currentTimeLabelRef.current.textContent !== nextLabel) {
            currentTimeLabelRef.current.textContent = nextLabel;
          }
        }

        // Skip word highlighting during the opening Bismillah MP3 (001001.mp3)
        if (isBismillahRef.current) return;

        // Exact 60 FPS word-by-word highlighting for upgraded EveryAyah word-sync reciters!
        const eaMap = eaTimingRef.current;
        const verseNum = activeVerseIdxRef.current + 1;
        const segments = eaMap?.[String(chapterIdRef.current)]?.[String(verseNum)];
        if (rec.mode === 'word-sync' && segments && segments.length > 0) {
          const calibratedMs = elapsedMs + settingsRef.current.syncOffsetMs;
          const ws = findActiveWordInSegments(segments, calibratedMs);
          const chunks = currentChunksRef.current;
          if (chunks.length > 1 && ws.activeWordPos !== null) {
            const targetChunk = findChunkIndexForWord(chunks, ws.activeWordPos);
            if (targetChunk !== activeChunkIdxRef.current) {
              activeChunkIdxRef.current = targetChunk;
              setActiveChunkIndex(targetChunk);
              requestAnimationFrame(() =>
                applyWordHighlightRef.current(ws.activeWordPos, ws.spokenUpToPos, true)
              );
              return;
            }
          }
          applyWordHighlightRef.current(ws.activeWordPos, ws.spokenUpToPos);
          return;
        }

        // Smooth proportional chunk progression on pure ayah-sync multi-chunk ayahs
        const chunks = currentChunksRef.current;
        if (chunks.length > 1 && totalMs > 0) {
          const ratio = Math.min(0.999, Math.max(0, elapsedMs / totalMs));
          const targetChunk = Math.floor(ratio * chunks.length);
          if (targetChunk !== activeChunkIdxRef.current) {
            activeChunkIdxRef.current = targetChunk;
            setActiveChunkIndex(targetChunk);
          }
        }
      },
      onSurahEnded: () => {
        handleSurahFinishedRef.current();
      },
      onError: () => {
        setAudioError(uiAudioErrorRef.current);
      }
    });
    player.setPlaybackRate(settingsRef.current.playbackRate);
    player.setVolume(settingsRef.current.volume, settingsRef.current.muted);
    player.setRepeatCount(
      settingsRef.current.repeatCount === 'surah' ? 1 : settingsRef.current.repeatCount
    );
    ayahPlayerRef.current = player;

    return () => {
      player.destroy();
      ayahPlayerRef.current = null;
    };
  }, []);

  // Direct DOM word highlight updater (ZERO React re-renders during word changes!)
  const applyWordHighlight = useCallback(
    (activeWordPos: number | null, spokenUpToPos: number, force = false) => {
      if (
        !force &&
        lastAppliedWordRef.current === activeWordPos &&
        lastSpokenUpToRef.current === spokenUpToPos
      ) {
        return;
      }
      lastAppliedWordRef.current = activeWordPos;
      lastSpokenUpToRef.current = spokenUpToPos;

      wordNodesRef.current.forEach((node, pos) => {
        const isActive = activeWordPos !== null && pos === activeWordPos;
        const isSpoken = pos <= spokenUpToPos && !isActive;
        node.classList.toggle('is-active', isActive);
        node.classList.toggle('is-spoken', isSpoken);
      });
      miniPlayerRef.current?.updateHighlight(activeWordPos);
    },
    []
  );
  applyWordHighlightRef.current = applyWordHighlight;

  const reciterPlaybackKey = `${currentReciter.id}|${currentReciter.mode}|${currentReciter.qdcId ?? ''}|${currentReciter.everyAyahFolder ?? ''}|${currentReciter.eaTimingFile ?? ''}|${currentReciter.mp3QuranServer ?? ''}|${currentReciter.surahTimingFile ?? ''}`;

  // Load surah data + configure the appropriate 3-tier audio engine whenever chapter or reciter changes
  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setAudioError(null);
    setTiming(null);
    setDurationMs(0);
    durationMsRef.current = 0;
    elapsedMsRef.current = 0;
    if (progressFillRef.current) progressFillRef.current.style.width = '0%';
    if (currentTimeLabelRef.current) currentTimeLabelRef.current.textContent = '0:00';
    eaTimingRef.current = null;
    eaSurahTimelineRef.current = null;

    // Stop BOTH engines before switching
    wantChapterPlayRef.current = false;
    chapterRetryCountRef.current = 0;
    if (chapterRetryTimerRef.current !== null) {
      window.clearTimeout(chapterRetryTimerRef.current);
      chapterRetryTimerRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.pause();
    }
    ayahPlayerRef.current?.pause();

    const reciter = currentReciterRef.current;
    const requestedStartIdx = pendingStartVerseRef.current ?? 0;

    async function setupPlayback() {
      const surahData = await loadSurahBundle(chapterId);
      if (cancelled) return;

      const clampedStart = Math.max(0, Math.min(surahData.verses.length - 1, requestedStartIdx));
      setSurah(surahData);
      if (surahData.translations[settingsRef.current.translationId]) {
        setTranslationMap(surahData.translations[settingsRef.current.translationId]);
      }
      setActiveVerseIndex(clampedStart);
      activeVerseIdxRef.current = clampedStart;
      setActiveChunkIndex(0);
      activeChunkIdxRef.current = 0;
      setIsBismillahIntro(false);
      isBismillahRef.current = false;
      lastAppliedWordRef.current = null;
      lastSpokenUpToRef.current = 0;

      if (progressFillRef.current) progressFillRef.current.style.width = '0%';
      if (currentTimeLabelRef.current) currentTimeLabelRef.current.textContent = '0:00';

      if (surahData.translations.translit) {
        setTranslitMap(surahData.translations.translit);
      } else {
        loadTranslation(chapterId, 'translit')
          .then((map) => !cancelled && setTranslitMap(map))
          .catch(() => {});
      }

      // TIER 1: Word-by-word full-surah sync (QDC or MP3Quran MMS-300m aligned)
      if (isChapterWordSync(reciter)) {
        const reciterData =
          reciter.surahTimingFile && reciter.mp3QuranServer
            ? await loadMp3qReciterTiming(reciter, chapterId)
            : await loadReciterTiming(reciter.qdcId!, chapterId);
        if (cancelled) return;

        if (reciterData) {
          setTiming(reciterData);
          setDurationMs(reciterData.durationMs);

          if (audioRef.current) {
            const resolvedSrc = await resolveOfflineAudioSrc(reciterData.audioUrl);
            if (cancelled) return;
            audioRef.current.src = resolvedSrc;
            audioRef.current.playbackRate = settingsRef.current.playbackRate;
            audioRef.current.load();

            const targetVerse = reciterData.verses[clampedStart];
            if (clampedStart > 0 && targetVerse) {
              const onReady = () => {
                if (!audioRef.current) return;
                audioRef.current.currentTime = targetVerse.fromMs / 1000;
                if (currentTimeLabelRef.current) {
                  currentTimeLabelRef.current.textContent = formatTime(targetVerse.fromMs);
                }
                if (progressFillRef.current && reciterData.durationMs > 0) {
                  progressFillRef.current.style.width = `${Math.min(100, (targetVerse.fromMs / reciterData.durationMs) * 100)}%`;
                }
              };
              audioRef.current.addEventListener('loadedmetadata', onReady, { once: true });
            }

            if (shouldAutoPlayRef.current) {
              shouldAutoPlayRef.current = false;
              audioRef.current.play().catch(() => setIsPlaying(false));
            } else {
              setIsPlaying(false);
            }
          }
        } else if (reciter.mp3QuranServer && audioRef.current) {
          // Graceful fallback if a specific surah is missing from a partial timing map
          setDurationMs(0);
          const streamUrl = buildSurahStreamUrl(reciter, chapterId);
          const resolvedSrc = await resolveOfflineAudioSrc(streamUrl);
          if (cancelled) return;
          audioRef.current.src = resolvedSrc;
          audioRef.current.playbackRate = settingsRef.current.playbackRate;
          audioRef.current.load();
          if (shouldAutoPlayRef.current) {
            shouldAutoPlayRef.current = false;
            audioRef.current.play().catch(() => setIsPlaying(false));
          } else {
            setIsPlaying(false);
          }
        }
      }
      // TIER 1B & TIER 2: Gapless EveryAyah engine (with 60fps word timings + guaranteed full-surah timeline!)
      else if (reciter.everyAyahFolder) {
        setDurationMs(0);
        durationMsRef.current = 0;

        let surahSegs: Record<string, [number, number, number][]> | undefined;
        if (reciter.eaTimingFile) {
          try {
            const eaData = await loadEaWordTimings(reciter.eaTimingFile);
            if (!cancelled) {
              eaTimingRef.current = eaData;
              surahSegs = eaData[String(chapterId)];
            }
          } catch (err) {
            console.warn('Could not load EveryAyah word timings, using estimated surah timeline:', err);
          }
        }

        if (!cancelled) {
          // ALWAYS build a full-surah cumulative timeline so the bottom bar NEVER reverts to a 5s/10s single-ayah bar
          const nVerses = surahData.verses.length;
          const startsMs: number[] = [];
          const durationsMs: number[] = [];
          let acc = 0;
          for (let a = 1; a <= nVerses; a++) {
            const segs = surahSegs?.[String(a)];
            const segEnd = segs && segs.length > 0 ? segs[segs.length - 1][2] : 0;
            const wordCount = surahData.verses[a - 1]?.words.length || 6;
            const dur = segEnd > 0 ? Math.max(500, segEnd) : Math.max(2500, wordCount * 720);
            startsMs.push(acc);
            durationsMs.push(dur);
            acc += dur;
          }
          if (acc > 0) {
            eaSurahTimelineRef.current = { startsMs, durationsMs, totalMs: acc };
            durationMsRef.current = acc;
            setDurationMs(acc);
            const initialElapsed = startsMs[clampedStart] ?? 0;
            elapsedMsRef.current = initialElapsed;
            if (currentTimeLabelRef.current) {
              currentTimeLabelRef.current.textContent = formatTime(initialElapsed);
            }
            if (progressFillRef.current) {
              progressFillRef.current.style.width = `${Math.min(100, (initialElapsed / acc) * 100)}%`;
            }
          }
        }
        const player = ayahPlayerRef.current;
        if (player && !cancelled) {
          const hasBismillah = chapterId !== 1 && chapterId !== 9;
          player.configure(
            reciter.everyAyahFolder,
            chapterId,
            surahData.verses.length,
            clampedStart,
            hasBismillah
          );
          if (shouldAutoPlayRef.current) {
            shouldAutoPlayRef.current = false;
            player.play().catch(() => setIsPlaying(false));
          } else {
            setIsPlaying(false);
          }
        }
      }
      // TIER 3: Full-Surah MP3Quran stream
      else if (reciter.mode === 'surah-stream' && reciter.mp3QuranServer) {
        setDurationMs(0);
        const streamUrl = buildSurahStreamUrl(reciter, chapterId);
        if (audioRef.current) {
          const resolvedSrc = await resolveOfflineAudioSrc(streamUrl);
          if (cancelled) return;
          audioRef.current.src = resolvedSrc;
          audioRef.current.playbackRate = settingsRef.current.playbackRate;
          audioRef.current.load();
          if (shouldAutoPlayRef.current) {
            shouldAutoPlayRef.current = false;
            audioRef.current.play().catch(() => setIsPlaying(false));
          } else {
            setIsPlaying(false);
          }
        }
      }

      if (!cancelled) {
        pendingStartVerseRef.current = null;
        setIsLoading(false);
      }
    }

    setupPlayback().catch((err) => {
      if (cancelled) return;
      console.error(err);
      setAudioError(uiAudioErrorRef.current);
      setIsLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [chapterId, reciterPlaybackKey, replayNonce]);

  // Load selected translation edition dynamically (0ms if pre-bundled in Surah 36!)
  useEffect(() => {
    let cancelled = false;
    if (!surah || surah.chapterNumber !== chapterId) return;
    if (surah.translations[settings.translationId]) {
      setTranslationMap(surah.translations[settings.translationId]);
      return;
    }
    setTranslationMap({});
    loadTranslation(chapterId, settings.translationId)
      .then((map) => {
        if (!cancelled) setTranslationMap(map);
      })
      .catch(console.error);
    return () => {
      cancelled = true;
    };
  }, [chapterId, settings.translationId, surah]);

  // Load word-by-word meanings for the active language (native TR/EN/UR/ID/BN/FA/HI/TA + EN fallback for all other languages)
  useEffect(() => {
    let cancelled = false;
    const lang = currentTranslation.langCode;
    if (!settings.showWordTooltip || lang === 'tr' || lang === 'ar') {
      setWordMeaningsMap({});
      return;
    }
    loadWordMeanings(chapterId, lang)
      .then((map) => {
        if (!cancelled) setWordMeaningsMap(map);
      })
      .catch(() => {
        if (!cancelled) setWordMeaningsMap({});
      });
    return () => {
      cancelled = true;
    };
  }, [chapterId, currentTranslation.langCode, settings.showWordTooltip]);

  useEffect(() => {
    lastAppliedWordRef.current = null;
    lastSpokenUpToRef.current = 0;
  }, [activeVerseIndex, activeChunkIndex, chapterId, reciterId]);

  // Normalize legacy hash URLs to clean /surah/ayah path and support browser Back/Forward (popstate)
  useEffect(() => {
    const initial = readUrlRouteState();
    if (window.location.hash && window.location.hash.includes('reciter=')) {
      syncUrlRoute(
        initial.reciterId || reciterId,
        initial.chapterId || chapterId,
        initial.verseNumber || activeVerseIdxRef.current + 1,
        'replace'
      );
    }

    const onPopState = () => {
      const next = readUrlRouteState();
      const targetCh = next.chapterId || 36;
      const targetRec = next.reciterId || 'qdc-97';
      const targetVerseIdx = next.verseNumber ? Math.max(0, next.verseNumber - 1) : 0;

      shouldAutoPlayRef.current = false;
      pendingStartVerseRef.current = targetVerseIdx;

      if (targetRec !== currentReciterRef.current.id) {
        setReciterId(targetRec);
      }
      if (targetCh !== chapterIdRef.current) {
        setChapterId(targetCh);
      } else {
        activeVerseIdxRef.current = targetVerseIdx;
        setActiveVerseIndex(targetVerseIdx);
        setActiveChunkIndex(0);
        if (usesAyahEngine(currentReciterRef.current)) {
          ayahPlayerRef.current?.jumpTo(targetVerseIdx, false);
        } else if (timingRef.current && audioRef.current) {
          const vt = timingRef.current.verses[targetVerseIdx];
          if (vt) audioRef.current.currentTime = vt.fromMs / 1000;
        }
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Persist Resume State + MediaSession Metadata (keeps URL bar completely clean & static)
  useEffect(() => {
    if (!surah || !activeVerse) return;
    const timer = window.setTimeout(() => {
      saveResumeState({
        reciterId: currentReciter.id,
        chapterId,
        verseIndex: activeVerseIndex
      });
      updateMediaMetadata({
        title: `${currentSurahLabel} · ${ui.ayahNumberLabel(activeVerse.verseNumber)}`,
        artist: currentReciter.name,
        album: 'SurahCast'
      });
    }, 320);
    return () => window.clearTimeout(timer);
  }, [surah, activeVerse, activeVerseIndex, chapterId, currentSurahLabel, currentReciter]);

  useEffect(() => {
    updateMediaPlaybackState(isPlaying ? 'playing' : 'paused');
  }, [isPlaying]);

  // 60 FPS requestAnimationFrame loop for Tier 1 (word-sync) & Tier 3 (surah-stream)
  useEffect(() => {
    let rafId = 0;
    let lastTimeLabelSec = -1;

    const tick = () => {
      const rec = currentReciterRef.current;
      const mode = rec.mode;
      const audio = audioRef.current;

      if (audio && !usesAyahEngine(rec)) {
        const rawMs = audio.currentTime * 1000;
        elapsedMsRef.current = rawMs;
        const curTiming = timingRef.current;
        const totalMs =
          Number.isFinite(audio.duration) && audio.duration > 0
            ? audio.duration * 1000
            : curTiming?.durationMs || 0;

        if (progressFillRef.current && totalMs > 0) {
          const pct = Math.min(100, Math.max(0, (rawMs / totalMs) * 100));
          progressFillRef.current.style.width = `${pct}%`;
        }

        const curSec = Math.floor(rawMs / 1000);
        if (currentTimeLabelRef.current && curSec !== lastTimeLabelSec) {
          lastTimeLabelSec = curSec;
          currentTimeLabelRef.current.textContent = formatTime(rawMs);
        }

        // Exact word-by-word sync only when in Tier 1 (word-sync)
        if (mode === 'word-sync' && curTiming && curTiming.verses.length > 0) {
          const rep = settingsRef.current.repeatCount;
          if (typeof rep === 'number' && rep > 1 && !audio.paused) {
            const currentVerseTiming = curTiming.verses[activeVerseIdxRef.current];
            if (currentVerseTiming && rawMs >= currentVerseTiming.toMs - 30) {
              if (qdcRepeatsDoneRef.current + 1 < rep) {
                qdcRepeatsDoneRef.current += 1;
                audio.currentTime = currentVerseTiming.fromMs / 1000;
                rafId = requestAnimationFrame(tick);
                return;
              }
            }
          }

          const calibratedMs = rawMs + settingsRef.current.syncOffsetMs;
          const sync = findSyncPosition(curTiming.verses, calibratedMs);

          if (sync.isBismillahIntro !== isBismillahRef.current) {
            isBismillahRef.current = sync.isBismillahIntro;
            setIsBismillahIntro(sync.isBismillahIntro);
          }

          if (sync.verseIndex !== activeVerseIdxRef.current) {
            activeVerseIdxRef.current = sync.verseIndex;
            activeChunkIdxRef.current = 0;
            qdcRepeatsDoneRef.current = 0;
            setActiveVerseIndex(sync.verseIndex);
            setActiveChunkIndex(0);
            requestAnimationFrame(() =>
              applyWordHighlight(sync.activeWordPos, sync.spokenUpToPos, true)
            );
          } else {
            const chunks = currentChunksRef.current;
            if (chunks.length > 1 && sync.activeWordPos !== null) {
              const targetChunk = findChunkIndexForWord(chunks, sync.activeWordPos);
              if (targetChunk !== activeChunkIdxRef.current) {
                activeChunkIdxRef.current = targetChunk;
                setActiveChunkIndex(targetChunk);
                requestAnimationFrame(() =>
                  applyWordHighlight(sync.activeWordPos, sync.spokenUpToPos, true)
                );
                rafId = requestAnimationFrame(tick);
                return;
              }
            }
            applyWordHighlight(sync.activeWordPos, sync.spokenUpToPos);
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    if (isPlaying && !usesAyahEngine(currentReciter)) {
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [isPlaying, currentReciter, applyWordHighlight]);

  const togglePlay = useCallback(() => {
    setAudioError(null);
    if (usesAyahEngine(currentReciterRef.current)) {
      ayahPlayerRef.current?.toggle().catch(() => setAudioError(ui.audioError));
      return;
    }

    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      wantChapterPlayRef.current = true;
      chapterRetryCountRef.current = 0;
      if (chapterRetryTimerRef.current !== null) {
        window.clearTimeout(chapterRetryTimerRef.current);
        chapterRetryTimerRef.current = null;
      }
      setAudioError(null);
      audio.play().catch((err) => {
        console.error(err);
        wantChapterPlayRef.current = false;
        setAudioError(ui.audioError);
      });
    } else {
      wantChapterPlayRef.current = false;
      if (chapterRetryTimerRef.current !== null) {
        window.clearTimeout(chapterRetryTimerRef.current);
        chapterRetryTimerRef.current = null;
      }
      audio.pause();
    }
  }, [ui.audioError]);

  const jumpToVerse = useCallback(
    (index: number, autoPlay = false) => {
      const totalVerses = surah?.verses.length || 0;
      if (totalVerses === 0) return;
      const clamped = Math.max(0, Math.min(totalVerses - 1, index));
      const rec = currentReciterRef.current;

      activeVerseIdxRef.current = clamped;
      activeChunkIdxRef.current = 0;
      qdcRepeatsDoneRef.current = 0;
      setActiveVerseIndex(clamped);
      setActiveChunkIndex(0);
      isBismillahRef.current = false;
      setIsBismillahIntro(false);
      syncUrlRoute(rec.id, chapterIdRef.current, clamped + 1, 'replace');

      if (usesAyahEngine(rec)) {
        ayahPlayerRef.current?.jumpTo(clamped, autoPlay || isPlaying);
        return;
      }

      if (isChapterWordSync(rec)) {
        const curTiming = timingRef.current;
        const audio = audioRef.current;
        if (!curTiming || !audio) return;
        const target = curTiming.verses[clamped];
        if (!target) return;

        audio.currentTime = target.fromMs / 1000;
        if (currentTimeLabelRef.current) {
          currentTimeLabelRef.current.textContent = formatTime(target.fromMs);
        }
        if (progressFillRef.current && durationMs > 0) {
          progressFillRef.current.style.width = `${Math.min(100, (target.fromMs / durationMs) * 100)}%`;
        }
        if (autoPlay && audio.paused) {
          audio.play().catch(() => {});
        }
        return;
      }

      // Tier 3 (surah-stream): navigates displayed ayah cleanly without breaking stream
      if (autoPlay && audioRef.current?.paused) {
        audioRef.current.play().catch(() => {});
      }
    },
    [surah, durationMs, isPlaying]
  );

  const handleWordClick = useCallback(
    (wordPosition: number) => {
      const rec = currentReciterRef.current;
      if (usesAyahEngine(rec)) {
        const verseNum = activeVerseIdxRef.current + 1;
        const segs = eaTimingRef.current?.[String(chapterIdRef.current)]?.[String(verseNum)];
        const startMs = findSegmentStartMs(segs, wordPosition);
        if (startMs !== null) {
          ayahPlayerRef.current?.seekToMs(startMs);
          applyWordHighlight(wordPosition, wordPosition - 1, true);
        }
        ayahPlayerRef.current?.play().catch(() => {});
        return;
      }
      if (rec.mode === 'surah-stream') {
        if (audioRef.current?.paused) audioRef.current.play().catch(() => {});
        return;
      }
      const curTiming = timingRef.current;
      const audio = audioRef.current;
      if (!curTiming || !audio) return;
      const verseTiming = curTiming.verses[activeVerseIdxRef.current];
      const startMs = findWordStartMs(verseTiming, wordPosition);
      if (startMs === null) return;

      audio.currentTime = startMs / 1000;
      applyWordHighlight(wordPosition, wordPosition - 1, true);
      if (audio.paused) {
        audio.play().catch(() => {});
      }
    },
    [applyWordHighlight]
  );

  const handleSelectChunk = useCallback(
    (chunkIndex: number) => {
      const chunks = currentChunksRef.current;
      const clamped = Math.max(0, Math.min(chunks.length - 1, chunkIndex));
      const chunk = chunks[clamped];
      if (!chunk) return;
      activeChunkIdxRef.current = clamped;
      setActiveChunkIndex(clamped);

      const rec = currentReciterRef.current;
      if (usesAyahEngine(rec)) {
        const verseNum = activeVerseIdxRef.current + 1;
        const segs = eaTimingRef.current?.[String(chapterIdRef.current)]?.[String(verseNum)];
        const startMs = findSegmentStartMs(segs, chunk.startPos);
        if (startMs !== null) {
          ayahPlayerRef.current?.seekToMs(startMs);
          requestAnimationFrame(() =>
            applyWordHighlight(chunk.startPos, chunk.startPos - 1, true)
          );
        } else if (chunks.length > 1) {
          ayahPlayerRef.current?.seekWithinAyah(clamped / chunks.length);
        }
      } else if (isChapterWordSync(rec)) {
        const curTiming = timingRef.current;
        const audio = audioRef.current;
        if (curTiming && audio) {
          const verseTiming = curTiming.verses[activeVerseIdxRef.current];
          const startMs = findWordStartMs(verseTiming, chunk.startPos);
          if (startMs !== null) {
            audio.currentTime = startMs / 1000;
            requestAnimationFrame(() =>
              applyWordHighlight(chunk.startPos, chunk.startPos - 1, true)
            );
          }
        }
      }
    },
    [applyWordHighlight]
  );

  const handleProgressSeek = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      const rec = currentReciterRef.current;

      if (usesAyahEngine(rec)) {
        const tl = eaSurahTimelineRef.current;
        if (tl && tl.totalMs > 0) {
          const targetSurahMs = ratio * tl.totalMs;
          let targetIdx = 0;
          for (let i = 0; i < tl.startsMs.length; i++) {
            if (tl.startsMs[i] <= targetSurahMs) {
              targetIdx = i;
            } else {
              break;
            }
          }
          const localOffsetMs = Math.max(0, targetSurahMs - tl.startsMs[targetIdx]);
          if (progressFillRef.current) progressFillRef.current.style.width = `${ratio * 100}%`;
          if (currentTimeLabelRef.current) {
            currentTimeLabelRef.current.textContent = formatTime(targetSurahMs);
          }
          if (targetIdx === activeVerseIdxRef.current && !isBismillahRef.current) {
            ayahPlayerRef.current?.seekToMs(localOffsetMs);
          } else {
            ayahPlayerRef.current?.jumpTo(targetIdx, isPlaying, localOffsetMs);
          }
          return;
        }

        ayahPlayerRef.current?.seekWithinAyah(ratio);
        if (progressFillRef.current) progressFillRef.current.style.width = `${ratio * 100}%`;
        return;
      }

      const audio = audioRef.current;
      if (!audio) return;
      const curTiming = timingRef.current;
      const total =
        Number.isFinite(audio.duration) && audio.duration > 0
          ? audio.duration * 1000
          : curTiming?.durationMs || 0;
      if (total <= 0) return;

      const targetMs = ratio * total;
      audio.currentTime = targetMs / 1000;
      if (progressFillRef.current) progressFillRef.current.style.width = `${ratio * 100}%`;
      if (currentTimeLabelRef.current) {
        currentTimeLabelRef.current.textContent = formatTime(targetMs);
      }

      if (rec.mode === 'word-sync' && curTiming) {
        const sync = findSyncPosition(curTiming.verses, targetMs + settingsRef.current.syncOffsetMs);
        activeVerseIdxRef.current = sync.verseIndex;
        setActiveVerseIndex(sync.verseIndex);
        const targetVerse = surah?.verses[sync.verseIndex];
        const nextChunks = targetVerse
          ? splitVerseIntoChunks(targetVerse.words, settingsRef.current.tvMode ? 8 : 12)
          : [];
        const nextChunkIdx = findChunkIndexForWord(nextChunks, sync.activeWordPos);
        activeChunkIdxRef.current = nextChunkIdx;
        setActiveChunkIndex(nextChunkIdx);
        requestAnimationFrame(() =>
          applyWordHighlight(sync.activeWordPos, sync.spokenUpToPos, true)
        );
      }
    },
    [applyWordHighlight, surah]
  );

  // Reciter & Chapter selection with smart partial-reciter fallback (zero broken 404 audio!)
  const handleSelectReciter = useCallback(
    (newReciterId: string) => {
      const target = reciters.find((r) => r.id === newReciterId);
      if (!target) return;
      shouldAutoPlayRef.current = isPlaying;

      if (!reciterHasSurah(target, chapterId)) {
        const fallbackSurah =
          target.availableSurahs?.includes(36)
            ? 36
            : target.availableSurahs?.[0] || 1;
        pendingStartVerseRef.current = 0;
        setChapterId(fallbackSurah);
        syncUrlRoute(newReciterId, fallbackSurah, 1, 'push');
      } else {
        pendingStartVerseRef.current = activeVerseIdxRef.current;
        syncUrlRoute(newReciterId, chapterId, activeVerseIdxRef.current + 1, 'push');
      }
      setReciterId(newReciterId);
    },
    [reciters, chapterId, isPlaying]
  );

  const handleSelectChapter = useCallback(
    (newChapterId: number, targetVerseNumber?: number) => {
      setQueueProgress(null);
      queueProgressRef.current = null;
      shouldAutoPlayRef.current = isPlaying;
      const startVerse = targetVerseNumber ? Math.max(1, targetVerseNumber) : 1;
      pendingStartVerseRef.current = startVerse - 1;

      const targetReciterId = reciterHasSurah(currentReciter, newChapterId)
        ? currentReciter.id
        : 'qdc-97';
      if (targetReciterId !== currentReciter.id) {
        setReciterId(targetReciterId);
      }
      syncUrlRoute(targetReciterId, newChapterId, startVerse, 'push');

      if (newChapterId === chapterIdRef.current && targetReciterId === currentReciter.id) {
        jumpToVerse(startVerse - 1, isPlaying);
      } else {
        setChapterId(newChapterId);
      }
    },
    [currentReciter, isPlaying, jumpToVerse]
  );

  // Queue management helpers (e.g. 3x Ya-Sin + 5x Al-Ikhlas)
  const updateQueueState = useCallback((updater: (prev: QueueItem[]) => QueueItem[]) => {
    setQueue((prev) => {
      const next = updater(prev);
      saveQueue(next);
      return next;
    });
  }, []);

  const handleAddToQueue = useCallback(
    (targetChapterId: number) => {
      updateQueueState((prev) => {
        const existingIdx = prev.findIndex((item) => item.chapterId === targetChapterId);
        if (existingIdx !== -1) {
          return prev.map((item, i) =>
            i === existingIdx
              ? { ...item, repeatCount: Math.min(99, item.repeatCount + 1) }
              : item
          );
        }
        return [
          ...prev,
          { id: `q-${targetChapterId}-${Date.now()}`, chapterId: targetChapterId, repeatCount: 1 }
        ];
      });
    },
    [updateQueueState]
  );

  const handleUpdateQueueRepeat = useCallback(
    (itemId: string, delta: number) => {
      updateQueueState((prev) =>
        prev
          .map((item) =>
            item.id === itemId
              ? { ...item, repeatCount: Math.min(99, item.repeatCount + delta) }
              : item
          )
          .filter((item) => item.repeatCount > 0)
      );
    },
    [updateQueueState]
  );

  const handleRemoveFromQueue = useCallback(
    (itemId: string) => {
      updateQueueState((prev) => prev.filter((item) => item.id !== itemId));
      setQueueProgress(null);
      queueProgressRef.current = null;
    },
    [updateQueueState]
  );

  const handleClearQueue = useCallback(() => {
    updateQueueState(() => []);
    setQueueProgress(null);
    queueProgressRef.current = null;
  }, [updateQueueState]);

  const startQueueAt = useCallback(
    (items: QueueItem[], startIndex: number) => {
      const target = items[startIndex];
      if (!target) return;
      const nextProg = { itemIndex: startIndex, playNumber: 1 };
      setQueueProgress(nextProg);
      queueProgressRef.current = nextProg;
      shouldAutoPlayRef.current = true;
      pendingStartVerseRef.current = 0;

      if (!reciterHasSurah(currentReciterRef.current, target.chapterId)) {
        setReciterId('qdc-97');
      }
      if (target.chapterId === chapterIdRef.current) {
        setReplayNonce((n) => n + 1);
      } else {
        setChapterId(target.chapterId);
      }
    },
    []
  );

  const handleApplyQueuePreset = useCallback(
    (presetItems: Array<{ chapterId: number; repeatCount: number }>) => {
      const built: QueueItem[] = presetItems.map((p, idx) => ({
        id: `preset-${p.chapterId}-${idx}-${Date.now()}`,
        chapterId: p.chapterId,
        repeatCount: p.repeatCount
      }));
      saveQueue(built);
      setQueue(built);
      queueRef.current = built;
      startQueueAt(built, 0);
    },
    [startQueueAt]
  );

  // Unified end-of-surah handler: advances custom Queue repeats -> next Queue item -> or Auto-Next Surah!
  const handleSurahFinished = useCallback(() => {
    const q = queueRef.current;
    const prog = queueProgressRef.current;

    if (prog && q[prog.itemIndex]) {
      const curItem = q[prog.itemIndex];
      if (prog.playNumber < curItem.repeatCount) {
        const nextProg = { itemIndex: prog.itemIndex, playNumber: prog.playNumber + 1 };
        setQueueProgress(nextProg);
        queueProgressRef.current = nextProg;
        shouldAutoPlayRef.current = true;
        pendingStartVerseRef.current = 0;
        setReplayNonce((n) => n + 1);
        return;
      }

      const nextIdx = prog.itemIndex + 1;
      if (nextIdx < q.length) {
        startQueueAt(q, nextIdx);
        return;
      }

      // Finished entire custom queue
      setQueueProgress(null);
      queueProgressRef.current = null;
      setIsPlaying(false);
      applyWordHighlight(null, 999, true);
      return;
    }

    // Repeat current surah continuously when 'surah' repeat mode is active
    if (settingsRef.current.repeatCount === 'surah') {
      shouldAutoPlayRef.current = true;
      pendingStartVerseRef.current = 0;
      setReplayNonce((n) => n + 1);
      return;
    }

    // Standard mode: auto-advance to next surah if enabled
    if (settingsRef.current.autoNextSurah) {
      const curRec = currentReciterRef.current;
      const curCh = chapterIdRef.current;
      let nextCh: number | null = null;
      for (let c = curCh + 1; c <= 114; c++) {
        if (reciterHasSurah(curRec, c)) {
          nextCh = c;
          break;
        }
      }
      if (nextCh !== null) {
        shouldAutoPlayRef.current = true;
        pendingStartVerseRef.current = 0;
        setChapterId(nextCh);
        return;
      }
    }

    setIsPlaying(false);
    applyWordHighlight(null, 999, true);
  }, [startQueueAt, applyWordHighlight]);
  handleSurahFinishedRef.current = handleSurahFinished;

  const handleToggleBookmark = useCallback(() => {
    if (!activeVerse) return;
    const arabicPreview = activeVerse.words
      .slice(0, 8)
      .map((w) => w.text)
      .join(' ');
    const mealPreview = translationMap[activeVerse.verseNumber] || '';
    const updated = toggleBookmark({
      chapterId,
      verseNumber: activeVerse.verseNumber,
      surahName: currentSurahLabel,
      arabicPreview,
      mealPreview
    });
    setBookmarks(updated);
  }, [activeVerse, chapterId, currentSurahLabel, translationMap]);

  const handleOpenShareCard = useCallback(() => {
    const dur = durationMsRef.current || durationMs || 10000;
    const elapsed = elapsedMsRef.current || 0;
    const ratio = dur > 0 ? Math.min(1, Math.max(0, elapsed / dur)) : 0.35;
    setShareSnapshot({
      activeWordPos: lastAppliedWordRef.current,
      progressRatio: ratio,
      elapsedMs: elapsed,
      durationMs: dur,
      isPlaying
    });
    setSettingsOpen(false);
    setShareOpen(true);
  }, [durationMs, isPlaying]);

  // Bind MediaSession hardware / TV remote / lock screen controls
  useEffect(() => {
    return bindMediaSessionHandlers({
      onPlay: () => {
        if (!isPlaying) togglePlay();
      },
      onPause: () => {
        if (isPlaying) togglePlay();
      },
      onPrev: () => jumpToVerse(activeVerseIdxRef.current - 1, isPlaying),
      onNext: () => jumpToVerse(activeVerseIdxRef.current + 1, isPlaying)
    });
  }, [isPlaying, togglePlay, jumpToVerse]);

  const toggleFullscreen = useCallback(() => {
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    const root = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    const activeFs = doc.fullscreenElement || doc.webkitFullscreenElement;
    if (!activeFs) {
      if (typeof root.requestFullscreen === 'function') {
        root.requestFullscreen().catch(() => setAmbientMode((prev) => !prev));
      } else if (typeof root.webkitRequestFullscreen === 'function') {
        try {
          root.webkitRequestFullscreen();
        } catch {
          setAmbientMode((prev) => !prev);
        }
      } else {
        // Fallback on iOS Safari where Document Fullscreen API is unavailable
        setAmbientMode((prev) => !prev);
      }
    } else {
      if (typeof doc.exitFullscreen === 'function') {
        doc.exitFullscreen().catch(() => {});
      } else if (typeof doc.webkitExitFullscreen === 'function') {
        doc.webkitExitFullscreen();
      }
    }
  }, []);

  const cycleRepeat = useCallback(() => {
    const order: Array<1 | 2 | 3 | 'surah'> = [1, 2, 3, 'surah'];
    const idx = order.indexOf(settingsRef.current.repeatCount);
    updateSettings({ repeatCount: order[(idx + 1) % order.length] });
  }, [updateSettings]);

  const cycleSpeed = useCallback(() => {
    const speeds = [0.75, 1, 1.25, 1.5];
    const idx = speeds.indexOf(settings.playbackRate);
    updateSettings({ playbackRate: speeds[(idx + 1) % speeds.length] });
  }, [settings.playbackRate, updateSettings]);

  const wakeHud = useCallback(() => {
    setHudIdle(false);
    if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
    if (isPlaying && !modalMode && !settingsOpen) {
      idleTimerRef.current = window.setTimeout(() => setHudIdle(true), 4500);
    }
  }, [isPlaying, modalMode, settingsOpen]);

  useEffect(() => {
    if (!isPlaying || modalMode || settingsOpen) {
      setHudIdle(false);
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      return;
    }
    idleTimerRef.current = window.setTimeout(() => setHudIdle(true), 4500);
    return () => {
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
    };
  }, [isPlaying, modalMode, settingsOpen]);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  // Recover full-surah chapter <audio> seamlessly on background network drops or stalls (Chrome 5-min throttle)
  const recoverChapterAudio = useCallback(
    (savedSec: number, immediate = false): boolean => {
      if (usesAyahEngine(currentReciterRef.current) || !wantChapterPlayRef.current) return false;
      const el = audioRef.current;
      const remoteUrl =
        timingRef.current?.audioUrl ||
        (currentReciterRef.current.mp3QuranServer
          ? buildSurahStreamUrl(currentReciterRef.current, chapterIdRef.current)
          : null);
      if (!el || !remoteUrl) return false;

      const delays = [1000, 2500, 4500, 7000, 10000];
      if (chapterRetryCountRef.current >= delays.length) return false;

      const attempt = chapterRetryCountRef.current;
      chapterRetryCountRef.current += 1;
      const delayMs = immediate ? 150 : delays[attempt];

      if (chapterRetryTimerRef.current !== null) {
        window.clearTimeout(chapterRetryTimerRef.current);
      }

      chapterRetryTimerRef.current = window.setTimeout(() => {
        chapterRetryTimerRef.current = null;
        if (!wantChapterPlayRef.current || !audioRef.current) return;

        void resolveOfflineAudioSrc(remoteUrl).then((offlineOrRemote) => {
          if (!wantChapterPlayRef.current || !audioRef.current) return;
          const nextSrc = offlineOrRemote.startsWith('blob:')
            ? offlineOrRemote
            : attempt >= 1
              ? `/api/offline-audio?url=${encodeURIComponent(remoteUrl)}`
              : remoteUrl;

          setAudioError(null);
          const a = audioRef.current;
          a.src = nextSrc;
          a.playbackRate = settingsRef.current.playbackRate;
          a.load();
          a.addEventListener(
            'loadedmetadata',
            () => {
              if (!audioRef.current || !wantChapterPlayRef.current) return;
              if (savedSec > 0.2) {
                try {
                  if (Number.isFinite(audioRef.current.duration) && savedSec < audioRef.current.duration - 0.5) {
                    audioRef.current.currentTime = savedSec;
                  }
                } catch {
                  // ignore
                }
              }
              audioRef.current.play().catch(() => {});
            },
            { once: true }
          );
        });
      }, delayMs);

      return true;
    },
    []
  );

  // Hold a standard Web Lock while audio plays so Chrome Memory Saver / Tab Freezing won't suspend background playback
  useEffect(() => {
    if (!isPlaying) return;
    if (typeof navigator === 'undefined' || !('locks' in navigator) || !navigator.locks?.request) {
      return;
    }
    let releaseLock: (() => void) | null = null;
    let cancelled = false;
    void navigator.locks
      .request('surahcast-audio-keepalive', () => {
        if (cancelled) return;
        return new Promise<void>((resolve) => {
          releaseLock = resolve;
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      releaseLock?.();
    };
  }, [isPlaying]);

  // Background stall watchdog & auto-resume for chapter <audio> (QDC / MP3Quran)
  useEffect(() => {
    const id = window.setInterval(() => {
      if (usesAyahEngine(currentReciterRef.current) || !wantChapterPlayRef.current) return;
      if (chapterRetryTimerRef.current !== null) return;
      const a = audioRef.current;
      if (!a || a.ended) return;
      const cur = Number.isFinite(a.currentTime) ? a.currentTime : 0;
      const now = Date.now();
      if (Math.abs(cur - chapterLastTimeRef.current) > 0.05) {
        chapterLastTimeRef.current = cur;
        chapterLastProgressAtRef.current = now;
        return;
      }
      if (chapterLastProgressAtRef.current > 0 && now - chapterLastProgressAtRef.current >= 8000) {
        chapterLastProgressAtRef.current = now;
        recoverChapterAudio(cur);
      }
    }, 3000);
    return () => window.clearInterval(id);
  }, [recoverChapterAudio]);

  // Online / Offline network status listener + auto-resume if Wi-Fi returns during playback
  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      if (!usesAyahEngine(currentReciterRef.current) && wantChapterPlayRef.current && audioRef.current) {
        const a = audioRef.current;
        if (a.paused || a.error) {
          chapterRetryCountRef.current = 0;
          const savedSec = Number.isFinite(a.currentTime) ? a.currentTime : 0;
          recoverChapterAudio(savedSec, true);
        }
      }
    };
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [recoverChapterAudio]);

  // Screen Wake Lock while Ambient Mode or TV Mode is playing
  useEffect(() => {
    if (!wakeLockRef.current) {
      wakeLockRef.current = new ScreenWakeLockController();
    }
    const ctrl = wakeLockRef.current;
    const shouldKeepAwake = ambientMode || (settings.tvMode && isPlaying);
    if (shouldKeepAwake) {
      void ctrl.enable().then((ok) => setWakeLockActive(ok));
    } else {
      void ctrl.disable().then(() => setWakeLockActive(false));
    }
  }, [ambientMode, settings.tvMode, isPlaying]);

  useEffect(() => {
    return () => {
      wakeLockRef.current?.destroy();
    };
  }, []);

  // Refresh offline storage estimate when settings open
  useEffect(() => {
    if (!settingsOpen) return;
    void getOfflineUsageMb().then((mb) => setOfflineUsageMb(mb));
  }, [settingsOpen, offlineRecords.length]);

  const offlineSupported = useMemo(() => isOfflineSupported(), []);
  const currentOfflineKey = makeOfflineKey(currentReciter.id, chapterId);
  const isCurrentSurahOffline = useMemo(
    () => offlineRecords.some((r) => r.key === currentOfflineKey),
    [offlineRecords, currentOfflineKey]
  );

  const handleSaveSurahOffline = useCallback(async () => {
    if (offlineProgress) return;
    const versesCount = currentChapter?.versesCount || surah?.verses.length || 0;
    if (!versesCount) return;
    setOfflineProgress({ done: 0, total: 1 });
    try {
      const targetAudioUrl =
        timing?.audioUrl ||
        (currentReciter.mp3QuranServer ? buildSurahStreamUrl(currentReciter, chapterId) : null) ||
        (audioRef.current?.src && !audioRef.current.src.startsWith('blob:')
          ? audioRef.current.src
          : null);
      const res = await saveSurahForOffline({
        reciter: currentReciter,
        chapterId,
        surahName: currentSurahLabel,
        versesCount,
        translation: currentTranslation,
        audioUrl: targetAudioUrl,
        onProgress: (done, total) => setOfflineProgress({ done, total })
      });
      setOfflineRecords(loadOfflineRecords());
      const mb = await getOfflineUsageMb();
      setOfflineUsageMb(mb);

      // Immediately upgrade active chapter <audio> element to local blob: URL so turning off Wi-Fi right away works seamlessly!
      if (res.ok && targetAudioUrl && !usesAyahEngine(currentReciter) && audioRef.current) {
        const blobUrl = await resolveOfflineAudioSrc(targetAudioUrl);
        if (blobUrl.startsWith('blob:') && audioRef.current && audioRef.current.src !== blobUrl) {
          const wasPlaying = !audioRef.current.paused;
          const savedTime = Number.isFinite(audioRef.current.currentTime)
            ? audioRef.current.currentTime
            : 0;
          audioRef.current.src = blobUrl;
          audioRef.current.playbackRate = settingsRef.current.playbackRate;
          audioRef.current.load();
          audioRef.current.addEventListener(
            'loadedmetadata',
            () => {
              if (!audioRef.current) return;
              if (savedTime > 0) {
                try {
                  audioRef.current.currentTime = savedTime;
                } catch {
                  // ignore
                }
              }
              if (wasPlaying) {
                audioRef.current.play().catch(() => {});
              }
            },
            { once: true }
          );
        }
      }
    } finally {
      setOfflineProgress(null);
    }
  }, [
    offlineProgress,
    currentChapter,
    surah,
    currentReciter,
    chapterId,
    currentSurahLabel,
    currentTranslation,
    timing
  ]);

  const handleRemoveCurrentOffline = useCallback(async () => {
    const next = await removeOfflineSurah(currentOfflineKey);
    setOfflineRecords(next);
    const mb = await getOfflineUsageMb();
    setOfflineUsageMb(mb);
  }, [currentOfflineKey]);

  const handleClearOfflineCache = useCallback(async () => {
    await clearAllOfflineCache();
    setOfflineRecords([]);
    const mb = await getOfflineUsageMb();
    setOfflineUsageMb(mb);
  }, []);

  const enterAmbientMode = useCallback((withFullscreen: boolean) => {
    setAmbientMode(true);
    setSettingsOpen(false);
    setCastMenuOpen(false);
    if (withFullscreen && !document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    }
  }, []);

  const exitAmbientMode = useCallback(() => {
    setAmbientMode(false);
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  const handleTriggerCast = useCallback(async () => {
    const activeAudio = usesAyahEngine(currentReciterRef.current)
      ? ayahPlayerRef.current?.getActiveAudioElement() || audioRef.current
      : audioRef.current;
    const result = await triggerNativeCast(activeAudio);
    if (result.ok) {
      setCastStatusMsg(ui.castConnected);
    } else if (result.reason === 'blob-src') {
      setCastStatusMsg(ui.castBlobNote);
    } else if (result.reason === 'not-found') {
      setCastStatusMsg(ui.castNotFound);
    } else if (result.reason !== 'cancelled') {
      setCastStatusMsg(ui.castUnsupported);
    }
  }, [ui.castConnected, ui.castBlobNote, ui.castNotFound, ui.castUnsupported]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (modalMode) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        jumpToVerse(activeVerseIdxRef.current + 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        jumpToVerse(activeVerseIdxRef.current - 1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        updateSettings({
          fontScale: Math.min(1.6, Number((settingsRef.current.fontScale + 0.05).toFixed(2)))
        });
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        updateSettings({
          fontScale: Math.max(0.85, Number((settingsRef.current.fontScale - 0.05).toFixed(2)))
        });
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        toggleFullscreen();
      } else if (e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        setAmbientMode((prev) => !prev);
      } else if (e.key === 'Escape' && ambientMode) {
        e.preventDefault();
        exitAmbientMode();
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        cycleRepeat();
      } else if (e.key === 't' || e.key === 'T') {
        e.preventDefault();
        updateSettings({ showTransliteration: !settingsRef.current.showTransliteration });
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setModalMode('surah');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalMode, togglePlay, jumpToVerse, toggleFullscreen, updateSettings, cycleRepeat, ambientMode, exitAmbientMode]);

  const activeMeal = activeVerse ? translationMap[activeVerse.verseNumber] || '' : '';
  const activeTranslit = activeVerse ? translitMap[activeVerse.verseNumber] || '' : '';

  miniTogglePlayRef.current = togglePlay;
  miniJumpVerseRef.current = (idx: number) => jumpToVerse(idx, isPlaying);
  miniWordClickRef.current = handleWordClick;

  const buildMiniPlayerState = useCallback((): MiniPlayerState => {
    const safeChunkIdx = Math.min(activeChunkIndex, Math.max(0, activeChunks.length - 1));
    const chunkWords = activeChunks[safeChunkIdx]?.words || activeVerse?.words || [];
    const chunkMeal = settings.showTranslation
      ? activeChunks.length > 1
        ? getTranslationSliceForChunk(activeMeal, activeChunks, safeChunkIdx)
        : activeMeal
      : '';
    const totalDur = durationMsRef.current || durationMs || 0;
    const elapsed = elapsedMsRef.current || 0;
    return {
      theme: settings.theme,
      accentHex: getMiniAccentHex(settings.accent, settings.theme),
      surahLabel: currentChapter ? `${currentChapter.id}. ${currentSurahLabel}` : currentSurahLabel,
      ayahLabel: ui.ayahNumberLabel(activeVerse?.verseNumber || 1),
      reciterName: currentReciter.name,
      words: chunkWords,
      activeWordPos: lastAppliedWordRef.current,
      highlightLafzatullah: settings.highlightLafzatullah !== false,
      mealText: chunkMeal,
      isRtlMeal: Boolean(currentTranslation.rtl),
      isPlaying,
      progressRatio: totalDur > 0 ? Math.min(1, Math.max(0, elapsed / totalDur)) : 0,
      elapsedLabel: formatTime(elapsed),
      durationLabel: formatTime(totalDur)
    };
  }, [
    activeChunkIndex,
    activeChunks,
    activeVerse,
    settings.showTranslation,
    settings.theme,
    settings.accent,
    settings.highlightLafzatullah,
    activeMeal,
    durationMs,
    currentChapter,
    currentSurahLabel,
    ui,
    currentReciter.name,
    currentTranslation.rtl,
    isPlaying
  ]);

  const handleToggleMiniPlayer = useCallback(async () => {
    if (!miniPlayerRef.current) {
      miniPlayerRef.current = new DesktopMiniPlayer({
        onTogglePlay: () => miniTogglePlayRef.current(),
        onPrev: () => miniJumpVerseRef.current(activeVerseIdxRef.current - 1),
        onNext: () => miniJumpVerseRef.current(activeVerseIdxRef.current + 1),
        onWordClick: (pos) => miniWordClickRef.current(pos),
        onClose: () => setMiniPlayerOpen(false)
      });
    }
    if (miniPlayerRef.current.isOpen()) {
      miniPlayerRef.current.close();
      setMiniPlayerOpen(false);
      return;
    }
    const opened = await miniPlayerRef.current.open(buildMiniPlayerState());
    setMiniPlayerOpen(opened);
  }, [buildMiniPlayerState]);

  useEffect(() => {
    if (!miniPlayerOpen) return;
    miniPlayerRef.current?.render(buildMiniPlayerState());
  }, [miniPlayerOpen, buildMiniPlayerState]);

  useEffect(() => {
    if (!miniPlayerOpen) return;
    const id = window.setInterval(() => {
      const mp = miniPlayerRef.current;
      if (!mp || !mp.isOpen()) {
        setMiniPlayerOpen(false);
        return;
      }
      const totalDur = durationMsRef.current || 0;
      const elapsed = elapsedMsRef.current || 0;
      mp.updateProgress(
        totalDur > 0 ? Math.min(1, Math.max(0, elapsed / totalDur)) : 0,
        formatTime(elapsed),
        formatTime(totalDur)
      );
    }, 450);
    return () => window.clearInterval(id);
  }, [miniPlayerOpen]);

  useEffect(() => {
    return () => {
      miniPlayerRef.current?.close();
    };
  }, []);

  const repeatLabel =
    settings.repeatCount === 'surah'
      ? ui.repeatBadgeSurah
      : settings.repeatCount > 1
        ? `${settings.repeatCount}x`
        : '';

  return (
    <div
      className={`app-shell ${hudIdle ? 'hud-idle' : ''} ${ambientMode ? 'ambient-mode' : ''}`}
      onMouseMove={wakeHud}
      onTouchStart={wakeHud}
      onDoubleClick={() => {
        if (ambientMode) exitAmbientMode();
      }}
      onClick={() => {
        if (settingsOpen) setSettingsOpen(false);
        if (castMenuOpen) setCastMenuOpen(false);
      }}
    >
      <audio
        ref={audioRef}
        preload="auto"
        onPlay={() => {
          if (!usesAyahEngine(currentReciterRef.current)) {
            wantChapterPlayRef.current = true;
            chapterRetryCountRef.current = 0;
            chapterLastTimeRef.current = audioRef.current?.currentTime || 0;
            chapterLastProgressAtRef.current = Date.now();
            setIsPlaying(true);
          }
        }}
        onPause={() => {
          if (!usesAyahEngine(currentReciterRef.current)) {
            if (chapterRetryTimerRef.current !== null) return;
            setIsPlaying(false);
          }
        }}
        onEnded={() => {
          if (!usesAyahEngine(currentReciterRef.current)) {
            wantChapterPlayRef.current = false;
            handleSurahFinishedRef.current();
          }
        }}
        onStalled={() => {
          if (!usesAyahEngine(currentReciterRef.current) && wantChapterPlayRef.current) {
            chapterLastProgressAtRef.current = Math.min(
              chapterLastProgressAtRef.current || Date.now(),
              Date.now() - 4000
            );
          }
        }}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setDurationMs(d * 1000);
        }}
        onError={() => {
          if (usesAyahEngine(currentReciterRef.current)) return;
          const el = audioRef.current;
          const savedSec = el && Number.isFinite(el.currentTime) ? el.currentTime : 0;
          if (wantChapterPlayRef.current && recoverChapterAudio(savedSec)) {
            return;
          }
          const remoteUrl =
            timingRef.current?.audioUrl ||
            (currentReciterRef.current.mp3QuranServer
              ? buildSurahStreamUrl(currentReciterRef.current, chapterIdRef.current)
              : null);
          if (el && remoteUrl && !el.src.startsWith('blob:')) {
            void resolveOfflineAudioSrc(remoteUrl).then((resolved) => {
              if (resolved.startsWith('blob:') && audioRef.current) {
                setAudioError(null);
                audioRef.current.src = resolved;
                audioRef.current.playbackRate = settingsRef.current.playbackRate;
                audioRef.current.load();
                audioRef.current.addEventListener(
                  'loadedmetadata',
                  () => {
                    if (!audioRef.current) return;
                    if (savedSec > 0) {
                      try {
                        audioRef.current.currentTime = savedSec;
                      } catch {
                        // ignore
                      }
                    }
                    audioRef.current.play().catch(() => setIsPlaying(false));
                  },
                  { once: true }
                );
                return;
              }
              setIsPlaying(false);
              setAudioError(ui.audioError);
            });
            return;
          }
          setIsPlaying(false);
          setAudioError(ui.audioError);
        }}
      />

      {/* Top Bar */}
      <header className="top-bar">
        <div className="top-group">
          <button
            className="pill-btn"
            data-tour="reciter"
            onClick={() => setModalMode('reciter')}
          >
            <Mic2 size={15} />
            <span>{currentReciter.name}</span>
            <ChevronDown size={14} className="pill-sub" />
          </button>

          <button
            className="pill-btn"
            data-tour="surah"
            onClick={() => setModalMode('surah')}
          >
            <BookOpen size={15} />
            <span>
              {currentChapter ? `${currentChapter.id}. ${currentSurahLabel}` : '36. Yâsîn'}
              {queueProgress && queue[queueProgress.itemIndex]
                ? ` · ${queueProgress.playNumber}/${queue[queueProgress.itemIndex].repeatCount}`
                : ''}
            </span>
            <ChevronDown size={14} className="pill-sub" />
          </button>
        </div>

        <div className="top-group">
          {!isOnline && (
            <span className="offline-pill" role="status">
              <WifiOff size={13} />
              <span>{ui.offlineIndicator}</span>
            </span>
          )}
          <button
            className="pill-btn pill-lang"
            data-tour="language"
            onClick={() => setModalMode('language')}
          >
            <Globe size={15} />
            <span>
              {currentTranslation.languageName} · {currentTranslation.sourceShort}
            </span>
            <ChevronDown size={14} className="pill-sub" />
          </button>

          <button
            className="pill-btn icon-only"
            aria-label={ui.themeLabel}
            title={ui.themeLabel}
            onClick={cycleTheme}
          >
            {settings.theme === 'mushaf' || settings.theme === 'ivory' ? (
              <Moon size={16} />
            ) : (
              <Sun size={16} />
            )}
          </button>

          <button
            className={`pill-btn icon-only ${settingsOpen ? 'active-state' : ''}`}
            data-tour="settings"
            aria-label={ui.settings}
            onClick={(e) => {
              e.stopPropagation();
              setSettingsOpen((o) => !o);
            }}
          >
            <SlidersHorizontal size={16} />
          </button>
        </div>
      </header>

      {/* Main Single-Ayah Sanctuary */}
      {audioError ? (
        <main className="stage">
          <div className="error-card">
            <p style={{ margin: 0, textAlign: 'center', color: 'var(--text-secondary)' }}>
              {audioError}
            </p>
            <button
              className="pill-btn active-state"
              onClick={() => {
                setAudioError(null);
                if (usesAyahEngine(currentReciter)) {
                  ayahPlayerRef.current?.play().catch(() => setAudioError(ui.audioError));
                } else {
                  audioRef.current?.load();
                  audioRef.current?.play().catch(() => setAudioError(ui.audioError));
                }
              }}
            >
              {ui.retry}
            </button>
            {!isOnline && (
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'center',
                  gap: 8,
                  marginTop: 8
                }}
              >
                {offlineRecords.map((rec) => (
                  <button
                    key={rec.key}
                    className="pill-btn"
                    onClick={() => {
                      setAudioError(null);
                      shouldAutoPlayRef.current = false;
                      pendingStartVerseRef.current = 0;
                      setReciterId(rec.reciterId);
                      setChapterId(rec.chapterId);
                    }}
                  >
                    {rec.chapterId}. {rec.surahName} · {rec.reciterName}
                  </button>
                ))}
                {chapterId !== 36 && (
                  <button
                    className="pill-btn"
                    onClick={() => {
                      setAudioError(null);
                      shouldAutoPlayRef.current = false;
                      pendingStartVerseRef.current = 0;
                      setReciterId('qdc-97');
                      setChapterId(36);
                    }}
                  >
                    36. Yâsîn
                  </button>
                )}
              </div>
            )}
          </div>
        </main>
      ) : (
        <AyahStage
          chapter={currentChapter}
          verse={isLoading ? null : activeVerse}
          chunks={activeChunks}
          activeChunkIndex={activeChunkIndex}
          onSelectChunk={handleSelectChunk}
          translationText={activeMeal}
          translationOption={currentTranslation}
          transliterationText={activeTranslit}
          wordMeanings={activeVerse ? wordMeaningsMap[activeVerse.verseNumber] : undefined}
          isPlaying={isPlaying && currentReciter.mode === 'word-sync'}
          isBismillahIntro={isBismillahIntro}
          showTranslation={settings.showTranslation}
          showTransliteration={settings.showTransliteration}
          showWordTooltip={settings.showWordTooltip}
          highlightLafzatullah={settings.highlightLafzatullah !== false}
          ui={ui}
          wordNodesRef={wordNodesRef}
          onWordClick={handleWordClick}
        />
      )}

      {/* Ambient / Cinema Mode Overlay */}
      <AmbientOverlay
        active={ambientMode}
        ui={ui}
        langCode={currentTranslation.langCode}
        surahLabel={currentChapter ? `${currentChapter.id}. ${currentSurahLabel}` : currentSurahLabel}
        ayahLabel={ui.ayahNumberLabel(activeVerse?.verseNumber || 1)}
        reciterName={currentReciter.name}
        isPlaying={isPlaying}
        isFullscreen={isFullscreen}
        wakeLockActive={wakeLockActive}
        onTogglePlay={togglePlay}
        onPrev={() => jumpToVerse(activeVerseIndex - 1)}
        onNext={() => jumpToVerse(activeVerseIndex + 1)}
        onToggleFullscreen={toggleFullscreen}
        onExit={exitAmbientMode}
      />

      {/* Bottom Dock */}
      <footer className="player-dock" data-tour="dock">
        {settings.showAyahStrip && !(settings.tvMode && isPlaying) && (
          <AyahStrip
            verses={isLoading ? [] : surah?.verses || []}
            activeIndex={activeVerseIndex}
            translations={translationMap}
            ui={ui}
            onJump={(idx) => jumpToVerse(idx, true)}
          />
        )}

        <div className="progress-wrap">
          <span className="time-label" ref={currentTimeLabelRef}>
            0:00
          </span>
          <div
            className="progress-track"
            role="slider"
            aria-label={ui.playbackProgressAria}
            onClick={handleProgressSeek}
          >
            <div className="progress-rail">
              <div className="progress-fill" ref={progressFillRef} />
            </div>
          </div>
          <span className="time-label right">{formatTime(durationMs)}</span>
        </div>

        <div className="controls-row">
          <div className="controls-left">
            <button
              className="ctrl-btn"
              onClick={() => setModalMode('verses')}
              title={ui.versesList}
            >
              <List size={17} />
              <span className="pill-hide-mobile">{ui.versesList}</span>
            </button>
            <button
              className={`ctrl-btn ${settings.repeatCount !== 1 ? 'is-on' : ''}`}
              onClick={cycleRepeat}
              title={
                settings.repeatCount === 1
                  ? ui.repeatTooltipOff
                  : settings.repeatCount === 'surah'
                    ? ui.repeatTooltipSurah
                    : ui.repeatTooltipAyah(settings.repeatCount)
              }
              aria-pressed={settings.repeatCount !== 1}
            >
              <Repeat size={16} />
              {repeatLabel && <span className="repeat-badge">{repeatLabel}</span>}
            </button>
            <button
              className={`ctrl-btn ${currentVerseBookmarked ? 'is-on' : ''}`}
              onClick={handleToggleBookmark}
              title={ui.bookmarkAyah}
              aria-pressed={currentVerseBookmarked}
            >
              <Bookmark size={16} fill={currentVerseBookmarked ? 'currentColor' : 'none'} />
            </button>
            <button
              className="ctrl-btn"
              onClick={handleOpenShareCard}
              title={ui.shareCardTooltip}
              aria-label={ui.shareCardTooltip}
            >
              <Share2 size={16} />
            </button>
            <button
              className="ctrl-btn"
              onClick={() => setReportOpen(true)}
              title={ui.reportTooltip}
              aria-label={ui.reportTooltip}
            >
              <Flag size={15} />
            </button>
          </div>

          <div className="controls-center">
            <button
              className="ctrl-btn"
              onClick={() => jumpToVerse(activeVerseIndex - 1)}
              aria-label={ui.prevAyahLabel}
            >
              <SkipBack size={20} />
            </button>

            <button
              className="play-btn"
              onClick={togglePlay}
              disabled={isLoading}
              aria-label={isPlaying ? ui.pauseLabel : ui.playLabel}
            >
              {isPlaying ? <Pause size={19} /> : <Play size={19} style={{ marginLeft: 2 }} />}
            </button>

            <button
              className="ctrl-btn"
              onClick={() => jumpToVerse(activeVerseIndex + 1)}
              aria-label={ui.nextAyahLabel}
            >
              <SkipForward size={20} />
            </button>
          </div>

          <div className="controls-right">
            <div className="volume-control mobile-hide-ctrl">
              <button
                className="ctrl-btn"
                onClick={() => updateSettings({ muted: !settings.muted })}
                title={ui.volume}
                aria-label={ui.volume}
              >
                {settings.muted || settings.volume === 0 ? (
                  <VolumeX size={17} />
                ) : settings.volume < 0.5 ? (
                  <Volume1 size={17} />
                ) : (
                  <Volume2 size={17} />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.muted ? 0 : settings.volume}
                className="volume-slider"
                aria-label={ui.volume}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  updateSettings({ volume: v, muted: v === 0 });
                }}
              />
            </div>
            <button className="ctrl-btn" onClick={cycleSpeed} title={ui.speed}>
              {settings.playbackRate}x
            </button>
            <button
              className={`ctrl-btn mobile-hide-ctrl ${miniPlayerOpen ? 'is-on' : ''}`}
              onClick={() => {
                void handleToggleMiniPlayer();
              }}
              title={ui.miniPlayer}
              aria-label={ui.miniPlayer}
              aria-pressed={miniPlayerOpen}
            >
              <PictureInPicture2 size={16} />
            </button>
            <button
              className={`ctrl-btn ${ambientMode || castMenuOpen ? 'is-on' : ''}`}
              onClick={(e) => {
                e.stopPropagation();
                setCastStatusMsg(null);
                setCastMenuOpen((o) => !o);
              }}
              title={ui.castButtonTitle}
              aria-label={ui.castButtonTitle}
            >
              <Cast size={16} />
            </button>
            <button
              className="ctrl-btn"
              onClick={toggleFullscreen}
              title={ui.fullscreen}
              aria-label={ui.fullscreen}
            >
              {isFullscreen ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
            </button>
          </div>
        </div>
      </footer>

      <CastPopover
        open={castMenuOpen}
        ui={ui}
        ambientMode={ambientMode}
        castStatusMsg={castStatusMsg}
        onEnterAmbient={enterAmbientMode}
        onTriggerCast={handleTriggerCast}
        onClose={() => setCastMenuOpen(false)}
      />

      <SettingsPopover
        open={settingsOpen}
        settings={settings}
        ui={ui}
        onChange={updateSettings}
        onClose={() => setSettingsOpen(false)}
        onReplayTour={() => {
          setSettingsOpen(false);
          setTourOpen(true);
        }}
        onOpenAbout={() => {
          setSettingsOpen(false);
          setAboutOpen(true);
        }}
        offlineSupported={offlineSupported}
        isCurrentSurahOffline={isCurrentSurahOffline}
        offlineProgress={offlineProgress}
        offlineSavedCount={offlineRecords.length}
        offlineUsageMb={offlineUsageMb}
        onSaveSurahOffline={handleSaveSurahOffline}
        onRemoveCurrentOffline={handleRemoveCurrentOffline}
        onClearOfflineCache={handleClearOfflineCache}
      />

      <AboutModal
        open={aboutOpen}
        ui={ui}
        onClose={() => setAboutOpen(false)}
        onOpenReport={() => setReportOpen(true)}
      />

      <OnboardingTour
        open={tourOpen}
        ui={ui}
        onFinish={() => {
          setTourOpen(false);
          try {
            localStorage.setItem(TOUR_SEEN_KEY, '1');
          } catch {
            // Ignore storage errors
          }
        }}
      />

      <ShareCardModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        ui={ui}
        defaultTheme={settings.theme}
        accent={settings.accent}
        arabicFont={settings.arabicFont}
        mealFont={settings.mealFont}
        mealFontScale={settings.mealFontScale ?? 1}
        reciterId={currentReciter.id}
        reciterName={currentReciter.name}
        surahName={currentSurahLabel}
        chapterId={chapterId}
        verseNumber={activeVerse?.verseNumber || 1}
        words={activeChunks[Math.min(activeChunkIndex, Math.max(0, activeChunks.length - 1))]?.words || activeVerse?.words || []}
        activeWordPos={shareSnapshot.activeWordPos}
        highlightLafzatullah={settings.highlightLafzatullah !== false}
        showMedallion={
          activeChunks.length <= 1 ||
          activeChunkIndex >= activeChunks.length - 1
        }
        mealText={
          activeChunks.length > 1
            ? getTranslationSliceForChunk(
                activeMeal,
                activeChunks,
                Math.min(activeChunkIndex, activeChunks.length - 1)
              )
            : activeMeal
        }
        mealSource={currentTranslation.sourceFull}
        isRtlMeal={Boolean(currentTranslation.rtl)}
        progressRatio={shareSnapshot.progressRatio}
        elapsedMs={shareSnapshot.elapsedMs}
        durationMs={shareSnapshot.durationMs}
        isPlaying={shareSnapshot.isPlaying}
      />

      <ReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        ui={ui}
        chapterId={chapterId}
        surahName={currentSurahLabel}
        verseNumber={activeVerse?.verseNumber || 1}
        reciterId={currentReciter.id}
        reciterName={currentReciter.name}
        translationId={settings.translationId}
        translationLabel={`${currentTranslation.languageName} · ${currentTranslation.sourceShort}`}
        arabicFont={settings.arabicFont}
        elapsedMs={elapsedMsRef.current}
      />

      <SelectorModal
        mode={modalMode}
        ui={ui}
        langCode={currentTranslation.langCode}
        reciters={reciters}
        selectedReciter={currentReciter}
        favoriteReciterIds={favoriteReciters}
        onToggleFavoriteReciter={(id) => setFavoriteReciters(toggleFavoriteReciter(id))}
        chapters={chapters}
        selectedChapterId={chapterId}
        translationOptions={TRANSLATIONS}
        selectedTranslationId={settings.translationId}
        verses={surah?.verses || []}
        translations={translationMap}
        activeVerseNumber={activeVerse?.verseNumber || 1}
        bookmarks={bookmarks}
        queue={queue}
        activeQueueIndex={queueProgress?.itemIndex ?? null}
        activeQueuePlayNumber={queueProgress?.playNumber ?? 1}
        onAddToQueue={handleAddToQueue}
        onUpdateQueueRepeat={handleUpdateQueueRepeat}
        onRemoveFromQueue={handleRemoveFromQueue}
        onClearQueue={handleClearQueue}
        onApplyQueuePreset={handleApplyQueuePreset}
        onStartQueue={(idx = 0) => startQueueAt(queue, idx)}
        onSelectReciter={handleSelectReciter}
        onSelectChapter={handleSelectChapter}
        onSelectTranslation={(id) => updateSettings({ translationId: id })}
        onSelectVerse={(idx) => jumpToVerse(idx, true)}
        onOpenBookmark={(bm) => handleSelectChapter(bm.chapterId, bm.verseNumber)}
        onRemoveBookmark={(bm) =>
          setBookmarks(
            toggleBookmark({
              chapterId: bm.chapterId,
              verseNumber: bm.verseNumber,
              surahName: bm.surahName,
              arabicPreview: bm.arabicPreview,
              mealPreview: bm.mealPreview
            })
          )
        }
        onClose={() => setModalMode(null)}
      />
    </div>
  );
}

export default App;
