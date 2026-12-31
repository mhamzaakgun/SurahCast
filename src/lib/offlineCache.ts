import type { ReciterInfo, TranslationOption } from '../types';
import { buildEveryAyahUrl } from './ayahPlayer';
import { buildSurahStreamUrl } from './catalog';

export const OFFLINE_CACHE_NAME = 'surahcast-offline-v1';
const OFFLINE_INDEX_KEY = 'surahcast_offline_surahs_v1';

/** In-memory session map of remote audio URL -> local blob: URL for instant offline seeking */
const blobUrlMemo = new Map<string, string>();
const blobUrlInflight = new Map<string, Promise<string | null>>();

export interface OfflineSurahRecord {
  key: string; // `${reciterId}:${chapterId}`
  reciterId: string;
  reciterName: string;
  chapterId: number;
  surahName: string;
  savedAt: number;
  urls: string[];
}

export function isOfflineSupported(): boolean {
  return typeof window !== 'undefined' && 'caches' in window;
}

export function registerServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  const isLocalDev =
    window.location.hostname === 'localhost' && window.location.port === '5173';
  if (isLocalDev) return;

  const reg = () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
  };
  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', reg, { once: true });
  } else {
    reg();
  }
}

export function loadOfflineRecords(): OfflineSurahRecord[] {
  try {
    const raw = localStorage.getItem(OFFLINE_INDEX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveOfflineRecords(records: OfflineSurahRecord[]): void {
  try {
    localStorage.setItem(OFFLINE_INDEX_KEY, JSON.stringify(records));
  } catch {
    // Ignore quota errors
  }
}

export function makeOfflineKey(reciterId: string, chapterId: number): string {
  return `${reciterId}:${chapterId}`;
}

export function isSurahSavedOffline(reciterId: string, chapterId: number): boolean {
  const key = makeOfflineKey(reciterId, chapterId);
  return loadOfflineRecords().some((r) => r.key === key);
}

/**
 * Synchronous lookup if this remote audio URL already has a warmed local blob: URL.
 */
export function getOfflineBlobUrlSync(remoteUrl: string): string | null {
  return blobUrlMemo.get(remoteUrl) || null;
}

/**
 * Checks Cache Storage for a readable cached audio response and returns a local `blob:` URL.
 * `blob:` URLs work 100% offline with instant native Range seeking across every browser!
 */
export async function resolveOfflineAudioSrc(remoteUrl: string): Promise<string> {
  if (!remoteUrl || !isOfflineSupported()) return remoteUrl;

  const memoized = blobUrlMemo.get(remoteUrl);
  if (memoized) return memoized;

  const inflight = blobUrlInflight.get(remoteUrl);
  if (inflight) {
    const res = await inflight;
    return res || remoteUrl;
  }

  const task = (async (): Promise<string | null> => {
    try {
      const cache = await caches.open(OFFLINE_CACHE_NAME);
      const match = await cache.match(remoteUrl, { ignoreVary: true });
      if (!match || match.type === 'opaque' || !match.ok) return null;
      const blob = await match.blob();
      if (!blob || blob.size === 0) return null;
      const blobUrl = URL.createObjectURL(blob);
      blobUrlMemo.set(remoteUrl, blobUrl);
      return blobUrl;
    } catch {
      return null;
    }
  })().finally(() => {
    blobUrlInflight.delete(remoteUrl);
  });

  blobUrlInflight.set(remoteUrl, task);
  const resolved = await task;
  return resolved || remoteUrl;
}

/**
 * Fallback JSON reader directly from Cache Storage when offline (even before SW activates).
 */
export async function readCachedJson<T>(url: string): Promise<T | null> {
  if (!isOfflineSupported()) return null;
  try {
    const absUrl = new URL(url, window.location.origin).toString();
    let match = await caches.match(absUrl, { ignoreVary: true });
    if (!match) {
      match = await caches.match(absUrl, { ignoreVary: true, ignoreSearch: true });
    }
    if (!match || match.type === 'opaque' || !match.ok) return null;
    return (await match.json()) as T;
  } catch {
    return null;
  }
}

async function cacheJsonOrAssetUrl(cache: Cache, url: string): Promise<boolean> {
  const absUrl = new URL(url, window.location.origin).toString();
  try {
    const existing = await cache.match(absUrl, { ignoreVary: true });
    if (existing && existing.type !== 'opaque' && existing.ok) return true;
  } catch {
    // ignore
  }

  try {
    const res = await fetch(absUrl, { mode: 'cors', credentials: 'omit' });
    if (res.ok) {
      await cache.put(absUrl, res);
      return true;
    }
  } catch {
    // ignore
  }
  return false;
}

async function cacheAudioUrl(cache: Cache, remoteUrl: string): Promise<boolean> {
  try {
    const existing = await cache.match(remoteUrl, { ignoreVary: true });
    if (existing && existing.type !== 'opaque' && existing.ok) return true;
  } catch {
    // ignore
  }

  // 1. Try direct CORS fetch first (fast, zero Worker bandwidth when upstream allows CORS)
  try {
    const res = await fetch(remoteUrl, { mode: 'cors', credentials: 'omit' });
    if (res.ok && res.type !== 'opaque') {
      const buf = await res.arrayBuffer();
      if (buf.byteLength > 512) {
        const contentType = res.headers.get('content-type') || 'audio/mpeg';
        await cache.put(
          remoteUrl,
          new Response(buf, {
            status: 200,
            headers: {
              'Content-Type': contentType,
              'Content-Length': String(buf.byteLength),
              'Accept-Ranges': 'bytes'
            }
          })
        );
        return true;
      }
    }
  } catch {
    // Upstream blocked CORS -> fall through to our allowlisted Cloudflare Worker proxy!
  }

  // 2. Fallback via our own same-origin allowlisted CORS proxy (/api/offline-audio)
  try {
    const proxyUrl = `/api/offline-audio?url=${encodeURIComponent(remoteUrl)}`;
    const res = await fetch(proxyUrl, { credentials: 'omit' });
    if (res.ok) {
      const buf = await res.arrayBuffer();
      if (buf.byteLength > 512) {
        const contentType = res.headers.get('content-type') || 'audio/mpeg';
        await cache.put(
          remoteUrl,
          new Response(buf, {
            status: 200,
            headers: {
              'Content-Type': contentType,
              'Content-Length': String(buf.byteLength),
              'Accept-Ranges': 'bytes'
            }
          })
        );
        return true;
      }
    }
  } catch {
    return false;
  }
  return false;
}

export async function saveSurahForOffline(params: {
  reciter: ReciterInfo;
  chapterId: number;
  surahName: string;
  versesCount: number;
  translation: TranslationOption;
  audioUrl?: string | null;
  onProgress?: (done: number, total: number) => void;
}): Promise<{ ok: boolean; cachedCount: number; totalCount: number }> {
  if (!isOfflineSupported()) {
    return { ok: false, cachedCount: 0, totalCount: 0 };
  }

  const { reciter, chapterId, surahName, versesCount, translation, audioUrl, onProgress } = params;

  const dataUrls: string[] = [
    '/data/chapters.json',
    '/data/reciters.json',
    `https://cdn.jsdelivr.net/gh/fawazahmed0/quran-api@1/editions/${translation.edition}/${chapterId}.min.json`,
    `https://cdn.jsdelivr.net/gh/fawazahmed0/quran-api@1/editions/ara-quran-la/${chapterId}.min.json`
  ];

  // Exact Surah text bundle URLs matching dataLoader.ts
  if (chapterId === 36) {
    dataUrls.push('/data/surah-36.json');
  } else {
    const pages = Math.max(1, Math.ceil(versesCount / 50));
    for (let page = 1; page <= pages; page++) {
      dataUrls.push(
        `https://api.quran.com/api/v4/verses/by_chapter/${chapterId}?language=tr&words=true&word_fields=text_uthmani,transliteration&per_page=50&page=${page}`
      );
    }
  }

  // Exact Reciter timing JSON URLs matching dataLoader.ts
  if (reciter.qdcId) {
    if (chapterId === 36 && (reciter.qdcId === 7 || reciter.qdcId === 9 || reciter.qdcId === 97)) {
      dataUrls.push(`/data/timings-${reciter.qdcId}-36.json`);
    } else {
      dataUrls.push(
        `https://api.qurancdn.com/api/qdc/audio/reciters/${reciter.qdcId}/audio_files?chapter=${chapterId}&segments=true`
      );
    }
  }
  if (reciter.eaTimingFile) {
    dataUrls.push(
      reciter.eaTimingFile.startsWith('/')
        ? reciter.eaTimingFile
        : `/${reciter.eaTimingFile.replace(/^\.\//, '')}`
    );
  }
  if (reciter.surahTimingFile) {
    dataUrls.push(
      reciter.surahTimingFile.startsWith('/')
        ? reciter.surahTimingFile
        : `/${reciter.surahTimingFile.replace(/^\.\//, '')}`
    );
  }

  // Audio URLs
  const audioUrls: string[] = [];
  if (reciter.everyAyahFolder) {
    if (chapterId !== 1 && chapterId !== 9) {
      audioUrls.push(buildEveryAyahUrl(reciter.everyAyahFolder, 1, 0));
    }
    for (let v = 0; v < versesCount; v++) {
      audioUrls.push(buildEveryAyahUrl(reciter.everyAyahFolder, chapterId, v));
    }
  } else if (reciter.mp3QuranServer) {
    const streamUrl = buildSurahStreamUrl(reciter, chapterId);
    if (streamUrl) audioUrls.push(streamUrl);
  } else if (audioUrl) {
    audioUrls.push(audioUrl);
  }

  const uniqueData = Array.from(new Set(dataUrls.filter(Boolean)));
  const uniqueAudio = Array.from(new Set(audioUrls.filter(Boolean)));
  const total = uniqueData.length + uniqueAudio.length;
  const cache = await caches.open(OFFLINE_CACHE_NAME);

  let done = 0;
  let dataSucceeded = 0;
  let audioSucceeded = 0;
  onProgress?.(0, total);

  // Cache metadata & text JSONs first
  const BATCH_SIZE = 6;
  for (let i = 0; i < uniqueData.length; i += BATCH_SIZE) {
    const slice = uniqueData.slice(i, i + BATCH_SIZE);
    const results = await Promise.all(slice.map((u) => cacheJsonOrAssetUrl(cache, u)));
    for (const ok of results) {
      done += 1;
      if (ok) dataSucceeded += 1;
    }
    onProgress?.(done, total);
  }

  // Cache real readable MP3 audio responses (with CORS proxy fallback!)
  for (let i = 0; i < uniqueAudio.length; i += BATCH_SIZE) {
    const slice = uniqueAudio.slice(i, i + BATCH_SIZE);
    const results = await Promise.all(slice.map((u) => cacheAudioUrl(cache, u)));
    for (const ok of results) {
      done += 1;
      if (ok) audioSucceeded += 1;
    }
    onProgress?.(done, total);
  }

  const audioAllOk = uniqueAudio.length > 0 && audioSucceeded === uniqueAudio.length;
  if (!audioAllOk) {
    return {
      ok: false,
      cachedCount: dataSucceeded + audioSucceeded,
      totalCount: total
    };
  }

  // Pre-warm blob URL for single-file chapter MP3 so current session plays offline IMMEDIATELY
  if (uniqueAudio.length === 1) {
    void resolveOfflineAudioSrc(uniqueAudio[0]);
  }

  const allUrls = [
    ...uniqueData.map((u) => new URL(u, window.location.origin).toString()),
    ...uniqueAudio
  ];
  const key = makeOfflineKey(reciter.id, chapterId);
  const existing = loadOfflineRecords().filter((r) => r.key !== key);
  const nextRecord: OfflineSurahRecord = {
    key,
    reciterId: reciter.id,
    reciterName: reciter.name,
    chapterId,
    surahName,
    savedAt: Date.now(),
    urls: allUrls
  };
  saveOfflineRecords([nextRecord, ...existing]);

  return { ok: true, cachedCount: dataSucceeded + audioSucceeded, totalCount: total };
}

export async function removeOfflineSurah(key: string): Promise<OfflineSurahRecord[]> {
  const all = loadOfflineRecords();
  const target = all.find((r) => r.key === key);
  const rest = all.filter((r) => r.key !== key);
  saveOfflineRecords(rest);

  if (target && isOfflineSupported()) {
    try {
      const stillReferenced = new Set(rest.flatMap((r) => r.urls));
      const cache = await caches.open(OFFLINE_CACHE_NAME);
      await Promise.all(
        target.urls
          .filter(
            (u) =>
              !stillReferenced.has(u) &&
              !u.includes('/data/chapters.json') &&
              !u.includes('/data/reciters.json')
          )
          .map((u) => {
            const blob = blobUrlMemo.get(u);
            if (blob) {
              URL.revokeObjectURL(blob);
              blobUrlMemo.delete(u);
            }
            return cache.delete(u, { ignoreVary: true });
          })
      );
    } catch {
      // Ignore deletion errors
    }
  }
  return rest;
}

export async function clearAllOfflineCache(): Promise<void> {
  saveOfflineRecords([]);
  for (const blobUrl of blobUrlMemo.values()) {
    URL.revokeObjectURL(blobUrl);
  }
  blobUrlMemo.clear();
  if (isOfflineSupported()) {
    try {
      await caches.delete(OFFLINE_CACHE_NAME);
    } catch {
      // Ignore
    }
  }
}

export async function getOfflineUsageMb(): Promise<number | null> {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) return null;
  try {
    const est = await navigator.storage.estimate();
    if (typeof est.usage === 'number') {
      return Math.round((est.usage / (1024 * 1024)) * 10) / 10;
    }
  } catch {
    // Ignore
  }
  return null;
}
