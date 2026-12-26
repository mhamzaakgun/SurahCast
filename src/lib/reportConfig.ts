/**
 * Zero-backend report delivery configuration for SurahCast.
 *
 * When you publish the static site, set ANY ONE of the fields below to receive
 * user ayah reports directly with zero backend server:
 *   - formspreeEndpoint: Free Formspree/Web3Forms endpoint (e.g. "https://formspree.io/f/xxxxxxx")
 *   - githubRepo:        "username/repo" -> opens a pre-filled GitHub Issue
 *   - email:             "destek@ornek.com" -> opens a pre-filled mailto draft
 *
 * Even with all fields empty, reports are always saved locally and can be copied
 * or exported cleanly as JSON.
 */
export const REPORT_CONFIG = {
  apiEndpoint: '/api/report',
  formspreeEndpoint: '',
  githubRepo: '',
  email: ''
} as const;

export type ReportCategory =
  | 'sync'
  | 'audio'
  | 'translation'
  | 'script'
  | 'other';

export interface AyahReportRecord {
  id: string;
  createdAt: string;
  category: ReportCategory;
  categoryLabel: string;
  chapterId: number;
  surahName: string;
  verseNumber: number;
  verseKey: string;
  reciterId: string;
  reciterName: string;
  translationId: string;
  translationLabel: string;
  arabicFont: string;
  elapsedLabel: string;
  note: string;
}

const REPORTS_STORAGE_KEY = 'tilavet_reports_v1';
const MAX_LOCAL_REPORTS = 100;

export function loadLocalReports(): AyahReportRecord[] {
  try {
    const raw = localStorage.getItem(REPORTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AyahReportRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalReport(record: AyahReportRecord): AyahReportRecord[] {
  const existing = loadLocalReports();
  const next = [record, ...existing].slice(0, MAX_LOCAL_REPORTS);
  try {
    localStorage.setItem(REPORTS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota errors
  }
  return next;
}

export function formatReportText(r: AyahReportRecord): string {
  const lines = [
    `[SurahCast Hata Bildirimi] ${r.surahName} · ${r.verseNumber}. Ayet (${r.verseKey})`,
    `Kategori : ${r.categoryLabel}`,
    `Hafız    : ${r.reciterName} (${r.reciterId})`,
    `Meal     : ${r.translationLabel} (${r.translationId})`,
    `Yazı Tipi: ${r.arabicFont}`,
    `Zaman    : ${r.elapsedLabel}`,
    r.note.trim() ? `Not      : ${r.note.trim()}` : ''
  ].filter(Boolean);
  return lines.join('\n');
}
