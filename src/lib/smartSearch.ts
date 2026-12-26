/**
 * Zero-dependency Turkish/Arabic/English fuzzy search engine.
 * Handles missing diacritics, apostrophes/hyphens ("ali imran" -> "Ali 'Imran"),
 * Turkish folk names ("kulhu", "gulgu", "tebareke", "elham", "amme"),
 * phonetic variants ("dossey" -> "Dosari", "mahir" -> "Maher"),
 * and transposition/spelling typos ("yaisn" -> "Yasin", "mükl" -> "Mülk").
 */

const TR_CHAR_MAP: Record<string, string> = {
  ı: 'i',
  İ: 'i',
  I: 'i',
  ğ: 'g',
  Ğ: 'g',
  ş: 's',
  Ş: 's',
  ç: 'c',
  Ç: 'c',
  ö: 'o',
  Ö: 'o',
  ü: 'u',
  Ü: 'u',
  â: 'a',
  Â: 'a',
  î: 'i',
  Î: 'i',
  û: 'u',
  Û: 'u'
};

export function normalizeText(input: string): string {
  let out = '';
  for (const ch of input) {
    out += TR_CHAR_MAP[ch] ?? ch;
  }
  return out
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // strip Latin accents
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '') // strip Arabic harakat
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/['’`´ʻʼ\-_.,:;!?()[\]/\\]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function compactText(normalized: string): string {
  return normalized.replace(/\s+/g, '');
}

/**
 * Phonetic folding for Arabic-to-Turkish/English transliteration quirks:
 * e.g. "baqarah" / "bakara", "ghamdi" / "gamidi", "shuraim" / "sureym", "dossey" / "dosari".
 */
export function phoneticFold(normalized: string): string {
  return compactText(normalized)
    .replace(/^al(?=.)/, '')
    .replace(/kh/g, 'h')
    .replace(/gh/g, 'g')
    .replace(/sh/g, 's')
    .replace(/th/g, 's')
    .replace(/dh/g, 'z')
    .replace(/ph/g, 'f')
    .replace(/q/g, 'k')
    .replace(/w/g, 'v')
    .replace(/y/g, 'i')
    .replace(/e/g, 'a')
    .replace(/o/g, 'u')
    .replace(/(.)\1+/g, '$1');
}

/**
 * Optimal String Alignment (Damerau-Levenshtein) distance supporting
 * adjacent character transpositions ("yaisn" -> "yasin" = distance 1!).
 */
export function damerauLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  if (Math.abs(m - n) > 4) return Math.abs(m - n);

  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, dp[i - 2][j - 2] + 1);
      }
      dp[i][j] = val;
    }
  }
  return dp[m][n];
}

/**
 * Scores how well `query` matches a list of searchable candidate strings.
 * Returns 0 if no match; higher score = stronger match.
 */
