import type {
  Chapter,
  EaTimingMap,
  ReciterInfo,
  ReciterTiming,
  SurahBundle,
  SurahTimingMap,
  VerseItem
} from '../types';
import { buildSurahStreamUrl, FALLBACK_RECITERS, getTranslationOption } from './catalog';
import { readCachedJson } from './offlineCache';

const chaptersCache: { data: Chapter[] | null } = { data: null };
const recitersCache: { data: ReciterInfo[] | null } = { data: null };
const surahCache = new Map<number, SurahBundle>();
const timingCache = new Map<string, ReciterTiming>();
const eaTimingCache = new Map<string, EaTimingMap>();
const surahTimingCache = new Map<string, SurahTimingMap>();
const translationCache = new Map<string, Record<number, string>>();
const wordMeaningsCache = new Map<string, Record<number, Record<number, string>>>();

// In-flight promise deduplication maps -> ZERO duplicate requests / ERR_ABORTED on boot!
let chaptersInflight: Promise<Chapter[]> | null = null;
let recitersInflight: Promise<ReciterInfo[]> | null = null;
const surahInflight = new Map<number, Promise<SurahBundle>>();
const timingInflight = new Map<string, Promise<ReciterTiming>>();
const eaTimingInflight = new Map<string, Promise<EaTimingMap>>();
const surahTimingInflight = new Map<string, Promise<SurahTimingMap>>();
const translationInflight = new Map<string, Promise<Record<number, string>>>();
const wordMeaningsInflight = new Map<string, Promise<Record<number, Record<number, string>>>>();

/**
 * Resolves local relative data paths (`./data/...`) to root-absolute (`/data/...`)
 * so deep routes like `/2/255` ALWAYS load assets from the site root cleanly.
 */
export function resolveRootDataUrl(url: string): string {
  if (/^https?:\/\//i.test(url)) return url;
  if (url.startsWith('./')) return `/${url.slice(2)}`;
  if (url.startsWith('/')) return url;
  return `/${url}`;
}

const NATIVE_WBW_LANG_NAMES: Record<string, string> = {
  tr: 'turkish',
  en: 'english',
  ur: 'urdu',
  id: 'indonesian',
  bn: 'bengali',
  fa: 'persian',
  hi: 'hindi',
  ta: 'tamil'
};

export function resolveWbwApiLang(langCode: string): string | null {
  if (langCode === 'ar') return null;
  if (langCode === 'tr' || langCode === 'az') return 'tr';
  if (langCode === 'ur') return 'ur';
  if (langCode === 'id' || langCode === 'ms') return 'id';
  if (langCode === 'bn') return 'bn';
  if (langCode === 'fa' || langCode === 'tg') return 'fa';
  if (langCode === 'hi') return 'hi';
  if (langCode === 'ta') return 'ta';
  return 'en';
}

async function fetchWithUniversalTimeout(url: string, timeoutMs: number): Promise<Response> {
  if (typeof AbortController === 'undefined') {
    return fetch(url);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 15000): Promise<T> {
  // When offline, read directly from Cache Storage immediately (works even before SW activates)
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    const cached = await readCachedJson<T>(url);
    if (cached !== null) return cached;
  }
  try {
    const res = await fetchWithUniversalTimeout(url, timeoutMs);
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${url}`);
    return (await res.json()) as T;
  } catch (err) {
    const cached = await readCachedJson<T>(url);
    if (cached !== null) return cached;
    throw err;
  }
}

async function fetchJsonWithRetry<T>(url: string, timeoutMs = 30000, retries = 2): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fetchJsonWithTimeout<T>(url, timeoutMs);
    } catch (err) {
      lastErr = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
      }
    }
  }
  throw lastErr;
}

export async function loadWordMeanings(
  chapterNumber: number,
  langCode: string
): Promise<Record<number, Record<number, string>>> {
  const apiLang = resolveWbwApiLang(langCode);
  if (!apiLang) return {};

  const cacheKey = `${chapterNumber}:${apiLang}`;
  const cached = wordMeaningsCache.get(cacheKey);
  if (cached) return cached;

  const pending = wordMeaningsInflight.get(cacheKey);
  if (pending) return pending;

  const task = (async () => {
    const expectedLangName = NATIVE_WBW_LANG_NAMES[apiLang] || 'english';
    const result: Record<number, Record<number, string>> = {};
    let page = 1;

    while (true) {
      const url = `https://api.quran.com/api/v4/verses/by_chapter/${chapterNumber}?language=${apiLang}&words=true&per_page=50&page=${page}`;
      const data = await fetchJsonWithTimeout<{
        verses: Array<{
          verse_number: number;
          words: Array<{
            position: number;
            char_type_name: string;
            translation?: { text?: string; language_name?: string };
          }>;
        }>;
        pagination?: { next_page: number | null };
      }>(url);

      for (const v of data.verses) {
        const verseMap: Record<number, string> = {};
        for (const w of v.words) {
          if (w.char_type_name !== 'word') continue;
          const t = w.translation;
          if (!t?.text) continue;
          const ln = (t.language_name || '').toLowerCase();
          if (apiLang === 'tr' && ln && ln !== expectedLangName) continue;
          verseMap[w.position] = t.text.trim();
        }
        result[v.verse_number] = verseMap;
      }

      if (!data.pagination?.next_page) break;
      page = data.pagination.next_page;
    }

    wordMeaningsCache.set(cacheKey, result);
    return result;
  })().finally(() => {
    wordMeaningsInflight.delete(cacheKey);
  });

  wordMeaningsInflight.set(cacheKey, task);
  return task;
}

