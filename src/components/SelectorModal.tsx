import { useEffect, useMemo, useRef, useState } from 'react';
import { Bookmark, Heart, ListMusic, Minus, Play, Plus, Sparkles, Trash2, X } from 'lucide-react';
import type {
  Chapter,
  QueueItem,
  ReciterInfo,
  ReciterMode,
  TranslationOption,
  VerseItem
} from '../types';
import {
  getChapterDisplayName,
  getShortcutLabel,
  POPULAR_SHORTCUTS,
  reciterHasSurah,
  type UiStrings
} from '../lib/catalog';
import {
  parseSurahAyahQuery,
  RECITER_ALIASES,
  scoreFuzzyMatch,
  SURAH_ALIASES
} from '../lib/smartSearch';
import type { BookmarkItem } from '../lib/userStore';

export type ModalMode = 'reciter' | 'surah' | 'language' | 'verses' | null;
type ReciterFilter = 'all' | ReciterMode | 'favorites';

const QUICK_LANG_FILTERS: Array<{ code: string; label: string }> = [
  { code: 'en', label: 'English' },
  { code: 'tr', label: 'Türkçe' },
  { code: 'ar', label: 'العربية' },
  { code: 'de', label: 'Deutsch' },
  { code: 'fr', label: 'Français' },
  { code: 'id', label: 'Indonesia' },
  { code: 'ur', label: 'اردو' },
  { code: 'ru', label: 'Русский' },
  { code: 'es', label: 'Español' },
  { code: 'fa', label: 'فارسی' },
  { code: 'bn', label: 'বাংলা' }
];

const QUEUE_PRESETS: Array<{
  labelTr: string;
  labelEn: string;
  items: Array<{ chapterId: number; repeatCount: number }>;
}> = [
  {
    labelTr: '3× Yâsîn + 5× İhlâs',
    labelEn: '3× Ya-Sin + 5× Al-Ikhlas',
    items: [
      { chapterId: 36, repeatCount: 3 },
      { chapterId: 112, repeatCount: 5 }
    ]
  },
  {
    labelTr: '3× İhlâs + Felak + Nâs',
    labelEn: '3× Al-Ikhlas + Al-Falaq + An-Nas',
    items: [
      { chapterId: 112, repeatCount: 3 },
      { chapterId: 113, repeatCount: 1 },
      { chapterId: 114, repeatCount: 1 }
    ]
  },
  {
    labelTr: 'Yâsîn + Mülk + Nebe',
    labelEn: 'Ya-Sin + Al-Mulk + An-Naba',
    items: [
      { chapterId: 36, repeatCount: 1 },
      { chapterId: 67, repeatCount: 1 },
      { chapterId: 78, repeatCount: 1 }
    ]
  },
  {
    labelTr: 'Fâtiha + Mülk + 3× İhlâs',
    labelEn: 'Al-Fatihah + Al-Mulk + 3× Al-Ikhlas',
    items: [
      { chapterId: 1, repeatCount: 1 },
      { chapterId: 67, repeatCount: 1 },
      { chapterId: 112, repeatCount: 3 }
    ]
  }
];

interface SelectorModalProps {
  mode: ModalMode;
  ui: UiStrings;
  langCode: string;
  reciters: ReciterInfo[];
  selectedReciter: ReciterInfo;
  favoriteReciterIds: string[];
  onToggleFavoriteReciter: (id: string) => void;
  chapters: Chapter[];
  selectedChapterId: number;
  translationOptions: TranslationOption[];
  selectedTranslationId: string;
  verses: VerseItem[];
  translations: Record<number, string>;
  activeVerseNumber: number;
  bookmarks: BookmarkItem[];
  queue: QueueItem[];
  activeQueueIndex: number | null;
  activeQueuePlayNumber: number;
  onAddToQueue: (chapterId: number) => void;
  onUpdateQueueRepeat: (itemId: string, delta: number) => void;
  onRemoveFromQueue: (itemId: string) => void;
  onClearQueue: () => void;
  onApplyQueuePreset: (items: Array<{ chapterId: number; repeatCount: number }>) => void;
  onStartQueue: (startIndex?: number) => void;
  onSelectReciter: (id: string) => void;
  onSelectChapter: (id: number, targetVerseNumber?: number) => void;
  onSelectTranslation: (id: string) => void;
  onSelectVerse: (verseIndex: number) => void;
  onOpenBookmark: (bm: BookmarkItem) => void;
  onRemoveBookmark: (bm: BookmarkItem) => void;
  onClose: () => void;
}

