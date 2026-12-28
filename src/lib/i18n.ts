import type { AccentColor, ArabicFontKey, MealFontKey, PatternStyle, ThemeMode } from '../types';

export interface UiStrings {
  appTagline: string;
  ayahNumberLabel: (n: number) => string;
  ayahSuffix: string;
  reciter: string;
  surah: string;
  language: string;
  settings: string;
  versesList: string;
  searchSurah: string;
  searchReciter: string;
  searchTranslation: string;
  showTranslation: string;
  showTransliteration: string;
  showWordTooltip: string;
  highlightLafzatullah: string;
  autoNextSurah: string;
  tvMode: string;
  showAyahStrip: string;
  showPattern: string;
  fontSize: string;
  arabicFontSize: string;
  mealFontSize: string;
  syncOffset: string;
  repeatAyah: string;
  repeatTooltipOff: string;
  repeatTooltipSurah: string;
  repeatTooltipAyah: (n: number) => string;
  repeatBadgeSurah: string;
  speed: string;
  volume: string;
  fullscreen: string;
  miniPlayer: string;
  themeLabel: string;
  themeCountLabel: string;
  accentLabel: string;
  arabicFontLabel: string;
  mealFontLabel: string;
  loading: string;
  audioError: string;
  retry: string;
  close: string;
  ayahs: string;
  wordClickHint: string;
  ayahModeHint: string;
  streamModeHint: string;
  bismillah: string;
  turkishGroup: string;
  featuredLangGroup: string;
  otherLanguagesGroup: string;
  modeWordSync: string;
  modeAyahSync: string;
  modeSurahStream: string;
  allFilter: string;
  favoritesFilter: string;
  bookmarksTab: string;
  surahVersesTab: string;
  surahListTab: string;
  queueTab: string;
  queueReadyPresets: string;
  queueEmpty: string;
  queueAddHint: string;
  queueClear: string;
  queueStart: string;
  queueActiveLabel: string;
  noBookmarks: string;
  noResults: string;
  searchVerse: string;
  surahsUnit: string;
  copied: string;
  copyAyah: string;
  bookmarkAyah: string;
  shareCardTitle: string;
  shareCardTooltip: string;
  shareDownloadPng: string;
  shareCopyImage: string;
  shareNative: string;
  shareCopyText: string;
  sharePlayerBar: string;
  shareMeal: string;
  shareSavedPng: string;
  shareCopiedImg: string;
  shareCopiedText: string;
  shareCopyLink: string;
  shareCopiedLink: string;
  ayahChunksLabel: string;
  chunkLabel: (current: number, total: number) => string;
  ayahStripAria: string;
  scrollLeft: string;
  scrollRight: string;
  playbackProgressAria: string;
  playLabel: string;
  pauseLabel: string;
  prevAyahLabel: string;
  nextAyahLabel: string;
  addFavorite: string;
  removeFavorite: string;
  goToAyah: (n: number) => string;
  fallbackReciterNote: string;
  removeBookmark: string;
  reciterFiltersAria: string;
  reportTooltip: string;
  reportTitle: string;
  reportCategoryLabel: string;
  reportNoteLabel: string;
  reportNotePlaceholder: string;
  reportSubmit: string;
  reportSubmitting: string;
  reportCopy: string;
  reportSavedBtn: (n: number) => string;
  reportSentMsg: string;
  reportSavedClipboardMsg: string;
  reportSavedOnlyMsg: string;
  reportCopiedMsg: string;
  reportCatSync: string;
  reportCatAudio: string;
  reportCatTranslation: string;
  reportCatScript: string;
  reportCatOther: string;
  tourReplayBtn: string;
  tourWelcomeTitle: string;
  tourWelcomeBody: string;
  tourStartBtn: string;
  tourSkipBtn: string;
  tourNextBtn: string;
  tourBackBtn: string;
  tourDoneBtn: string;
  tourSteps: Array<{ title: string; body: string }>;
  offlineHeading: string;
  offlineSaveSurah: string;
  offlineSaving: (done: number, total: number) => string;
  offlineSaved: string;
  offlineRemove: string;
  offlineClearAll: string;
  offlineCountLabel: (count: number) => string;
  offlineIndicator: string;
  offlineUnsupported: string;
  castButtonTitle: string;
  ambientModeTitle: string;
  ambientModeDesc: string;
  ambientFullscreenBtn: string;
  ambientExit: string;
  ambientHint: string;
  castDeviceTitle: string;
  castDeviceDesc: string;
  castVisualGuideTitle: string;
  castVisualGuideSteps: string;
  castAudioOnlyBtn: string;
  castNotFound: string;
  castUnsupported: string;
  castBlobNote: string;
  castConnected: string;
  wakeLockActive: string;
  aboutLink: string;
  aboutTitle: string;
  aboutSubtitle: string;
  aboutSourcesTitle: string;
  aboutSourceTextTitle: string;
  aboutSourceTextDesc: string;
  aboutSourceAudioTitle: string;
  aboutSourceAudioDesc: string;
  aboutSourceMealTitle: string;
  aboutSourceMealDesc: string;
  aboutSourceFontsTitle: string;
  aboutSourceFontsDesc: string;
  aboutPrivacyTitle: string;
  aboutPrivacyDesc: string;
  aboutShortcutsTitle: string;
  aboutReportBtn: string;
  themes: Record<ThemeMode, string>;
  patterns: Record<PatternStyle, string>;
  accents: Record<AccentColor, string>;
  arabicFonts: Record<ArabicFontKey, { label: string; sub: string }>;
  mealFonts: Record<MealFontKey, { label: string; sub: string }>;
}