export async function loadEaWordTimings(eaTimingFile: string): Promise<EaTimingMap> {
  const url = resolveRootDataUrl(eaTimingFile);
  const cached = eaTimingCache.get(url);
  if (cached) return cached;

  const pending = eaTimingInflight.get(url);
  if (pending) return pending;

  const task = fetchJsonWithRetry<EaTimingMap>(url, 30000, 2)
    .then((data) => {
      eaTimingCache.set(url, data);
      return data;
    })
    .finally(() => {
      eaTimingInflight.delete(url);
    });

  eaTimingInflight.set(url, task);
  return task;
}

export async function loadSurahWordTimings(surahTimingFile: string): Promise<SurahTimingMap> {
  const url = resolveRootDataUrl(surahTimingFile);
  const cached = surahTimingCache.get(url);
  if (cached) return cached;

  const pending = surahTimingInflight.get(url);
  if (pending) return pending;

  const task = fetchJsonWithRetry<SurahTimingMap>(url, 30000, 2)
    .then((data) => {
      surahTimingCache.set(url, data);
      return data;
    })
    .finally(() => {
      surahTimingInflight.delete(url);
    });

  surahTimingInflight.set(url, task);
  return task;
}

export async function loadMp3qReciterTiming(
  reciter: ReciterInfo,
  chapterNumber: number
): Promise<ReciterTiming | null> {
  if (!reciter.surahTimingFile || !reciter.mp3QuranServer) return null;
  const key = `${reciter.id}:${chapterNumber}`;
  const cached = timingCache.get(key);
  if (cached) return cached;

  const map = await loadSurahWordTimings(reciter.surahTimingFile);
  const entries = map[String(chapterNumber)];
  if (!entries || entries.length === 0) return null;

  const audioUrl = buildSurahStreamUrl(reciter, chapterNumber);
  const verses = entries.map(([fromMs, toMs, relSegs], idx) => ({
    verseKey: `${chapterNumber}:${idx + 1}`,
    verseNumber: idx + 1,
    fromMs,
    toMs,
    segments: relSegs.map(
      ([wordPos, relStart, relEnd]) =>
        [wordPos, fromMs + relStart, fromMs + relEnd] as [number, number, number]
    )
  }));
  const durationMs = verses.length > 0 ? verses[verses.length - 1].toMs : 0;

  const timing: ReciterTiming = {
    reciterId: 0,
    chapterNumber,
    audioUrl,
    durationMs,
    verses
  };
  timingCache.set(key, timing);
  return timing;
}

