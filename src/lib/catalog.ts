import type { Chapter, ReciterInfo, TranslationOption } from '../types';
export { getUiStrings, type UiStrings } from './i18n';

export const FALLBACK_RECITERS: ReciterInfo[] = [
  {
    id: 'qdc-97',
    name: 'Yasser Al-Dosari',
    arabicName: 'ياسر الدوسري',
    mode: 'word-sync',
    qdcId: null,
    everyAyahFolder: 'Yasser_Ad-Dussary_128kbps',
    eaTimingFile: './data/ea-timings/qdc-97.json',
    mp3QuranServer: null,
    surahTimingFile: null,
    availableSurahs: null,
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Suudi Arabistan',
    recordingNote: 'MMS Hassas Kelime Takipli (128kbps)',
    featured: true
  },
  {
    id: 'qdc-7',
    name: 'Mishary Rashid Alafasy',
    arabicName: 'مشاري راشد العفاسي',
    mode: 'word-sync',
    qdcId: 7,
    everyAyahFolder: null,
    mp3QuranServer: null,
    availableSurahs: null,
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Kuveyt',
    recordingNote: 'Stüdyo · Kelime Takipli',
    featured: true
  },
  {
    id: 'qdc-6',
    name: 'Mahmoud Khalil Al-Husary',
    arabicName: 'محمود خليل الحصري',
    mode: 'word-sync',
    qdcId: 6,
    everyAyahFolder: null,
    mp3QuranServer: null,
    availableSurahs: null,
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Mısır',
    recordingNote: 'Stüdyo · Kelime Takipli',
    featured: true
  },
  {
    id: 'qdc-9',
    name: 'Mohamed Siddiq Al-Minshawi',
    arabicName: 'محمد صديق المنشاوي',
    mode: 'word-sync',
    qdcId: 9,
    everyAyahFolder: null,
    mp3QuranServer: null,
    availableSurahs: null,
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Mısır',
    recordingNote: 'Stüdyo · Kelime Takipli',
    featured: true
  }
];

export const POPULAR_SHORTCUTS: Array<{
  labelTr: string;
  labelEn: string;
  labelAr: string;
  chapterId: number;
  verseNumber?: number;
}> = [
  { labelTr: 'Yâsîn', labelEn: 'Ya-Sin', labelAr: 'يس', chapterId: 36 },
  { labelTr: 'Mülk', labelEn: 'Al-Mulk', labelAr: 'الملك', chapterId: 67 },
  { labelTr: 'Rahmân', labelEn: 'Ar-Rahman', labelAr: 'الرحمن', chapterId: 55 },
  { labelTr: 'Vâkıa', labelEn: "Al-Waqi'ah", labelAr: 'الواقعة', chapterId: 56 },
  { labelTr: 'Kehf', labelEn: 'Al-Kahf', labelAr: 'الكهف', chapterId: 18 },
  { labelTr: 'Fetih', labelEn: 'Al-Fath', labelAr: 'الفتح', chapterId: 48 },
  { labelTr: 'Fâtiha', labelEn: 'Al-Fatihah', labelAr: 'الفاتحة', chapterId: 1 },
  { labelTr: 'Âyetel Kürsî', labelEn: 'Ayatul Kursi', labelAr: 'آية الكرسي', chapterId: 2, verseNumber: 255 }
];

export function getShortcutLabel(
  item: (typeof POPULAR_SHORTCUTS)[number],
  langCode: string
): string {
  if (langCode === 'tr' || langCode === 'az') return item.labelTr;
  if (langCode === 'ar' || langCode === 'ur') return item.labelAr;
  return item.labelEn;
}

/**
 * 46 languages · 62 live-verified scholarly Quran translations (0 failures).
 */
