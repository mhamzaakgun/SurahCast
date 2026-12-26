import type { QueueItem } from '../types';

export interface BookmarkItem {
  chapterId: number;
  verseNumber: number;
  surahName: string;
  arabicPreview: string;
  mealPreview: string;
  createdAt: number;
}

export interface ResumeState {
  reciterId: string;
  chapterId: number;
  verseIndex: number;
  updatedAt: number;
}

export interface UrlHashState {
  reciterId?: string;
  chapterId?: number;
  verseNumber?: number;
}

export interface CopyAyahParams {
  arabic: string;
  meal?: string;
  mealSource?: string;
  surahName: string;
  verseNumber: number;
}

const STORAGE_KEYS = {
  favoriteReciters: 'quran-focus:favorite-reciters:v1',
  bookmarks: 'quran-focus:bookmarks:v1',
  resumeState: 'quran-focus:resume-state:v1',
  surahQueue: 'quran-focus:surah-queue:v1'
} as const;

const MAX_CHAPTER_ID = 114;

/** In-memory fallback used when localStorage is unavailable or blocked. */
const memoryStorage = new Map<string, string>();

function readStorageItem(key: string): string | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(key);
    }
  } catch {
    // Fall through to in-memory fallback.
  }
  return memoryStorage.get(key) ?? null;
}

function writeStorageItem(key: string, value: string): void {
  memoryStorage.set(key, value);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, value);
    }
  } catch {
    // Gracefully ignore storage quota or security errors.
  }
}

function parseJsonSafe<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function isPositiveInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1;
}

function isNonNegativeInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

function isValidChapterId(value: unknown): value is number {
  return isPositiveInt(value) && value <= MAX_CHAPTER_ID;
}

function isValidBookmarkItem(value: unknown): value is BookmarkItem {
  if (typeof value !== 'object' || value === null) return false;
  const item = value as Record<string, unknown>;
  return (
    isValidChapterId(item.chapterId) &&
    isPositiveInt(item.verseNumber) &&
    typeof item.surahName === 'string' &&
    typeof item.arabicPreview === 'string' &&
    typeof item.mealPreview === 'string' &&
    typeof item.createdAt === 'number' &&
    Number.isFinite(item.createdAt)
  );
}

export function loadFavoriteReciters(): string[] {
  const parsed = parseJsonSafe<unknown>(readStorageItem(STORAGE_KEYS.favoriteReciters));
  if (!Array.isArray(parsed)) return [];

  const seen = new Set<string>();
  const result: string[] = [];
  for (const entry of parsed) {
    if (typeof entry === 'string') {
      const trimmed = entry.trim();
      if (trimmed.length > 0 && !seen.has(trimmed)) {
        seen.add(trimmed);
        result.push(trimmed);
      }
    }
  }
  return result;
}

export function toggleFavoriteReciter(id: string): string[] {
  const trimmed = id.trim();
  const current = loadFavoriteReciters();
  if (trimmed.length === 0) return current;

  const exists = current.includes(trimmed);
  const next = exists
    ? current.filter((item) => item !== trimmed)
    : [...current, trimmed];

  writeStorageItem(STORAGE_KEYS.favoriteReciters, JSON.stringify(next));
  return next;
}

export function loadBookmarks(): BookmarkItem[] {
  const parsed = parseJsonSafe<unknown>(readStorageItem(STORAGE_KEYS.bookmarks));
  if (!Array.isArray(parsed)) return [];

  const seen = new Set<string>();
  const valid: BookmarkItem[] = [];
  for (const entry of parsed) {
    if (isValidBookmarkItem(entry)) {
      const key = `${entry.chapterId}:${entry.verseNumber}`;
      if (!seen.has(key)) {
        seen.add(key);
        valid.push(entry);
      }
    }
  }
  return valid;
}

export function isBookmarked(
  bookmarks: BookmarkItem[],
  chapterId: number,
  verseNumber: number
): boolean {
  return bookmarks.some(
    (b) => b.chapterId === chapterId && b.verseNumber === verseNumber
  );
}

