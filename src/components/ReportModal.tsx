import { useEffect, useState } from 'react';
import { Check, Copy, Download, ExternalLink, Flag, Send, X } from 'lucide-react';
import { formatTime, type UiStrings } from '../lib/catalog';
import {
  formatReportText,
  loadLocalReports,
  REPORT_CONFIG,
  saveLocalReport,
  type AyahReportRecord,
  type ReportCategory
} from '../lib/reportConfig';

interface ReportModalProps {
  open: boolean;
  onClose: () => void;
  ui: UiStrings;
  chapterId: number;
  surahName: string;
  verseNumber: number;
  reciterId: string;
  reciterName: string;
  translationId: string;
  translationLabel: string;
  arabicFont: string;
  elapsedMs: number;
}

export function ReportModal({
  open,
  onClose,
  ui,
  chapterId,
  surahName,
  verseNumber,
  reciterId,
  reciterName,
  translationId,
  translationLabel,
  arabicFont,
  elapsedMs
}: ReportModalProps) {
  const [category, setCategory] = useState<ReportCategory>('sync');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [savedCount, setSavedCount] = useState<number>(() => loadLocalReports().length);

  const categories: Array<{ id: ReportCategory; label: string }> = [
    { id: 'sync', label: ui.reportCatSync },
    { id: 'audio', label: ui.reportCatAudio },
    { id: 'translation', label: ui.reportCatTranslation },
    { id: 'script', label: ui.reportCatScript },
    { id: 'other', label: ui.reportCatOther }
  ];

  useEffect(() => {
    if (open) {
      setCategory('sync');
      setNote('');
      setStatusMsg('');
      setSubmitting(false);
      setSavedCount(loadLocalReports().length);
    }
  }, [open, chapterId, verseNumber]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const verseKey = `${chapterId}:${verseNumber}`;
  const elapsedLabel = formatTime(elapsedMs);

  const buildRecord = (): AyahReportRecord => {
    const cat = categories.find((c) => c.id === category) || categories[0];
    return {
      id: `rep-${Date.now()}`,
      createdAt: new Date().toISOString(),
      category,
      categoryLabel: cat.label,
      chapterId,
      surahName,
      verseNumber,
      verseKey,
      reciterId,
      reciterName,
      translationId,
      translationLabel,
      arabicFont,
      elapsedLabel,
      note: note.trim()
    };
  };

  const handleSubmit = async () => {
    if (submitting) return;
    setSubmitting(true);
    const record = buildRecord();
    const updated = saveLocalReport(record);
    setSavedCount(updated.length);

    const formatted = formatReportText(record);

    // 1. Primary: Cloudflare Worker + D1 (/api/report)
    if (REPORT_CONFIG.apiEndpoint) {
      try {
        const res = await fetch(REPORT_CONFIG.apiEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(record)
        });
        if (res.ok) {
          setStatusMsg(ui.reportSentMsg);
          setNote('');
          setSubmitting(false);
          return;
        }
      } catch {
        // Fall through to secondary delivery / local save
      }
    }

    if (REPORT_CONFIG.formspreeEndpoint) {
      try {
        const res = await fetch(REPORT_CONFIG.formspreeEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(record)
        });
        if (res.ok) {
          setStatusMsg(ui.reportSentMsg);
          setNote('');
          setSubmitting(false);
          return;
        }
      } catch {
        // Fall through to local/clipboard confirmation
      }
    }

    if (REPORT_CONFIG.githubRepo) {
      const title = encodeURIComponent(
        `[${record.categoryLabel}] ${record.surahName} ${record.verseKey} (${record.reciterName})`
      );
      const body = encodeURIComponent(formatted);
      window.open(
        `https://github.com/${REPORT_CONFIG.githubRepo}/issues/new?title=${title}&body=${body}`,
        '_blank',
        'noopener,noreferrer'
      );
      setStatusMsg(ui.reportSentMsg);
      setNote('');
      setSubmitting(false);
      return;
    }

    if (REPORT_CONFIG.email) {
      const subject = encodeURIComponent(
        `SurahCast Report: ${record.surahName} ${record.verseKey} (${record.categoryLabel})`
      );
      const body = encodeURIComponent(formatted);
      window.location.href = `mailto:${REPORT_CONFIG.email}?subject=${subject}&body=${body}`;
      setStatusMsg(ui.reportSentMsg);
      setNote('');
      setSubmitting(false);
      return;
    }

    try {
      await navigator.clipboard?.writeText(formatted);
      setStatusMsg(ui.reportSavedClipboardMsg);
    } catch {
      setStatusMsg(ui.reportSavedOnlyMsg);
    }
    setNote('');
    setSubmitting(false);
  };

  const handleCopy = async () => {
    const formatted = formatReportText(buildRecord());
    try {
      await navigator.clipboard?.writeText(formatted);
      setStatusMsg(ui.reportCopiedMsg);
    } catch {
      setStatusMsg(ui.reportSavedOnlyMsg);
    }
  };

  const handleExportAll = () => {
    const all = loadLocalReports();
    if (all.length === 0) return;
    const blob = new Blob([JSON.stringify(all, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `surahcast-reports-${all.length}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={ui.reportTitle}
      onClick={onClose}
    >
      <div className="modal-panel report-modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title report-modal-title">
            <Flag size={16} />
            <span>{ui.reportTitle}</span>
          </h2>
          <button
            type="button"
            className="ctrl-btn"
            onClick={onClose}
            aria-label={ui.close}
            style={{ width: 34, height: 34, padding: 0 }}
          >
            <X size={18} />
          </button>
        </div>

        <div className="report-modal-body">
          <div className="report-context-box">
            <div className="report-context-main">
              <strong>
                {surahName} · {ui.ayahNumberLabel(verseNumber)}
              </strong>
              <span className="report-context-key">{verseKey}</span>
            </div>
            <div className="report-context-sub">
              <span>{reciterName}</span>
              <span>·</span>
              <span>{translationLabel}</span>
              <span>·</span>
              <span>{elapsedLabel}</span>
            </div>
          </div>

          <div className="report-field">
            <span className="report-label">{ui.reportCategoryLabel}</span>
            <div className="report-categories">
              {categories.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`filter-pill ${category === c.id ? 'active' : ''}`}
                  onClick={() => setCategory(c.id)}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <div className="report-field">
            <label htmlFor="report-note-input" className="report-label">
              {ui.reportNoteLabel}
            </label>
            <textarea
              id="report-note-input"
              className="report-textarea"
              rows={3}
              maxLength={500}
              placeholder={ui.reportNotePlaceholder}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <div className="report-actions">
            <button
              type="button"
              className="share-primary-btn"
              onClick={handleSubmit}
              disabled={submitting}
            >
              {REPORT_CONFIG.githubRepo ? <ExternalLink size={15} /> : <Send size={15} />}
              <span>{submitting ? ui.reportSubmitting : ui.reportSubmit}</span>
            </button>

            <button type="button" className="share-secondary-btn" onClick={handleCopy}>
              <Copy size={15} />
              <span>{ui.reportCopy}</span>
            </button>

            {savedCount > 0 && (
              <button type="button" className="share-secondary-btn" onClick={handleExportAll}>
                <Download size={15} />
                <span>{ui.reportSavedBtn(savedCount)}</span>
              </button>
            )}
          </div>

          {statusMsg && (
            <div className="share-status-toast" role="status">
              <Check size={14} />
              <span>{statusMsg}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
