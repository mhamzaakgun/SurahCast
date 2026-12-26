import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { VerseItem } from '../types';
import type { UiStrings } from '../lib/catalog';

interface AyahStripProps {
  verses: VerseItem[];
  activeIndex: number;
  translations: Record<number, string>;
  ui: UiStrings;
  onJump: (index: number) => void;
}

const DRAG_THRESHOLD_PX = 5;

export function AyahStrip({ verses, activeIndex, translations, ui, onJump }: AyahStripProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const activeBtnRef = useRef<HTMLButtonElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const dragRef = useRef({
    pointerDown: false,
    pointerId: -1,
    hasDragged: false,
    startX: 0,
    startScrollLeft: 0,
    lastX: 0,
    lastTime: 0,
    velocityPxPerMs: 0,
    suppressClickUntil: 0,
    momentumRaf: 0
  });

  const stopMomentum = () => {
    const d = dragRef.current;
    if (d.momentumRaf) {
      cancelAnimationFrame(d.momentumRaf);
      d.momentumRaf = 0;
    }
  };

  useEffect(() => {
    return () => stopMomentum();
  }, []);

  const firstVerseKey = verses[0]?.verseKey || '';

  useEffect(() => {
    // Never yank the strip while the user is actively dragging or gliding it
    if (dragRef.current.pointerDown || dragRef.current.momentumRaf) return;
    const raf = requestAnimationFrame(() => {
      const btn = activeBtnRef.current;
      if (!btn) return;
      btn.scrollIntoView({
        behavior: 'smooth',
        inline: 'center',
        block: 'nearest'
      });
    });
    return () => cancelAnimationFrame(raf);
  }, [activeIndex, verses.length, firstVerseKey]);

  const scrollByAmount = (delta: number) => {
    stopMomentum();
    scrollerRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Only capture primary mouse/pen button; let native touch scrolling handle finger momentum
    if (e.pointerType === 'touch' || e.button !== 0) return;
    const el = scrollerRef.current;
    if (!el) return;

    stopMomentum();
    const d = dragRef.current;
    d.pointerDown = true;
    d.pointerId = e.pointerId;
    d.hasDragged = false;
    d.startX = e.clientX;
    d.startScrollLeft = el.scrollLeft;
    d.lastX = e.clientX;
    d.lastTime = performance.now();
    d.velocityPxPerMs = 0;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    const el = scrollerRef.current;
    if (!d.pointerDown || !el || e.pointerId !== d.pointerId) return;

    const dxFromStart = e.clientX - d.startX;
    if (!d.hasDragged && Math.abs(dxFromStart) > DRAG_THRESHOLD_PX) {
      d.hasDragged = true;
      setIsDragging(true);
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if capture is not allowed
      }
    }

    if (!d.hasDragged) return;

    e.preventDefault();
    const now = performance.now();
    const dt = Math.max(1, now - d.lastTime);
    const stepDx = e.clientX - d.lastX;
    // Exponentially smoothed velocity for silky release glide
    const instVel = -stepDx / dt;
    d.velocityPxPerMs = d.velocityPxPerMs * 0.65 + instVel * 0.35;
    d.lastX = e.clientX;
    d.lastTime = now;

    el.scrollLeft = d.startScrollLeft - dxFromStart;
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    const el = scrollerRef.current;
    if (!d.pointerDown || e.pointerId !== d.pointerId) return;

    d.pointerDown = false;
    if (el) {
      try {
        if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    }

    if (!d.hasDragged) {
      setIsDragging(false);
      return;
    }

    // Suppress the synthetic click event fired right after pointerup
    d.suppressClickUntil = performance.now() + 180;

    // Kinetic momentum glide (frame-rate independent for 60/120/144Hz displays)
    const staleMs = performance.now() - d.lastTime;
    let vel = staleMs < 80 ? d.velocityPxPerMs : 0;

    if (el && Math.abs(vel) > 0.08) {
      let prevTime = performance.now();
      const step = (now: number) => {
        const dt = Math.min(32, Math.max(1, now - prevTime));
        prevTime = now;

        const prevScroll = el.scrollLeft;
        el.scrollLeft += vel * dt;
        // Exponential friction (~0.935 per 16.67ms frame)
        vel *= Math.pow(0.935, dt / 16.67);

        const hitEdge = Math.abs(el.scrollLeft - prevScroll) < 0.25;
        if (Math.abs(vel) > 0.04 && !hitEdge) {
          d.momentumRaf = requestAnimationFrame(step);
        } else {
          d.momentumRaf = 0;
          setIsDragging(false);
        }
      };
      d.momentumRaf = requestAnimationFrame(step);
    } else {
      setIsDragging(false);
    }
  };

  if (verses.length === 0) return null;

  return (
    <div className="ayah-strip-wrap" aria-label={ui.ayahStripAria}>
      <button
        type="button"
        className="ayah-strip-arrow"
        aria-label={ui.scrollLeft}
        onClick={() => scrollByAmount(-260)}
      >
        <ChevronLeft size={16} />
      </button>

      <div
        ref={scrollerRef}
        className={`ayah-strip-scroller ${isDragging ? 'is-dragging' : ''}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onDragStart={(e) => e.preventDefault()}
        onWheel={(e) => {
          if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && scrollerRef.current) {
            e.preventDefault();
            stopMomentum();
            scrollerRef.current.scrollLeft += e.deltaY * 1.15;
          }
        }}
      >
        {verses.map((v, idx) => {
          const isActive = idx === activeIndex;
          const ayahLabel = ui.ayahNumberLabel(v.verseNumber);
          const preview = translations[v.verseNumber]
            ? `${ayahLabel} — ${translations[v.verseNumber].slice(0, 90)}`
            : ayahLabel;

          return (
            <button
              key={v.verseKey}
              type="button"
              ref={isActive ? activeBtnRef : undefined}
              className={`ayah-chip ${isActive ? 'is-active' : ''}`}
              aria-current={isActive ? 'true' : undefined}
              title={preview}
              onClick={(e) => {
                if (performance.now() < dragRef.current.suppressClickUntil) {
                  e.preventDefault();
                  return;
                }
                onJump(idx);
              }}
            >
              {v.verseNumber}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        className="ayah-strip-arrow"
        aria-label={ui.scrollRight}
        onClick={() => scrollByAmount(260)}
      >
        <ChevronRight size={16} />
      </button>
    </div>
  );
}
