import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_FILE = path.join(ROOT, 'public', 'data', 'reciters.json');

const HEAD_TIMEOUT_MS = 6000;
const API_TIMEOUT_MS = 15000;
const CONCURRENCY = 12;

async function fetchJson(url, timeoutMs = API_TIMEOUT_MS) {
  const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

async function headOk(url, timeoutMs = HEAD_TIMEOUT_MS) {
  try {
    const res = await fetch(url, {
      method: 'HEAD',
      redirect: 'follow',
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (res.ok) return true;
    // Some CDNs reject HEAD with 405/403; fall back to a 1-byte Range GET
    if (res.status === 405 || res.status === 403) {
      const rangeRes = await fetch(url, {
        method: 'GET',
        headers: { Range: 'bytes=0-0' },
        redirect: 'follow',
        signal: AbortSignal.timeout(timeoutMs),
      });
      return rangeRes.ok || rangeRes.status === 206;
    }
    return false;
  } catch {
    return false;
  }
}

async function mapWithConcurrency(items, limit, worker) {
  const results = new Array(items.length);
  let nextIndex = 0;

  async function run() {
    while (true) {
      const idx = nextIndex++;
      if (idx >= items.length) break;
      results[idx] = await worker(items[idx], idx);
    }
  }

  const workers = Array.from({ length: Math.min(limit, items.length) }, () => run());
  await Promise.all(workers);
  return results;
}

function normalizeLatinName(name) {
  return String(name || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\(.*?\)/g, ' ')
    .replace(/[`'’‘ʻʾʿ"-]/g, ' ')
    .replace(/\b(al|el|as|ash|ad|ar|az|an|at|ul|bin|ibn|shaik|sheikh|shaykh|qari|al-qaria)\b/g, ' ')
    .replace(/3/g, 'a')
    .replace(/mohammed|mohammad|mohamed|muhammed|mahmood/g, 'muhammad')
    .replace(/abdulbaset|abdulbasit|abdelbaset/g, 'abdulbasit')
    .replace(/abdulsamad|abdussamad/g, 'abdussamad')
    .replace(/abdurrahman|abdurrahmaan|abdulrahman|abdelrahman/g, 'abdulrahman')
    .replace(/abdullaah|abdallah/g, 'abdullah')
    .replace(/mishari|mishary|meshari/g, 'mishary')
    .replace(/afasi|afasy|alafasi|alafasy/g, 'afasy')
    .replace(/husary|hussary/g, 'husary')
    .replace(/minshawi|minshawy|menshawi/g, 'minshawi')
    .replace(/sudais|sudaes/g, 'sudais')
    .replace(/shuraim|shuraym/g, 'shuraim')
    .replace(/shatri|shaatree/g, 'shatri')
    .replace(/dussary|dosari|dosary/g, 'dosari')
    .replace(/yasser|yaser/g, 'yasser')
    .replace(/rifai|rifay|arrifai/g, 'rifai')
    .replace(/tunaiji|taniji/g, 'tunaiji')
    .replace(/khalifah|khalefa/g, 'khalifa')
    .replace(/jalil|jileel/g, 'jalil')
    .replace(/muaiqly|meaqli|mu3aiqly/g, 'muaiqly')
    .replace(/ghamdi|ghamadi/g, 'ghamdi')
    .replace(/qatami|alqatami/g, 'qatami')
    .replace(/ajmy|ajamy|ajmi/g, 'ajmy')
    .replace(/ahmad|ahmed/g, 'ahmed')
    .replace(/ayyub|ayyoub/g, 'ayyub')
    .replace(/hudhaify|huthaifi|huthayfi/g, 'hudhaify')
    .replace(/juhany|juhaynee|johany/g, 'juhany')
    .replace(/budair|albudair/g, 'budair')
    .replace(/salah|salaah|slaah/g, 'salah')
    .replace(/basfar|basfer/g, 'basfar')
    .replace(/akhdar|akdar/g, 'akhdar')
    .replace(/jibril|jibreel/g, 'jibril')
    .replace(/matroud|mattrod/g, 'matroud')
    .replace(/abdulmohsen|abdulmuhsin|muhsin/g, 'abdulmuhsin')
    .replace(/qahtani|qahtaanee|khaalid/g, (m) => (m === 'khaalid' ? 'khalid' : 'qahtani'))
    .replace(/khaled/g, 'khalid')
    .replace(/tablawi|tablaway/g, 'tablawi')
    .replace(/banna|albanna/g, 'banna')
    .replace(/neana|nauina/g, 'neana')
    .replace(/alaqimy|alaqmi/g, 'alaqimy')
    .replace(/suesy|souasi/g, 'suesy')
    .replace(/salamah|salama/g, 'salamah')
    .replace(/abdulkareem|abdullkarem/g, 'abdulkareem')
    .replace(/sowaid|swaid/g, 'sowaid')
    .replace(/yassin|yassen/g, 'yassin')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function normalizeArabicName(name) {
  return String(name || '')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[-–—()].*$/g, '')
    .replace(/\b(الشيخ|القارئ|شيخ)\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function pad3(n) {
  return String(n).padStart(3, '0');
}

// ============================================================================
// TIER 1: QuranCDN (QDC) Word-by-Word Highlighting (mode: "word-sync")
// ============================================================================
const TIER1_METADATA = {
  97: {
    name: 'Yasser Al-Dosari',
    arabicName: 'ياسر الدوسري',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Suudi Arabistan',
    recordingNote: 'Canlı Mescid · Kelime Takipli',
    featured: true,
    order: 1,
  },
  7: {
    name: 'Mishary Rashid Alafasy',
    arabicName: 'مشاري راشد العفاسي',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Kuveyt',
    recordingNote: 'Stüdyo · Kelime Takipli',
    featured: true,
    order: 2,
  },
  6: {
    name: 'Mahmoud Khalil Al-Husary',
    arabicName: 'محمود خليل الحصري',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Mısır',
    recordingNote: 'Klasik Stüdyo · Kelime Takipli',
    featured: true,
    order: 3,
  },
  9: {
    name: 'Mohamed Siddiq Al-Minshawi',
    arabicName: 'محمد صديق المنشاوي',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Mısır',
    recordingNote: 'Klasik Stüdyo · Kelime Takipli',
    featured: true,
    order: 4,
  },
  2: {
    name: 'Abdul Basit Abdus Samad',
    arabicName: 'عبد الباسط عبد الصمد',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Mısır',
    recordingNote: 'Klasik Stüdyo · Kelime Takipli',
    featured: true,
    order: 5,
  },
  3: {
    name: 'Abdur-Rahman as-Sudais',
    arabicName: 'عبد الرحمن السديس',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Suudi Arabistan',
    recordingNote: 'Mescid-i Haram · Kelime Takipli',
    featured: true,
    order: 6,
  },
  10: {
    name: 'Saud ash-Shuraim',
    arabicName: 'سعود الشريم',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Suudi Arabistan',
    recordingNote: 'Mescid-i Haram · Kelime Takipli',
    featured: true,
    order: 7,
  },
  4: {
    name: 'Abu Bakr al-Shatri',
    arabicName: 'أبو بكر الشاطري',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Suudi Arabistan',
    recordingNote: 'Stüdyo · Kelime Takipli',
    featured: true,
    order: 8,
  },
  170: {
    name: 'Khalid Al-Jalil',
    arabicName: 'خالد الجليل',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Suudi Arabistan',
    recordingNote: 'Canlı Mescid · Kelime Takipli',
    featured: true,
    order: 9,
  },
  5: {
    name: 'Hani Ar-Rifai',
    arabicName: 'هاني الرفاعي',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Suudi Arabistan',
    recordingNote: 'Stüdyo · Kelime Takipli',
    featured: true,
    order: 10,
  },
  161: {
    name: 'Khalifa Al-Tunaiji',
    arabicName: 'خليفة الطنيجي',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'BAE',
    recordingNote: 'Stüdyo · Kelime Takipli',
    featured: true,
    order: 11,
  },
  1: {
    name: 'Abdul Basit Abdus Samad (Mujawwad)',
    arabicName: 'عبد الباسط عبد الصمد - مجود',
    style: 'Mujawwad',
    riwayah: 'Hafs',
    country: 'Mısır',
    recordingNote: 'Mücevved · Kelime Takipli',
    featured: true,
    order: 12,
  },
  12: {
    name: 'Mahmoud Khalil Al-Husary (Muallim)',
    arabicName: 'محمود خليل الحصري - معلم',
    style: 'Muallim',
    riwayah: 'Hafs',
    country: 'Mısır',
    recordingNote: 'Talim / Öğretici · Kelime Takipli',
    featured: false,
    order: 100,
  },
  168: {
    name: 'Mohamed Siddiq Al-Minshawi (Muallim)',
    arabicName: 'محمد صديق المنشاوي - معلم',
    style: 'Muallim',
    riwayah: 'Hafs',
    country: 'Mısır',
    recordingNote: 'Çocuk Tekrarlı Talim · Kelime Takipli',
    featured: false,
    order: 101,
  },
};

// Streaming mirror IDs that duplicate primary QDC IDs (7 = Alafasy, 97 = Dosari)
const QDC_DUPLICATE_IDS = new Set([173, 174]);

async function buildTier1() {
  console.log('\n[Tier 1] Discovering & verifying QDC word-sync reciters...');
  const [qdcEn, qdcAr, v4Chapter] = await Promise.all([
    fetchJson('https://api.qurancdn.com/api/qdc/audio/reciters?locale=en'),
    fetchJson('https://api.qurancdn.com/api/qdc/audio/reciters?locale=ar'),
    fetchJson('https://api.quran.com/api/v4/resources/chapter_reciters?language=en'),
  ]);

  const arNameById = new Map(
    (qdcAr.reciters || []).map((r) => [r.id, r.translated_name?.name || r.name])
  );
  const enInfoById = new Map();
  for (const r of qdcEn.reciters || []) enInfoById.set(r.id, r);
  for (const r of v4Chapter.reciters || []) {
    if (!enInfoById.has(r.id)) enInfoById.set(r.id, r);
  }

  // Union of listed QDC IDs + known chapter reciters + verified extended QDC IDs (e.g. 170 Khalid Al-Jalil)
  const candidateIds = Array.from(
    new Set([...enInfoById.keys(), ...Object.keys(TIER1_METADATA).map(Number), 8, 11])
  ).filter((id) => !QDC_DUPLICATE_IDS.has(id));

  const checked = await mapWithConcurrency(candidateIds, 8, async (id) => {
    try {
      const [ch36, ch1, allFiles] = await Promise.all([
        fetchJson(
          `https://api.qurancdn.com/api/qdc/audio/reciters/${id}/audio_files?chapter=36&segments=true`
        ),
        fetchJson(
          `https://api.qurancdn.com/api/qdc/audio/reciters/${id}/audio_files?chapter=1&segments=true`
        ),
        fetchJson(`https://api.qurancdn.com/api/qdc/audio/reciters/${id}/audio_files`),
      ]);

      const af36 = ch36.audio_files?.[0];
      const af1 = ch1.audio_files?.[0];
      const files = allFiles.audio_files || [];
      if (!af36 || !af1 || files.length < 114) {
        return { id, ok: false, reason: `incomplete (${files.length} files)` };
      }

      const vt36 = af36.verse_timings || [];
      const segs36 = vt36.filter((v) => Array.isArray(v.segments) && v.segments.length > 0).length;
      const vt1 = af1.verse_timings || [];
      const segs1 = vt1.filter((v) => Array.isArray(v.segments) && v.segments.length > 0).length;

      if (segs36 < 70 || segs1 < 5) {
        return { id, ok: false, reason: `no word segments (ch36:${segs36}, ch1:${segs1})` };
      }

      const cleanUrl36 = af36.audio_url.replace(/([^:]\/)\/+/g, '$1');
      const cleanUrl1 = af1.audio_url.replace(/([^:]\/)\/+/g, '$1');
      const [ok36, ok1] = await Promise.all([headOk(cleanUrl36), headOk(cleanUrl1)]);
      if (!ok36 || !ok1) {
        return { id, ok: false, reason: `audio HEAD failed (36:${ok36}, 1:${ok1})` };
      }

      const meta = TIER1_METADATA[id];
      const apiRec = enInfoById.get(id);
      const rawStyle = meta?.style || apiRec?.style?.name || 'Murattal';
      const style = rawStyle.toLowerCase().includes('mujawwad')
        ? 'Mujawwad'
        : rawStyle.toLowerCase().includes('muallim') || rawStyle.toLowerCase().includes('kids')
          ? 'Muallim'
          : 'Murattal';

      return {
        id,
        ok: true,
        order: meta?.order ?? 200 + id,
        entry: {
          id: `qdc-${id}`,
          name: meta?.name || apiRec?.name || `QDC Reciter ${id}`,
          arabicName: meta?.arabicName || arNameById.get(id) || apiRec?.name || '',
          mode: 'word-sync',
          qdcId: id,
          everyAyahFolder: null,
          mp3QuranServer: null,
          availableSurahs: null,
          style,
          riwayah: meta?.riwayah || apiRec?.qirat?.name || 'Hafs',
          country: meta?.country || 'Suudi Arabistan',
          recordingNote: meta?.recordingNote || 'Stüdyo · Kelime Takipli',
          featured: Boolean(meta?.featured),
        },
      };
    } catch (err) {
      return { id, ok: false, reason: err.message };
    }
  });

  const valid = [];
  for (const r of checked) {
    if (r.ok) {
      valid.push(r);
      console.log(`  ✓ qdc-${r.id} (${r.entry.name})`);
    } else {
      console.log(`  ✗ qdc-${r.id} skipped: ${r.reason}`);
    }
  }
  return valid;
}

