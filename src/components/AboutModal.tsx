import { useEffect } from 'react';
import { BookOpen, Flag, Headphones, Languages, ShieldCheck, Type, X } from 'lucide-react';
import type { UiStrings } from '../lib/catalog';

interface AboutModalProps {
  open: boolean;
  ui: UiStrings;
  onClose: () => void;
  onOpenReport: () => void;
}

export function AboutModal({ open, ui, onClose, onOpenReport }: AboutModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-panel about-modal-panel"
        role="dialog"
        aria-modal="true"
        aria-label={ui.aboutTitle}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <h2 className="modal-title">SurahCast · {ui.aboutTitle}</h2>
            <p className="about-subtitle">{ui.aboutSubtitle}</p>
          </div>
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

        <div className="about-body">
          <section className="about-section">
            <h3 className="about-section-heading">{ui.aboutSourcesTitle}</h3>
            <div className="about-source-list">
              <div className="about-source-row">
                <span className="about-source-icon"><BookOpen size={15} /></span>
                <div>
                  <div className="about-source-title">{ui.aboutSourceTextTitle}</div>
                  <div className="about-source-desc">{ui.aboutSourceTextDesc}</div>
                </div>
              </div>
              <div className="about-source-row">
                <span className="about-source-icon"><Headphones size={15} /></span>
                <div>
                  <div className="about-source-title">{ui.aboutSourceAudioTitle}</div>
                  <div className="about-source-desc">{ui.aboutSourceAudioDesc}</div>
                </div>
              </div>
              <div className="about-source-row">
                <span className="about-source-icon"><Languages size={15} /></span>
                <div>
                  <div className="about-source-title">{ui.aboutSourceMealTitle}</div>
                  <div className="about-source-desc">{ui.aboutSourceMealDesc}</div>
                </div>
              </div>
              <div className="about-source-row">
                <span className="about-source-icon"><Type size={15} /></span>
                <div>
                  <div className="about-source-title">{ui.aboutSourceFontsTitle}</div>
                  <div className="about-source-desc">{ui.aboutSourceFontsDesc}</div>
                </div>
              </div>
            </div>
          </section>

          <section className="about-section about-privacy-card">
            <div className="about-source-row">
              <span className="about-source-icon"><ShieldCheck size={16} /></span>
              <div>
                <div className="about-source-title">{ui.aboutPrivacyTitle}</div>
                <div className="about-source-desc">{ui.aboutPrivacyDesc}</div>
              </div>
            </div>
          </section>

          <section className="about-section">
            <h3 className="about-section-heading">{ui.aboutShortcutsTitle}</h3>
            <div className="about-shortcuts-grid">
              <span><kbd>Space</kbd> {ui.playLabel} / {ui.pauseLabel}</span>
              <span><kbd>←</kbd> <kbd>→</kbd> {ui.prevAyahLabel} / {ui.nextAyahLabel}</span>
              <span><kbd>A</kbd> {ui.ambientModeTitle}</span>
              <span><kbd>F</kbd> {ui.fullscreen}</span>
            </div>
          </section>

          <div className="about-footer-row">
            <span className="about-domain-tag">quran.mha.social</span>
            <button
              type="button"
              className="about-report-btn"
              onClick={() => {
                onClose();
                onOpenReport();
              }}
            >
              <Flag size={14} />
              <span>{ui.aboutReportBtn}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