const EN_STRINGS: UiStrings = {
  appTagline: 'Word-by-Word Quran Player',
  ayahNumberLabel: (n) => `Ayah ${n}`,
  ayahSuffix: '',
  reciter: 'Choose Reciter',
  surah: 'Choose Surah',
  language: 'Language & Translation',
  settings: 'Display & Settings',
  versesList: 'Verses',
  searchSurah: 'Search surah or jump (e.g. Ya-Sin, Rahman, 2:255)...',
  searchReciter: 'Search reciter, country or riwayah (Dosari, Maher, Al-Ossi)...',
  searchTranslation: 'Search language or translator (English, Arabic, German, Turkish)...',
  showTranslation: 'Show translation',
  showTransliteration: 'Show transliteration',
  showWordTooltip: 'Word meaning on hover',
  highlightLafzatullah: 'Mushaf crimson (Allah, Rabb, Rahman, Quran)',
  autoNextSurah: 'Auto-play next surah',
  tvMode: 'TV / Large Screen Mode',
  showAyahStrip: 'Ayah quick-jump strip',
  showPattern: 'Background Tezhip Pattern',
  fontSize: 'Text size',
  arabicFontSize: 'Arabic Text Size',
  mealFontSize: 'Translation Text Size',
  syncOffset: 'Audio sync offset',
  repeatAyah: 'Repeat',
  repeatTooltipOff: 'Repeat (Ayah 2x / 3x / Surah)',
  repeatTooltipSurah: 'Repeat Surah (on)',
  repeatTooltipAyah: (n) => `Repeat Ayah: ${n}x`,
  repeatBadgeSurah: 'Surah',
  speed: 'Playback speed',
  volume: 'Volume',
  fullscreen: 'Fullscreen',
  miniPlayer: 'Desktop Mini Player (Always on Top)',
  themeLabel: 'Theme',
  themeCountLabel: 'Theme (8 Presets)',
  accentLabel: 'Word Highlight Color',
  arabicFontLabel: 'Arabic Script (6 Fonts)',
  mealFontLabel: 'Translation Font',
  loading: 'Loading...',
  audioError: 'Audio could not be loaded. Check your connection and try again.',
  retry: 'Retry',
  close: 'Close',
  ayahs: 'verses',
  wordClickHint: 'Click any word to seek to it, or pick an ayah number below',
  ayahModeHint: 'Ayah-by-ayah sync — automatically advances smoothly to each verse',
  streamModeHint: 'Full-surah audio stream — navigate verses freely with arrows or the strip below',
  bismillah: 'بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ',
  turkishGroup: 'Turkish Translations',
  featuredLangGroup: 'Selected Language',
  otherLanguagesGroup: 'All Languages',
  modeWordSync: 'Word Sync',
  modeAyahSync: 'Ayah Sync',
  modeSurahStream: 'Full Surah',
  allFilter: 'All',
  favoritesFilter: 'Favorites',
  bookmarksTab: 'Bookmarks',
  surahVersesTab: 'This Surah',
  surahListTab: 'Surahs',
  queueTab: 'Queue',
  queueReadyPresets: 'Quick Playlists',
  queueEmpty: 'Your queue is empty. Tap + next to any surah to build a custom playlist (e.g. 3× Ya-Sin + 5× Al-Ikhlas).',
  queueAddHint: 'Add to queue',
  queueClear: 'Clear',
  queueStart: 'Start Queue',
  queueActiveLabel: 'Queue',
  noBookmarks: 'No bookmarked verses yet. Tap the bookmark icon to save any verse.',
  noResults: 'No results found.',
  searchVerse: 'Search verse number or text...',
  surahsUnit: 'surahs',
  copied: 'Ayah copied',
  copyAyah: 'Copy ayah',
  bookmarkAyah: 'Bookmark ayah',
  shareCardTitle: 'Share Verse Card · 16:9',
  shareCardTooltip: 'Share 16:9 Verse Card',
  shareDownloadPng: 'Download PNG (16:9 HD)',
  shareCopyImage: 'Copy Image',
  shareNative: 'Share',
  shareCopyText: 'Copy Text',
  sharePlayerBar: 'Player Bar',
  shareMeal: 'Translation',
  shareSavedPng: 'PNG card downloaded',
  shareCopiedImg: 'Image copied to clipboard',
  shareCopiedText: 'Verse text copied',
  shareCopyLink: 'Copy Link',
  shareCopiedLink: 'Direct verse link copied',
  ayahChunksLabel: 'Verse sections',
  chunkLabel: (cur, tot) => `Part ${cur} / ${tot}`,
  ayahStripAria: 'Quick ayah navigation',
  scrollLeft: 'Scroll left',
  scrollRight: 'Scroll right',
  playbackProgressAria: 'Playback progress',
  playLabel: 'Play',
  pauseLabel: 'Pause',
  prevAyahLabel: 'Previous Ayah',
  nextAyahLabel: 'Next Ayah',
  addFavorite: 'Add to favorites',
  removeFavorite: 'Remove from favorites',
  goToAyah: (n) => `Go to Ayah ${n}`,
  fallbackReciterNote: ' · (Plays with default reciter)',
  removeBookmark: 'Remove bookmark',
  reciterFiltersAria: 'Reciter filters',
  reportTooltip: 'Report Issue / Missing Data',
  reportTitle: 'Report Issue',
  reportCategoryLabel: 'Issue type',
  reportNoteLabel: 'Short note (optional)',
  reportNotePlaceholder: 'e.g. Highlight is slightly early on word 3, or translation typo...',
  reportSubmit: 'Submit Report',
  reportSubmitting: 'Sending...',
  reportCopy: 'Copy',
  reportSavedBtn: (n) => `Saved (${n})`,
  reportSentMsg: 'Report sent — thank you!',
  reportSavedClipboardMsg: 'Report saved and copied to clipboard — thank you!',
  reportSavedOnlyMsg: 'Report saved — thank you!',
  reportCopiedMsg: 'Report text copied to clipboard',
  reportCatSync: 'Word sync offset',
  reportCatAudio: 'Audio / recording issue',
  reportCatTranslation: 'Translation error',
  reportCatScript: 'Arabic script / harakat',
  reportCatOther: 'Other',
  tourReplayBtn: 'Replay Quick Tour',
  tourWelcomeTitle: 'Welcome to SurahCast',
  tourWelcomeBody:
    '53 reciters with 100% word-by-word sync and 46 languages. Would you like a 20-second guided tour of where everything is?',
  tourStartBtn: 'Start Quick Tour',
  tourSkipBtn: 'Skip for now',
  tourNextBtn: 'Next',
  tourBackBtn: 'Back',
  tourDoneBtn: 'Got it',
  tourSteps: [
    {
      title: 'Choose Reciter (53)',
      body: 'Every reciter supports 100% word-by-word highlighting. Tap the heart icon to pin your favorites to the top.'
    },
    {
      title: 'Surahs & Custom Queue',
      body: 'Search by name, number, or jump directly with 2:255. Open the Queue tab to build playlists like 3× Ya-Sin + 5× Al-Ikhlas.'
    },
    {
      title: '46 Languages & 62 Translations',
      body: 'Pick your preferred translation and scholar — all menus, settings, and controls switch to your language automatically.'
    },
    {
      title: 'Themes, Scripts & Text Size',
      body: 'Choose from 7 matte eye-friendly themes (including Pure Black), 6 Arabic scripts, separate Arabic & Translation sizes, and TV Mode.'
    },
    {
      title: 'Click Words, Drag & Share',
      body: 'Click any Arabic word to jump to that exact moment. Drag the ayah strip smoothly, toggle Ayah/Surah repeat, export 16:9 HD cards, or report issues.'
    }
  ],
  offlineHeading: 'Offline Listening (Cache)',
  offlineSaveSurah: 'Save current surah offline',
  offlineSaving: (done, total) => `Caching ${done}/${total}...`,
  offlineSaved: 'Saved offline on this device',
  offlineRemove: 'Remove',
  offlineClearAll: 'Clear offline cache',
  offlineCountLabel: (n) => `${n} surahs cached`,
  offlineIndicator: 'Offline mode',
  offlineUnsupported: 'Offline cache is unavailable in this browser.',
  castButtonTitle: 'Cast & Ambient Display',
  ambientModeTitle: 'Ambient / Cinema Mode',
  ambientModeDesc: 'Hides all controls for TV or second monitor with live clock & Hijri date',
  ambientFullscreenBtn: 'Ambient Fullscreen (TV)',
  ambientExit: 'Exit Ambient',
  ambientHint: 'Distraction-free full-screen view with Screen Wake Lock',
  castDeviceTitle: 'Cast to TV (Video + Audio)',
  castDeviceDesc: 'How to cast synced verses + audio to Chromecast, Smart TV, or Apple TV',
  castVisualGuideTitle: 'To cast both screen & audio to TV:',
  castVisualGuideSteps:
    '• Chrome / Edge (Chromecast): Menu (⋮) → Cast, save, and share → Cast tab, then tap Ambient Fullscreen.\n• Windows Smart TV (Miracast): Press Win + K to connect your TV.\n• Mac / iPhone / iPad: Use AirPlay Screen Mirroring.',
  castAudioOnlyBtn: 'Audio-only picker (AirPlay / Cast speaker)',
  castNotFound:
    'No nearby Cast / AirPlay audio speaker was detected by this browser. Use browser Menu (⋮) → Cast tab for full TV screen + audio.',
  castUnsupported:
    'Direct audio cast picker is unavailable in this browser. Use Menu (⋮) → Cast tab (Chrome/Edge) or Win + K / AirPlay Mirroring.',
  castBlobNote:
    'This surah is playing from offline device cache; use browser Menu (⋮) → Cast tab to cast both visuals and audio to TV.',
  castConnected: 'Audio device picker opened.',
  wakeLockActive: 'Screen awake',
  aboutLink: 'About & Data Sources',
  aboutTitle: 'About & Data Sources',
  aboutSubtitle: 'Distraction-free, word-by-word Quran recitation for desktop, mobile, and TV.',
  aboutSourcesTitle: 'Verified Data & Audio Sources',
  aboutSourceTextTitle: 'Quran Script & Word Meanings',
  aboutSourceTextDesc: 'Quran.com Foundation API & King Fahd Complex (KFGQPC Uthmanic Hafs).',
  aboutSourceAudioTitle: 'Recitations & Word-Sync',
  aboutSourceAudioDesc: 'Quran.com CDN (QDC), EveryAyah.com, and MP3Quran.net — 53 reciters with 100% word-by-word alignment.',
  aboutSourceMealTitle: 'Translations & Tafsir',
  aboutSourceMealDesc: '62 verified translations across 46 languages via AlQuran.cloud & Quran Foundation.',
  aboutSourceFontsTitle: 'Calligraphy Fonts',
  aboutSourceFontsDesc: 'Scheherazade New, KFGQPC Uthmanic Hafs, Me Quran, Amiri Quran, IndoPak Nastaleeq, and Noto Naskh Arabic.',
  aboutPrivacyTitle: 'Privacy & Local Storage',
  aboutPrivacyDesc: 'Zero ads, zero tracking cookies. Settings, bookmarks, queues, and offline cached surahs stay strictly on your device. Only optional issue reports are sent anonymously.',
  aboutShortcutsTitle: 'Keyboard Shortcuts',
  aboutReportBtn: 'Report Issue / Feedback',
  themes: {
    kiswah: 'Kaaba',
    oled: 'Pure Black',
    midnight: 'Midnight',
    emerald: 'Emerald',
    espresso: 'Espresso',
    burgundy: 'Burgundy',
    mushaf: 'Mushaf',
    ivory: 'Light'
  },
  patterns: {
    none: 'Off',
    kiswah: 'Kaaba',
    tezhip: 'Tezhip',
    girih: 'Girih'
  },
  accents: {
    gold: 'Gold',
    emerald: 'Emerald',
    sky: 'Sky',
    amber: 'Amber'
  },
  arabicFonts: {
    scheherazade: { label: 'Clear Naskh', sub: 'Open & airy harakat' },
    uthmantaha: { label: 'Uthman Taha', sub: 'Madinah Mushaf script' },
    mequran: { label: 'Me Quran', sub: 'Classic bold Mushaf' },
    amiri: { label: 'Classic Naskh', sub: 'Ottoman / Bulaq print' },
    alqalam: { label: 'Al-Qalam', sub: 'Indo-Pak bold script' },
    noto: { label: 'Modern Naskh', sub: 'Clean & balanced' }
  },
  mealFonts: {
    jakarta: { label: 'Modern', sub: 'Plus Jakarta' },
    lora: { label: 'Editorial', sub: 'Lora Serif' },
    inter: { label: 'Clean Sans', sub: 'Inter Sans' },
    merriweather: { label: 'Classic Print', sub: 'Merriweather' }
  }
};