// ============================================================================
// TIER 2: EveryAyah Exact Ayah-by-Ayah Playback (mode: "ayah-sync")
// ============================================================================
const TIER2_CURATED = [
  // Featured Tier 2
  {
    slug: 'maher-almuaiqly',
    folders: ['MaherAlMuaiqly128kbps', 'Maher_AlMuaiqly_64kbps'],
    name: 'Maher Al-Muaiqly',
    arabicName: 'ماهر المعيقلي',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Suudi Arabistan',
    recordingNote: 'Mescid-i Haram · Ayet Takipli',
    featured: true,
    order: 1,
  },
  {
    slug: 'saad-alghamdi',
    folders: ['Ghamadi_40kbps'],
    name: 'Saad Al-Ghamdi',
    arabicName: 'سعد الغامدي',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Suudi Arabistan',
    recordingNote: 'Stüdyo · Ayet Takipli',
    featured: true,
    order: 2,
  },
  {
    slug: 'nasser-alqatami',
    folders: ['Nasser_Alqatami_128kbps'],
    name: 'Nasser Al-Qatami',
    arabicName: 'ناصر القطامي',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Suudi Arabistan',
    recordingNote: 'Canlı Mescid · Ayet Takipli',
    featured: true,
    order: 3,
  },
  {
    slug: 'fares-abbad',
    folders: ['Fares_Abbad_64kbps'],
    name: 'Fares Abbad',
    arabicName: 'فارس عباد',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Yemen',
    recordingNote: 'Stüdyo · Ayet Takipli',
    featured: true,
    order: 4,
  },
  {
    slug: 'ahmed-alajmy',
    folders: ['ahmed_ibn_ali_al_ajamy_128kbps', 'Ahmed_ibn_Ali_al-Ajamy_128kbps_ketaballah.net'],
    name: 'Ahmed Al-Ajmy',
    arabicName: 'أحمد بن علي العجمي',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Suudi Arabistan',
    recordingNote: 'Stüdyo · Ayet Takipli',
    featured: true,
    order: 5,
  },
  {
    slug: 'ali-jaber',
    folders: ['Ali_Jaber_64kbps'],
    name: 'Ali Jaber',
    arabicName: 'علي جابر',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Suudi Arabistan',
    recordingNote: 'Mescid-i Haram · Ayet Takipli',
    featured: true,
    order: 6,
  },
  {
    slug: 'muhammad-ayyub',
    folders: ['Muhammad_Ayyoub_128kbps', 'Muhammad_Ayyoub_64kbps'],
    name: 'Muhammad Ayyub',
    arabicName: 'محمد أيوب',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Suudi Arabistan',
    recordingNote: 'Mescid-i Nebevî · Ayet Takipli',
    featured: true,
    order: 7,
  },
  {
    slug: 'ali-alhudhaify',
    folders: ['Hudhaify_128kbps', 'Hudhaify_64kbps'],
    name: 'Ali Al-Hudhaify',
    arabicName: 'علي بن عبد الرحمن الحذيفي',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Suudi Arabistan',
    recordingNote: 'Mescid-i Nebevî · Ayet Takipli',
    featured: true,
    order: 8,
  },
  {
    slug: 'abdullah-aljuhany',
    folders: ['Abdullaah_3awwaad_Al-Juhaynee_128kbps'],
    name: 'Abdullah Awad Al-Juhany',
    arabicName: 'عبد الله عواد الجهني',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Suudi Arabistan',
    recordingNote: 'Mescid-i Haram · Ayet Takipli',
    featured: true,
    order: 9,
  },
  {
    slug: 'salah-albudair',
    folders: ['Salah_Al_Budair_128kbps'],
    name: 'Salah Al-Budair',
    arabicName: 'صلاح البدير',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Suudi Arabistan',
    recordingNote: 'Mescid-i Nebevî · Ayet Takipli',
    featured: true,
    order: 10,
  },
  // Non-featured Tier 2 (all well-known verified EveryAyah voices)
  {
    slug: 'abdullah-basfar',
    folders: ['Abdullah_Basfar_192kbps', 'Abdullah_Basfar_64kbps'],
    name: 'Abdullah Basfar',
    arabicName: 'عبد الله بصفر',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Suudi Arabistan',
    recordingNote: 'Stüdyo · Ayet Takipli',
    featured: false,
  },
  {
    slug: 'salah-bukhatir',
    folders: ['Salaah_AbdulRahman_Bukhatir_128kbps'],
    name: 'Salah Bukhatir',
    arabicName: 'صلاح بو خاطر',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'BAE',
    recordingNote: 'Stüdyo · Ayet Takipli',
    featured: false,
  },
  {
    slug: 'ibrahim-alakhdar',
    folders: ['Ibrahim_Akhdar_64kbps', 'Ibrahim_Akhdar_32kbps'],
    name: 'Ibrahim Al-Akhdar',
    arabicName: 'إبراهيم الأخضر',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Suudi Arabistan',
    recordingNote: 'Mescid-i Nebevî · Ayet Takipli',
    featured: false,
  },
  {
    slug: 'muhammad-jibril',
    folders: ['Muhammad_Jibreel_128kbps', 'Muhammad_Jibreel_64kbps'],
    name: 'Muhammad Jibril',
    arabicName: 'محمد جبريل',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Mısır',
    recordingNote: 'Stüdyo · Ayet Takipli',
    featured: false,
  },
  {
    slug: 'abdullah-matroud',
    folders: ['Abdullah_Matroud_128kbps'],
    name: 'Abdullah Matroud',
    arabicName: 'عبد الله المطرود',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Suudi Arabistan',
    recordingNote: 'Stüdyo · Ayet Takipli',
    featured: false,
  },
  {
    slug: 'abdulmuhsin-alqasim',
    folders: ['Muhsin_Al_Qasim_192kbps'],
    name: 'Abdul Muhsin Al-Qasim',
    arabicName: 'عبد المحسن القاسم',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Suudi Arabistan',
    recordingNote: 'Mescid-i Nebevî · Ayet Takipli',
    featured: false,
  },
  {
    slug: 'khalid-alqahtani',
    folders: ['Khaalid_Abdullaah_al-Qahtaanee_192kbps'],
    name: 'Khalid Al-Qahtani',
    arabicName: 'خالد القحطاني',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Suudi Arabistan',
    recordingNote: 'Stüdyo · Ayet Takipli',
    featured: false,
  },
  {
    slug: 'muhammad-altablawi',
    folders: ['Mohammad_al_Tablaway_128kbps', 'Mohammad_al_Tablaway_64kbps'],
    name: 'Muhammad Al-Tablawi',
    arabicName: 'محمد محمود الطبلاوي',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Mısır',
    recordingNote: 'Klasik Stüdyo · Ayet Takipli',
    featured: false,
  },
  {
    slug: 'mustafa-ismail',
    folders: ['Mustafa_Ismail_48kbps'],
    name: 'Mustafa Ismail',
    arabicName: 'مصطفى إسماعيل',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Mısır',
    recordingNote: 'Klasik Stüdyo · Ayet Takipli',
    featured: false,
  },
  {
    slug: 'mahmoud-ali-albanna',
    folders: ['mahmoud_ali_al_banna_32kbps'],
    name: 'Mahmoud Ali Al-Banna',
    arabicName: 'محمود علي البنا',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Mısır',
    recordingNote: 'Klasik Stüdyo · Ayet Takipli',
    featured: false,
  },
  {
    slug: 'ahmed-neana',
    folders: ['Ahmed_Neana_128kbps'],
    name: 'Ahmed Neana',
    arabicName: 'أحمد نعينع',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Mısır',
    recordingNote: 'Klasik Stüdyo · Ayet Takipli',
    featured: false,
  },
  {
    slug: 'akram-alalaqimy',
    folders: ['Akram_AlAlaqimy_128kbps'],
    name: 'Akram Al-Alaqimy',
    arabicName: 'أكرم العلاقمي',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Mısır',
    recordingNote: 'Stüdyo · Ayet Takipli',
    featured: false,
  },
  {
    slug: 'ali-hajjaj-alsuesy',
    folders: ['Ali_Hajjaj_AlSuesy_128kbps'],
    name: 'Ali Hajjaj Al-Suesy',
    arabicName: 'علي حجاج السويسي',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Mısır',
    recordingNote: 'Stüdyo · Ayet Takipli',
    featured: false,
  },
  {
    slug: 'yasser-salamah',
    folders: ['Yaser_Salamah_128kbps'],
    name: 'Yasser Salamah',
    arabicName: 'ياسر سلامة',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Mısır',
    recordingNote: 'Hadr / Akıcı · Ayet Takipli',
    featured: false,
  },
  {
    slug: 'sahl-yassin',
    folders: ['Sahl_Yassin_128kbps'],
    name: 'Sahl Yassin',
    arabicName: 'سهل ياسين',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Suudi Arabistan',
    recordingNote: 'Stüdyo · Ayet Takipli',
    featured: false,
  },
  {
    slug: 'muhammad-abdulkareem',
    folders: ['Muhammad_AbdulKareem_128kbps'],
    name: 'Muhammad Abdul-Kareem',
    arabicName: 'محمد عبد الكريم',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Sudan',
    recordingNote: 'Stüdyo · Ayet Takipli',
    featured: false,
  },
  {
    slug: 'ayman-sowaid',
    folders: ['Ayman_Sowaid_64kbps'],
    name: 'Ayman Rushdi Sowaid',
    arabicName: 'أيمن رشدي سويد',
    style: 'Muallim',
    riwayah: 'Hafs',
    country: 'Suriye',
    recordingNote: 'Tecvid Talimi · Ayet Takipli',
    featured: false,
  },
  {
    slug: 'aziz-alili',
    folders: ['aziz_alili_128kbps'],
    name: 'Aziz Alili',
    arabicName: 'عزيز عليلي',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Bosna Hersek',
    recordingNote: 'Stüdyo · Ayet Takipli',
    featured: false,
  },
  {
    slug: 'shahriyar-parhizgar',
    folders: ['Parhizgar_48kbps'],
    name: 'Shahriyar Parhizgar',
    arabicName: 'شهريار برهيزكار',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'İran',
    recordingNote: 'Stüdyo · Ayet Takipli',
    featured: false,
  },
  {
    slug: 'karim-mansoori',
    folders: ['Karim_Mansoori_40kbps'],
    name: 'Karim Mansoori',
    arabicName: 'كريم منصوري',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'İran',
    recordingNote: 'Stüdyo · Ayet Takipli',
    featured: false,
  },
  {
    slug: 'ibrahim-aldosary-warsh',
    folders: ['warsh/warsh_ibrahim_aldosary_128kbps'],
    name: 'Ibrahim Al-Dosary (Warsh)',
    arabicName: 'إبراهيم الدوسري - ورش',
    style: 'Murattal',
    riwayah: 'Warsh',
    country: 'Suudi Arabistan',
    recordingNote: 'Verş Rivayeti · Ayet Takipli',
    featured: false,
  },
  {
    slug: 'yassin-aljazaery-warsh',
    folders: ['warsh/warsh_yassin_al_jazaery_64kbps'],
    name: 'Yassin Al-Jazaery (Warsh)',
    arabicName: 'ياسين الجزائري - ورش',
    style: 'Murattal',
    riwayah: 'Warsh',
    country: 'Cezayir',
    recordingNote: 'Verş Rivayeti · Ayet Takipli',
    featured: false,
  },
  {
    slug: 'minshawi-mujawwad',
    folders: ['Minshawy_Mujawwad_192kbps', 'Minshawy_Mujawwad_64kbps'],
    name: 'Mohamed Siddiq Al-Minshawi (Mujawwad)',
    arabicName: 'محمد صديق المنشاوي - مجود',
    style: 'Mujawwad',
    riwayah: 'Hafs',
    country: 'Mısır',
    recordingNote: 'Mücevved · Ayet Takipli',
    featured: false,
  },
  {
    slug: 'husary-mujawwad',
    folders: ['Husary_128kbps_Mujawwad', 'Husary_Mujawwad_64kbps'],
    name: 'Mahmoud Khalil Al-Husary (Mujawwad)',
    arabicName: 'محمود خليل الحصري - مجود',
    style: 'Mujawwad',
    riwayah: 'Hafs',
    country: 'Mısır',
    recordingNote: 'Mücevved · Ayet Takipli',
    featured: false,
  },
];