export function toggleBookmark(item: Omit<BookmarkItem, 'createdAt'>): BookmarkItem[] {
  const current = loadBookmarks();
  const exists = isBookmarked(current, item.chapterId, item.verseNumber);

  const next: BookmarkItem[] = exists
    ? current.filter(
        (b) => !(b.chapterId === item.chapterId && b.verseNumber === item.verseNumber)
      )
    : [
        {
          chapterId: item.chapterId,
          verseNumber: item.verseNumber,
          surahName: item.surahName,
          arabicPreview: item.arabicPreview,
          mealPreview: item.mealPreview,
          createdAt: Date.now()
        },
        ...current
      ];

  writeStorageItem(STORAGE_KEYS.bookmarks, JSON.stringify(next));
  return next;
}

export function loadResumeState(): ResumeState | null {
  const parsed = parseJsonSafe<unknown>(readStorageItem(STORAGE_KEYS.resumeState));
  if (typeof parsed !== 'object' || parsed === null) return null;

  const record = parsed as Record<string, unknown>;
  if (
    typeof record.reciterId !== 'string' ||
    record.reciterId.trim().length === 0 ||
    !isValidChapterId(record.chapterId) ||
    !isNonNegativeInt(record.verseIndex) ||
    typeof record.updatedAt !== 'number' ||
    !Number.isFinite(record.updatedAt)
  ) {
    return null;
  }

  return {
    reciterId: record.reciterId.trim(),
    chapterId: record.chapterId,
    verseIndex: record.verseIndex,
    updatedAt: record.updatedAt
  };
}

export function saveResumeState(state: Omit<ResumeState, 'updatedAt'>): void {
  const reciterId = state.reciterId.trim();
  if (reciterId.length === 0 || !isValidChapterId(state.chapterId)) {
    return;
  }

  const normalized: ResumeState = {
    reciterId,
    chapterId: state.chapterId,
    verseIndex: Math.max(0, Math.floor(state.verseIndex)),
    updatedAt: Date.now()
  };

  writeStorageItem(STORAGE_KEYS.resumeState, JSON.stringify(normalized));
}

function parseStrictPositiveInt(raw: string | null): number | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return undefined;
  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isSafeInteger(parsed) || parsed < 1) return undefined;
  return parsed;
}