const TR_STRINGS: UiStrings = {
  ...EN_STRINGS,
  appTagline: "Kelime Takipli Kur'an Dinleme",
  ayahNumberLabel: (n) => `${n}. Ayet`,
  ayahSuffix: '. Ayet',
  reciter: 'Hafız & Karî Seç',
  surah: 'Sure Seç',
  language: 'Dil ve Meal Kaynağı',
  settings: 'Görünüm & Ayarlar',
  versesList: 'Ayetler',
  searchSurah: 'Sure ara veya ayete atla (Yasin, Rahman, 2:255)...',
  searchReciter: 'İsim, ülke veya rivayet ara (Dosari, Mahir, Ussi, Subhi)...',
  searchTranslation: 'Dil veya meal kaynağı ara (Elmalılı, Diyanet, English, Deutsch)...',
  showTranslation: 'Meal göster',
  showTransliteration: 'Latin okunuş göster',
  showWordTooltip: 'Kelime anlamı (üzerine gelince)',
  highlightLafzatullah: 'Mushaf kırmızı vurgu (Allah, Rab, Rahmân, Kur’an)',
  autoNextSurah: 'Sure bitince sonrakine geç',
  tvMode: 'TV / Büyük Ekran Modu',
  showAyahStrip: 'Ayet atlama şeridi',
  showPattern: 'Arka plan tezhip deseni',
  fontSize: 'Yazı boyutu',
  arabicFontSize: 'Arapça Yazı Boyutu',
  mealFontSize: 'Meal Yazı Boyutu',
  syncOffset: 'Ses senkron ayarı',
  repeatAyah: 'Tekrar',
  repeatTooltipOff: 'Tekrar (Ayet 2x / 3x / Sure)',
  repeatTooltipSurah: 'Sureyi tekrarla (açık)',
  repeatTooltipAyah: (n) => `Ayet tekrarı: ${n}x`,
  repeatBadgeSurah: 'Sure',
  speed: 'Oynatma hızı',
  volume: 'Ses seviyesi',
  fullscreen: 'Tam ekran',
  miniPlayer: 'Masaüstü Mini Oynatıcı (Üstte Kalan)',
  themeLabel: 'Tema',
  themeCountLabel: 'Tema (8 Tema)',
  accentLabel: 'Kelime Vurgu Rengi',
  arabicFontLabel: 'Arapça Yazı Tipi (6 Hat)',
  mealFontLabel: 'Meal Yazı Tipi',
  loading: 'Yükleniyor...',
  audioError: 'Ses dosyası yüklenemedi. İnternet bağlantısını kontrol edip tekrar dene.',
  retry: 'Tekrar dene',
  close: 'Kapat',
  ayahs: 'ayet',
  wordClickHint: 'Kelimeye tıklayarak o ana, aşağıdaki numaralardan istediğin ayete atlayabilirsin',
  ayahModeHint: 'Ayet takipli mod — her ayet bittiğinde sonraki ayete otomatik geçer',
  streamModeHint: 'Tam sure akışı — dinlerken ok tuşları veya ayet şeridinden takip edebilirsin',
  turkishGroup: 'Türkçe Mealler',
  featuredLangGroup: 'Türkçe Mealler',
  otherLanguagesGroup: 'Diğer Diller',
  modeWordSync: 'Kelime Takipli',
  modeAyahSync: 'Ayet Takipli',
  modeSurahStream: 'Sure Akışı',
  allFilter: 'Tümü',
  favoritesFilter: 'Favoriler',
  bookmarksTab: 'Kayıtlı Ayetler',
  surahVersesTab: 'Bu Sure',
  surahListTab: 'Sureler',
  queueTab: 'Dinleme Sırası',
  queueReadyPresets: 'Hazır Listeler',
  queueEmpty: 'Sıra henüz boş. Surelerin yanındaki + butonuna basarak liste oluşturabilirsin (ör. 3× Yâsîn + 5× İhlâs).',
  queueAddHint: 'Sıraya ekle',
  queueClear: 'Temizle',
  queueStart: 'Sırayı Başlat',
  queueActiveLabel: 'Sıra',
  noBookmarks: 'Henüz kayıtlı ayet yok. Dinlerken yer imi ikonuna basarak ayet kaydedebilirsin.',
  noResults: 'Sonuç bulunamadı.',
  searchVerse: 'Ayet no veya kelime ara...',
  surahsUnit: 'sure',
  copied: 'Ayet kopyalandı',
  copyAyah: 'Ayeti kopyala',
  bookmarkAyah: 'Ayeti kaydet',
  shareCardTitle: 'Ayet Kartı Paylaş · 16:9',
  shareCardTooltip: '16:9 Ayet Kartı Paylaş',
  shareDownloadPng: 'PNG İndir (16:9 HD)',
  shareCopyImage: 'Görseli Kopyala',
  shareNative: 'Paylaş',
  shareCopyText: 'Metni Kopyala',
  sharePlayerBar: 'Oynatıcı Barı',
  shareMeal: 'Meal',
  shareSavedPng: 'PNG kartı indirildi',
  shareCopiedImg: 'Görsel panoya kopyalandı',
  shareCopiedText: 'Ayet metni kopyalandı',
  shareCopyLink: 'Linki Kopyala',
  shareCopiedLink: 'Ayet linki panoya kopyalandı',
  ayahChunksLabel: 'Ayet bölümleri',
  chunkLabel: (cur, tot) => `Bölüm ${cur} / ${tot}`,
  ayahStripAria: 'Ayetlere hızlı geçiş',
  scrollLeft: 'Sola kaydır',
  scrollRight: 'Sağa kaydır',
  playbackProgressAria: 'Oynatma ilerlemesi',
  playLabel: 'Oynat',
  pauseLabel: 'Duraklat',
  prevAyahLabel: 'Önceki Ayet',
  nextAyahLabel: 'Sonraki Ayet',
  addFavorite: 'Favoriye ekle',
  removeFavorite: 'Favoriden çıkar',
  goToAyah: (n) => `${n}. Ayet’e git`,
  fallbackReciterNote: ' · (Varsayılan karî ile açılır)',
  removeBookmark: 'Yer imini sil',
  reciterFiltersAria: 'Karî filtreleri',
  reportTooltip: 'Hata / Eksik Bildir',
  reportTitle: 'Hata / Eksik Bildir',
  reportCategoryLabel: 'Sorun türü',
  reportNoteLabel: 'Kısa açıklama (isteğe bağlı)',
  reportNotePlaceholder: 'Örn: 3. kelimede vurgu biraz erken geçiyor veya mealde yazım hatası var...',
  reportSubmit: 'Bildirimi Gönder',
  reportSubmitting: 'Gönderiliyor...',
  reportCopy: 'Kopyala',
  reportSavedBtn: (n) => `Kayıtlı (${n})`,
  reportSentMsg: 'Bildiriminiz iletildi — teşekkürler!',
  reportSavedClipboardMsg: 'Bildirim kaydedildi ve panoya kopyalandı — teşekkürler!',
  reportSavedOnlyMsg: 'Bildirim kaydedildi — teşekkürler!',
  reportCopiedMsg: 'Rapor metni panoya kopyalandı',
  reportCatSync: 'Kelime senkronu kayık',
  reportCatAudio: 'Ses / kayıt sorunu',
  reportCatTranslation: 'Meal / çeviri hatası',
  reportCatScript: 'Yazım / hareke sorunu',
  reportCatOther: 'Diğer',
  tourReplayBtn: 'Tanıtım Turunu Tekrar Göster',
  tourWelcomeTitle: 'SurahCast’e Hoş Geldiniz',
  tourWelcomeBody:
    '53 hafız ile %100 kelime takipli ve 46 dilde mealli Kur’an dinleme deneyimi. 20 saniyede neyin nerede olduğunu görmek ister misiniz?',
  tourStartBtn: 'Kısa Turu Başlat',
  tourSkipBtn: 'Şimdilik Geç',
  tourNextBtn: 'İleri',
  tourBackBtn: 'Geri',
  tourDoneBtn: 'Başlayalım',
  tourSteps: [
    {
      title: 'Hafız Seç (53 Hafız)',
      body: '53 seçkin hafızın tamamı kelime takipli. Sevdiğin hafızları kalp ikonuyla favorilere ekleyip en üste sabitleyebilirsin.'
    },
    {
      title: 'Sure Seç & Dinleme Sırası',
      body: 'Sure adı, numara ya da doğrudan 2:255 yazarak ayete atla. Dinleme Sırası sekmesinden 3× Yâsîn + 5× İhlâs gibi özel listeler oluştur.'
    },
    {
      title: '46 Dil & 62 Meal Kaynağı',
      body: 'Elmalılı, Diyanet veya 46 farklı dilden istediğin meali seç — tüm arayüz ve ayarlar seçtiğin dile otomatik geçer.'
    },
    {
      title: 'Tema, Hat & Yazı Boyutu',
      body: 'Simsiyah dahil 7 göz yormayan tema, 6 Arapça hat, ayrı Arapça & Meal yazı boyutu ve TV / Büyük Ekran modu burada.'
    },
    {
      title: 'Kelimeye Tıkla, Sürükle & Paylaş',
      body: 'Ekrandaki herhangi bir kelimeye tıklayarak o ana atla. Ayet şeridini basılı tutup sürükle, ayet/sure tekrarı aç, 16:9 HD kart indir veya hata bildir.'
    }
  ],
  offlineHeading: 'Çevrimdışı Dinleme (Önbellek)',
  offlineSaveSurah: 'Bu sureyi çevrimdışı kaydet',
  offlineSaving: (done, total) => `İndiriliyor ${done}/${total}...`,
  offlineSaved: 'Bu cihazda çevrimdışı hazır',
  offlineRemove: 'Kaldır',
  offlineClearAll: 'Önbelleği temizle',
  offlineCountLabel: (n) => `${n} sure çevrimdışı kayıtlı`,
  offlineIndicator: 'Çevrimdışı mod',
  offlineUnsupported: 'Bu tarayıcıda çevrimdışı önbellek desteklenmiyor.',
  castButtonTitle: 'Cast & Ambient Ekran Modu',
  ambientModeTitle: 'Ambient / Sinema Modu',
  ambientModeDesc: 'TV ve ikinci ekran için tüm butonları gizler; sade saat ve Hicri tarih gösterir',
  ambientFullscreenBtn: 'Tam Ekran Ambient (TV)',
  ambientExit: 'Ambient’tan Çık',
  ambientHint: 'Tam ekran odak görünümü + ekran uyku kilidi (Wake Lock)',
  castDeviceTitle: 'TV’ye Yansıt (Görüntü + Ses)',
  castDeviceDesc: 'Kelime takipli ekranı ve sesi Chromecast, Akıllı TV veya Apple TV’ye aktar',
  castVisualGuideTitle: 'TV’ye hem görüntü hem ses aktarmak için:',
  castVisualGuideSteps:
    '• Chrome / Edge (Chromecast): Sağ üst ⋮ → Yayınla, kaydet ve paylaş → Yayınla (Sekmeyi yayınla), ardından Tam Ekran Ambient açın.\n• Windows Akıllı TV (Miracast): Win + K ile TV’ye bağlanıp Tam Ekran Ambient açın.\n• Mac / iPhone / iPad: AirPlay Ekran Yansıtma kullanın.',
  castAudioOnlyBtn: 'Sadece ses aktar (AirPlay / Cast hoparlör)',
  castNotFound:
    'Tarayıcı yakında doğrudan ses alacak Cast / AirPlay hoparlör bulamadı. TV’ye görüntü + ses aktarmak için Chrome menüsü (⋮) → Yayınla seçeneğini kullanın.',
  castUnsupported:
    'Bu tarayıcıda doğrudan ses seçici desteklenmiyor. Görüntü + ses için Chrome/Edge menüsü (⋮) → Yayınla veya Win + K / AirPlay Yansıtma kullanabilirsiniz.',
  castBlobNote:
    'Bu sure çevrimdışı cihaz önbelleğinden çalıyor; TV’ye hem görüntü hem ses aktarmak için tarayıcı menüsü (⋮) → Yayınla seçeneğini kullanabilirsiniz.',
  castConnected: 'Ses cihazı seçici açıldı.',
  wakeLockActive: 'Ekran açık',
  aboutLink: 'Hakkında & Veri Kaynakları',
  aboutTitle: 'Hakkında & Veri Kaynakları',
  aboutSubtitle: 'Masaüstü, mobil ve TV için sade, reklamsız, kelime takipli Kur’an dinleme arayüzü.',
  aboutSourcesTitle: 'Doğrulanmış Veri & Ses Kaynakları',
  aboutSourceTextTitle: 'Mushaf Metni & Kelime Anlamları',
  aboutSourceTextDesc: 'Quran.com Foundation API ve Medine Mushafı (KFGQPC Uthmanic Hafs) hattı.',
  aboutSourceAudioTitle: 'Kıraat & Kelime Senkronizasyonu',
  aboutSourceAudioDesc: 'Quran.com CDN (QDC), EveryAyah.com ve MP3Quran.net — 53 hafızın tamamında %100 kelime takibi.',
  aboutSourceMealTitle: 'Mealler & Tefsir',
  aboutSourceMealDesc: 'Elmalılı Hamdi Yazır, Diyanet İşleri, Diyanet Vakfı dahil 46 dilde 62 doğrulanmış meal.',
  aboutSourceFontsTitle: 'Arapça Hat & Yazı Tipleri',
  aboutSourceFontsDesc: 'Scheherazade New, KFGQPC Osman Taha, Me Kur’an, Amiri Quran, IndoPak Nastaleeq ve Noto Naskh Arabic.',
  aboutPrivacyTitle: 'Gizlilik & Yerel Depolama',
  aboutPrivacyDesc: 'Sıfır reklam, sıfır takip çerezi. Ayarlarınız, yer imleriniz, dinleme sıranız ve çevrimdışı indirdiğiniz sureler yalnızca kendi cihazınızda saklanır. Yalnızca isteğe bağlı hata bildirimleri anonim iletilir.',
  aboutShortcutsTitle: 'Klavye Kısayolları',
  aboutReportBtn: 'Hata / Öneri Bildir',
  themes: {
    kiswah: 'Kâbe',
    oled: 'Simsiyah',
    midnight: 'Gece',
    emerald: 'Zümrüt',
    espresso: 'Tezhip',
    burgundy: 'Bordo',
    mushaf: 'Mushaf',
    ivory: 'Aydınlık'
  },
  patterns: {
    none: 'Kapalı',
    kiswah: 'Kâbe',
    tezhip: 'Tezhip',
    girih: 'Girih'
  },
  accents: {
    gold: 'Altın',
    emerald: 'Zümrüt',
    sky: 'Turkuaz',
    amber: 'Kehribar'
  },
  arabicFonts: {
    scheherazade: { label: 'Sade Nesih', sub: 'Açık, ferah & net hat' },
    uthmantaha: { label: 'Osman Taha', sub: 'Medine Mushafı hattı' },
    mequran: { label: 'Me Kur’an', sub: 'Klasik dolgun Mushaf' },
    amiri: { label: 'Klasik Nesih', sub: 'Osmanlı / Bulak baskı' },
    alqalam: { label: 'Al-Qalam', sub: 'Hint-Pak kalın & dolgun' },
    noto: { label: 'Modern Nesih', sub: 'Sade & dengeli' }
  },
  mealFonts: {
    jakarta: { label: 'Modern', sub: 'Plus Jakarta' },
    lora: { label: 'Kitap', sub: 'Lora Serif' },
    inter: { label: 'Net Okuma', sub: 'Inter Sans' },
    merriweather: { label: 'Klasik Baskı', sub: 'Merriweather' }
  }
};

