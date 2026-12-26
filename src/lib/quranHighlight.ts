/**
 * Traditional Mushaf crimson sacred-word matcher.
 * Covers:
 *  1. Lafzatullah (الله and all Quranic prefixed forms: لله، بالله، والله، فالله، تالله، اللهم...)
 *  2. Lafz-ı Rab (رب and singular possessive/prefixed forms: ربنا، ربي، ربكم، ربهم، برب، لرب، فوربك...)
 *  3. Ar-Rahman (الرحمن and prefixed forms)
 *  4. Al-Quran (القرءان / قرآن and prefixed forms)
 *
 * Strictly excludes non-matching words like إِلَـٰهَ (ilah), آلِهَة (idols), أرباب (false lords),
 * الربوا (riba/usury), ربوة (hill), ربما (perhaps), or ربيون.
 */
const LAFZATULLAH_SKELETONS = new Set([
  'الله',
  'لله',
  'بالله',
  'والله',
  'فالله',
  'تالله',
  'فلله',
  'ولله',
  'ابالله',
  'وبالله',
  'فبالله',
  'افبالله',
  'ءالله',
  'ءاالله',
  'االله',
  'اللهم',
  'واللهم'
]);

const RAB_PREFIXES = ['', 'و', 'ف', 'ب', 'ل', 'وب', 'ول', 'فب', 'فل', 'فو', 'ال'];
const RAB_SUFFIXES = ['', 'ي', 'ى', 'نا', 'ك', 'كم', 'كما', 'ه', 'ها', 'هم', 'هما', 'هن'];

const MUSHAF_SACRED_SKELETONS = new Set<string>([
  ...LAFZATULLAH_SKELETONS,
  // يَا رَبِّ (Al-Furqan 25:30)
  'يرب',
  // Ar-Rahman
  'الرحمن',
  'للرحمن',
  'بالرحمن',
  'والرحمن',
  'فالرحمن',
  'رحمن',
  // Al-Quran (Uthmani ء and standard ا variants)
  'القرءان',
  'والقرءان',
  'بالقرءان',
  'فالقرءان',
  'للقرءان',
  'قرءان',
  'قرءانا',
  'وقرءان',
  'وقرءانا',
  'قرءانه',
  'القران',
  'والقران',
  'بالقران',
  'فالقران',
  'للقران',
  'قران',
  'قرانا',
  'وقران',
  'وقرانا'
]);

for (const prefix of RAB_PREFIXES) {
  for (const suffix of RAB_SUFFIXES) {
    if (prefix === 'ال' && suffix !== '') continue;
    MUSHAF_SACRED_SKELETONS.add(`${prefix}رب${suffix}`);
  }
}

const ARABIC_DIACRITICS_RE =
  /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u06DF-\u06E8\u06EA-\u06ED\u200C-\u200F]/g;

const ALIF_VARIANTS_RE = /[\u0671\u0622\u0623\u0625]/g;

export function isLafzatullah(wordText: string): boolean {
  if (!wordText) return false;
  const normalized = wordText
    .replace(ARABIC_DIACRITICS_RE, '')
    .replace(ALIF_VARIANTS_RE, '\u0627')
    .trim();
  return MUSHAF_SACRED_SKELETONS.has(normalized);
}