export function scoreFuzzyMatch(rawQuery: string, candidates: string[]): number {
  const qNorm = normalizeText(rawQuery);
  if (!qNorm) return 1;
  const qCompact = compactText(qNorm);
  const qPhon = phoneticFold(qNorm);
  const qTokens = qNorm.split(' ').filter(Boolean);

  let best = 0;

  for (const rawCandidate of candidates) {
    if (!rawCandidate) continue;
    const cNorm = normalizeText(rawCandidate);
    if (!cNorm) continue;
    const cCompact = compactText(cNorm);

    // 1. Exact match
    if (cNorm === qNorm || cCompact === qCompact) {
      return 100;
    }

    // 2. Prefix match
    if (cNorm.startsWith(qNorm) || cCompact.startsWith(qCompact)) {
      best = Math.max(best, 92);
      continue;
    }

    // 3. Direct substring match (after stripping apostrophes/hyphens/accents)
    if (cNorm.includes(qNorm) || cCompact.includes(qCompact)) {
      best = Math.max(best, 84);
      continue;
    }

    // 4. Multi-word token match (every query token matches or fuzzy-matches some candidate token)
    const cTokens = cNorm.split(' ').filter(Boolean);
    if (qTokens.length > 1) {
      let allMatch = true;
      let tokenScoreSum = 0;
      for (const qt of qTokens) {
        let matchedTok = 0;
        for (const ct of cTokens) {
          if (ct.startsWith(qt)) {
            matchedTok = Math.max(matchedTok, 82);
          } else if (ct.includes(qt)) {
            matchedTok = Math.max(matchedTok, 74);
          } else if (qt.length >= 3) {
            const d = damerauLevenshtein(qt, ct);
            const maxDist = qt.length >= 6 ? 2 : 1;
            if (d <= maxDist) {
              matchedTok = Math.max(matchedTok, 68 - d * 8);
            }
          }
        }
        if (matchedTok === 0) {
          allMatch = false;
          break;
        }
        tokenScoreSum += matchedTok;
      }
      if (allMatch) {
        best = Math.max(best, Math.round(tokenScoreSum / qTokens.length));
        continue;
      }
    }

    // 5. Phonetic folding match (e.g. "dossey" -> "dosari", "mahir" -> "maher", "bakara" -> "baqarah")
    const cPhon = phoneticFold(cNorm);
    if (qPhon.length >= 3) {
      if (cPhon === qPhon) {
        best = Math.max(best, 86);
        continue;
      }
      if (cPhon.startsWith(qPhon) || cPhon.includes(qPhon)) {
        best = Math.max(best, 76);
        continue;
      }
    }

    // 6. Typo-tolerant Damerau-Levenshtein on full compact string & individual words
    if (qCompact.length >= 3) {
      const maxDist = qCompact.length >= 7 ? 2 : 1;
      const distFull = damerauLevenshtein(qCompact, cCompact);
      if (distFull <= maxDist) {
        best = Math.max(best, 72 - distFull * 10);
      }

      // Check against candidate prefix of same length (catches "yaisn" -> "yasin", "muayk" -> "muaiqly")
      if (cCompact.length > qCompact.length) {
        const prefixSlice = cCompact.slice(0, qCompact.length);
        const distPrefix = damerauLevenshtein(qCompact, prefixSlice);
        if (distPrefix <= 1) {
          best = Math.max(best, 66);
        }
      }

      // Check each word token in candidate (catches "dossey" vs "dussary"/"dosari", "imrn" vs "imran")
      for (const ct of cTokens) {
        if (ct.length < 3) continue;
        const distTok = damerauLevenshtein(qCompact, ct);
        const tokMaxDist = Math.min(qCompact.length, ct.length) >= 5 ? 2 : 1;
        if (distTok <= tokMaxDist) {
          best = Math.max(best, 68 - distTok * 10);
        }
        const phonDist = damerauLevenshtein(qPhon, phoneticFold(ct));
        if (qPhon.length >= 4 && phonDist <= 1) {
          best = Math.max(best, 64);
        }
      }
    }
  }

  return best;
}

/** Popular Turkish & global folk aliases for Surahs */
export const SURAH_ALIASES: Record<number, string[]> = {
  1: ['elham', 'fatiha', 'fatihe', 'ummul kuran'],
  2: ['bakara', 'baqara', 'ayetel kursi', 'ayetelkursi', 'kursi', 'amenerrasulu'],
  3: ['ali imran', 'al imran', 'alimran', 'imran'],
  4: ['nisa'],
  5: ['maide'],
  6: ['enam'],
  7: ['araf'],
  9: ['tevbe', 'tawbah', 'beraet'],
  12: ['yusuf'],
  14: ['ibrahim'],
  17: ['isra', 'subhanellezi'],
  18: ['kehf', 'kehif', 'kahf'],
  19: ['meryem', 'maryam'],
  20: ['taha'],
  21: ['enbiya'],
  23: ['muminun'],
  24: ['nur'],
  31: ['lokman', 'luqman'],
  32: ['secde', 'sajdah'],
  36: ['yasin', 'yaseen', 'yasen'],
  44: ['duhan', 'dukhan'],
  48: ['fetih', 'feth', 'fath'],
  50: ['kaf', 'qaf'],
  53: ['necm', 'najm'],
  54: ['kamer', 'qamar'],
  55: ['rahman', 'errahman'],
  56: ['vakia', 'vaka', 'waqiah'],
  57: ['hadid'],
  59: ['hasr', 'hasir', 'huvallahullezi', 'lev enzelna'],
  62: ['cuma', 'jumuah'],
  67: ['mulk', 'tebareke', 'tebarek', 'tabarak'],
  68: ['kalem', 'nun'],
  71: ['nuh'],
  72: ['cin', 'jinn'],
  73: ['muzzemmil', 'muzammil'],
  74: ['muddessir', 'muddaththir'],
  75: ['kiyame', 'kiyamet'],
  76: ['insan', 'dehr'],
  78: ['nebe', 'amme', 'naba'],
  87: ['ala', 'sebbihisme'],
  89: ['fecr'],
  91: ['sems'],
  92: ['leyl'],
  93: ['duha', 'vedduha'],
  94: ['insirah', 'elem nesrah', 'elemnesrah', 'serh', 'sharh'],
  95: ['tin', 'vettin'],
  96: ['alak', 'ikra'],
  97: ['kadir', 'kadr', 'inna enzelna'],
  99: ['zilzal', 'zelzele'],
  102: ['tekasur'],
  103: ['asr', 'vel asr'],
  105: ['fil', 'elem tera'],
  106: ['kureys', 'liilafi'],
  107: ['maun', 'eraeytellezi'],
  108: ['kevser', 'kewser', 'inna atayna'],
  109: ['kafirun', 'kul ya eyyuhel'],
  110: ['nasr', 'izacae', 'iza cae'],
  111: ['tebbet', 'mesed', 'masad', 'ebuleheb'],
  112: ['ihlas', 'kulhu', 'gulhu', 'gulgu', 'kulhuvallahu', 'ikhlas'],
  113: ['felak', 'falaq', 'kul euzu'],
  114: ['nas', 'naas', 'kul euzu']
};

