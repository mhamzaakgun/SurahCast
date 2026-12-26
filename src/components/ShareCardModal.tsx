import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, Image as ImageIcon, Link2, Share2, X } from 'lucide-react';
import type { AccentColor, ArabicFontKey, MealFontKey, ThemeMode, WordItem } from '../types';
import type { UiStrings } from '../lib/catalog';
import { canvasToPngBlob, renderShareCard } from '../lib/shareCard';
import { buildShareableAyahUrl, copyAyahText } from '../lib/userStore';

interface ShareCardModalProps {
  open: boolean;
  onClose: () => void;
  ui: UiStrings;
  defaultTheme: ThemeMode;
  accent: AccentColor;
  arabicFont: ArabicFontKey;
  mealFont: MealFontKey;
  mealFontScale?: number;
  reciterId: string;
  reciterName: string;
  surahName: string;
  chapterId: number;
  verseNumber: number;
  words: WordItem[];
  activeWordPos: number | null;
  highlightLafzatullah?: boolean;
  showMedallion: boolean;
  mealText: string;
  mealSource: string;
  isRtlMeal: boolean;
  progressRatio: number;
  elapsedMs: number;
  durationMs: number;
  isPlaying: boolean;
}

export function ShareCardModal({
  open,
  onClose,
  ui,
  defaultTheme,
  accent,
  arabicFont,
  mealFont,
  mealFontScale = 1,
  reciterId,
  reciterName,
  surahName,
  chapterId,
  verseNumber,
  words,
  activeWordPos,
  highlightLafzatullah = true,
  showMedallion,
  mealText,
  mealSource,
  isRtlMeal,
  progressRatio,
  elapsedMs,
  durationMs,
  isPlaying
}: ShareCardModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [showPlayerBar, setShowPlayerBar] = useState<boolean>(true);
  const [showMeal, setShowMeal] = useState<boolean>(true);
  const [statusMsg, setStatusMsg] = useState<string>('');

  useEffect(() => {
    if (open) {
      setStatusMsg('');
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    void renderShareCard(canvasRef.current, {
      theme: defaultTheme,
      accent,
      arabicFont,
      mealFont,
      mealFontScale,
      reciterName,
      surahName,
      verseNumber,
      ayahLabel: ui.ayahNumberLabel(verseNumber),
      words,
      activeWordPos,
      highlightLafzatullah,
      showMedallion,
      mealText,
      mealSource,
      showMeal,
      isRtlMeal,
      showPlayerBar,
      progressRatio,
      elapsedMs,
      durationMs,
      isPlaying
    });
  }, [
    open,
    defaultTheme,
    accent,
    arabicFont,
    mealFont,
    mealFontScale,
    reciterName,
    surahName,
    verseNumber,
    ui,
    words,
    activeWordPos,
    highlightLafzatullah,
    showMedallion,
    mealText,
    mealSource,
    showMeal,
    isRtlMeal,
    showPlayerBar,
    progressRatio,
    elapsedMs,
    durationMs,
    isPlaying
  ]);

  if (!open) return null;

  const flashStatus = (msg: string) => {
    setStatusMsg(msg);
    window.setTimeout(() => setStatusMsg(''), 2200);
  };

  const handleDownloadPng = async () => {
    if (!canvasRef.current) return;
    const blob = await canvasToPngBlob(canvasRef.current);
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `surahcast-${chapterId}-${verseNumber}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    flashStatus(ui.shareSavedPng);
  };

  const handleCopyImage = async () => {
    if (!canvasRef.current) return;
    const blob = await canvasToPngBlob(canvasRef.current);
    if (!blob) return;
    try {
      if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        flashStatus(ui.shareCopiedImg);
        return;
      }
    } catch {
      // Fall back to PNG download if clipboard image write is blocked
    }
    await handleDownloadPng();
  };

  const handleNativeShare = async () => {
    if (!canvasRef.current) return;
    const blob = await canvasToPngBlob(canvasRef.current);
    if (!blob) return;
    const file = new File([blob], `surahcast-${chapterId}-${verseNumber}.png`, {
      type: 'image/png'
    });
    try {
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `${surahName} · ${ui.ayahNumberLabel(verseNumber)}`,
          text: mealText
        });
        return;
      }
    } catch {
      return;
    }
    await handleDownloadPng();
  };

  const handleCopyText = async () => {
    const arabic = words.map((w) => w.text).join(' ');
    const ok = await copyAyahText({
      arabic,
      meal: mealText,
      mealSource,
      surahName,
      verseNumber
    });
    if (ok) flashStatus(ui.shareCopiedText);
  };

  const handleCopyLink = async () => {
    const url = buildShareableAyahUrl(reciterId, chapterId, verseNumber);
    try {
      await navigator.clipboard?.writeText(url);
      flashStatus(ui.shareCopiedLink);
    } catch {
      flashStatus(url);
    }
  };

  const supportsNativeFileShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={ui.shareCardTooltip}
      onClick={onClose}
    >
      <div className="modal-panel share-modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">
            {ui.shareCardTitle} ({surahName}, {ui.ayahNumberLabel(verseNumber)})
          </h2>
          <button
            className="ctrl-btn"
            onClick={onClose}
            aria-label={ui.close}
            style={{ width: 34, height: 34, padding: 0 }}
          >
            <X size={18} />
          </button>
        </div>

        <div className="share-modal-body">
          {/* Live 16:9 HD Preview matching current active theme & colors */}
          <div className="share-preview-wrap">
            <canvas ref={canvasRef} className="share-preview-canvas" />
          </div>

          {/* Action Buttons + Quiet Toggles */}
          <div className="share-options-row">
            <div className="share-actions-row">
              <button type="button" className="share-primary-btn" onClick={handleDownloadPng}>
                <Download size={16} />
                <span>{ui.shareDownloadPng}</span>
              </button>

              <button type="button" className="share-secondary-btn" onClick={handleCopyImage}>
                <ImageIcon size={16} />
                <span>{ui.shareCopyImage}</span>
              </button>

              {supportsNativeFileShare && (
                <button type="button" className="share-secondary-btn" onClick={handleNativeShare}>
                  <Share2 size={16} />
                  <span>{ui.shareNative}</span>
                </button>
              )}

              <button type="button" className="share-secondary-btn" onClick={handleCopyText}>
                <Copy size={15} />
                <span>{ui.shareCopyText}</span>
              </button>

              <button type="button" className="share-secondary-btn" onClick={handleCopyLink}>
                <Link2 size={15} />
                <span>{ui.shareCopyLink}</span>
              </button>
            </div>

            <div className="share-toggle-chips">
              <button
                type="button"
                className={`filter-pill ${showPlayerBar ? 'active' : ''}`}
                onClick={() => setShowPlayerBar((v) => !v)}
              >
                {ui.sharePlayerBar}
              </button>
              <button
                type="button"
                className={`filter-pill ${showMeal ? 'active' : ''}`}
                onClick={() => setShowMeal((v) => !v)}
              >
                {ui.shareMeal}
              </button>
            </div>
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