export const TRANSLATIONS: TranslationOption[] = [
  // Türkçe — 4 seçkin kaynak
  {
    id: 'tr-elmalili',
    langCode: 'tr',
    languageName: 'Türkçe',
    languageNameEn: 'Turkish',
    sourceShort: 'Elmalılı Hamdi',
    sourceFull: 'Elmalılı M. Hamdi Yazır Meali',
    edition: 'tur-elmalilihamdiya',
    note: 'Klasik edebi üslup',
    noteEn: 'Classic literary Turkish'
  },
  {
    id: 'tr-diyanetvakfi',
    langCode: 'tr',
    languageName: 'Türkçe',
    languageNameEn: 'Turkish',
    sourceShort: 'Diyanet Vakfı',
    sourceFull: 'Türkiye Diyanet Vakfı Meali',
    edition: 'tur-diyanetvakfi',
    note: 'Ayet ayet sade ve net',
    noteEn: 'Clear verse-by-verse Turkish'
  },
  {
    id: 'tr-diyanet',
    langCode: 'tr',
    languageName: 'Türkçe',
    languageNameEn: 'Turkish',
    sourceShort: 'Diyanet İşleri',
    sourceFull: 'Diyanet İşleri Başkanlığı Meali',
    edition: 'tur-diyanetisleri',
    note: 'Resmi Diyanet meali',
    noteEn: 'Official Turkish Presidency edition'
  },
  {
    id: 'tr-suatyildirim',
    langCode: 'tr',
    languageName: 'Türkçe',
    languageNameEn: 'Turkish',
    sourceShort: 'Suat Yıldırım',
    sourceFull: 'Prof. Dr. Suat Yıldırım Meali',
    edition: 'tur-suatyildirim',
    note: 'Akıcı ve açıklayıcı',
    noteEn: 'Fluent & explanatory'
  },
  // English — 4 gold-standard translations
  {
    id: 'en-khattab',
    langCode: 'en',
    languageName: 'English',
    languageNameEn: 'English',
    sourceShort: 'Mustafa Khattab',
    sourceFull: 'Dr. Mustafa Khattab — The Clear Quran',
    edition: 'eng-mustafakhattaba',
    note: 'Modern, akıcı ve en çok tercih edilen',
    noteEn: 'Modern, clear & widely loved'
  },
  {
    id: 'en-sahih',
    langCode: 'en',
    languageName: 'English',
    languageNameEn: 'English',
    sourceShort: 'Saheeh International',
    sourceFull: 'Saheeh International',
    edition: 'eng-ummmuhammad',
    note: 'Doğru ve yaygın standart çeviri',
    noteEn: 'Accurate & widely trusted standard'
  },
  {
    id: 'en-haleem',
    langCode: 'en',
    languageName: 'English',
    languageNameEn: 'English',
    sourceShort: 'Abdel Haleem',
    sourceFull: 'M.A.S. Abdel Haleem (Oxford)',
    edition: 'eng-abdelhaleem',
    note: 'Akademik, sade ve akıcı',
    noteEn: 'Oxford scholarly & fluent'
  },
  {
    id: 'en-yusufali',
    langCode: 'en',
    languageName: 'English',
    languageNameEn: 'English',
    sourceShort: 'Yusuf Ali',
    sourceFull: 'Abdullah Yusuf Ali',
    edition: 'eng-abdullahyusufal',
    note: 'Klasik edebi İngilizce',
    noteEn: 'Classic literary English'
  },
  // العربية — 2 klasik tefsir
  {
    id: 'ar-muyassar',
    langCode: 'ar',
    languageName: 'العربية',
    languageNameEn: 'Arabic',
    sourceShort: 'التفسير الميسر',
    sourceFull: 'التفسير الميسر (مجمع الملك فهد)',
    edition: 'ara-kingfahadquranc',
    note: 'Sade ve yetkin tefsir',
    noteEn: 'King Fahd Complex simplified tafsir',
    rtl: true
  },
  {
    id: 'ar-jalalayn',
    langCode: 'ar',
    languageName: 'العربية',
    languageNameEn: 'Arabic',
    sourceShort: 'تفسير الجلالين',
    sourceFull: 'تفسير الجلالين',
    edition: 'ara-jalaladdinalmah',
    note: 'Klasik Celâleyn tefsiri',
    noteEn: 'Classic Tafsir al-Jalalayn',
    rtl: true
  },
  // Deutsch
  {
    id: 'de-bubenheim',
    langCode: 'de',
    languageName: 'Deutsch',
    languageNameEn: 'German',
    sourceShort: 'Bubenheim & Elyas',
    sourceFull: 'Frank Bubenheim & Nadeem Elyas',
    edition: 'deu-frankbubenheima',
    note: 'Medine Mushaf Kurumu standart meali',
    noteEn: 'King Fahd Complex standard German'
  },
  {
    id: 'de-aburida',
    langCode: 'de',
    languageName: 'Deutsch',
    languageNameEn: 'German',
    sourceShort: 'Abu Rida',
    sourceFull: 'Abu Rida Muhammad ibn Ahmad',
    edition: 'deu-aburidamuhammad',
    note: 'Klasik Almanca meal',
    noteEn: 'Classic German translation'
  },
  // Français
  {
    id: 'fr-hamidullah',
    langCode: 'fr',
    languageName: 'Français',
    languageNameEn: 'French',
    sourceShort: 'Hamidullah',
    sourceFull: 'Muhammad Hamidullah',
    edition: 'fra-muhammadhamidul',
    note: 'En meşhur klasik Fransızca meal',
    noteEn: 'Classic reference French edition'
  },
  {
    id: 'fr-maash',
    langCode: 'fr',
    languageName: 'Français',
    languageNameEn: 'French',
    sourceShort: 'Rashid Maash',
    sourceFull: 'Rashid Maash',
    edition: 'fra-rashidmaash',
    note: 'Modern ve anlaşılır',
    noteEn: 'Clear modern French'
  },
  // Bahasa Indonesia
  {
    id: 'id-kemenag',
    langCode: 'id',
    languageName: 'Bahasa Indonesia',
    languageNameEn: 'Indonesian',
    sourceShort: 'Kemenag RI',
    sourceFull: 'Kementerian Agama RI',
    edition: 'ind-indonesianislam',
    note: 'Resmi Endonezya Diyanet meali',
    noteEn: 'Official Indonesian Ministry edition'
  },
  {
    id: 'id-kingfahd',
    langCode: 'id',
    languageName: 'Bahasa Indonesia',
    languageNameEn: 'Indonesian',
    sourceShort: 'King Fahd Complex',
    sourceFull: 'Kompleks Raja Fahd Madinah',
    edition: 'ind-kingfahdcomplex',
    note: 'Medine Mushaf Kurumu meali',
    noteEn: 'King Fahd Complex Madinah'
  },
  // اردو
  {
    id: 'ur-jalandhry',
    langCode: 'ur',
    languageName: 'اردو',
    languageNameEn: 'Urdu',
    sourceShort: 'فتح محمد جالندھری',
    sourceFull: 'مولانا فتح محمد جالندھری',
    edition: 'urd-fatehmuhammadja',
    note: 'Klasik standart Urduca meal',
    noteEn: 'Classic standard Urdu',
    rtl: true
  },
  {
    id: 'ur-maududi',
    langCode: 'ur',
    languageName: 'اردو',
    languageNameEn: 'Urdu',
    sourceShort: 'تفہیم القرآن',
    sourceFull: 'ابوالاعلیٰ مودودی',
    edition: 'urd-abulaalamaududi',
    note: 'Tefhimü’l-Kur’an',
    noteEn: 'Tafhim al-Quran',
    rtl: true
  },
  // Русский
  {
    id: 'ru-kuliev',
    langCode: 'ru',
    languageName: 'Русский',
    languageNameEn: 'Russian',
    sourceShort: 'Э. Кулиев',
    sourceFull: 'Эльмир Кулиев',
    edition: 'rus-elmirkuliev',
    note: 'En yaygın ve güvenilir Rusça meal',
    noteEn: 'Widely trusted Russian standard'
  },
  {
    id: 'ru-abuadel',
    langCode: 'ru',
    languageName: 'Русский',
    languageNameEn: 'Russian',
    sourceShort: 'Абу Адель',
    sourceFull: 'Абу Адель',
    edition: 'rus-abuadel',
    note: 'Açıklamalı akıcı meal',
    noteEn: 'Explanatory fluent Russian'
  },
  // Español
  {
    id: 'es-garcia',
    langCode: 'es',
    languageName: 'Español',
    languageNameEn: 'Spanish',
    sourceShort: 'Isa García',
    sourceFull: 'Muhammad Isa García',
    edition: 'spa-muhammadisagarc',
    note: 'Modern ve yetkin İspanyolca',
    noteEn: 'Modern authoritative Spanish'
  },
  {
    id: 'es-cortes',
    langCode: 'es',
    languageName: 'Español',
    languageNameEn: 'Spanish',
    sourceShort: 'Julio Cortés',
    sourceFull: 'Julio Cortés',
    edition: 'spa-juliocortes',
    note: 'Akademik klasik çeviri',
    noteEn: 'Classic academic Spanish'
  },
  // فارسی
  {
    id: 'fa-ghomshei',
    langCode: 'fa',
    languageName: 'فارسی',
    languageNameEn: 'Persian (Farsi)',
    sourceShort: 'الهی قمشه‌ای',
    sourceFull: 'مهدی الهی قمشه‌ای',
    edition: 'fas-mahdielahighoms',
    note: 'Klasik edebi Farsça meal',
    noteEn: 'Classic literary Persian',
    rtl: true
  },
  {
    id: 'fa-ansarian',
    langCode: 'fa',
    languageName: 'فارسی',
    languageNameEn: 'Persian (Farsi)',
    sourceShort: 'حسین انصاریان',
    sourceFull: 'حسین انصاریان',
    edition: 'fas-hussainansarian',
    note: 'Akıcı çağdaş Farsça meal',
    noteEn: 'Fluent contemporary Persian',
    rtl: true
  },
  // বাংলা
  {
    id: 'bn-muhiuddin',
    langCode: 'bn',
    languageName: 'বাংলা',
    languageNameEn: 'Bengali',
    sourceShort: 'মহিউদ্দীন খান',
    sourceFull: 'মাওলানা মহিউদ্দীন খান',
    edition: 'ben-muhiuddinkhan',
    note: 'En yaygın Bengalce meal',
    noteEn: 'Most widely read Bengali'
  },
  {
    id: 'bn-zakaria',
    langCode: 'bn',
    languageName: 'বাংলা',
    languageNameEn: 'Bengali',
    sourceShort: 'আবু বকর যাকারিয়া',
    sourceFull: 'ড. আবু বকর মুহাম্মাদ যাকারিয়া',
    edition: 'ben-abubakrzakaria',
    note: 'Medine Kurumu onaylı',
    noteEn: 'King Fahd Complex approved'
  },
  // Azərbaycanca
  {
    id: 'az-mammadaliyev',
    langCode: 'az',
    languageName: 'Azərbaycanca',
    languageNameEn: 'Azerbaijani',
    sourceShort: 'Məmmədəliyev & Bünyadov',
    sourceFull: 'Vasim Məmmədəliyev və Ziya Bünyadov',
    edition: 'aze-vasimmammadaliy',
    note: 'Klasik akademik Azerbaycan meali',
    noteEn: 'Classic academic Azerbaijani'
  },
  {
    id: 'az-musayev',
    langCode: 'az',
    languageName: 'Azərbaycanca',
    languageNameEn: 'Azerbaijani',
    sourceShort: 'Əlixan Musayev',
    sourceFull: 'Əlixan Musayev',
    edition: 'aze-alikhanmusayev',
    note: 'Akıcı ve sade',
    noteEn: 'Clear & fluent Azerbaijani'
  },
  // Turkic, Central Asian & Middle Eastern Languages
  {
    id: 'uz-yusuf',
    langCode: 'uz',
    languageName: 'Oʻzbekcha',
    languageNameEn: 'Uzbek',
    sourceShort: 'Muhammad Sodiq',
    sourceFull: 'Shayx Muhammad Sodiq Muhammad Yusuf',
    edition: 'uzb-muhammadsodikmu',
    note: 'Özbekistan standart meali',
    noteEn: 'Widely trusted Uzbek translation'
  },
  {
    id: 'kk-altai',
    langCode: 'kk',
    languageName: 'Қазақша',
    languageNameEn: 'Kazakh',
    sourceShort: 'Халифа Алтай',
    sourceFull: 'Халифа Алтай',
    edition: 'kaz-khalifahaltai',
    note: 'Klasik Kazakça meal',
    noteEn: 'Standard Kazakh translation'
  },
  {
    id: 'ky-hakimov',
    langCode: 'ky',
    languageName: 'Кыргызча',
    languageNameEn: 'Kyrgyz',
    sourceShort: 'Шамсуддин Хакимов',
    sourceFull: 'Шамсуддин Хакимов',
    edition: 'kir-shamsaldinhakim',
    note: 'Kırgızca meal',
    noteEn: 'Kyrgyz translation'
  },
  {
    id: 'tt-nugman',
    langCode: 'tt',
    languageName: 'Татарча',
    languageNameEn: 'Tatar',
    sourceShort: 'Якуб ибн Ногман',
    sourceFull: 'Якуб ибн Ногман',
    edition: 'tat-yakubibnnugman',
    note: 'Tatarca meal',
    noteEn: 'Tatar translation'
  },
  {
    id: 'ug-saleh',
    langCode: 'ug',
    languageName: 'ئۇيغۇرچە',
    languageNameEn: 'Uyghur',
    sourceShort: 'مۇھەممەد سالىھ',
    sourceFull: 'مۇھەممەد سالىھ داموللا',
    edition: 'uig-muhammadsaleh',
    note: 'Uygurca standart meal',
    noteEn: 'Standard Uyghur translation',
    rtl: true
  },
  {
    id: 'tg-ayati',
    langCode: 'tg',
    languageName: 'Тоҷикӣ',
    languageNameEn: 'Tajik',
    sourceShort: 'Абдулмуҳаммад Оятӣ',
    sourceFull: 'Абдулмуҳаммад Оятӣ',
    edition: 'tgk-abdolmohammaday',
    note: 'Tacikçe meal',
    noteEn: 'Tajik translation'
  },
  {
    id: 'ku-amin',
    langCode: 'ku',
    languageName: 'کوردی (Kurdî)',
    languageNameEn: 'Kurdish',
    sourceShort: 'بورهان محەمەد ئەمین',
    sourceFull: 'تەفسیری ئاسان — بورهان محەمەد ئەمین',
    edition: 'kur-burhanmuhammada',
    note: 'Tefsîrî Asan Kürtçe meal',
    noteEn: 'Tafsir-e Asan Kurdish',
    rtl: true
  },
  {
    id: 'ps-abdulwali',
    langCode: 'ps',
    languageName: 'پښتو',
    languageNameEn: 'Pashto',
    sourceShort: 'عبدالولي خان',
    sourceFull: 'عبدالولي خان',
    edition: 'pus-abdulwalikhan',
    note: 'Peştuca meal',
    noteEn: 'Pashto translation',
    rtl: true
  },
  // South & Southeast Asian Languages
  {
    id: 'ms-basmeih',
    langCode: 'ms',
    languageName: 'Bahasa Melayu',
    languageNameEn: 'Malay',
    sourceShort: 'Basmeih',
    sourceFull: 'Abdullah Muhammad Basmeih',
    edition: 'msa-abdullahmuhamma',
    note: 'Resmi Malezya meali',
    noteEn: 'Official Malaysian translation'
  },
  {
    id: 'hi-nadwi',
    langCode: 'hi',
    languageName: 'हिन्दी',
    languageNameEn: 'Hindi',
    sourceShort: 'सुहेल फ़ारूक़ ख़ान',
    sourceFull: 'Suhel Farooq Khan & Saifur Rahman Nadwi',
    edition: 'hin-suhelfarooqkhan',
    note: 'Standart Hintçe meal',
    noteEn: 'Standard Hindi translation'
  },
  {
    id: 'ta-janturst',
    langCode: 'ta',
    languageName: 'தமிழ்',
    languageNameEn: 'Tamil',
    sourceShort: 'Jan Turst Foundation',
    sourceFull: 'Jan Turst Foundation',
    edition: 'tam-janturstfoundat',
    note: 'Tamilce meal',
    noteEn: 'Tamil translation'
  },
  {
    id: 'ml-hameed',
    langCode: 'ml',
    languageName: 'മലയാളം',
    languageNameEn: 'Malayalam',
    sourceShort: 'Abdul Hameed & Parappoor',
    sourceFull: 'Cheriyamundam Abdul Hameed & Kunhi Mohammed',
    edition: 'mal-cheriyamundamab',
    note: 'Malayalamca meal',
    noteEn: 'Malayalam translation'
  },
  {
    id: 'tl-arceo',
    langCode: 'tl',
    languageName: 'Filipino / Tagalog',
    languageNameEn: 'Filipino (Tagalog)',
    sourceShort: 'Abdullatif Arceo',
    sourceFull: 'Abdullatif Eduardo M. Arceo',
    edition: 'fil-abdullatifeduar',
    note: 'Filipince meal',
    noteEn: 'Filipino / Tagalog translation'
  },
  {
    id: 'th-kingfahd',
    langCode: 'th',
    languageName: 'ไทย',
    languageNameEn: 'Thai',
    sourceShort: 'King Fahd Complex',
    sourceFull: 'King Fahd Quran Complex',
    edition: 'tha-kingfahadquranc',
    note: 'Medine Kurumu Tayca meal',
    noteEn: 'King Fahd Complex Thai'
  },
  // East Asian Languages
  {
    id: 'zh-majian',
    langCode: 'zh',
    languageName: '中文 (简体)',
    languageNameEn: 'Chinese (Simplified)',
    sourceShort: '马坚 (Ma Jian)',
    sourceFull: '马坚 — King Fahd Complex',
    edition: 'zho-majian',
    note: 'Standart Çince meal',
    noteEn: 'Standard Chinese translation'
  },
  {
    id: 'ja-mita',
    langCode: 'ja',
    languageName: '日本語',
    languageNameEn: 'Japanese',
    sourceShort: '三田了一 (Ryoichi Mita)',
    sourceFull: 'Ryoichi Mita',
    edition: 'jpn-ryoichimita',
    note: 'Standart Japonca meal',
    noteEn: 'Classic Japanese translation'
  },
  {
    id: 'ko-choi',
    langCode: 'ko',
    languageName: '한국어',
    languageNameEn: 'Korean',
    sourceShort: '최영길 (Hamid Choi)',
    sourceFull: 'Hamid Choi Yong-Kil',
    edition: 'kor-hamidchoi',
    note: 'Korece meal',
    noteEn: 'Standard Korean translation'
  },
  // European & Balkan Languages
  {
    id: 'bs-korkut',
    langCode: 'bs',
    languageName: 'Bosanski',
    languageNameEn: 'Bosnian',
    sourceShort: 'Besim Korkut',
    sourceFull: 'Besim Korkut',
    edition: 'bos-besimkorkut',
    note: 'Bosna’nın standart klasik meali',
    noteEn: 'Classic Bosnian standard'
  },
  {
    id: 'sq-ahmeti',
    langCode: 'sq',
    languageName: 'Shqip',
    languageNameEn: 'Albanian',
    sourceShort: 'Sherif Ahmeti',
    sourceFull: 'Sherif Ahmeti',
    edition: 'sqi-sherifahmeti',
    note: 'En meşhur Arnavutça meal',
    noteEn: 'Widely trusted Albanian'
  },
  {
    id: 'pt-hayek',
    langCode: 'pt',
    languageName: 'Português',
    languageNameEn: 'Portuguese',
    sourceShort: 'Samir El-Hayek',
    sourceFull: 'Samir El-Hayek',
    edition: 'por-samirelhayek',
    note: 'Standart Portekizce meal',
    noteEn: 'Standard Portuguese translation'
  },
  {
    id: 'nl-siregar',
    langCode: 'nl',
    languageName: 'Nederlands',
    languageNameEn: 'Dutch',
    sourceShort: 'Sofian Siregar',
    sourceFull: 'Sofian S. Siregar',
    edition: 'nld-sofianssiregar',
    note: 'Güvenilir Felemenkçe meal',
    noteEn: 'Trusted Dutch translation'
  },
  {
    id: 'it-piccardo',
    langCode: 'it',
    languageName: 'Italiano',
    languageNameEn: 'Italian',
    sourceShort: 'Hamza Piccardo',
    sourceFull: 'Hamza Roberto Piccardo',
    edition: 'ita-hamzarobertopic',
    note: 'En yaygın İtalyanca meal',
    noteEn: 'Most widely read Italian'
  },
  {
    id: 'sv-bernstrom',
    langCode: 'sv',
    languageName: 'Svenska',
    languageNameEn: 'Swedish',
    sourceShort: 'Knut Bernström',
    sourceFull: 'Mohammed Knut Bernström',
    edition: 'swe-knutbernstrom',
    note: 'Standart İsveççe meal',
    noteEn: 'Standard Swedish translation'
  },
  {
    id: 'no-berg',
    langCode: 'no',
    languageName: 'Norsk',
    languageNameEn: 'Norwegian',
    sourceShort: 'Einar Berg',
    sourceFull: 'Einar Berg',
    edition: 'nor-einarberg',
    note: 'Norveççe meal',
    noteEn: 'Norwegian translation'
  },
  {
    id: 'pl-bielawski',
    langCode: 'pl',
    languageName: 'Polski',
    languageNameEn: 'Polish',
    sourceShort: 'Józef Bielawski',
    sourceFull: 'Józef Bielawski',
    edition: 'pol-jozefabielawski',
    note: 'Klasik Lehçe meal',
    noteEn: 'Classic Polish translation'
  },
  {
    id: 'uk-yakubovych',
    langCode: 'uk',
    languageName: 'Українська',
    languageNameEn: 'Ukrainian',
    sourceShort: 'Михайло Якубович',
    sourceFull: 'Mykhaylo Yakubovych',
    edition: 'ukr-mykhayloyakubov',
    note: 'Ukraynaca akademik meal',
    noteEn: 'Academic Ukrainian translation'
  },
  {
    id: 'ro-grigore',
    langCode: 'ro',
    languageName: 'Română',
    languageNameEn: 'Romanian',
    sourceShort: 'George Grigore',
    sourceFull: 'George Grigore',
    edition: 'ron-georgegrigore',
    note: 'Romence akademik meal',
    noteEn: 'Academic Romanian translation'
  },
  {
    id: 'bg-theophanov',
    langCode: 'bg',
    languageName: 'Български',
    languageNameEn: 'Bulgarian',
    sourceShort: 'Цветан Теофанов',
    sourceFull: 'Tzvetan Theophanov',
    edition: 'bul-tzvetantheophan',
    note: 'Bulgarca meal',
    noteEn: 'Bulgarian translation'
  },
  {
    id: 'cs-hrbek',
    langCode: 'cs',
    languageName: 'Čeština',
    languageNameEn: 'Czech',
    sourceShort: 'Ivan Hrbek',
    sourceFull: 'Preklad Ivan Hrbek',
    edition: 'ces-prekladihrbek',
    note: 'Çekçe meal',
    noteEn: 'Czech translation'
  },
  // African Languages
  {
    id: 'sw-barwani',
    langCode: 'sw',
    languageName: 'Kiswahili',
    languageNameEn: 'Swahili',
    sourceShort: 'Ali Muhsin Al-Barwani',
    sourceFull: 'Sheikh Ali Muhsin Al-Barwani',
    edition: 'swa-alimuhsinalbarw',
    note: 'Standart Svahili meal',
    noteEn: 'Standard Swahili translation'
  },
  {
    id: 'so-abduh',
    langCode: 'so',
    languageName: 'Soomaali',
    languageNameEn: 'Somali',
    sourceShort: 'Mahmud Abduh',
    sourceFull: 'Mahmud Muhammad Abduh',
    edition: 'som-mahmudmuhammada',
    note: 'Somalice meal',
    noteEn: 'Somali translation'
  },
  {
    id: 'ha-gumi',
    langCode: 'ha',
    languageName: 'Hausa',
    languageNameEn: 'Hausa',
    sourceShort: 'Abubakar Gumi',
    sourceFull: 'Sheikh Abubakar Mahmoud Gumi',
    edition: 'hau-abubakarmahmoud',
    note: 'Hausaca standart meal',
    noteEn: 'Standard Hausa translation'
  },
  {
    id: 'yo-aykyuni',
    langCode: 'yo',
    languageName: 'Yorùbá',
    languageNameEn: 'Yoruba',
    sourceShort: 'Abu Rahimah',
    sourceFull: 'Shaykh Abu Rahimah Mikael Aykyuni',
    edition: 'yor-shaykhaburahima',
    note: 'Yorubaca meal',
    noteEn: 'Yoruba translation'
  },
  {
    id: 'am-sadiq',
    langCode: 'am',
    languageName: 'አማርኛ',
    languageNameEn: 'Amharic',
    sourceShort: 'Muhammed Sadiq',
    sourceFull: 'Muhammed Sadiq & Muhammed Sani Habib',
    edition: 'amh-muhammedsadiqan',
    note: 'Amharca meal',
    noteEn: 'Amharic translation'
  }
];