export async function loadReciters(): Promise<ReciterInfo[]> {
  if (recitersCache.data) return recitersCache.data;
  if (recitersInflight) return recitersInflight;

  recitersInflight = (async () => {
    try {
      const local = await fetchJsonWithTimeout<ReciterInfo[]>('/data/reciters.json?v=53', 8000);
      if (Array.isArray(local) && local.length > 0) {
        recitersCache.data = local;
        return local;
      }
    } catch (err) {
      const legacyCached = await readCachedJson<ReciterInfo[]>('/data/reciters.json');
      if (Array.isArray(legacyCached) && legacyCached.length > 0) {
        recitersCache.data = legacyCached;
        return legacyCached;
      }
      console.warn('Reciters catalog fallback used:', err);
    }
    recitersCache.data = FALLBACK_RECITERS;
    return FALLBACK_RECITERS;
  })().finally(() => {
    recitersInflight = null;
  });

  return recitersInflight;
}

export async function loadChapters(): Promise<Chapter[]> {
  if (chaptersCache.data) return chaptersCache.data;
  if (chaptersInflight) return chaptersInflight;

  chaptersInflight = (async () => {
    try {
      const local = await fetchJsonWithTimeout<Chapter[]>('/data/chapters.json', 6000);
      chaptersCache.data = local;
      return local;
    } catch {
      const remote = await fetchJsonWithTimeout<{
        chapters: Array<{
          id: number;
          name_arabic: string;
          name_simple: string;
          translated_name?: { name: string };
          verses_count: number;
          revelation_place: string;
          bismillah_pre: boolean;
        }>;
      }>('https://api.quran.com/api/v4/chapters?language=tr');
      const mapped: Chapter[] = remote.chapters.map((c) => ({
        id: c.id,
        nameArabic: c.name_arabic,
        nameSimple: c.name_simple,
        nameTr: c.translated_name?.name || c.name_simple,
        nameEn: c.name_simple,
        versesCount: c.verses_count,
        revelationPlace: c.revelation_place,
        bismillahPre: c.bismillah_pre
      }));
      chaptersCache.data = mapped;
      return mapped;
    }
  })().finally(() => {
    chaptersInflight = null;
  });

  return chaptersInflight;
}

export async function loadSurahBundle(chapterNumber: number): Promise<SurahBundle> {
  const existing = surahCache.get(chapterNumber);
  if (existing) return existing;

  const pending = surahInflight.get(chapterNumber);
  if (pending) return pending;

  const task = (async () => {
    // Only Surah 36 is pre-bundled locally; avoid unnecessary 404 probes for other surahs
    if (chapterNumber === 36) {
      try {
        const local = await fetchJsonWithTimeout<SurahBundle>('/data/surah-36.json', 4000);
        surahCache.set(chapterNumber, local);
        for (const [transId, map] of Object.entries(local.translations)) {
          translationCache.set(`${chapterNumber}:${transId}`, map);
        }
        return local;
      } catch {
        // Fall through to live Quran.com v4 fetch
      }
    }

    const verses: VerseItem[] = [];
    let page = 1;
    while (true) {
      const url = `https://api.quran.com/api/v4/verses/by_chapter/${chapterNumber}?language=tr&words=true&word_fields=text_uthmani,transliteration&per_page=50&page=${page}`;
      const data = await fetchJsonWithTimeout<{
        verses: Array<{
          verse_number: number;
          verse_key: string;
          words: Array<{
            position: number;
            char_type_name: string;
            text_uthmani: string;
            translation?: { text?: string; language_name?: string };
            transliteration?: { text?: string };
          }>;
        }>;
        pagination?: { next_page: number | null };
      }>(url);

      for (const v of data.verses) {
        const words = v.words
          .filter((w) => w.char_type_name === 'word')
          .map((w) => ({
            position: w.position,
            text: w.text_uthmani,
            meaningTr:
              w.translation?.language_name === 'turkish' ? w.translation.text || '' : '',
            translit: w.transliteration?.text || ''
          }));
        const endMark = v.words.find((w) => w.char_type_name === 'end')?.text_uthmani || '';
        verses.push({
          verseNumber: v.verse_number,
          verseKey: v.verse_key,
          words,
          endMarker: endMark
        });
      }

      if (!data.pagination?.next_page) break;
      page = data.pagination.next_page;
    }

    const bundle: SurahBundle = {
      chapterNumber,
      verses,
      translations: {}
    };
    surahCache.set(chapterNumber, bundle);
    return bundle;
  })().finally(() => {
    surahInflight.delete(chapterNumber);
  });

  surahInflight.set(chapterNumber, task);
  return task;
}