const AR_STRINGS: UiStrings = {
  ...EN_STRINGS,
  appTagline: 'استماع للقرآن الكريم بتتبع الكلمة',
  ayahNumberLabel: (n) => `الآية ${n}`,
  ayahSuffix: ' · آية',
  reciter: 'اختر القارئ',
  surah: 'اختر السورة',
  language: 'اللغة والترجمة',
  settings: 'العرض والإعدادات',
  versesList: 'الآيات',
  searchSurah: 'ابحث عن سورة أو آية (يس، الرحمن، 2:255)...',
  searchReciter: 'ابحث عن قارئ أو دولة (الدوسري، ماهر، العوسي)...',
  searchTranslation: 'ابحث عن لغة أو ترجمة أو تفسير...',
  showTranslation: 'إظهار التفسير / الترجمة',
  showTransliteration: 'إظهار النطق اللاتيني',
  showWordTooltip: 'معنى الكلمة عند التمرير',
  highlightLafzatullah: 'تمييز المصحف بالأحمر (الله، رب، الرحمن، القرآن)',
  autoNextSurah: 'الانتقال للسورة التالية تلقائياً',
  tvMode: 'وضع التلفاز / الشاشة الكبيرة',
  showAyahStrip: 'شريط التنقل السريع بين الآيات',
  showPattern: 'زخرفة خلفية هادئة',
  fontSize: 'حجم الخط',
  arabicFontSize: 'حجم الخط العربي',
  mealFontSize: 'حجم خط التفسير / الترجمة',
  syncOffset: 'ضبط التزامن الصوتي',
  repeatAyah: 'تكرار',
  repeatTooltipOff: 'تكرار (آية 2× / 3× / السورة)',
  repeatTooltipSurah: 'تكرار السورة (مفعّل)',
  repeatTooltipAyah: (n) => `تكرار الآية: ${n}×`,
  repeatBadgeSurah: 'سورة',
  speed: 'سرعة التلاوة',
  volume: 'مستوى الصوت',
  fullscreen: 'ملء الشاشة',
  miniPlayer: 'المشغل المصغر (عائم)',
  themeLabel: 'المظهر',
  themeCountLabel: 'المظهر (8 ألوان)',
  accentLabel: 'لون تمييز الكلمة',
  arabicFontLabel: 'الخط العربي (6 خطوط)',
  mealFontLabel: 'خط الترجمة',
  loading: 'جارٍ التحميل...',
  audioError: 'تعذر تحميل الصوت. تحقق من الاتصال وحاول مجدداً.',
  retry: 'إعادة المحاولة',
  close: 'إغلاق',
  ayahs: 'آية',
  featuredLangGroup: 'اللغة المختارة',
  otherLanguagesGroup: 'جميع اللغات',
  modeWordSync: 'تتبع بالكلمة',
  modeAyahSync: 'تتبع بالآية',
  modeSurahStream: 'سورة كاملة',
  allFilter: 'الكل',
  favoritesFilter: 'المفضلة',
  bookmarksTab: 'المحفوظات',
  surahVersesTab: 'هذه السورة',
  surahListTab: 'السور',
  queueTab: 'قائمة التشغيل',
  queueReadyPresets: 'قوائم جاهزة',
  queueEmpty: 'القائمة فارغة. اضغط + بجانب أي سورة لإضافتها.',
  queueAddHint: 'إضافة للقائمة',
  queueClear: 'مسح',
  queueStart: 'بدء القائمة',
  queueActiveLabel: 'القائمة',
  noBookmarks: 'لا توجد آيات محفوظة بعد.',
  noResults: 'لا توجد نتائج.',
  searchVerse: 'ابحث برقم الآية أو كلمة...',
  surahsUnit: 'سورة',
  copied: 'تم نسخ الآية',
  copyAyah: 'نسخ الآية',
  bookmarkAyah: 'حفظ الآية',
  shareCardTitle: 'مشاركة بطاقة آية · 16:9',
  shareCardTooltip: 'مشاركة بطاقة آية 16:9',
  shareDownloadPng: 'تحميل PNG (16:9 HD)',
  shareCopyImage: 'نسخ الصورة',
  shareNative: 'مشاركة',
  shareCopyText: 'نسخ النص',
  sharePlayerBar: 'شريط التشغيل',
  shareMeal: 'التفسير / الترجمة',
  shareSavedPng: 'تم تحميل البطاقة',
  shareCopiedImg: 'تم نسخ الصورة',
  shareCopiedText: 'تم نسخ النص',
  shareCopyLink: 'نسخ الرابط',
  shareCopiedLink: 'تم نسخ رابط الآية',
  ayahChunksLabel: 'أقسام الآية',
  chunkLabel: (cur, tot) => `جزء ${cur} / ${tot}`,
  ayahStripAria: 'التنقل السريع بين الآيات',
  scrollLeft: 'تمرير لليسار',
  scrollRight: 'تمرير لليمين',
  playbackProgressAria: 'تقدم التلاوة',
  playLabel: 'تشغيل',
  pauseLabel: 'إيقاف مؤقت',
  prevAyahLabel: 'الآية السابقة',
  nextAyahLabel: 'الآية التالية',
  addFavorite: 'إضافة للمفضلة',
  removeFavorite: 'إزالة من المفضلة',
  goToAyah: (n) => `انتقل إلى الآية ${n}`,
  fallbackReciterNote: ' · (يُشغّل بالقارئ الافتراضي)',
  removeBookmark: 'حذف المحفوظة',
  reciterFiltersAria: 'تصفية القراء',
  reportTooltip: 'الإبلاغ عن خطأ أو ملاحظة',
  reportTitle: 'الإبلاغ عن خطأ',
  reportCategoryLabel: 'نوع المشكلة',
  reportNoteLabel: 'ملاحظة قصيرة (اختياري)',
  reportNotePlaceholder: 'مثال: التزامن متقدم قليلاً في الكلمة الثالثة...',
  reportSubmit: 'إرسال البلاغ',
  reportSubmitting: 'جارٍ الإرسال...',
  reportCopy: 'نسخ',
  reportSavedBtn: (n) => `المحفوظة (${n})`,
  reportSentMsg: 'تم إرسال البلاغ — شكراً لك!',
  reportSavedClipboardMsg: 'تم حفظ البلاغ ونسخه — شكراً لك!',
  reportSavedOnlyMsg: 'تم حفظ البلاغ — شكراً لك!',
  reportCopiedMsg: 'تم نسخ البلاغ',
  reportCatSync: 'تأخر أو تقدم التزامن',
  reportCatAudio: 'مشكلة في الصوت',
  reportCatTranslation: 'خطأ في الترجمة',
  reportCatScript: 'مشكلة في الرسم / التشكيل',
  reportCatOther: 'أخرى',
  tourReplayBtn: 'إعادة الجولة التعريفية',
  tourWelcomeTitle: 'مرحباً بك في SurahCast',
  tourWelcomeBody:
    '53 قارئاً بتتبع فوري كلمة بكلمة و46 لغة. هل ترغب في جولة سريعة (20 ثانية) للتعرف على أماكن الأدوات؟',
  tourStartBtn: 'ابدأ الجولة السريعة',
  tourSkipBtn: 'تخطي الآن',
  tourNextBtn: 'التالي',
  tourBackBtn: 'السابق',
  tourDoneBtn: 'لنبدأ',
  tourSteps: [
    {
      title: 'اختر القارئ (53 قارئاً)',
      body: 'جميع القراء يدعمون التتبع كلمة بكلمة. اضغط على القلب لتثبيت قرائك المفضلين في الأعلى.'
    },
    {
      title: 'السور وقائمة التشغيل',
      body: 'ابحث بالاسم أو الرقم أو اكتب 2:255 للانتقال الفوري، وأنشئ قوائم تشغيل مكررة من تبويب القائمة.'
    },
    {
      title: '46 لغة و62 ترجمة وتفسيراً',
      body: 'اختر التفسير أو الترجمة التي تفضلها — تتحول جميع القوائم والإعدادات تلقائياً إلى لغتك.'
    },
    {
      title: 'المظهر والخطوط وحجم النص',
      body: 'اختر من 7 ألوان مريحة للعين و6 خطوط قرآنية وتحكم بحجم النص العربي والترجمة بشكل مستقل.'
    },
    {
      title: 'انقر على الكلمة، اسحب وشارك',
      body: 'انقر أي كلمة للانتقال إليها فوراً، اسحب شريط الآيات، فعّل تكرار الآية أو السورة، أو حمّل بطاقة 16:9.'
    }
  ],
  offlineHeading: 'الاستماع دون إنترنت (التخزين المؤقت)',
  offlineSaveSurah: 'حفظ هذه السورة دون إنترنت',
  offlineSaving: (done, total) => `جارٍ الحفظ ${done}/${total}...`,
  offlineSaved: 'محفوظة للاستماع دون إنترنت',
  offlineRemove: 'إزالة',
  offlineClearAll: 'مسح التخزين المؤقت',
  offlineCountLabel: (n) => `${n} سورة محفوظة دون إنترنت`,
  offlineIndicator: 'وضع عدم الاتصال',
  castButtonTitle: 'البث والعرض السينمائي (Cast)',
  ambientModeTitle: 'وضع العرض السينمائي (Ambient)',
  ambientModeDesc: 'يخفي جميع الأزرار للتلفاز والشاشات الكبيرة مع الساعة والتاريخ الهجري',
  ambientFullscreenBtn: 'وضع Ambient بملء الشاشة',
  ambientExit: 'خروج',
  ambientHint: 'عرض هادئ بملء الشاشة مع منع إطفاء الشاشة',
  castDeviceTitle: 'بث الصوت (AirPlay / Chromecast)',
  castDeviceDesc: 'إرسال التلاوة إلى جهاز التلفاز أو مكبر الصوت القريب',
  wakeLockActive: 'الشاشة نشطة',
  aboutLink: 'حول التطبيق ومصادر البيانات',
  aboutTitle: 'حول التطبيق ومصادر البيانات',
  aboutSubtitle: 'تطبيق هادئ للاستماع للقرآن الكريم بتتبع فوري كلمة بكلمة.',
  aboutSourcesTitle: 'مصادر النصوص والتلاوات',
  aboutPrivacyTitle: 'الخصوصية والتخزين المحلي',
  aboutPrivacyDesc: 'بلا إعلانات وبلا تتبع. جميع الإعدادات والمحفوظات والسور المحملة تبقى على جهازك فقط.',
  aboutShortcutsTitle: 'اختصارات لوحة المفاتيح',
  aboutReportBtn: 'الإبلاغ عن خطأ أو اقتراح',
  themes: {
    kiswah: 'الكعبة',
    oled: 'أسود داكن',
    midnight: 'ليلي',
    emerald: 'زمردي',
    espresso: 'دافئ',
    burgundy: 'عنابي',
    mushaf: 'مصحف',
    ivory: 'فاتح'
  },
  patterns: {
    none: 'إيقاف',
    kiswah: 'الكعبة',
    tezhip: 'تذهيب',
    girih: 'زخرفة'
  },
  accents: {
    gold: 'ذهبي',
    emerald: 'زمردي',
    sky: 'سماوي',
    amber: 'كهرماني'
  }
};