async function buildTier2() {
  console.log('\n[Tier 2] Fetching EveryAyah manifest & verifying ayah MP3s...');
  const eaManifest = await fetchJson('https://everyayah.com/data/recitations.js');
  const knownFolders = new Set(
    Object.entries(eaManifest)
      .filter(([k]) => k !== 'ayahCount')
      .map(([, v]) => v.subfolder)
  );

  const verified = await mapWithConcurrency(TIER2_CURATED, CONCURRENCY, async (item) => {
    for (const folder of item.folders) {
      if (!knownFolders.has(folder)) continue;
      const url001 = `https://everyayah.com/data/${folder}/001001.mp3`;
      const url036 = `https://everyayah.com/data/${folder}/036001.mp3`;
      const url114 = `https://everyayah.com/data/${folder}/114001.mp3`;
      const [ok1, ok36, ok114] = await Promise.all([headOk(url001), headOk(url036), headOk(url114)]);
      if (ok1 && ok36 && ok114) {
        return {
          ok: true,
          order: item.order ?? 999,
          entry: {
            id: `ea-${item.slug}`,
            name: item.name,
            arabicName: item.arabicName,
            mode: 'ayah-sync',
            qdcId: null,
            everyAyahFolder: folder,
            mp3QuranServer: null,
            availableSurahs: null,
            style: item.style,
            riwayah: item.riwayah,
            country: item.country,
            recordingNote: item.recordingNote,
            featured: item.featured,
          },
        };
      }
    }
    return { ok: false, name: item.name };
  });

  const valid = [];
  for (const r of verified) {
    if (r.ok) {
      valid.push(r);
      console.log(`  ✓ ${r.entry.id} (${r.entry.everyAyahFolder})`);
    } else {
      console.log(`  ✗ ${r.name} skipped: EveryAyah HEAD failed`);
    }
  }
  return valid;
}