export async function loadTranslation(
  chapterNumber: number,
  translationId: string
): Promise<Record<number, string>> {
  const key = `${chapterNumber}:${translationId}`;
  const cached = translationCache.get(key);
  if (cached) return cached;

  const pending = translationInflight.get(key);
  if (pending) return pending;

  const task = (async () => {
    const edition =
      translationId === 'translit'
        ? 'ara-quran-la'
        : getTranslationOption(translationId).edition;

    const url = `https://cdn.jsdelivr.net/gh/fawazahmed0/quran-api@1/editions/${edition}/${chapterNumber}.min.json`;
    const data = await fetchJsonWithTimeout<{
      chapter: Array<{ verse: number; text: string }>;
    }>(url);

    const map: Record<number, string> = {};
    for (const item of data.chapter) {
      map[item.verse] = item.text;
    }
    translationCache.set(key, map);
    return map;
  })().finally(() => {
    translationInflight.delete(key);
  });

  translationInflight.set(key, task);
  return task;
}

export async function loadReciterTiming(
  reciterId: number,
  chapterNumber: number
): Promise<ReciterTiming> {
  const key = `${reciterId}:${chapterNumber}`;
  const cached = timingCache.get(key);
  if (cached) return cached;

  const pending = timingInflight.get(key);
  if (pending) return pending;

  const task = (async () => {
    const prebundledQdc = chapterNumber === 36 && (reciterId === 7 || reciterId === 9 || reciterId === 97);
    if (prebundledQdc) {
      try {
        const local = await fetchJsonWithTimeout<ReciterTiming>(
          `/data/timings-${reciterId}-${chapterNumber}.json`,
          4000
        );
        timingCache.set(key, local);
        return local;
      } catch {
        // Fall through to live QDC fetch
      }
    }

    const url = `https://api.qurancdn.com/api/qdc/audio/reciters/${reciterId}/audio_files?chapter=${chapterNumber}&segments=true`;
    const data = await fetchJsonWithTimeout<{
      audio_files: Array<{
        audio_url: string;
        duration?: number;
        verse_timings: Array<{
          verse_key: string;
          timestamp_from: number;
          timestamp_to: number;
          segments?: number[][];
        }>;
      }>;
    }>(url);

    const af = data.audio_files[0];
    if (!af) throw new Error('Timing data not available for this reciter.');

    const cleanUrl = af.audio_url.replace(/([^:]\/)\/+/g, '$1');
    const lastToMs =
      af.verse_timings.length > 0
        ? af.verse_timings[af.verse_timings.length - 1].timestamp_to
        : 0;
    const rawDur = af.duration || 0;
    const durationMs =
      rawDur > 10000 ? Math.round(rawDur) : rawDur > 0 ? Math.round(rawDur * 1000) : lastToMs;

    const timing: ReciterTiming = {
      reciterId,
      chapterNumber,
      audioUrl: cleanUrl,
      durationMs,
      verses: af.verse_timings.map((vt) => ({
        verseKey: vt.verse_key,
        verseNumber: Number(vt.verse_key.split(':')[1]),
        fromMs: vt.timestamp_from,
        toMs: vt.timestamp_to,
        segments: (vt.segments || [])
          .filter((s) => Array.isArray(s) && s.length >= 3)
          .map((s) => [s[0], s[1], s[2]])
      }))
    };
    timingCache.set(key, timing);
    return timing;
  })().finally(() => {
    timingInflight.delete(key);
  });

  timingInflight.set(key, task);
  return task;
}
