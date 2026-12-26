/**
 * Imports 8 full-surah MMS-300m word-aligned MP3Quran reciters from
 * `muslimappuz/quran-word-timings` (CC BY 4.0), DP-maps every verse's words
 * to exact 1-based Quran.com API v4 Uthmani word positions, and writes compact
 * `public/data/mp3q-timings/<reciterId>.json` files.
 *
 * Also saves `scripts/.cache/quran-v4-words.json` so `scripts/align-gpu.py`
 * uses the exact same 6,236-verse Quran.com v4 word lists with zero drift.
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const MP3Q_TIMINGS_DIR = path.join(ROOT, 'public', 'data', 'mp3q-timings');
const CACHE_DIR = path.join(__dirname, '.cache');
const QURAN_WORDS_CACHE = path.join(CACHE_DIR, 'quran-v4-words.json');
const SURAH_36_FILE = path.join(ROOT, 'public', 'data', 'surah-36.json');

const MUSLIMAPPUZ_BASE = 'https://cdn.jsdelivr.net/gh/muslimappuz/quran-word-timings@main';
const QURAN_COM_V4 = 'https://api.quran.com/api/v4';
const PAUSE_MARK_RE = /^[\u06D6-\u06ED\u06DE\u06E9\u0600-\u0605\u06DD]+$/;
const MERGE_ADJACENT_GAP_MS = 180;

const READY_MP3Q_RECITERS = [
  { id: 'mp3q-221', name: 'Raad Al-Kurdi', muslimappuzId: 'Raad_Al_Kurdi_mq221' },
  { id: 'mp3q-12', name: 'Idris Abkar', muslimappuzId: 'Idrees_Abkr_mq12' },
  { id: 'mp3q-217', name: 'Bandar Baleela', muslimappuzId: 'Bandar_Balilah_mq217' },
  { id: 'mp3q-219', name: 'Wadih Al-Yamani', muslimappuzId: 'Wadeea_Al_Yamani_mq219' },
  { id: 'mp3q-245', name: 'Mansour Al-Salmi', muslimappuzId: 'Mansour_Al-Salemi' },
  { id: 'mp3q-259', name: 'Ahmad Al-Nufais', muslimappuzId: 'Ahmad_Al_Nufais_mq259' },
  { id: 'mp3q-107', name: 'Muhammad Al-Luhaidan', muslimappuzId: 'Mohammed_Al_Lohaidan_mq107' },
  { id: 'mp3q-21196', name: 'Alijon Qori', muslimappuzId: 'Alijon_Qori_mq21196' },
];

async function fetchJson(url, timeoutMs = 30000, retries = 3) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      return await res.json();
    } catch (err) {
      lastErr = err;
      if (attempt < retries) await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
    }
  }
  throw lastErr;
}

async function fetchGzipJson(url, timeoutMs = 45000, retries = 3) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      const buf = Buffer.from(await res.arrayBuffer());
      const text =
        buf[0] === 0x1f && buf[1] === 0x8b
          ? zlib.gunzipSync(buf).toString('utf8')
          : buf.toString('utf8');
      return JSON.parse(text);
    } catch (err) {
      lastErr = err;
      if (attempt < retries) await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
    }
  }
  throw lastErr;
}

async function mapWithConcurrency(items, limit, worker) {
  const results = new Array(items.length);
  let nextIdx = 0;
  async function run() {
    while (true) {
      const idx = nextIdx++;
      if (idx >= items.length) break;
      results[idx] = await worker(items[idx], idx);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => run()));
  return results;
}

function arabicSkeleton(word) {
  return word
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u06DE\u06E9\u0640\u0610-\u061A\u06DF-\u06E8\u06EA-\u06ED]/g, '')
    .replace(/[أإآٱٲٳٵ]/g, 'ا')
    .replace(/[ىئ]/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ة/g, 'ه')
    .replace(/ء/g, '')
    .replace(/ا/g, '')
    .replace(/\s+/g, '')
    .trim();
}

function editDistance(a, b) {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const prev = new Array(n + 1);
  const curr = new Array(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= n; j++) prev[j] = curr[j];
  }
  return prev[n];
}

async function loadOrFetchQuranComWords() {
  try {
    const raw = await fs.readFile(QURAN_WORDS_CACHE, 'utf8');
    const obj = JSON.parse(raw);
    const map = new Map(Object.entries(obj));
    if (map.size === 6236) {
      console.log('Loaded cached Quran.com v4 words (6236 verses).');
      return map;
    }
  } catch {
    // Cache miss
  }

  console.log('Fetching exact Quran.com API v4 Uthmani word lists (114 surahs)...');
  const chapters = Array.from({ length: 114 }, (_, i) => i + 1);
  const wordMap = new Map();

  await mapWithConcurrency(chapters, 8, async (ch) => {
    let page = 1;
    while (true) {
      const url = `${QURAN_COM_V4}/verses/by_chapter/${ch}?words=true&word_fields=text_uthmani&per_page=50&page=${page}`;
      const data = await fetchJson(url, 20000, 3);
      for (const v of data.verses) {
        const words = v.words
          .filter((w) => w.char_type_name === 'word')
          .sort((a, b) => a.position - b.position)
          .map((w) => w.text_uthmani);
        wordMap.set(v.verse_key, words);
      }
      if (!data.pagination?.next_page) break;
      page = data.pagination.next_page;
    }
  });

  await fs.mkdir(CACHE_DIR, { recursive: true });
  await fs.writeFile(
    QURAN_WORDS_CACHE,
    JSON.stringify(Object.fromEntries(wordMap.entries())),
    'utf8'
  );
  console.log(`Saved Quran.com v4 word cache (${wordMap.size} verses).`);
  return wordMap;
}

function buildTanzilToQuranComMapping(tanzilChapters, quranComWordMap) {
  const mapping = new Map();
  const MOVES = [
    [1, 1, 0],
    [2, 1, 0.1],
    [1, 2, 0.1],
    [3, 1, 0.3],
    [1, 3, 0.3],
  ];

  for (const [verseKey, qWords] of quranComWordMap.entries()) {
    const [sNum, aNum] = verseKey.split(':').map(Number);
    const tText = tanzilChapters[sNum - 1]?.[aNum - 1];
    if (!tText) throw new Error(`Missing Tanzil text for ${verseKey}`);
    const tTokens = tText
      .trim()
      .split(/\s+/)
      .filter((t) => t.length > 0 && !PAUSE_MARK_RE.test(t));

    const M = tTokens.length;
    const N = qWords.length;
    const qLengths = qWords.map((w) => Math.max(1, arabicSkeleton(w).length));

    if (M === N) {
      mapping.set(verseKey, {
        qCount: N,
        qLengths,
        tanzilToQ: Array.from({ length: M }, (_, i) => [i + 1]),
      });
      continue;
    }

    const tSk = tTokens.map(arabicSkeleton);
    const qSk = qWords.map(arabicSkeleton);
    const INF = 1e9;
    const dp = Array.from({ length: M + 1 }, () => new Array(N + 1).fill(INF));
    const back = Array.from({ length: M + 1 }, () => new Array(N + 1).fill(null));
    dp[0][0] = 0;

    for (let i = 0; i <= M; i++) {
      for (let j = 0; j <= N; j++) {
        if (dp[i][j] === INF) continue;
        for (const [di, dj, pen] of MOVES) {
          if (i + di <= M && j + dj <= N) {
            const tComb = tSk.slice(i, i + di).join('');
            const qComb = qSk.slice(j, j + dj).join('');
            const cost = editDistance(tComb, qComb) + pen;
            if (dp[i][j] + cost < dp[i + di][j + dj]) {
              dp[i + di][j + dj] = dp[i][j] + cost;
              back[i + di][j + dj] = [i, j];
            }
          }
        }
      }
    }

    const pairs = [];
    let ci = M;
    let cj = N;
    while (ci > 0 || cj > 0) {
      const [pi, pj] = back[ci][cj];
      pairs.push([pi, ci, pj, cj]);
      ci = pi;
      cj = pj;
    }
    pairs.reverse();

    const tanzilToQ = Array.from({ length: M }, () => []);
    for (const [ti0, ti1, qj0, qj1] of pairs) {
      const qPositions = [];
      for (let q = qj0; q < qj1; q++) qPositions.push(q + 1);
      for (let t = ti0; t < ti1; t++) tanzilToQ[t] = qPositions;
    }

    mapping.set(verseKey, { qCount: N, qLengths, tanzilToQ });
  }
  return mapping;
}

function convertVerseSegments(rawFlat, verseMap) {
  if (!Array.isArray(rawFlat) || rawFlat.length < 4) return [];
  const { qCount, qLengths, tanzilToQ } = verseMap;
  const emitted = [];

  for (let i = 0; i + 3 < rawFlat.length; i += 4) {
    const w0 = rawFlat[i];
    const w1 = rawFlat[i + 1];
    const startMs = Math.max(0, Math.round(rawFlat[i + 2]));
    const endMs = Math.max(startMs + 20, Math.round(rawFlat[i + 3]));
    if (w0 < 0 || w1 <= w0) continue;

    const qPositions = [];
    const seen = new Set();
    for (let t = w0; t < w1; t++) {
      const mapped = tanzilToQ[t];
      if (!mapped) continue;
      for (const pos of mapped) {
        if (pos >= 1 && pos <= qCount && !seen.has(pos)) {
          seen.add(pos);
          qPositions.push(pos);
        }
      }
    }
    if (qPositions.length === 0) continue;

    if (qPositions.length === 1) {
      emitted.push([qPositions[0], startMs, endMs]);
    } else {
      const totalLen = qPositions.reduce((sum, p) => sum + (qLengths[p - 1] || 1), 0);
      const totalDur = Math.max(20, endMs - startMs);
      let cursor = startMs;
      for (let k = 0; k < qPositions.length; k++) {
        const pos = qPositions[k];
        const share =
          k === qPositions.length - 1
            ? endMs - cursor
            : Math.max(20, Math.round((totalDur * (qLengths[pos - 1] || 1)) / totalLen));
        const segEnd = k === qPositions.length - 1 ? Math.max(cursor + 20, endMs) : cursor + share;
        emitted.push([pos, cursor, segEnd]);
        cursor = segEnd;
      }
    }
  }

  const merged = [];
  for (const seg of emitted) {
    const prev = merged[merged.length - 1];
    if (prev && prev[0] === seg[0] && seg[1] - prev[2] <= MERGE_ADJACENT_GAP_MS) {
      prev[2] = Math.max(prev[2], seg[2]);
    } else {
      merged.push([seg[0], seg[1], seg[2]]);
    }
  }
  return merged;
}

async function main() {
  const startedAt = Date.now();
  await fs.mkdir(MP3Q_TIMINGS_DIR, { recursive: true });

  const surah36 = JSON.parse(await fs.readFile(SURAH_36_FILE, 'utf8'));
  const surah36WordCounts = new Map(surah36.verses.map((v) => [v.verseNumber, v.words.length]));

  const [tanzilChapters, muslimappuzCatalog, quranComWordMap] = await Promise.all([
    fetchJson(`${MUSLIMAPPUZ_BASE}/text/quran-simple-tanzil.json`, 30000),
    fetchJson(`${MUSLIMAPPUZ_BASE}/reciters.json`, 30000),
    loadOrFetchQuranComWords(),
  ]);

  const wordMapping = buildTanzilToQuranComMapping(tanzilChapters, quranComWordMap);
  const muslimById = new Map(muslimappuzCatalog.map((m) => [m.id, m]));

  // Precompute verse counts per surah
  const surahVerseCounts = new Map();
  for (const key of quranComWordMap.keys()) {
    const [s, a] = key.split(':').map(Number);
    surahVerseCounts.set(s, Math.max(surahVerseCounts.get(s) || 0, a));
  }

  console.log(`\nImporting ${READY_MP3Q_RECITERS.length} ready full-surah MP3Quran word-sync reciters...`);

  await mapWithConcurrency(READY_MP3Q_RECITERS, 4, async (rec) => {
    const meta = muslimById.get(rec.muslimappuzId);
    if (!meta) throw new Error(`Not found in muslimappuz catalog: ${rec.muslimappuzId}`);

    const rawData = await fetchGzipJson(`${MUSLIMAPPUZ_BASE}/${meta.file}`);
    const surahOffsets = rawData['~s'];
    if (!surahOffsets) throw new Error(`Missing ~s surah offsets for ${rec.id}`);

    const outObj = {};
    let surahsOk = 0;

    for (let s = 1; s <= 114; s++) {
      const bounds = surahOffsets[String(s)];
      const expectedVerses = surahVerseCounts.get(s);
      if (!Array.isArray(bounds) || bounds.length !== expectedVerses) {
        continue;
      }

      const entries = [];
      let valid = true;
      for (let a = 1; a <= expectedVerses; a++) {
        const key = `${s}:${a}`;
        const verseMap = wordMapping.get(key);
        const [fromMs, toMs] = bounds[a - 1];
        const rawSegs = rawData[key];
        const converted = convertVerseSegments(rawSegs, verseMap);
        if (!Number.isFinite(fromMs) || !Number.isFinite(toMs) || converted.length === 0) {
          valid = false;
          break;
        }
        entries.push([Math.round(fromMs), Math.round(toMs), converted]);
      }

      if (valid) {
        outObj[String(s)] = entries;
        surahsOk++;
      }
    }

    // Strict Surah 36 check
    const s36 = outObj['36'];
    if (!s36 || s36.length !== 83) {
      throw new Error(`${rec.id}: Surah 36 missing or incomplete`);
    }
    let s36Exact = 0;
    for (let a = 1; a <= 83; a++) {
      const segs = s36[a - 1][2];
      const maxPos = Math.max(...segs.map((x) => x[0]));
      const minPos = Math.min(...segs.map((x) => x[0]));
      if (minPos === 1 && maxPos === surah36WordCounts.get(a)) s36Exact++;
    }

    const jsonStr = JSON.stringify(outObj);
    const outPath = path.join(MP3Q_TIMINGS_DIR, `${rec.id}.json`);
    await fs.writeFile(outPath, jsonStr, 'utf8');
    const rawKB = Math.round(Buffer.byteLength(jsonStr, 'utf8') / 1024);
    const gzKB = Math.round(zlib.gzipSync(jsonStr).length / 1024);
    console.log(
      `  ✓ ${rec.id.padEnd(12)} | ${rec.name.padEnd(22)} | ${String(surahsOk).padStart(3)}/114 surahs | s36=${s36Exact}/83 | ${rawKB} KB (${gzKB} KB gz)`
    );
  });

  console.log(`\nDone in ${((Date.now() - startedAt) / 1000).toFixed(1)}s!`);
}

main().catch((err) => {
  console.error('IMPORT FAILED:', err);
  process.exit(1);
});