export function getTranslationOption(id: string): TranslationOption {
  return TRANSLATIONS.find((t) => t.id === id) || TRANSLATIONS[0];
}

export function getChapterDisplayName(
  chapter: Chapter | null | undefined,
  langCode: string,
  fallbackId?: number
): string {
  if (!chapter) return fallbackId ? `Surah ${fallbackId}` : 'Ya-Sin';
  if (langCode === 'tr' || langCode === 'az') return chapter.nameTr || chapter.nameSimple;
  if (langCode === 'ar') return chapter.nameArabic || chapter.nameSimple;
  return chapter.nameSimple;
}

export function reciterHasSurah(reciter: ReciterInfo, chapterId: number): boolean {
  if (!reciter.availableSurahs) return true;
  return reciter.availableSurahs.includes(chapterId);
}

export function buildSurahStreamUrl(reciter: ReciterInfo, chapterId: number): string {
  const padded = String(chapterId).padStart(3, '0');
  const server = reciter.mp3QuranServer || '';
  const normalized = server.endsWith('/') ? server : `${server}/`;
  return `${normalized}${padded}.mp3`;
}

export function toArabicDigits(num: number): string {
  const digits = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  return String(num)
    .split('')
    .map((ch) => digits[Number(ch)] ?? ch)
    .join('');
}

export function formatTime(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return '0:00';
  const totalSec = Math.floor(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}
