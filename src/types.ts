export interface Chapter {
  id: number;
  nameArabic: string;
  nameSimple: string;
  nameTr: string;
  nameEn: string;
  versesCount: number;
  revelationPlace: string;
  bismillahPre: boolean;
}

export interface WordItem {
  position: number;
  text: string;
  meaningTr: string;
  meaningEn?: string;
  translit: string;
}

export interface VerseItem {
  verseNumber: number;
  verseKey: string;
  words: WordItem[];
  endMarker: string;
}

export interface SurahBundle {
  chapterNumber: number;
  verses: VerseItem[];
  translations: Record<string, Record<number, string>>;
}

/** [wordPosition (1-based), startMs, endMs] */
export type WordSegment = [number, number, number];

export interface VerseTiming {
  verseKey: string;
  verseNumber: number;
  fromMs: number;
  toMs: number;
  segments: WordSegment[];
}

export interface ReciterTiming {
  reciterId: number;
  chapterNumber: number;
  audioUrl: string;
  durationMs: number;
  verses: VerseTiming[];
}

export type EaTimingMap = Record<string, Record<string, WordSegment[]>>;

/**
 * Full-surah word timing entry: [ayahFromMs, ayahToMs, segmentsWithRelativeMs]
 * where each segment is [wordPos1Based, relStartMs, relEndMs] relative to ayahFromMs.
 */
export type SurahTimingEntry = [number, number, WordSegment[]];
export type SurahTimingMap = Record<string, SurahTimingEntry[]>;

export type ReciterMode = 'word-sync' | 'ayah-sync' | 'surah-stream';

export interface ReciterInfo {
  id: string;
  name: string;
  arabicName: string;
  mode: ReciterMode;
  qdcId: number | null;
  everyAyahFolder: string | null;
  eaTimingFile?: string | null;
  mp3QuranServer: string | null;
  surahTimingFile?: string | null;
  availableSurahs: number[] | null;
  style: string;
  riwayah: string;
  country: string;
  recordingNote: string;
  featured: boolean;
}

export interface TranslationOption {
  id: string;
  langCode: string;
  languageName: string;
  languageNameEn: string;
  sourceShort: string;
  sourceFull: string;
  edition: string;
  note?: string;
  noteEn?: string;
  rtl?: boolean;
}

export type ThemeMode =
  | 'kiswah'
  | 'oled'
  | 'midnight'
  | 'emerald'
  | 'espresso'
  | 'burgundy'
  | 'mushaf'
  | 'ivory';

export type AccentColor = 'gold' | 'emerald' | 'sky' | 'amber';

export type ArabicFontKey =
  | 'scheherazade'
  | 'uthmantaha'
  | 'mequran'
  | 'amiri'
  | 'alqalam'
  | 'noto';

export type MealFontKey = 'jakarta' | 'lora' | 'inter' | 'merriweather';

export type PatternStyle = 'none' | 'kiswah' | 'tezhip' | 'andalus' | 'girih';

export interface QueueItem {
  id: string;
  chapterId: number;
  repeatCount: number;
}

export interface AppSettings {
  theme: ThemeMode;
  accent: AccentColor;
  arabicFont: ArabicFontKey;
  mealFont: MealFontKey;
  translationId: string;
  showTranslation: boolean;
  showTransliteration: boolean;
  showWordTooltip: boolean;
  highlightLafzatullah: boolean;
  showPattern: boolean;
  patternStyle: PatternStyle;
  showAyahStrip: boolean;
  autoNextSurah: boolean;
  tvMode: boolean;
  fontScale: number; // 0.85 to 1.6 (Arabic)
  mealFontScale: number; // 0.75 to 1.5 (Meal)
  playbackRate: number; // 0.75 | 1 | 1.25 | 1.5
  volume: number; // 0 to 1
  muted: boolean;
  /** 1 = normal (off), 2 = 2x ayah repeat, 3 = 3x ayah repeat, 'surah' = repeat entire surah */
  repeatCount: 1 | 2 | 3 | 'surah';
  syncOffsetMs: number; // -300 to +300 ms fine calibration
}
