import { useEffect, useState } from 'react';
import { Cast, Maximize2, MonitorPlay, Speaker, X } from 'lucide-react';
import type { UiStrings } from '../lib/catalog';

interface CastPopoverProps {
  open: boolean;
  ui: UiStrings;
  ambientMode: boolean;
  castStatusMsg: string | null;
  onEnterAmbient: (withFullscreen: boolean) => void;
  onTriggerCast: () => void;
  onClose: () => void;
}

export function CastPopover({
  open,
  ui,
  ambientMode,
  castStatusMsg,
  onEnterAmbient,
  onTriggerCast,
  onClose
}: CastPopoverProps) {
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    if (!open) {
      setShowGuide(false);
      return;
    }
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
    <div className="settings-backdrop" onClick={onClose}>
      <div
        className="cast-popover"
        role="dialog"
        aria-modal="true"
        aria-label={ui.castButtonTitle}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="settings-header">
          <span className="settings-title">{ui.castButtonTitle}</span>
          <button
            type="button"
            className="ctrl-btn"
            onClick={onClose}
            aria-label={ui.close}
            style={{ width: 30, height: 30, padding: 0 }}
          >
            <X size={16} />
          </button>
        </div>

        <button
          type="button"
          className={`cast-option-card ${ambientMode ? 'active' : ''}`}
          onClick={() => {
            onClose();
            onEnterAmbient(false);
          }}
        >
          <span className="cast-option-icon">
            <MonitorPlay size={18} />
          </span>
          <span className="cast-option-text">
            <strong>{ui.ambientModeTitle}</strong>
            <span>{ui.ambientModeDesc}</span>
          </span>
          <kbd className="cast-kbd">A</kbd>
        </button>

        <button
          type="button"
          className="cast-option-card"
          onClick={() => {
            onClose();
            onEnterAmbient(true);
          }}
        >
          <span className="cast-option-icon">
            <Maximize2 size={17} />
          </span>
          <span className="cast-option-text">
            <strong>{ui.ambientFullscreenBtn}</strong>
            <span>{ui.ambientHint}</span>
          </span>
          <kbd className="cast-kbd">F</kbd>
        </button>

        <button
          type="button"
          className={`cast-option-card ${showGuide ? 'active' : ''}`}
          onClick={() => setShowGuide((g) => !g)}
        >
          <span className="cast-option-icon">
            <Cast size={18} />
          </span>
          <span className="cast-option-text">
            <strong>{ui.castDeviceTitle}</strong>
            <span>{ui.castDeviceDesc}</span>
          </span>
        </button>

        {showGuide && (
          <div className="cast-guide-box">
            <div className="cast-guide-title">{ui.castVisualGuideTitle}</div>
            <div className="cast-guide-steps">{ui.castVisualGuideSteps}</div>
            <button type="button" className="cast-audio-only-btn" onClick={onTriggerCast}>
              <Speaker size={14} />
              <span>{ui.castAudioOnlyBtn}</span>
            </button>
          </div>
        )}

        {castStatusMsg && <div className="cast-status-note">{castStatusMsg}</div>}
      </div>
    </div>
  );
}