// ============================================================================
// TIER 3: MP3Quran.net API v3 Full-Surah Imams & Modern Voices (mode: "surah-stream")
// ============================================================================
// Curated metadata for famous / beloved voices on MP3Quran (by mp3quran reciter ID)
const TIER3_CURATED = {
  // Featured Tier 3 (order 1..16)
  253: { name: 'Islam Sobhi', country: 'Mısır', note: 'Modern Tilavet · Sure Akışı', featured: true, order: 1 },
  231: { name: 'Hazza Al-Balushi', country: 'Umman', note: 'Modern Tilavet · Sure Akışı', featured: true, order: 2 },
  221: { name: 'Raad Al-Kurdi', country: 'Irak', note: 'Modern Tilavet · Sure Akışı', featured: true, order: 3 },
  12: { name: 'Idris Abkar', country: 'Yemen', note: 'Canlı Mescid · Sure Akışı', featured: true, order: 4 },
  217: { name: 'Bandar Baleela', country: 'Suudi Arabistan', note: 'Mescid-i Haram · Sure Akışı', featured: true, order: 5 },
  138: { name: 'Noreen Muhammad Siddiq', country: 'Sudan', note: 'Ed-Dûrî Rivayeti · Sure Akışı', featured: true, order: 6 },
  219: { name: 'Wadih Al-Yamani', country: 'Yemen', note: 'Modern Tilavet · Sure Akışı', featured: true, order: 7 },
  245: { name: 'Mansour Al-Salmi', country: 'Suudi Arabistan', note: 'Modern Tilavet · Sure Akışı', featured: true, order: 8 },
  259: { name: 'Ahmad Al-Nufais', country: 'Kuveyt', note: 'Modern Tilavet · Sure Akışı', featured: true, order: 9 },
  107: { name: 'Muhammad Al-Luhaidan', country: 'Suudi Arabistan', note: 'Canlı Mescid · Sure Akışı', featured: true, order: 10 },
  72: { name: 'Abdulwali Al-Arkani', country: 'Suudi Arabistan', note: 'Canlı Mescid · Sure Akışı', featured: true, order: 11 },
  240: { name: 'Salman Al-Utaybi', country: 'Suudi Arabistan', note: 'Canlı Mescid · Sure Akışı', featured: true, order: 12 },
  225: { name: 'Abdulrahman Al-Ossi', country: 'Suudi Arabistan', note: 'Modern Tilavet · Sure Akışı', featured: true, order: 13 },
  254: { name: 'Bader Al-Turki', country: 'Suudi Arabistan', note: 'Mescid-i Haram · Sure Akışı', featured: true, order: 14 },
  268: { name: 'Peshawa Qadr Al-Kurdi', country: 'Irak', note: 'Modern Tilavet · Sure Akışı', featured: true, order: 15 },
  273: { name: 'Haitham Al-Dukhain', country: 'Kuveyt', note: 'Modern Tilavet · Sure Akışı', featured: true, order: 16 },

  // Additional famous Imams, Classical Masters & International Voices (non-featured)
  163: { name: 'Hatem Farid Al-Waer', country: 'Mısır', note: 'Canlı Mescid · Sure Akışı' },
  17: { name: 'Tawfiq As-Sayegh', country: 'Suudi Arabistan', note: 'Stüdyo · Sure Akışı' },
  33: { name: 'Zaki Daghistani', country: 'Suudi Arabistan', note: 'Klasik Hicaz · Sure Akışı' },
  125: { name: 'Mustafa Ismail', country: 'Mısır', note: 'Klasik Stüdyo · Sure Akışı' },
  126: { name: 'Mustafa Al-Lahouni', country: 'Mısır', note: 'Stüdyo · Sure Akışı' },
  6: { name: 'Ahmed Al-Hawashi', country: 'Suudi Arabistan', note: 'Canlı Mescid · Sure Akışı' },
  58: { name: 'Abdullah Al-Buaijan', country: 'Suudi Arabistan', note: 'Mescid-i Nebevî · Sure Akışı' },
  162: { name: 'Hussain Aal Al-Sheikh', country: 'Suudi Arabistan', note: 'Mescid-i Nebevî · Sure Akışı' },
  137: { name: 'Ahmad Talib bin Humaid', country: 'Suudi Arabistan', note: 'Mescid-i Nebevî · Sure Akışı' },
  205: { name: 'Ahmad Al-Hudhaifi', country: 'Suudi Arabistan', note: 'Mescid-i Nebevî · Sure Akışı' },
  226: { name: 'Khalid Al-Ghamdi', country: 'Suudi Arabistan', note: 'Mescid-i Haram · Sure Akışı' },
  21188: { name: 'Al-Waleed Al-Shamsan', country: 'Suudi Arabistan', note: 'Mescid-i Haram · Sure Akışı' },
  41: { name: 'Saleh Al-Talib', country: 'Suudi Arabistan', note: 'Mescid-i Haram · Sure Akışı' },
  160: { name: 'Adel Al-Kalbani', country: 'Suudi Arabistan', note: 'Canlı Mescid · Sure Akışı' },
  108: { name: 'Muhammad Al-Muhaisny', country: 'Suudi Arabistan', note: 'Canlı Mescid · Sure Akışı' },
  61: { name: 'Abdullah Khayyat', country: 'Suudi Arabistan', note: 'Mescid-i Haram · Sure Akışı' },
  49: { name: 'Abdulbari Al-Thubaity', country: 'Suudi Arabistan', note: 'Mescid-i Nebevî · Sure Akışı' },
  64: { name: 'Abdulrashid Sufi', country: 'Somali', note: 'Klasik Stüdyo · Sure Akışı' },
  13: { name: 'Al-Zain Muhammad Ahmad', country: 'Sudan', note: 'Stüdyo · Sure Akışı' },
  211: { name: 'Al-Fateh Muhammad Al-Zubair', country: 'Sudan', note: 'Ed-Dûrî Rivayeti · Sure Akışı' },
  80: { name: 'Omar Al-Qazabri', country: 'Fas', note: 'Verş Rivayeti · Sure Akışı' },
  16: { name: 'Al-Uyoon Al-Koushi', country: 'Fas', note: 'Verş Rivayeti · Sure Akışı' },
  305: { name: 'Hicham Lharraz', country: 'Fas', note: 'Verş Rivayeti · Sure Akışı' },
  27: { name: 'Rachid Belalya', country: 'Cezayir', note: 'Verş Rivayeti · Sure Akışı' },
  2: { name: 'Ibrahim Al-Jibreen', country: 'Suudi Arabistan', note: 'Canlı Mescid · Sure Akışı' },
  87: { name: 'Nabil Ar-Rifai', country: 'Suudi Arabistan', note: 'Stüdyo · Sure Akışı' },
  202: { name: 'Abdullah Al-Kandari', country: 'Kuveyt', note: 'Stüdyo · Sure Akışı' },
  83: { name: 'Fahad Al-Kandari', country: 'Kuveyt', note: 'Stüdyo · Sure Akışı' },
  44: { name: 'Salah Al-Hashim', country: 'Kuveyt', note: 'Stüdyo · Sure Akışı' },
  267: { name: 'Abdullah Kamel', country: 'Mısır', note: 'Canlı Mescid · Sure Akışı' },
  278: { name: 'Ahmad Al-Maasarawi', country: 'Mısır', note: 'Kıraat Şeyhi · Sure Akışı' },
  286: { name: 'Hasan Saleh', country: 'Mısır', note: 'Stüdyo · Sure Akışı' },
  241: { name: 'Muhammad Rifat', country: 'Mısır', note: 'Tarihi Klasik · Sure Akışı' },
  37: { name: 'Shaban Al-Sayyad', country: 'Mısır', note: 'Klasik Stüdyo · Sure Akışı' },
  256: { name: 'Ahmad Khalil Shaheen', country: 'Mısır', note: 'Stüdyo · Sure Akışı' },
  277: { name: 'Mahmoud Abdul-Hakam', country: 'Mısır', note: 'Klasik Stüdyo · Sure Akışı' },
  96: { name: 'Yahya Hawwa', country: 'Suriye', note: 'Stüdyo · Sure Akışı' },
  70: { name: 'Abdulhadi Kanakeri', country: 'Suriye', note: 'Stüdyo · Sure Akışı' },
  48: { name: 'Adel Rayyan', country: 'Suudi Arabistan', note: 'Stüdyo · Sure Akışı' },
  55: { name: 'Abdulaziz Al-Ahmad', country: 'Suudi Arabistan', note: 'Stüdyo · Sure Akışı' },
  56: { name: 'Abdulaziz Az-Zahrani', country: 'Suudi Arabistan', note: 'Canlı Mescid · Sure Akışı' },
  71: { name: 'Abdulwadood Haneef', country: 'Suudi Arabistan', note: 'Stüdyo · Sure Akışı' },
  69: { name: 'Abdulmohsin Al-Obaikan', country: 'Suudi Arabistan', note: 'Stüdyo · Sure Akışı' },
  66: { name: 'Abdulmohsin Al-Harthy', country: 'Suudi Arabistan', note: 'Stüdyo · Sure Akışı' },
  243: { name: 'Abdullah Al-Mousa', country: 'Suudi Arabistan', note: 'Stüdyo · Sure Akışı' },
  244: { name: 'Abdullah Al-Khalaf', country: 'Suudi Arabistan', note: 'Stüdyo · Sure Akışı' },
  236: { name: 'Abdulrahman Al-Majed', country: 'Suudi Arabistan', note: 'Stüdyo · Sure Akışı' },
  40: { name: 'Saleh Al-Sahood', country: 'Kuveyt', note: 'Stüdyo · Sure Akışı' },
  42: { name: 'Saleh Al-Habdan', country: 'Suudi Arabistan', note: 'Stüdyo · Sure Akışı' },
  139: { name: 'Majed Al-Zamil', country: 'Suudi Arabistan', note: 'Stüdyo · Sure Akışı' },
  78: { name: 'Emad Zuhair Hafez', country: 'Suudi Arabistan', note: 'Stüdyo · Sure Akışı' },
  88: { name: 'Neamah Al-Hassan', country: 'Irak', note: 'Stüdyo · Sure Akışı' },
  127: { name: 'Mustafa Raad Al-Azzawi', country: 'Irak', note: 'Stüdyo · Sure Akışı' },
  38: { name: 'Shirzad Abdulrahman Taher', country: 'Irak', note: 'Stüdyo · Sure Akışı' },
  229: { name: 'Muhammad Khalil Al-Qari', country: 'Suudi Arabistan', note: 'Mescid-i Nebevî · Sure Akışı' },
  93: { name: 'Yasser Al-Qurashi', country: 'Suudi Arabistan', note: 'Stüdyo · Sure Akışı' },
  201: { name: 'Ahmad Al-Trabulsi', country: 'Kuveyt', note: 'Stüdyo · Sure Akışı' },
  208: { name: 'Al-Dokali Muhammad Al-Alim', country: 'Libya', note: 'Kalun Rivayeti · Sure Akışı' },
  275: { name: 'Muhammad Al-Amin Qeniwa', country: 'Libya', note: 'Kalun Rivayeti · Sure Akışı' },
  272: { name: 'Okasha Kameny', country: 'Gana', note: 'Kıraat · Sure Akışı' },
  21196: { name: 'Alijon Qori', country: 'Özbekistan', note: 'Stüdyo · Sure Akışı' },
  198: { name: 'Muhammad Rashad Al-Sharif', country: 'Filistin', note: 'Mescid-i Aksa · Sure Akışı' },
  161: { name: 'Mousa Bilal', country: 'Suudi Arabistan', note: 'Stüdyo · Sure Akışı' },
  260: { name: 'Omar Al-Darweez', country: 'Suudi Arabistan', note: 'Modern Tilavet · Sure Akışı' },
  287: { name: 'Abdulrahman Al-Shahat', country: 'Mısır', note: 'Modern Tilavet · Sure Akışı' },
};

