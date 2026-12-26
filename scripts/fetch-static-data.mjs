import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'public', 'data');
const FONT_DIR = path.join(ROOT, 'public', 'fonts');

async function fetchJson(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

async function downloadFont() {
  const fontPath = path.join(FONT_DIR, 'UthmanicHafs1Ver18.woff2');
  const url = 'https://verses.quran.foundation/fonts/quran/hafs/uthmanic_hafs/UthmanicHafs1Ver18.woff2';
  console.log('Downloading KFGQPC Uthmanic Hafs woff2...');
  const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`Font download failed: ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  await fs.writeFile(fontPath, buf);
  console.log(`Saved font (${(buf.length / 1024).toFixed(1)} KB)`);
}

async function fetchChapters() {
  console.log('Fetching 114 chapters metadata...');
  const [trRes, enRes] = await Promise.all([
    fetchJson('https://api.quran.com/api/v4/chapters?language=tr'),
    fetchJson('https://api.quran.com/api/v4/chapters?language=en')
  ]);
  const enMap = new Map(enRes.chapters.map((c) => [c.id, c]));
  const chapters = trRes.chapters.map((c) => {
    const en = enMap.get(c.id);
    return {
      id: c.id,
      nameArabic: c.name_arabic,
      nameSimple: c.name_simple,
      nameTr: c.translated_name?.name || c.name_simple,
      nameEn: en?.translated_name?.name || c.name_simple,
      versesCount: c.verses_count,
      revelationPlace: c.revelation_place,
      bismillahPre: c.bismillah_pre
    };
  });
  await fs.writeFile(path.join(DATA_DIR, 'chapters.json'), JSON.stringify(chapters));
  console.log(`Saved ${chapters.length} chapters.`);
}

async function fetchSurahWords(chapterNumber) {
  console.log(`Fetching all verses + words for Surah ${chapterNumber}...`);
  const allVerses = [];
  let page = 1;
  while (true) {
    const url = `https://api.quran.com/api/v4/verses/by_chapter/${chapterNumber}?language=tr&words=true&word_fields=text_uthmani,transliteration&per_page=50&page=${page}`;
    const data = await fetchJson(url);
    allVerses.push(...data.verses);
    if (!data.pagination?.next_page) break;
    page = data.pagination.next_page;
  }

  return allVerses.map((v) => ({
    verseNumber: v.verse_number,
    verseKey: v.verse_key,
    words: v.words
      .filter((w) => w.char_type_name === 'word')
      .map((w) => {
        const lang = (w.translation?.language_name || '').toLowerCase();
        const text = w.translation?.text || '';
        return {
          position: w.position,
          text: w.text_uthmani,
          meaningTr: lang === 'turkish' ? text : '',
          meaningEn: lang === 'english' ? text : '',
          translit: w.transliteration?.text || ''
        };
      }),
    endMarker: v.words.find((w) => w.char_type_name === 'end')?.text_uthmani || String(v.verse_number)
  }));
}

async function fetchTranslationsForSurah(chapterNumber) {
  const editions = {
    'tr-diyanetvakfi': 'tur-diyanetvakfi',
    'tr-elmalili': 'tur-elmalilihamdiya',
    'tr-diyanet': 'tur-diyanetisleri',
    'tr-suatyildirim': 'tur-suatyildirim',
    'en-haleem': 'eng-abdelhaleem',
    'en-yusufali': 'eng-abdullahyusufal',
    'de-aburida': 'deu-aburidamuhammad',
    'fr-hamidullah': 'fra-muhammadhamidul',
    'id-kemenag': 'ind-indonesianislam',
    'ru-kuliev': 'rus-elmirkuliev',
    'ur-maududi': 'urd-abulaalamaududi',
    'es-garcia': 'spa-muhammadisagarc',
    'bs-korkut': 'bos-besimkorkut',
    'ar-jalalayn': 'ara-jalaladdinalmah',
    translit: 'ara-quran-la'
  };

  const result = {};
  await Promise.all(
    Object.entries(editions).map(async ([code, edition]) => {
      try {
        const url = `https://cdn.jsdelivr.net/gh/fawazahmed0/quran-api@1/editions/${edition}/${chapterNumber}.min.json`;
        const data = await fetchJson(url);
        const map = {};
        for (const item of data.chapter) {
          map[item.verse] = item.text;
        }
        result[code] = map;
        console.log(`  Loaded translation [${code}] (${edition}): ${Object.keys(map).length} ayahs`);
      } catch (err) {
        console.warn(`  Skipped [${code}] (${edition}): ${err.message}`);
      }
    })
  );
  return result;
}

async function fetchReciterTimings(reciterId, chapterNumber) {
  console.log(`Fetching timings for reciter ${reciterId}, surah ${chapterNumber}...`);
  const url = `https://api.qurancdn.com/api/qdc/audio/reciters/${reciterId}/audio_files?chapter=${chapterNumber}&segments=true`;
  const data = await fetchJson(url);
  const af = data.audio_files[0];
  const cleanUrl = af.audio_url.replace(/([^:]\/)\/+/g, '$1');
  const lastToMs =
    af.verse_timings.length > 0
      ? af.verse_timings[af.verse_timings.length - 1].timestamp_to
      : 0;
  const rawDur = af.duration || 0;
  const durationMs =
    rawDur > 10000 ? Math.round(rawDur) : rawDur > 0 ? Math.round(rawDur * 1000) : lastToMs;
  const payload = {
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
  await fs.writeFile(
    path.join(DATA_DIR, `timings-${reciterId}-${chapterNumber}.json`),
    JSON.stringify(payload)
  );
  console.log(`  Saved timings-${reciterId}-${chapterNumber}.json (${payload.verses.length} ayahs)`);
}

async function main() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.mkdir(FONT_DIR, { recursive: true });

  await Promise.all([downloadFont(), fetchChapters()]);

  const surahNum = 36; // Surah Ya-Sin
  const [verses, translations] = await Promise.all([
    fetchSurahWords(surahNum),
    fetchTranslationsForSurah(surahNum)
  ]);

  const surahBundle = {
    chapterNumber: surahNum,
    verses,
    translations
  };
  await fs.writeFile(path.join(DATA_DIR, `surah-${surahNum}.json`), JSON.stringify(surahBundle));
  console.log(`Saved surah-${surahNum}.json (${verses.length} ayahs)`);

  // Pre-bundle Yasser Al-Dosari (97), Mishary Alafasy (7), and Minshawi (9) for instant 0ms switch on Yasin
  await Promise.all([
    fetchReciterTimings(97, surahNum),
    fetchReciterTimings(7, surahNum),
    fetchReciterTimings(9, surahNum)
  ]);

  console.log('All static data bundled successfully!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