const DE_STRINGS: UiStrings = {
  ...EN_STRINGS,
  appTagline: 'Koran hören · Wort-für-Wort',
  ayahNumberLabel: (n) => `Vers ${n}`,
  reciter: 'Rezitator wählen',
  surah: 'Sure wählen',
  language: 'Sprache & Übersetzung',
  settings: 'Anzeige & Einstellungen',
  versesList: 'Verse',
  searchSurah: 'Sure suchen oder springen (z. B. Yasin, 2:255)...',
  searchReciter: 'Rezitator oder Land suchen...',
  searchTranslation: 'Sprache oder Übersetzer suchen...',
  showTranslation: 'Übersetzung anzeigen',
  showTransliteration: 'Umschrift anzeigen',
  showWordTooltip: 'Wortbedeutung beim Zeigen',
  highlightLafzatullah: 'Mushaf-Rot (Allah, Rabb, Rahman, Koran)',
  autoNextSurah: 'Nächste Sure automatisch abspielen',
  tvMode: 'TV- / Großbildmodus',
  showAyahStrip: 'Schnellwahl-Leiste für Verse',
  showPattern: 'Dezentes Hintergrundmuster',
  arabicFontSize: 'Arabische Schriftgröße',
  mealFontSize: 'Übersetzungs-Schriftgröße',
  syncOffset: 'Audio-Synchronisierung',
  repeatTooltipOff: 'Wiederholen (Vers 2x / 3x / Sure)',
  repeatTooltipSurah: 'Sure wiederholen (an)',
  repeatTooltipAyah: (n) => `Vers wiederholen: ${n}x`,
  repeatBadgeSurah: 'Sure',
  speed: 'Geschwindigkeit',
  volume: 'Lautstärke',
  fullscreen: 'Vollbild',
  themeLabel: 'Design',
  themeCountLabel: 'Design (8 Themen)',
  bookmarkAyah: 'Vers speichern',
  shareCardTooltip: '16:9 Vers-Karte teilen',
  shareCopyLink: 'Link kopieren',
  shareCopiedLink: 'Vers-Link kopiert',
  ayahChunksLabel: 'Vers-Abschnitte',
  chunkLabel: (cur, tot) => `Teil ${cur} / ${tot}`,
  ayahStripAria: 'Schnellwahl für Verse',
  scrollLeft: 'Nach links scrollen',
  scrollRight: 'Nach rechts scrollen',
  playLabel: 'Abspielen',
  pauseLabel: 'Pause',
  prevAyahLabel: 'Vorheriger Vers',
  nextAyahLabel: 'Nächster Vers',
  goToAyah: (n) => `Zu Vers ${n}`,
  accentLabel: 'Wort-Hervorhebung',
  arabicFontLabel: 'Arabische Schrift (6 Stile)',
  mealFontLabel: 'Übersetzungs-Schriftart',
  loading: 'Wird geladen...',
  close: 'Schließen',
  ayahs: 'Verse',
  featuredLangGroup: 'Ausgewählte Sprache',
  otherLanguagesGroup: 'Alle Sprachen',
  modeWordSync: 'Wort-Sync',
  allFilter: 'Alle',
  favoritesFilter: 'Favoriten',
  bookmarksTab: 'Lesezeichen',
  surahVersesTab: 'Diese Sure',
  surahListTab: 'Suren',
  queueTab: 'Warteschlange',
  queueReadyPresets: 'Schnelllisten',
  queueClear: 'Leeren',
  queueStart: 'Starten',
  noResults: 'Keine Ergebnisse gefunden.',
  shareCardTitle: 'Vers-Karte teilen · 16:9',
  shareDownloadPng: 'PNG laden (16:9 HD)',
  shareCopyImage: 'Bild kopieren',
  shareCopyText: 'Text kopieren',
  sharePlayerBar: 'Player-Leiste',
  shareMeal: 'Übersetzung',
  reportTooltip: 'Fehler melden',
  reportTitle: 'Fehler melden',
  reportCategoryLabel: 'Problemart',
  reportNoteLabel: 'Kurze Notiz (optional)',
  reportSubmit: 'Meldung senden',
  reportCatSync: 'Wort-Sync verschoben',
  reportCatAudio: 'Audio-Problem',
  reportCatTranslation: 'Übersetzungsfehler',
  reportCatScript: 'Schrift / Zeichen',
  reportCatOther: 'Sonstiges',
  offlineHeading: 'Offline-Wiedergabe (Cache)',
  offlineSaveSurah: 'Aktuelle Sure offline speichern',
  offlineSaved: 'Offline verfügbar',
  offlineClearAll: 'Offline-Cache leeren',
  offlineIndicator: 'Offline-Modus',
  castButtonTitle: 'Cast & Ambient-Modus',
  ambientModeTitle: 'Ambient- / Kinomodus',
  ambientModeDesc: 'Blendet alle Bedienelemente für TV & Zweitbildschirm aus, mit Uhr & Hijri-Datum',
  ambientFullscreenBtn: 'Ambient-Vollbild (TV)',
  ambientExit: 'Beenden',
  castDeviceTitle: 'Auf Gerät streamen (AirPlay / Chromecast)',
  aboutLink: 'Über & Datenquellen',
  aboutTitle: 'Über & Datenquellen',
  aboutReportBtn: 'Problem / Feedback melden'
};