export function SelectorModal({
  mode,
  ui,
  langCode,
  reciters,
  selectedReciter,
  favoriteReciterIds,
  onToggleFavoriteReciter,
  chapters,
  selectedChapterId,
  translationOptions,
  selectedTranslationId,
  verses,
  translations,
  activeVerseNumber,
  bookmarks,
  queue,
  activeQueueIndex,
  activeQueuePlayNumber,
  onAddToQueue,
  onUpdateQueueRepeat,
  onRemoveFromQueue,
  onClearQueue,
  onApplyQueuePreset,
  onStartQueue,
  onSelectReciter,
  onSelectChapter,
  onSelectTranslation,
  onSelectVerse,
  onOpenBookmark,
  onRemoveBookmark,
  onClose
}: SelectorModalProps) {
  const [query, setQuery] = useState('');
  const [reciterFilter, setReciterFilter] = useState<ReciterFilter>('all');
  const [langFilter, setLangFilter] = useState<string>('all');
  const [surahTab, setSurahTab] = useState<'list' | 'queue'>('list');
  const [versesTab, setVersesTab] = useState<'surah' | 'bookmarks'>('surah');
  const inputRef = useRef<HTMLInputElement>(null);
  const activeVerseRowRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    setQuery('');
    setLangFilter('all');
    if (mode === 'verses') setVersesTab('surah');
    if (mode === 'surah') setSurahTab('list');
    if (mode) {
      // Only auto-focus search on desktop mouse/keyboard devices — never pop up the phone keyboard automatically!
      const isDesktopPointer =
        typeof window !== 'undefined' &&
        window.innerWidth > 760 &&
        window.matchMedia('(hover: hover) and (pointer: fine)').matches;
      if (isDesktopPointer) {
        requestAnimationFrame(() => inputRef.current?.focus());
      }
    }
  }, [mode]);

  // Auto-scroll Verses modal straight to the currently active ayah when opened
  useEffect(() => {
    if (mode !== 'verses' || versesTab !== 'surah' || query.trim()) return;
    const raf = requestAnimationFrame(() => {
      activeVerseRowRef.current?.scrollIntoView({
        block: 'center',
        behavior: 'instant' as ScrollBehavior
      });
    });
    return () => cancelAnimationFrame(raf);
  }, [mode, versesTab, activeVerseNumber, query]);

  useEffect(() => {
    if (!mode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, onClose]);

  const normalized = query.trim().toLowerCase();
  const favSet = useMemo(() => new Set(favoriteReciterIds), [favoriteReciterIds]);
  const chapterById = useMemo(() => new Map(chapters.map((c) => [c.id, c])), [chapters]);
  const queueRepeatByChapter = useMemo(() => {
    const map = new Map<number, number>();
    for (const item of queue) {
      map.set(item.chapterId, (map.get(item.chapterId) || 0) + item.repeatCount);
    }
    return map;
  }, [queue]);

  const reciterCounts = useMemo(() => {
    let wordSync = 0;
    let ayahSync = 0;
    let surahStream = 0;
    for (const r of reciters) {
      if (r.mode === 'word-sync') wordSync++;
      else if (r.mode === 'ayah-sync') ayahSync++;
      else surahStream++;
    }
    return {
      all: reciters.length,
      wordSync,
      ayahSync,
      surahStream,
      favorites: favoriteReciterIds.length
    };
  }, [reciters, favoriteReciterIds.length]);

  const filteredReciters = useMemo(() => {
    const base = reciters.filter((r) => {
      if (reciterFilter === 'favorites' && !favSet.has(r.id)) return false;
      if (
        !normalized &&
        reciterFilter !== 'all' &&
        reciterFilter !== 'favorites' &&
        r.mode !== reciterFilter
      ) {
        return false;
      }
      return true;
    });
    if (!normalized) return base;

    return base
      .map((r) => ({
        item: r,
        score: scoreFuzzyMatch(query, [
          r.name,
          r.arabicName,
          r.country,
          r.riwayah,
          r.recordingNote,
          ...(RECITER_ALIASES[r.id] || [])
        ])
      }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((x) => x.item);
  }, [reciters, reciterFilter, favSet, normalized, query]);

  const directSurahAyah = useMemo(
    () => (mode === 'surah' ? parseSurahAyahQuery(query) : null),
    [mode, query]
  );

  const filteredChapters = useMemo(() => {
    if (!normalized) return chapters;
    if (directSurahAyah) {
      const exact = chapters.find((c) => c.id === directSurahAyah.chapterId);
      return exact ? [exact] : [];
    }
    return chapters
      .map((c) => ({
        item: c,
        score: scoreFuzzyMatch(query, [
          String(c.id),
          c.nameSimple,
          c.nameTr,
          c.nameEn,
          c.nameArabic,
          ...(SURAH_ALIASES[c.id] || [])
        ])
      }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((x) => x.item);
  }, [chapters, normalized, query, directSurahAyah]);

  const filteredTranslations = useMemo(() => {
    const base =
      !normalized && langFilter !== 'all'
        ? translationOptions.filter((t) => t.langCode === langFilter)
        : translationOptions;
    if (!normalized) return base;
    return base
      .map((t) => ({
        item: t,
        score: scoreFuzzyMatch(query, [
          t.languageName,
          t.languageNameEn,
          t.sourceShort,
          t.sourceFull,
          t.langCode,
          t.note || '',
          t.noteEn || ''
        ])
      }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((x) => x.item);
  }, [translationOptions, langFilter, normalized, query]);

  const activeLangOptions = useMemo(
    () => filteredTranslations.filter((t) => t.langCode === langCode),
    [filteredTranslations, langCode]
  );

  const otherLangOptions = useMemo(
    () => filteredTranslations.filter((t) => t.langCode !== langCode),
    [filteredTranslations, langCode]
  );

  const uniqueLanguageCount = useMemo(
    () => new Set(translationOptions.map((t) => t.langCode)).size,
    [translationOptions]
  );

  const filteredVerses = useMemo(() => {
    if (!normalized) return verses;
    return verses
      .map((v) => ({
        item: v,
        score: scoreFuzzyMatch(query, [
          String(v.verseNumber),
          translations[v.verseNumber] || '',
          v.words.map((w) => w.text).join(' ')
        ])
      }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((x) => x.item);
  }, [verses, translations, normalized, query]);

  if (!mode) return null;

  const totalQueuePlays = queue.reduce((sum, q) => sum + q.repeatCount, 0);

  const title =
    mode === 'reciter'
      ? `${ui.reciter} (${reciters.length})`
      : mode === 'surah'
        ? ui.surah
        : mode === 'language'
          ? ui.language
          : ui.versesList;

  const getModeLabel = (m: ReciterMode) =>
    m === 'word-sync'
      ? ui.modeWordSync
      : m === 'ayah-sync'
        ? ui.modeAyahSync
        : ui.modeSurahStream;

  const renderTranslationRow = (t: TranslationOption) => {
    const showEnglishName =
      t.languageNameEn &&
      t.languageNameEn.toLowerCase() !== t.languageName.toLowerCase();
    const noteText = langCode === 'tr' ? t.note : t.noteEn || t.note;
    return (
      <button
        key={t.id}
        className={`list-item ${t.id === selectedTranslationId ? 'selected' : ''}`}
        onClick={() => {
          onSelectTranslation(t.id);
          onClose();
        }}
      >
        <div className="list-item-left">
          <span className="list-num">{t.langCode.toUpperCase()}</span>
          <div>
            <div className="list-primary">
              {t.languageName}
              {showEnglishName ? ` (${t.languageNameEn})` : ''} · {t.sourceShort}
            </div>
            <div className="list-secondary">
              {t.sourceFull}
              {noteText ? ` — ${noteText}` : ''}
            </div>
          </div>
        </div>
      </button>
    );
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className={`modal-panel ${mode === 'reciter' || mode === 'surah' || mode === 'language' ? 'modal-wide' : ''}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2 className="modal-title">{title}</h2>
          <button
            className="ctrl-btn"
            onClick={onClose}
            aria-label={ui.close}
            style={{ width: 34, height: 34, padding: 0 }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Surah Mode Top Tabs */}
        {mode === 'surah' && (
          <div className="modal-filter-bar">
            <button
              type="button"
              className={`filter-pill ${surahTab === 'list' ? 'active' : ''}`}
              onClick={() => setSurahTab('list')}
            >
              {ui.surahListTab} (114)
            </button>
            <button
              type="button"
              className={`filter-pill ${surahTab === 'queue' ? 'active' : ''}`}
              onClick={() => setSurahTab('queue')}
            >
              <ListMusic size={13} />
              {ui.queueTab} {totalQueuePlays > 0 ? `(${totalQueuePlays})` : ''}
            </button>
          </div>
        )}

        {/* Search input (hidden when viewing Queue tab) */}
        {!(mode === 'surah' && surahTab === 'queue') && (
          <div className="modal-search">
            <div className="search-input-wrap">
              <input
                ref={inputRef}
                type="text"
                className="search-input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  mode === 'surah'
                    ? ui.searchSurah
                    : mode === 'reciter'
                      ? ui.searchReciter
                      : mode === 'language'
                        ? ui.searchTranslation
                        : ui.searchVerse
                }
              />
              {query && (
                <button
                  type="button"
                  className="search-clear-btn"
                  aria-label={ui.queueClear}
                  onClick={() => setQuery('')}
                >
                  <X size={14} />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Reciter Explorer Filter Bar */}
        {mode === 'reciter' && (
          <div className="modal-filter-bar" role="tablist" aria-label={ui.reciterFiltersAria}>
            <button
              type="button"
              className={`filter-pill ${reciterFilter === 'all' ? 'active' : ''}`}
              onClick={() => setReciterFilter('all')}
            >
              {ui.allFilter} ({reciterCounts.all})
            </button>
            <button
              type="button"
              className={`filter-pill ${reciterFilter === 'word-sync' ? 'active' : ''}`}
              onClick={() => setReciterFilter('word-sync')}
            >
              <Sparkles size={13} />
              {ui.modeWordSync} ({reciterCounts.wordSync})
            </button>
            {reciterCounts.ayahSync > 0 && (
              <button
                type="button"
                className={`filter-pill ${reciterFilter === 'ayah-sync' ? 'active' : ''}`}
                onClick={() => setReciterFilter('ayah-sync')}
              >
                {ui.modeAyahSync} ({reciterCounts.ayahSync})
              </button>
            )}
            {reciterCounts.surahStream > 0 && (
              <button
                type="button"
                className={`filter-pill ${reciterFilter === 'surah-stream' ? 'active' : ''}`}
                onClick={() => setReciterFilter('surah-stream')}
              >
                {ui.modeSurahStream} ({reciterCounts.surahStream})
              </button>
            )}
            <button
              type="button"
              className={`filter-pill ${reciterFilter === 'favorites' ? 'active' : ''}`}
              onClick={() => setReciterFilter('favorites')}
            >
              <Heart size={13} />
              {ui.favoritesFilter} ({reciterCounts.favorites})
            </button>
          </div>
        )}

        {/* Quick Language Filter Chips */}
        {mode === 'language' && !normalized && (
          <div className="modal-filter-bar" role="tablist" aria-label={ui.language}>
            <button
              type="button"
              className={`filter-pill ${langFilter === 'all' ? 'active' : ''}`}
              onClick={() => setLangFilter('all')}
            >
              {ui.allFilter} ({uniqueLanguageCount})
            </button>
            {QUICK_LANG_FILTERS.map((lf) => (
              <button
                key={lf.code}
                type="button"
                className={`filter-pill ${langFilter === lf.code ? 'active' : ''}`}
                onClick={() => setLangFilter(lf.code)}
              >
                {lf.label}
              </button>
            ))}
          </div>
        )}

        {/* Popular Surahs Quick Chips */}
        {mode === 'surah' && surahTab === 'list' && !normalized && (
          <div className="modal-filter-bar" aria-label={ui.surah}>
            {POPULAR_SHORTCUTS.map((item) => (
              <button
                key={`${item.chapterId}-${item.verseNumber || 1}`}
                type="button"
                className={`filter-pill ${item.chapterId === selectedChapterId && !item.verseNumber ? 'active' : ''}`}
                onClick={() => {
                  onSelectChapter(item.chapterId, item.verseNumber);
                  onClose();
                }}
              >
                {getShortcutLabel(item, langCode)}
              </button>
            ))}
          </div>
        )}

        {/* Verses vs Bookmarks Tabs */}
        {mode === 'verses' && (
          <div className="modal-filter-bar">
            <button
              type="button"
              className={`filter-pill ${versesTab === 'surah' ? 'active' : ''}`}
              onClick={() => setVersesTab('surah')}
            >
              {ui.surahVersesTab} ({verses.length})
            </button>
            <button
              type="button"
              className={`filter-pill ${versesTab === 'bookmarks' ? 'active' : ''}`}
              onClick={() => setVersesTab('bookmarks')}
            >
              <Bookmark size={13} />
              {ui.bookmarksTab} ({bookmarks.length})
            </button>
          </div>
        )}

        {/* Main Scrollable List */}
        <div className="modal-list">
          {mode === 'reciter' && (
            <>
              {filteredReciters.length === 0 ? (
                <div className="empty-list-msg">{ui.noResults}</div>
              ) : (
                filteredReciters.map((r) => {
                  const isFav = favSet.has(r.id);
                  const surahCount = r.availableSurahs ? r.availableSurahs.length : 114;
                  return (
                    <div
                      key={r.id}
                      className={`list-item reciter-row ${r.id === selectedReciter.id ? 'selected' : ''}`}
                    >
                      <button
                        type="button"
                        className={`fav-icon-btn ${isFav ? 'is-fav' : ''}`}
                        aria-label={isFav ? ui.removeFavorite : ui.addFavorite}
                        aria-pressed={isFav}
                        onClick={() => onToggleFavoriteReciter(r.id)}
                      >
                        <Heart size={15} fill={isFav ? 'currentColor' : 'none'} />
                      </button>
                      <button
                        type="button"
                        className="row-main-btn"
                        onClick={() => {
                          onSelectReciter(r.id);
                          onClose();
                        }}
                      >
                        <div className="list-item-left" style={{ flex: 1 }}>
                          <div style={{ minWidth: 0 }}>
                            <div className="reciter-name-line">
                              <span className="list-primary">{r.name}</span>
                              <span className={`mode-badge mode-${r.mode}`}>
                                {getModeLabel(r.mode)}
                              </span>
                            </div>
                            <div className="list-secondary">
                              {r.country} · {r.riwayah} · {surahCount} {ui.surahsUnit}
                            </div>
                          </div>
                        </div>
                        <span className="list-arabic">{r.arabicName}</span>
                      </button>
                    </div>
                  );
                })
              )}
            </>
          )}

          {mode === 'surah' && surahTab === 'list' && (
            <>
              {directSurahAyah && filteredChapters[0] && (
                <button
                  className="list-item selected"
                  onClick={() => {
                    const maxV = filteredChapters[0].versesCount;
                    onSelectChapter(
                      directSurahAyah.chapterId,
                      Math.min(maxV, directSurahAyah.verseNumber)
                    );
                    onClose();
                  }}
                >
                  <div className="list-item-left">
                    <span className="list-num">
                      {directSurahAyah.chapterId}:{directSurahAyah.verseNumber}
                    </span>
                    <div>
                      <div className="list-primary">
                        {getChapterDisplayName(filteredChapters[0], langCode)} ·{' '}
                        {ui.goToAyah(
                          Math.min(filteredChapters[0].versesCount, directSurahAyah.verseNumber)
                        )}
                      </div>
                      <div className="list-secondary">
                        {filteredChapters[0].versesCount} {ui.ayahs}
                      </div>
                    </div>
                  </div>
                  <span className="list-arabic">{filteredChapters[0].nameArabic}</span>
                </button>
              )}
              {filteredChapters.length === 0 ? (
                <div className="empty-list-msg">{ui.noResults}</div>
              ) : (
                filteredChapters.map((c) => {
                  const available = reciterHasSurah(selectedReciter, c.id);
                  const queuedCount = queueRepeatByChapter.get(c.id) || 0;
                  const displayName = getChapterDisplayName(c, langCode);
                  return (
                    <div
                      key={c.id}
                      className={`list-item reciter-row ${c.id === selectedChapterId ? 'selected' : ''} ${!available ? 'dimmed-item' : ''}`}
                    >
                      <button
                        type="button"
                        className="row-main-btn"
                        onClick={() => {
                          onSelectChapter(c.id);
                          onClose();
                        }}
                      >
                        <div className="list-item-left" style={{ flex: 1 }}>
                          <span className="list-num">{c.id}</span>
                          <div style={{ minWidth: 0 }}>
                            <div className="list-primary">{displayName}</div>
                            <div className="list-secondary">
                              {c.versesCount} {ui.ayahs}
                              {!available ? ui.fallbackReciterNote : ''}
                            </div>
                          </div>
                        </div>
                        <span className="list-arabic">{c.nameArabic}</span>
                      </button>
                      <button
                        type="button"
                        className={`queue-add-btn ${queuedCount > 0 ? 'has-count' : ''}`}
                        title={ui.queueAddHint}
                        aria-label={`${displayName} — ${ui.queueAddHint}`}
                        onClick={() => onAddToQueue(c.id)}
                      >
                        <Plus size={14} />
                        {queuedCount > 0 && <span>{queuedCount}×</span>}
                      </button>
                    </div>
                  );
                })
              )}
            </>
          )}

          {mode === 'surah' && surahTab === 'queue' && (
            <div className="queue-panel">
              {/* Quick Presets */}
              <div className="queue-section-title">{ui.queueReadyPresets}</div>
              <div className="queue-presets-grid">
                {QUEUE_PRESETS.map((preset) => {
                  const presetLabel = langCode === 'tr' ? preset.labelTr : preset.labelEn;
                  return (
                    <button
                      key={preset.labelEn}
                      type="button"
                      className="queue-preset-btn"
                      onClick={() => {
                        onApplyQueuePreset(preset.items);
                        onClose();
                      }}
                    >
                      <Play size={13} />
                      <span>{presetLabel}</span>
                    </button>
                  );
                })}
              </div>

              {/* Custom Queue Items */}
              <div className="queue-header-row">
                <span className="queue-section-title" style={{ margin: 0 }}>
                  {ui.queueTab} ({queue.length} · {totalQueuePlays}×)
                </span>
                {queue.length > 0 && (
                  <button type="button" className="queue-clear-btn" onClick={onClearQueue}>
                    {ui.queueClear}
                  </button>
                )}
              </div>

              {queue.length === 0 ? (
                <div className="empty-list-msg">{ui.queueEmpty}</div>
              ) : (
                <>
                  <div className="queue-items-list">
                    {queue.map((item, idx) => {
                      const ch = chapterById.get(item.chapterId);
                      const isRunningHere = activeQueueIndex === idx;
                      return (
                        <div
                          key={item.id}
                          className={`queue-item-row ${isRunningHere ? 'is-running' : ''}`}
                        >
                          <button
                            type="button"
                            className="queue-item-info"
                            onClick={() => {
                              onStartQueue(idx);
                              onClose();
                            }}
                          >
                            <span className="list-num">{item.chapterId}</span>
                            <div>
                              <div className="list-primary">
                                {getChapterDisplayName(ch, langCode, item.chapterId)}
                                {isRunningHere && (
                                  <span className="queue-now-tag">
                                    {activeQueuePlayNumber}/{item.repeatCount}
                                  </span>
                                )}
                              </div>
                              <div className="list-secondary">
                                {ch ? `${ch.versesCount} ${ui.ayahs}` : ''}
                              </div>
                            </div>
                          </button>

                          <div className="queue-stepper">
                            <button
                              type="button"
                              className="queue-step-btn"
                              aria-label="-"
                              onClick={() => onUpdateQueueRepeat(item.id, -1)}
                            >
                              <Minus size={13} />
                            </button>
                            <span className="queue-count-val">{item.repeatCount}×</span>
                            <button
                              type="button"
                              className="queue-step-btn"
                              aria-label="+"
                              onClick={() => onUpdateQueueRepeat(item.id, 1)}
                            >
                              <Plus size={13} />
                            </button>
                            <button
                              type="button"
                              className="queue-step-btn queue-del-btn"
                              aria-label={ui.queueClear}
                              onClick={() => onRemoveFromQueue(item.id)}
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    className="share-primary-btn"
                    style={{ alignSelf: 'flex-start', marginTop: 6 }}
                    onClick={() => {
                      onStartQueue(0);
                      onClose();
                    }}
                  >
                    <Play size={15} />
                    <span>{ui.queueStart}</span>
                  </button>
                </>
              )}
            </div>
          )}

          {mode === 'language' && (
            <>
              {filteredTranslations.length === 0 ? (
                <div className="empty-list-msg">{ui.noResults}</div>
              ) : langFilter !== 'all' || normalized ? (
                filteredTranslations.map(renderTranslationRow)
              ) : (
                <>
                  {activeLangOptions.length > 0 && (
                    <>
                      <div className="list-group-label">{ui.featuredLangGroup}</div>
                      {activeLangOptions.map(renderTranslationRow)}
                    </>
                  )}
                  {otherLangOptions.length > 0 && (
                    <>
                      <div className="list-group-label">
                        {ui.otherLanguagesGroup} ({uniqueLanguageCount - 1})
                      </div>
                      {otherLangOptions.map(renderTranslationRow)}
                    </>
                  )}
                </>
              )}
            </>
          )}

          {mode === 'verses' &&
            versesTab === 'surah' &&
            filteredVerses.map((v) => {
              const originalIndex = verses.findIndex((x) => x.verseNumber === v.verseNumber);
              const isCurrent = v.verseNumber === activeVerseNumber;
              const arabicPreview = v.words
                .slice(0, 5)
                .map((w) => w.text)
                .join(' ');
              return (
                <button
                  key={v.verseKey}
                  ref={isCurrent ? activeVerseRowRef : undefined}
                  type="button"
                  className={`list-item ${isCurrent ? 'selected' : ''}`}
                  onClick={() => {
                    onSelectVerse(originalIndex);
                    onClose();
                  }}
                >
                  <div className="list-item-left" style={{ flex: 1 }}>
                    <span className="list-num">{v.verseNumber}</span>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div className="list-primary">
                        {translations[v.verseNumber] || ui.ayahNumberLabel(v.verseNumber)}
                      </div>
                    </div>
                  </div>
                  <span className="verse-jump-preview">{arabicPreview}</span>
                </button>
              );
            })}

          {mode === 'verses' &&
            versesTab === 'bookmarks' &&
            (bookmarks.length === 0 ? (
              <div className="empty-list-msg">{ui.noBookmarks}</div>
            ) : (
              bookmarks.map((bm) => (
                <div key={`${bm.chapterId}:${bm.verseNumber}`} className="list-item reciter-row">
                  <button
                    type="button"
                    className="row-main-btn"
                    onClick={() => {
                      onOpenBookmark(bm);
                      onClose();
                    }}
                  >
                    <div className="list-item-left" style={{ flex: 1 }}>
                      <span className="list-num">
                        {bm.chapterId}:{bm.verseNumber}
                      </span>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div className="list-primary">
                          {bm.surahName} · {ui.ayahNumberLabel(bm.verseNumber)}
                        </div>
                        <div className="list-secondary">
                          {bm.mealPreview || bm.arabicPreview}
                        </div>
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    className="ctrl-btn"
                    style={{ width: 32, height: 32, padding: 0, flexShrink: 0 }}
                    aria-label={ui.removeBookmark}
                    onClick={() => onRemoveBookmark(bm)}
                  >
                    <X size={14} />
                  </button>
                </div>
              ))
            ))}
        </div>
      </div>
    </div>
  );
}