function parseRiwayah(moshafName) {
  const low = String(moshafName || '').toLowerCase();
  if (low.includes('hafs') || low.includes('حفص')) return 'Hafs';
  if (low.includes('warsh') || low.includes('ورش')) return 'Warsh';
  if (low.includes('qalon') || low.includes('qalun') || low.includes('قالون')) return 'Qalun';
  if (low.includes('dori') || low.includes('dorai') || low.includes('الدوري')) return 'Ad-Duri';
  if (low.includes('sosi') || low.includes('السوسي')) return 'As-Susi';
  if (low.includes('sho') || low.includes('شعبة')) return "Shu'bah";
  if (low.includes('bizi') || low.includes('البزي')) return 'Al-Bazzi';
  return 'Hafs';
}

function parseStyle(moshafName) {
  const low = String(moshafName || '').toLowerCase();
  if (low.includes('mojawwad') || low.includes('mujawwad') || low.includes('مجود')) return 'Mujawwad';
  if (low.includes("mo'lim") || low.includes('muallim') || low.includes('معلم')) return 'Muallim';
  return 'Murattal';
}

function selectBestMoshaf(moshafList) {
  if (!Array.isArray(moshafList) || moshafList.length === 0) return null;
  const scored = moshafList.map((m) => {
    const riwayah = parseRiwayah(m.name);
    const style = parseStyle(m.name);
    const total = Number(m.surah_total) || 0;
    let score = total * 10;
    if (riwayah === 'Hafs') score += 500;
    else if (riwayah === 'Warsh' || riwayah === 'Qalun') score += 250;
    else if (riwayah === 'Ad-Duri') score += 200;
    if (style === 'Murattal') score += 100;
    return { m, score };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored[0].m;
}

function parseSurahList(surahListStr) {
  const nums = String(surahListStr || '')
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isInteger(n) && n >= 1 && n <= 114);
  const uniqueSorted = Array.from(new Set(nums)).sort((a, b) => a - b);
  return uniqueSorted;
}

async function buildTier3(existingLatinKeys, existingArabicKeys) {
  console.log('\n[Tier 3] Fetching MP3Quran v3 EN+AR catalogs & verifying servers...');
  const [enData, arData] = await Promise.all([
    fetchJson('https://www.mp3quran.net/api/v3/reciters?language=eng'),
    fetchJson('https://www.mp3quran.net/api/v3/reciters?language=ar'),
  ]);

  const arById = new Map((arData.reciters || []).map((r) => [r.id, r]));
  const curatedIds = new Set(Object.keys(TIER3_CURATED).map(Number));

  const candidates = [];
  for (const r of enData.reciters || []) {
    if (!curatedIds.has(r.id)) continue;

    const arRec = arById.get(r.id);
    const curated = TIER3_CURATED[r.id];
    const displayName = curated.name || r.name.trim();
    const arabicName = (arRec?.name || r.name).trim();

    // Deduplicate against Tier 1 & Tier 2
    const normLat1 = normalizeLatinName(r.name);
    const normLat2 = normalizeLatinName(displayName);
    const normAr = normalizeArabicName(arabicName);

    if (
      existingLatinKeys.has(normLat1) ||
      existingLatinKeys.has(normLat2) ||
      existingArabicKeys.has(normAr)
    ) {
      console.log(`  ↷ mp3q-${r.id} (${displayName}) deduplicated against Tier 1/2`);
      continue;
    }

    const best = selectBestMoshaf(r.moshaf);
    if (!best || !best.server) continue;

    const surahs = parseSurahList(best.surah_list);
    if (surahs.length === 0) continue;

    const server = best.server.endsWith('/') ? best.server : `${best.server}/`;
    const isComplete = surahs.length === 114;
    const probeSurah = surahs.includes(36) ? 36 : surahs[0];
    const probeUrl = `${server}${pad3(probeSurah)}.mp3`;

    const riwayah = parseRiwayah(best.name);
    const style = parseStyle(best.name);
    const recordingNote = isComplete
      ? curated.note
      : `${curated.note} (${surahs.length} Sure)`;

    candidates.push({
      mp3Id: r.id,
      probeUrl,
      order: curated.order ?? 999,
      entry: {
        id: `mp3q-${r.id}`,
        name: displayName,
        arabicName,
        mode: 'surah-stream',
        qdcId: null,
        everyAyahFolder: null,
        mp3QuranServer: server,
        availableSurahs: isComplete ? null : surahs,
        style,
        riwayah,
        country: curated.country,
        recordingNote,
        featured: Boolean(curated.featured),
      },
    });
  }

  const verified = await mapWithConcurrency(candidates, CONCURRENCY, async (c) => {
    const ok = await headOk(c.probeUrl);
    return { ...c, ok };
  });

  const valid = [];
  for (const r of verified) {
    if (r.ok) {
      valid.push(r);
      const countLabel = r.entry.availableSurahs ? `${r.entry.availableSurahs.length}/114` : '114/114';
      console.log(`  ✓ ${r.entry.id} (${r.entry.name}) [${countLabel}]`);
    } else {
      console.log(`  ✗ ${r.entry.id} (${r.entry.name}) DROPPED: HEAD failed on ${r.probeUrl}`);
    }
  }
  return valid;
}

// ============================================================================
// MAIN ORCHESTRATION
// ============================================================================
async function main() {
  const startedAt = Date.now();

  const tier1 = await buildTier1();
  const tier2 = await buildTier2();

  // Build deduplication sets from Tier 1 & Tier 2 (base murattal/primary reciters)
  const existingLatinKeys = new Set();
  const existingArabicKeys = new Set();
  for (const item of [...tier1, ...tier2]) {
    existingLatinKeys.add(normalizeLatinName(item.entry.name));
    existingArabicKeys.add(normalizeArabicName(item.entry.arabicName));
  }

  const tier3 = await buildTier3(existingLatinKeys, existingArabicKeys);

  // Ordering:
  // 1. Featured Tier 1 (by curated priority)
  // 2. Featured Tier 2 (by curated priority)
  // 3. Featured Tier 3 (by curated priority)
  // 4. Remaining verified reciters across all tiers sorted alphabetically by name
  const featuredT1 = tier1.filter((x) => x.entry.featured).sort((a, b) => a.order - b.order);
  const featuredT2 = tier2.filter((x) => x.entry.featured).sort((a, b) => a.order - b.order);
  const featuredT3 = tier3.filter((x) => x.entry.featured).sort((a, b) => a.order - b.order);

  const rest = [
    ...tier1.filter((x) => !x.entry.featured),
    ...tier2.filter((x) => !x.entry.featured),
    ...tier3.filter((x) => !x.entry.featured),
  ].sort((a, b) => a.entry.name.localeCompare(b.entry.name, 'en', { sensitivity: 'base' }));

  const catalog = [...featuredT1, ...featuredT2, ...featuredT3, ...rest].map((x) => x.entry);

  // Final integrity assertions
  const seenIds = new Set();
  const seenKey = new Set();
  for (const rec of catalog) {
    if (seenIds.has(rec.id)) {
      throw new Error(`Duplicate reciter id detected: ${rec.id}`);
    }
    seenIds.add(rec.id);

    const dedupKey = `${normalizeLatinName(rec.name)}|${rec.style}|${rec.riwayah}`;
    if (seenKey.has(dedupKey)) {
      throw new Error(`Duplicate reciter entry detected: ${rec.name} (${dedupKey})`);
    }
    seenKey.add(dedupKey);

    if (!rec.arabicName || !rec.name) {
      throw new Error(`Missing name/arabicName for ${rec.id}`);
    }
    if (rec.mode === 'word-sync' && (typeof rec.qdcId !== 'number' || rec.availableSurahs !== null)) {
      throw new Error(`Invalid word-sync schema for ${rec.id}`);
    }
    if (rec.mode === 'ayah-sync' && (!rec.everyAyahFolder || rec.availableSurahs !== null)) {
      throw new Error(`Invalid ayah-sync schema for ${rec.id}`);
    }
    if (rec.mode === 'surah-stream' && (!rec.mp3QuranServer || !rec.mp3QuranServer.endsWith('/'))) {
      throw new Error(`Invalid surah-stream schema for ${rec.id}`);
    }
  }

  await fs.mkdir(path.dirname(OUT_FILE), { recursive: true });
  await fs.writeFile(OUT_FILE, `${JSON.stringify(catalog, null, 2)}\n`, 'utf8');

  const counts = {
    total: catalog.length,
    wordSync: catalog.filter((r) => r.mode === 'word-sync').length,
    ayahSync: catalog.filter((r) => r.mode === 'ayah-sync').length,
    surahStream: catalog.filter((r) => r.mode === 'surah-stream').length,
    featured: catalog.filter((r) => r.featured).length,
  };

  console.log('\n==================================================');
  console.log(`Saved ${OUT_FILE}`);
  console.log(
    `Total: ${counts.total} | word-sync: ${counts.wordSync} | ayah-sync: ${counts.ayahSync} | surah-stream: ${counts.surahStream} | featured: ${counts.featured}`
  );
  console.log(`Elapsed: ${((Date.now() - startedAt) / 1000).toFixed(1)}s`);
  console.log('==================================================');
}

main().catch((err) => {
  console.error('\nBuild failed:', err);
  process.exit(1);
});