const FR_STRINGS: UiStrings = {
  ...EN_STRINGS,
  appTagline: 'Écoute du Coran · Mot à mot',
  ayahNumberLabel: (n) => `Verset ${n}`,
  reciter: 'Choisir le récitateur',
  surah: 'Choisir la sourate',
  language: 'Langue & Traduction',
  settings: 'Affichage & Paramètres',
  versesList: 'Versets',
  searchSurah: 'Rechercher une sourate (ex. Yasin, Rahman, 2:255)...',
  searchReciter: 'Rechercher un récitateur ou pays...',
  searchTranslation: 'Rechercher une langue ou traduction...',
  showTranslation: 'Afficher la traduction',
  showTransliteration: 'Afficher la phonétique',
  showWordTooltip: 'Sens du mot au survol',
  highlightLafzatullah: 'Rouge Mushaf (Allah, Rabb, Rahman, Coran)',
  autoNextSurah: 'Sourate suivante automatique',
  tvMode: 'Mode TV / Grand écran',
  showAyahStrip: 'Barre de saut rapide des versets',
  showPattern: 'Motif géométrique discret',
  arabicFontSize: 'Taille du texte arabe',
  mealFontSize: 'Taille de la traduction',
  syncOffset: 'Décalage de synchronisation',
  repeatTooltipOff: 'Répéter (Verset 2x / 3x / Sourate)',
  repeatTooltipSurah: 'Répéter la sourate (activé)',
  repeatTooltipAyah: (n) => `Répéter le verset : ${n}x`,
  repeatBadgeSurah: 'Sourate',
  speed: 'Vitesse',
  volume: 'Volume',
  fullscreen: 'Plein écran',
  themeLabel: 'Thème',
  themeCountLabel: 'Thème (8 styles)',
  bookmarkAyah: 'Enregistrer le verset',
  shareCardTooltip: 'Partager la carte 16:9',
  shareCopyLink: 'Copier le lien',
  shareCopiedLink: 'Lien du verset copié',
  ayahChunksLabel: 'Sections du verset',
  chunkLabel: (cur, tot) => `Partie ${cur} / ${tot}`,
  ayahStripAria: 'Navigation rapide des versets',
  scrollLeft: 'Défiler à gauche',
  scrollRight: 'Défiler à droite',
  playLabel: 'Lire',
  pauseLabel: 'Pause',
  prevAyahLabel: 'Verset précédent',
  nextAyahLabel: 'Verset suivant',
  goToAyah: (n) => `Aller au verset ${n}`,
  accentLabel: 'Couleur de surlignage',
  arabicFontLabel: 'Calligraphie arabe (6 polices)',
  mealFontLabel: 'Police de traduction',
  loading: 'Chargement...',
  close: 'Fermer',
  ayahs: 'versets',
  featuredLangGroup: 'Langue sélectionnée',
  otherLanguagesGroup: 'Toutes les langues',
  modeWordSync: 'Mot à mot',
  allFilter: 'Tous',
  favoritesFilter: 'Favoris',
  bookmarksTab: 'Signets',
  surahVersesTab: 'Cette sourate',
  surahListTab: 'Sourates',
  queueTab: 'File de lecture',
  queueReadyPresets: 'Listes rapides',
  queueClear: 'Effacer',
  queueStart: 'Lancer',
  noResults: 'Aucun résultat.',
  shareCardTitle: 'Partager la carte · 16:9',
  shareDownloadPng: 'Télécharger PNG (16:9 HD)',
  shareCopyImage: "Copier l'image",
  shareCopyText: 'Copier le texte',
  sharePlayerBar: 'Barre lecteur',
  shareMeal: 'Traduction',
  reportTooltip: 'Signaler un problème',
  reportTitle: 'Signaler un problème',
  reportCategoryLabel: 'Type de problème',
  reportNoteLabel: 'Note courte (optionnel)',
  reportSubmit: 'Envoyer',
  reportCatSync: 'Décalage mot à mot',
  reportCatAudio: 'Problème audio',
  reportCatTranslation: 'Erreur de traduction',
  reportCatScript: 'Écriture arabe',
  reportCatOther: 'Autre',
  offlineHeading: 'Écoute hors ligne (Cache)',
  offlineSaveSurah: 'Enregistrer cette sourate hors ligne',
  offlineSaved: 'Disponible hors ligne',
  offlineClearAll: 'Vider le cache hors ligne',
  offlineIndicator: 'Mode hors ligne',
  castButtonTitle: 'Cast & Mode Ambiant',
  ambientModeTitle: 'Mode Ambiant / Cinéma',
  ambientModeDesc: 'Masque tous les contrôles pour TV ou second écran avec heure et date hégirienne',
  ambientFullscreenBtn: 'Mode Ambiant Plein Écran',
  ambientExit: 'Quitter',
  castDeviceTitle: 'Diffuser (AirPlay / Chromecast)',
  aboutLink: 'À propos & Sources de données',
  aboutTitle: 'À propos & Sources de données',
  aboutReportBtn: 'Signaler un problème'
};