/** Popular phonetic & Turkish spelling aliases for top Reciters */
export const RECITER_ALIASES: Record<string, string[]> = {
  'qdc-97': ['yaser', 'yasir', 'dosari', 'doseri', 'dossey', 'dussary', 'aldosari'],
  'qdc-7': ['misari', 'mishary', 'afasi', 'afasy', 'alafasy', 'rasid'],
  'ea-maher-almuaiqly': ['mahir', 'maher', 'muaykli', 'muaikli', 'muaiqly', 'mueykili'],
  'ea-saad-alghamdi': ['saad', 'sad', 'gamidi', 'ghamdi', 'algamdi'],
  'ea-nasser-alqatami': ['nasir', 'nasser', 'katami', 'qatami'],
  'qdc-6': ['husari', 'husary', 'husri', 'mahmud'],
  'qdc-9': ['minsavi', 'minshawi', 'mensavi', 'siddik'],
  'qdc-2': ['abdulbasit', 'abdul basit', 'basit', 'abdussamed'],
  'qdc-3': ['sudeys', 'sudais', 'sudays', 'abdurrahman'],
  'qdc-10': ['sureym', 'shuraim', 'suud', 'saud'],
  'qdc-170': ['halid', 'khalid', 'celil', 'jalil', 'elcelil'],
  'qdc-4': ['ebubekir', 'abu bakr', 'satri', 'shatri'],
  'ea-fares-abbad': ['faris', 'fares', 'abbad', 'abbat'],
  'ea-ahmed-alajmy': ['ahmet', 'ahmed', 'acemi', 'ajmy', 'ajmi'],
  'ea-ali-alhudhaify': ['huzeyfi', 'hudhaify', 'hudayfi'],
  'ea-muhammad-ayyub': ['eyyup', 'eyyub', 'ayyub', 'muhammed'],
  'ea-ali-jaber': ['ali cabir', 'ali jaber', 'cabir'],
  'ea-aziz-alili': ['aziz alili', 'bosna', 'bosnak'],
  'mp3q-253': ['islam subhi', 'islam sobhi', 'subhi', 'sobhi'],
  'mp3q-225': ['abdurrahman el ussi', 'el ussi', 'ussi', 'alossi', 'aloosi', 'ossi', 'avsi', 'awsi'],
  'mp3q-226': ['hazza', 'hezza', 'belusi', 'balushi'],
  'mp3q-257': ['raad', 'rad', 'kurdi', 'elkurdi'],
  'mp3q-12': ['idris ebker', 'idris abkar', 'ebker'],
  'mp3q-204': ['bender belile', 'bandar baleela', 'belile'],
  'mp3q-227': ['nureyn', 'noreen', 'nurayn', 'sudan'],
  'mp3q-21196': ['alicen', 'alijon', 'ozbek']
};

/** Parses direct "surah:ayah" or "surah ayah" queries like "2:255" or "36 12" */
export function parseSurahAyahQuery(raw: string): { chapterId: number; verseNumber: number } | null {
  const m = raw.trim().match(/^(\d{1,3})\s*[:./\s]\s*(\d{1,3})$/);
  if (!m) return null;
  const chapterId = Number(m[1]);
  const verseNumber = Number(m[2]);
  if (chapterId >= 1 && chapterId <= 114 && verseNumber >= 1 && verseNumber <= 286) {
    return { chapterId, verseNumber };
  }
  return null;
}