export function readUrlRouteState(): UrlHashState {
  if (typeof window === 'undefined') return {};

  const result: UrlHashState = {};

  // 1. Clean path route: /2/255 or /2
  const segments = window.location.pathname
    .split('/')
    .map((s) => s.trim())
    .filter(Boolean);
  if (segments.length >= 1) {
    const pathSurah = parseStrictPositiveInt(segments[0]);
    if (pathSurah !== undefined && pathSurah <= MAX_CHAPTER_ID) {
      result.chapterId = pathSurah;
      if (segments.length >= 2) {
        const pathAyah = parseStrictPositiveInt(segments[1]);
        if (pathAyah !== undefined) {
          result.verseNumber = pathAyah;
        }
      }
    }
  }

  // 2. Query string params: ?surah=2&ayah=255&reciter=qdc-97
  if (window.location.search) {
    const q = new URLSearchParams(window.location.search);
    const qReciter = q.get('reciter')?.trim();
    if (qReciter) result.reciterId = qReciter;
    const qSurah = parseStrictPositiveInt(q.get('surah'));
    if (qSurah !== undefined && qSurah <= MAX_CHAPTER_ID) {
      result.chapterId = qSurah;
    }
    const qAyah = parseStrictPositiveInt(q.get('ayah'));
    if (qAyah !== undefined) {
      result.verseNumber = qAyah;
    }
  }

  // 3. Legacy hash deep links: #reciter=...&surah=2&ayah=255
  const rawHash = window.location.hash.replace(/^#/, '').trim();
  if (rawHash.length > 0 && rawHash.includes('=')) {
    const params = new URLSearchParams(rawHash);
    const reciter = params.get('reciter')?.trim();
    if (reciter) result.reciterId = reciter;
    const surah = parseStrictPositiveInt(params.get('surah'));
    if (surah !== undefined && surah <= MAX_CHAPTER_ID) {
      result.chapterId = surah;
    }
    const ayah = parseStrictPositiveInt(params.get('ayah'));
    if (ayah !== undefined) {
      result.verseNumber = ayah;
    }
  }

  return result;
}

export function readUrlHashState(): UrlHashState {
  return readUrlRouteState();
}

export function buildRelativeRoutePath(
  reciterId: string,
  chapterId: number,
  verseNumber: number,
  defaultReciterId = 'qdc-97'
): string {
  const cleanReciter = reciterId.trim();
  const basePath = verseNumber > 1 ? `/${chapterId}/${verseNumber}` : `/${chapterId}`;
  if (cleanReciter && cleanReciter !== defaultReciterId) {
    return `${basePath}?reciter=${encodeURIComponent(cleanReciter)}`;
  }
  return basePath;
}

export function buildShareableAyahUrl(
  reciterId: string,
  chapterId: number,
  verseNumber: number
): string {
  const origin =
    typeof window !== 'undefined' && window.location.origin.startsWith('http')
      ? window.location.origin
      : 'https://quran.mha.social';
  return `${origin}${buildRelativeRoutePath(reciterId, chapterId, verseNumber)}`;
}

export function syncUrlRoute(
  reciterId: string,
  chapterId: number,
  verseNumber: number,
  mode: 'push' | 'replace' = 'replace'
): void {
  if (typeof window === 'undefined') return;
  if (!isValidChapterId(chapterId) || !isPositiveInt(verseNumber)) return;

  const nextUrl = buildRelativeRoutePath(reciterId, chapterId, verseNumber);
  const currentUrl = `${window.location.pathname}${window.location.search}`;
  if (currentUrl === nextUrl && !window.location.hash) return;

  try {
    const state = { reciterId, chapterId, verseNumber };
    if (mode === 'push') {
      window.history.pushState(state, '', nextUrl);
    } else {
      window.history.replaceState(state, '', nextUrl);
    }
  } catch {
    // Ignore history API restrictions
  }
}

export function writeUrlHashState(
  reciterId: string,
  chapterId: number,
  verseNumber: number
): void {
  syncUrlRoute(reciterId, chapterId, verseNumber, 'replace');
}

function formatAyahForClipboard(params: CopyAyahParams): string {
  const lines: string[] = [];
  const arabic = params.arabic.trim();
  if (arabic.length > 0) {
    lines.push(arabic);
  }

  const meal = params.meal?.trim();
  if (meal && meal.length > 0) {
    lines.push('');
    lines.push(meal);
  }

  const mealSource = params.mealSource?.trim();
  const sourceSuffix = meal && mealSource ? ` (${mealSource})` : '';
  lines.push('');
  lines.push(`— ${params.surahName.trim()} ${params.verseNumber}${sourceSuffix}`);

  return lines.join('\n');
}

function fallbackExecCommandCopy(text: string): boolean {
  if (typeof document === 'undefined' || !document.body) {
    return false;
  }

  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.top = '-9999px';
  textarea.style.left = '-9999px';
  textarea.style.opacity = '0';

  const selection = document.getSelection();
  const savedRange =
    selection && selection.rangeCount > 0 ? selection.getRangeAt(0) : null;

  document.body.appendChild(textarea);
  let copied = false;
  try {
    textarea.focus({ preventScroll: true });
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    copied = document.execCommand('copy');
  } catch {
    copied = false;
  } finally {
    document.body.removeChild(textarea);
    if (selection && savedRange) {
      selection.removeAllRanges();
      selection.addRange(savedRange);
    }
  }

  return copied;
}

export async function copyAyahText(params: CopyAyahParams): Promise<boolean> {
  const formatted = formatAyahForClipboard(params);

  try {
    if (
      typeof navigator !== 'undefined' &&
      navigator.clipboard &&
      typeof navigator.clipboard.writeText === 'function'
    ) {
      await navigator.clipboard.writeText(formatted);
      return true;
    }
  } catch {
    // Fall through to legacy textarea copy fallback.
  }

  return fallbackExecCommandCopy(formatted);
}

export function loadQueue(): QueueItem[] {
  const parsed = parseJsonSafe<unknown>(readStorageItem(STORAGE_KEYS.surahQueue));
  if (!Array.isArray(parsed)) return [];
  const valid: QueueItem[] = [];
  for (const item of parsed) {
    if (typeof item !== 'object' || item === null) continue;
    const obj = item as Record<string, unknown>;
    if (
      typeof obj.id === 'string' &&
      isValidChapterId(obj.chapterId) &&
      isPositiveInt(obj.repeatCount)
    ) {
      valid.push({
        id: obj.id,
        chapterId: obj.chapterId,
        repeatCount: Math.min(99, obj.repeatCount)
      });
    }
  }
  return valid;
}

export function saveQueue(items: QueueItem[]): void {
  writeStorageItem(STORAGE_KEYS.surahQueue, JSON.stringify(items));
}