const ID_STRINGS: UiStrings = {
  ...EN_STRINGS,
  appTagline: "Al-Qur'an Kata per Kata",
  ayahNumberLabel: (n) => `Ayat ${n}`,
  reciter: 'Pilih Qari',
  surah: 'Pilih Surah',
  language: 'Bahasa & Terjemahan',
  settings: 'Tampilan & Pengaturan',
  versesList: 'Ayat',
  searchSurah: 'Cari surah atau ayat (Yasin, Rahman, 2:255)...',
  searchReciter: 'Cari nama qari atau negara...',
  searchTranslation: 'Cari bahasa atau terjemahan...',
  showTranslation: 'Tampilkan terjemahan',
  showTransliteration: 'Tampilkan transliterasi',
  showWordTooltip: 'Arti kata saat diarahkan',
  autoNextSurah: 'Lanjut surah berikutnya otomatis',
  tvMode: 'Mode TV / Layar Besar',
  showAyahStrip: 'Bilah lompat cepat ayat',
  showPattern: 'Pola latar belakang halus',
  arabicFontSize: 'Ukuran Teks Arab',
  mealFontSize: 'Ukuran Teks Terjemahan',
  syncOffset: 'Kalibrasi sinkron audio',
  repeatTooltipOff: 'Ulangi (Ayat 2x / 3x / Surah)',
  repeatTooltipSurah: 'Ulangi Surah (aktif)',
  repeatTooltipAyah: (n) => `Ulangi Ayat: ${n}x`,
  repeatBadgeSurah: 'Surah',
  speed: 'Kecepatan',
  volume: 'Volume',
  fullscreen: 'Layar penuh',
  themeCountLabel: 'Tema (8 Pilihan)',
  accentLabel: 'Warna Sorotan Kata',
  arabicFontLabel: 'Khat Arab (6 Font)',
  mealFontLabel: 'Font Terjemahan',
  loading: 'Memuat...',
  close: 'Tutup',
  ayahs: 'ayat',
  featuredLangGroup: 'Bahasa Terpilih',
  otherLanguagesGroup: 'Semua Bahasa',
  modeWordSync: 'Kata per Kata',
  allFilter: 'Semua',
  favoritesFilter: 'Favorit',
  bookmarksTab: 'Penanda',
  surahVersesTab: 'Surah Ini',
  surahListTab: 'Surah',
  queueTab: 'Antrean',
  queueReadyPresets: 'Daftar Cepat',
  queueClear: 'Hapus',
  queueStart: 'Mulai Antrean',
  noResults: 'Tidak ditemukan.',
  shareCardTitle: 'Bagikan Kartu Ayat · 16:9',
  shareDownloadPng: 'Unduh PNG (16:9 HD)',
  shareCopyImage: 'Salin Gambar',
  shareCopyText: 'Salin Teks',
  sharePlayerBar: 'Bilah Pemutar',
  shareMeal: 'Terjemahan',
  reportTooltip: 'Laporkan Kesalahan',
  reportTitle: 'Laporkan Kesalahan',
  reportCategoryLabel: 'Jenis masalah',
  reportNoteLabel: 'Catatan singkat (opsional)',
  reportSubmit: 'Kirim Laporan',
  reportCatSync: 'Sinkron kata meleset',
  reportCatAudio: 'Masalah audio',
  reportCatTranslation: 'Kesalahan terjemahan',
  reportCatScript: 'Teks / harakat Arab',
  reportCatOther: 'Lainnya'
};

