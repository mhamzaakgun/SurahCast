import { useEffect, useState } from 'react';
import { Maximize2, Minimize2, Pause, Play, SkipBack, SkipForward, X } from 'lucide-react';
import type { UiStrings } from '../lib/catalog';

interface AmbientOverlayProps {
  active: boolean;
  ui: UiStrings;
  langCode: string;
  surahLabel: string;
  ayahLabel: string;
  reciterName: string;
  isPlaying: boolean;
  isFullscreen: boolean;
  wakeLockActive: boolean;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onToggleFullscreen: () => void;
  onExit: () => void;
}

function formatAmbientClock(now: Date, langCode: string): {
  time: string;
  dateLine: string;
} {
  const locale =
    langCode === 'tr' || langCode === 'az'
      ? 'tr-TR'
      : langCode === 'ar'
        ? 'ar-SA'
        : langCode === 'de'
          ? 'de-DE'
          : langCode === 'fr'
            ? 'fr-FR'
            : 'en-US';

  let time = '';
  try {
    time = new Intl.DateTimeFormat(locale, {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).format(now);
  } catch {
    time = now.toTimeString().slice(0, 5);
  }

  let gregorian = '';
  try {
    gregorian = new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'short',
      weekday: 'short'
    }).format(now);
  } catch {
    gregorian = now.toDateString();
  }

  let hijri = '';
  try {
    hijri = new Intl.DateTimeFormat(`${locale}-u-ca-islamic-umalqura`, {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    }).format(now);
  } catch {
    hijri = '';
  }

  const dateLine = hijri ? `${hijri} · ${gregorian}` : gregorian;
  return { time, dateLine };
}

export function AmbientOverlay({
  active,
  ui,
  langCode,
  surahLabel,
  ayahLabel,
  reciterName,
  isPlaying,
  isFullscreen,
  wakeLockActive,
  onTogglePlay,
  onPrev,
  onNext,
  onToggleFullscreen,
  onExit
}: AmbientOverlayProps) {
  const [now, setNow] = useState(() => new Date());
  const [controlsVisible, setControlsVisible] = useState(true);

  useEffect(() => {
    if (!active) return;
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), 5000);
    return () => window.clearInterval(id);
  }, [active]);

  useEffect(() => {
    if (!active) return;
    let hideTimer: number | null = null;
    const poke = () => {
      setControlsVisible(true);
      if (hideTimer) window.clearTimeout(hideTimer);
      hideTimer = window.setTimeout(() => setControlsVisible(false), 3200);
    };
    poke();
    window.addEventListener('mousemove', poke, { passive: true });
    window.addEventListener('pointerdown', poke, { passive: true });
    window.addEventListener('keydown', poke);
    return () => {
      if (hideTimer) window.clearTimeout(hideTimer);
      window.removeEventListener('mousemove', poke);
      window.removeEventListener('pointerdown', poke);
      window.removeEventListener('keydown', poke);
    };
  }, [active]);

  if (!active) return null;

  const { time, dateLine } = formatAmbientClock(now, langCode);

  return (
    <>
      <div className="ambient-topbar" aria-live="off">
        <div className="ambient-meta">
          <div className="ambient-surah-line">
            <span>{surahLabel}</span>
            <span className="ambient-sep">·</span>
            <span>{ayahLabel}</span>
          </div>
          <div className="ambient-reciter-line">
            <span>{reciterName}</span>
            {wakeLockActive && (
              <>
                <span className="ambient-sep">·</span>
                <span>{ui.wakeLockActive}</span>
              </>
            )}
          </div>
        </div>

        <div className="ambient-clock-block">
          <div className="ambient-clock">{time}</div>
          <div className="ambient-date">{dateLine}</div>
        </div>
      </div>

      <div className={`ambient-controls ${controlsVisible ? 'is-visible' : ''}`}>
        <button
          type="button"
          className="ambient-btn"
          onClick={onPrev}
          aria-label={ui.prevAyahLabel}
          title={ui.prevAyahLabel}
        >
          <SkipBack size={16} />
        </button>
        <button
          type="button"
          className="ambient-btn ambient-btn-play"
          onClick={onTogglePlay}
          aria-label={isPlaying ? ui.pauseLabel : ui.playLabel}
          title={isPlaying ? ui.pauseLabel : ui.playLabel}
        >
          {isPlaying ? <Pause size={16} /> : <Play size={16} />}
        </button>
        <button
          type="button"
          className="ambient-btn"
          onClick={onNext}
          aria-label={ui.nextAyahLabel}
          title={ui.nextAyahLabel}
        >
          <SkipForward size={16} />
        </button>
        <span className="ambient-ctrl-divider" />
        <button
          type="button"
          className="ambient-btn"
          onClick={onToggleFullscreen}
          aria-label={ui.fullscreen}
          title={ui.fullscreen}
        >
          {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
        </button>
        <button
          type="button"
          className="ambient-btn ambient-exit-btn"
          onClick={onExit}
          aria-label={ui.ambientExit}
        >
          <X size={15} />
          <span>{ui.ambientExit}</span>
        </button>
      </div>
    </>
  );
}
