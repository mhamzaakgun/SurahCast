import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Compass, X } from 'lucide-react';
import type { UiStrings } from '../lib/catalog';

interface OnboardingTourProps {
  open: boolean;
  ui: UiStrings;
  onFinish: () => void;
}

const TOUR_TARGETS = [
  '[data-tour="reciter"]',
  '[data-tour="surah"]',
  '[data-tour="language"]',
  '[data-tour="settings"]',
  '[data-tour="dock"]'
] as const;

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
  radius: number;
}

export function OnboardingTour({ open, ui, onFinish }: OnboardingTourProps) {
  // -1 = optional welcome card ("Would you like a quick tour?"), 0..4 = spotlight steps
  const [step, setStep] = useState<number>(-1);
  const [rect, setRect] = useState<TargetRect | null>(null);

  useEffect(() => {
    if (open) {
      setStep(-1);
    }
  }, [open]);

  const measureCurrentTarget = useCallback(() => {
    if (!open || step < 0 || step >= TOUR_TARGETS.length) {
      setRect(null);
      return;
    }
    const el = document.querySelector<HTMLElement>(TOUR_TARGETS[step]);
    if (!el) {
      setRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    const pad = step === 4 ? 8 : 6;
    const computedRadius = Number.parseFloat(window.getComputedStyle(el).borderRadius) || 14;
    setRect({
      top: Math.max(4, r.top - pad),
      left: Math.max(4, r.left - pad),
      width: Math.min(window.innerWidth - 8, r.width + pad * 2),
      height: Math.min(window.innerHeight - 8, r.height + pad * 2),
      radius: Math.min(24, computedRadius + 4)
    });
  }, [open, step]);

  useEffect(() => {
    measureCurrentTarget();
    if (!open || step < 0) return;
    window.addEventListener('resize', measureCurrentTarget);
    return () => window.removeEventListener('resize', measureCurrentTarget);
  }, [open, step, measureCurrentTarget]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onFinish();
      } else if (e.key === 'ArrowRight' || e.key === 'Enter') {
        if (step >= 0) {
          e.preventDefault();
          if (step >= TOUR_TARGETS.length - 1) onFinish();
          else setStep((s) => s + 1);
        }
      } else if (e.key === 'ArrowLeft' && step > 0) {
        e.preventDefault();
        setStep((s) => s - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, step, onFinish]);

  if (!open) return null;

  // Step -1: Optional Welcome Prompt
  if (step === -1) {
    return (
      <div
        className="tour-welcome-backdrop"
        role="dialog"
        aria-modal="true"
        aria-label={ui.tourWelcomeTitle}
        onClick={onFinish}
      >
        <div className="tour-welcome-card" onClick={(e) => e.stopPropagation()}>
          <div className="tour-welcome-top">
            <div className="tour-welcome-icon">
              <Compass size={20} />
            </div>
            <button
              type="button"
              className="ctrl-btn"
              onClick={onFinish}
              aria-label={ui.close}
              style={{ width: 32, height: 32, padding: 0 }}
            >
              <X size={16} />
            </button>
          </div>
          <h2 className="tour-welcome-title">{ui.tourWelcomeTitle}</h2>
          <p className="tour-welcome-body">{ui.tourWelcomeBody}</p>
          <div className="tour-welcome-actions">
            <button
              type="button"
              className="share-primary-btn"
              onClick={() => setStep(0)}
            >
              <span>{ui.tourStartBtn}</span>
              <ArrowRight size={15} />
            </button>
            <button
              type="button"
              className="share-secondary-btn"
              onClick={onFinish}
            >
              {ui.tourSkipBtn}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Spotlight Walkthrough Steps 0..4
  const current = ui.tourSteps[step] || ui.tourSteps[0];
  const isLast = step === TOUR_TARGETS.length - 1;
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const cardWidth = Math.min(360, vw - 28);

  let cardTop = Math.round(vh / 2 - 90);
  let cardLeft = Math.round((vw - cardWidth) / 2);

  if (rect) {
    const placeAbove = rect.top > vh * 0.52;
    const idealLeft = rect.left + rect.width / 2 - cardWidth / 2;
    cardLeft = Math.round(Math.max(14, Math.min(vw - cardWidth - 14, idealLeft)));
    if (placeAbove) {
      cardTop = Math.max(16, Math.round(rect.top - 188));
    } else {
      cardTop = Math.min(vh - 196, Math.round(rect.top + rect.height + 16));
    }
  }

  return (
    <div
      className="tour-spotlight-layer"
      role="dialog"
      aria-modal="true"
      aria-label={current.title}
      onClick={onFinish}
    >
      {rect && (
        <div
          className="tour-spotlight-box"
          style={{
            top: rect.top,
            left: rect.left,
            width: rect.width,
            height: rect.height,
            borderRadius: rect.radius
          }}
        />
      )}

      <div
        className="tour-tooltip-card"
        style={{ top: cardTop, left: cardLeft, width: cardWidth }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="tour-tooltip-header">
          <span className="tour-step-pill">
            {step + 1} / {TOUR_TARGETS.length}
          </span>
          <button
            type="button"
            className="ctrl-btn"
            onClick={onFinish}
            aria-label={ui.close}
            style={{ width: 28, height: 28, padding: 0 }}
          >
            <X size={15} />
          </button>
        </div>

        <h3 className="tour-tooltip-title">{current.title}</h3>
        <p className="tour-tooltip-body">{current.body}</p>

        <div className="tour-tooltip-footer">
          <div className="tour-dots" aria-hidden="true">
            {TOUR_TARGETS.map((_, i) => (
              <span
                key={i}
                className={`tour-dot ${i === step ? 'is-active' : i < step ? 'is-done' : ''}`}
              />
            ))}
          </div>

          <div className="tour-nav-btns">
            {step > 0 && (
              <button
                type="button"
                className="tour-btn-ghost"
                onClick={() => setStep((s) => s - 1)}
              >
                <ArrowLeft size={14} />
                <span>{ui.tourBackBtn}</span>
              </button>
            )}
            <button
              type="button"
              className="tour-btn-primary"
              onClick={() => (isLast ? onFinish() : setStep((s) => s + 1))}
            >
              <span>{isLast ? ui.tourDoneBtn : ui.tourNextBtn}</span>
              {!isLast && <ArrowRight size={14} />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