const RU_STRINGS: UiStrings = {
  ...EN_STRINGS,
  appTagline: 'Коран · Пословное чтение',
  ayahNumberLabel: (n) => `Аят ${n}`,
  reciter: 'Выбрать чтеца',
  surah: 'Выбрать суру',
  language: 'Язык и перевод',
  settings: 'Оформление и настройки',
  versesList: 'Аяты',
  searchSurah: 'Поиск суры или аята (Ясин, 2:255)...',
  searchReciter: 'Поиск чтеца или страны...',
  searchTranslation: 'Поиск языка или перевода...',
  showTranslation: 'Показывать перевод',
  showTransliteration: 'Показывать транскрипцию',
  showWordTooltip: 'Значение слова при наведении',
  autoNextSurah: 'Автопереход к следующей суре',
  tvMode: 'Режим ТВ / Большой экран',
  showAyahStrip: 'Панель быстрого перехода',
  showPattern: 'Фоновый узор',
  arabicFontSize: 'Размер арабского текста',
  mealFontSize: 'Размер текста перевода',
  syncOffset: 'Синхронизация звука',
  repeatTooltipOff: 'Повтор (Аят 2x / 3x / Сура)',
  repeatTooltipSurah: 'Повтор суры (вкл)',
  repeatTooltipAyah: (n) => `Повтор аята: ${n}x`,
  repeatBadgeSurah: 'Сура',
  speed: 'Скорость',
  volume: 'Громкость',
  fullscreen: 'Полный экран',
  themeCountLabel: 'Тема (8 тем)',
  accentLabel: 'Цвет выделения слова',
  arabicFontLabel: 'Арабский шрифт (6 стилей)',
  mealFontLabel: 'Шрифт перевода',
  loading: 'Загрузка...',
  close: 'Закрыть',
  ayahs: 'аятов',
  featuredLangGroup: 'Выбранный язык',
  otherLanguagesGroup: 'Все языки',
  modeWordSync: 'По словам',
  allFilter: 'Все',
  favoritesFilter: 'Избранное',
  bookmarksTab: 'Закладки',
  surahVersesTab: 'Эта сура',
  surahListTab: 'Суры',
  queueTab: 'Очередь',
  queueReadyPresets: 'Готовые списки',
  queueClear: 'Очистить',
  queueStart: 'Запустить',
  noResults: 'Ничего не найдено.',
  shareCardTitle: 'Поделиться карточкой · 16:9',
  shareDownloadPng: 'Скачать PNG (16:9 HD)',
  shareCopyImage: 'Копировать картинку',
  shareCopyText: 'Копировать текст',
  sharePlayerBar: 'Панель плеера',
  shareMeal: 'Перевод',
  reportTooltip: 'Сообщить об ошибке',
  reportTitle: 'Сообщить об ошибке',
  reportCategoryLabel: 'Тип проблемы',
  reportNoteLabel: 'Краткий комментарий',
  reportSubmit: 'Отправить',
  reportCatSync: 'Сдвиг синхронизации',
  reportCatAudio: 'Проблема со звуком',
  reportCatTranslation: 'Ошибка в переводе',
  reportCatScript: 'Арабский текст',
  reportCatOther: 'Другое'
};

const ES_STRINGS: UiStrings = {
  ...EN_STRINGS,
  appTagline: 'Corán palabra por palabra',
  ayahNumberLabel: (n) => `Aleya ${n}`,
  reciter: 'Elegir recitador',
  surah: 'Elegir sura',
  language: 'Idioma y traducción',
  settings: 'Pantalla y ajustes',
  versesList: 'Aleyas',
  searchSurah: 'Buscar sura o aleya (Ya-Sin, 2:255)...',
  searchReciter: 'Buscar recitador o país...',
  searchTranslation: 'Buscar idioma o traductor...',
  showTranslation: 'Mostrar traducción',
  showTransliteration: 'Mostrar transliteración',
  showWordTooltip: 'Significado al pasar el cursor',
  autoNextSurah: 'Reproducir siguiente sura',
  tvMode: 'Modo TV / Pantalla grande',
  showAyahStrip: 'Barra rápida de aleyas',
  showPattern: 'Patrón geométrico sutil',
  arabicFontSize: 'Tamaño texto árabe',
  mealFontSize: 'Tamaño de traducción',
  syncOffset: 'Ajuste de sincronización',
  repeatTooltipOff: 'Repetir (Aleya 2x / 3x / Sura)',
  repeatTooltipSurah: 'Repetir sura (activo)',
  repeatTooltipAyah: (n) => `Repetir aleya: ${n}x`,
  repeatBadgeSurah: 'Sura',
  speed: 'Velocidad',
  volume: 'Volumen',
  fullscreen: 'Pantalla completa',
  themeCountLabel: 'Tema (8 estilos)',
  accentLabel: 'Color de resaltado',
  arabicFontLabel: 'Caligrafía árabe (6 fuentes)',
  mealFontLabel: 'Fuente de traducción',
  loading: 'Cargando...',
  close: 'Cerrar',
  ayahs: 'aleyas',
  featuredLangGroup: 'Idioma seleccionado',
  otherLanguagesGroup: 'Todos los idiomas',
  modeWordSync: 'Palabra a palabra',
  allFilter: 'Todos',
  favoritesFilter: 'Favoritos',
  bookmarksTab: 'Guardados',
  surahVersesTab: 'Esta sura',
  surahListTab: 'Suras',
  queueTab: 'Cola',
  queueReadyPresets: 'Listas rápidas',
  queueClear: 'Limpiar',
  queueStart: 'Iniciar cola',
  noResults: 'Sin resultados.',
  shareCardTitle: 'Compartir tarjeta · 16:9',
  shareDownloadPng: 'Descargar PNG (16:9 HD)',
  shareCopyImage: 'Copiar imagen',
  shareCopyText: 'Copiar texto',
  sharePlayerBar: 'Barra reproductor',
  shareMeal: 'Traducción',
  reportTooltip: 'Reportar un problema',
  reportTitle: 'Reportar un problema',
  reportCategoryLabel: 'Tipo de problema',
  reportNoteLabel: 'Nota breve (opcional)',
  reportSubmit: 'Enviar reporte',
  reportCatSync: 'Desfase de sincronización',
  reportCatAudio: 'Problema de audio',
  reportCatTranslation: 'Error de traducción',
  reportCatScript: 'Texto árabe',
  reportCatOther: 'Otro'
};

const UR_STRINGS: UiStrings = {
  ...AR_STRINGS,
  appTagline: 'لفظ بہ لفظ قرآن سماعت',
  ayahNumberLabel: (n) => `آیت ${n}`,
  reciter: 'قاری منتخب کریں',
  surah: 'سورۃ منتخب کریں',
  language: 'زبان اور ترجمہ',
  settings: 'ظاہری شکل اور ترتیبات',
  versesList: 'آیات',
  showTranslation: 'ترجمہ دکھائیں',
  arabicFontSize: 'عربی خط کا سائز',
  mealFontSize: 'ترجمہ کا سائز',
  autoNextSurah: 'اگلی سورۃ خودکار چلائیں',
  tvMode: 'ٹی وی / بڑی اسکرین موڈ',
  repeatBadgeSurah: 'سورۃ',
  reportTooltip: 'غلطی کی اطلاع دیں',
  reportTitle: 'غلطی کی اطلاع دیں',
  reportSubmit: 'اطلاع بھیجیں'
};

const AZ_STRINGS: UiStrings = {
  ...TR_STRINGS,
  appTagline: 'Sözbəsöz Quran dinləmə',
  reciter: 'Qari seçin',
  surah: 'Surə seçin',
  language: 'Dil və tərcümə',
  settings: 'Görünüş və ayarlar',
  versesList: 'Ayələr',
  showTranslation: 'Tərcüməni göstər',
  arabicFontSize: 'Ərəb mətni ölçüsü',
  mealFontSize: 'Tərcümə ölçüsü',
  featuredLangGroup: 'Seçilmiş dil',
  otherLanguagesGroup: 'Bütün dillər'
};

export function getUiStrings(langCode: string): UiStrings {
  switch (langCode) {
    case 'tr':
      return TR_STRINGS;
    case 'ar':
      return AR_STRINGS;
    case 'de':
      return DE_STRINGS;
    case 'fr':
      return FR_STRINGS;
    case 'id':
    case 'ms':
      return ID_STRINGS;
    case 'ru':
    case 'kk':
    case 'ky':
    case 'tt':
    case 'uk':
      return RU_STRINGS;
    case 'es':
      return ES_STRINGS;
    case 'ur':
      return UR_STRINGS;
    case 'az':
      return AZ_STRINGS;
    default:
      return EN_STRINGS;
  }
}
