import type { MutableRefObject } from 'react';
import type { Chapter, TranslationOption, VerseItem } from '../types';
import { toArabicDigits, type UiStrings } from '../lib/catalog';
import { getTranslationSliceForChunk, type AyahChunk } from '../lib/chunker';
import { isLafzatullah } from '../lib/quranHighlight';

interface AyahStageProps {
  chapter: Chapter | null;
  verse: VerseItem | null;
  chunks: AyahChunk[];
  activeChunkIndex: number;
  onSelectChunk: (chunkIndex: number) => void;
  translationText: string;
  translationOption: TranslationOption;
  transliterationText: string;
  wordMeanings?: Record<number, string>;
  isPlaying: boolean;
  isBismillahIntro: boolean;
  showTranslation: boolean;
  showTransliteration: boolean;
  showWordTooltip: boolean;
  highlightLafzatullah: boolean;
  ui: UiStrings;
  wordNodesRef: MutableRefObject<Map<number, HTMLSpanElement>>;
  onWordClick: (wordPosition: number) => void;
}

export function AyahStage({
  chapter,
  verse,
  chunks,
  activeChunkIndex,
  onSelectChunk,
  translationText,
  translationOption,
  transliterationText,
  wordMeanings,
  isPlaying,
  isBismillahIntro,
  showTranslation,
  showTransliteration,
  showWordTooltip,
  highlightLafzatullah,
  ui,
  wordNodesRef,
  onWordClick
}: AyahStageProps) {
  if (!verse || chunks.length === 0) {
    return (
      <main className="stage" aria-busy="true" aria-label={ui.loading}>
        <div className="stage-ayah-header" aria-live="polite">
          {ui.loading}
        </div>
        <div className="stage-skeleton" aria-hidden="true">
          <div className="skeleton-bar skeleton-arabic" />
          <div className="skeleton-bar skeleton-arabic short" />
          <div className="skeleton-bar skeleton-meal" />
        </div>
      </main>
    );
  }

  const safeChunkIdx = Math.min(activeChunkIndex, chunks.length - 1);
  const currentChunk = chunks[safeChunkIdx];
  const isMultiChunk = chunks.length > 1;
  const displayedWords = currentChunk.words;

  const wordCount = displayedWords.length;
  const verseLengthClass = wordCount > 12 ? 'long-verse' : '';

  const wordBasedTranslit = displayedWords
    .map((w) => w.translit)
    .filter(Boolean)
    .join(' ');

  const rawTranslit = wordBasedTranslit || (!isMultiChunk ? transliterationText : '');
  const displayTranslit = rawTranslit
    ? rawTranslit.charAt(0).toUpperCase() + rawTranslit.slice(1)
    : '';

  const displayMeal = isMultiChunk
    ? getTranslationSliceForChunk(translationText, chunks, safeChunkIdx)
    : translationText;

  const leadingWords = displayedWords.slice(0, -1);
  const lastWord = displayedWords[displayedWords.length - 1];

  // For medium/2-line verses (7..14 words), prefer breaking cleanly right AFTER a mid-verse Waqf pause mark
  // so complete grammatical phrases stay together (top line fuller, bottom line shorter & natural).
  const WAQF_MARK_RE = /[\u06D6-\u06DC]/;
  let waqfBreakIndex = -1;
  if (displayedWords.length >= 7) {
    const minIdx = Math.max(2, Math.floor(displayedWords.length * 0.35));
    const maxIdx = Math.min(displayedWords.length - 3, Math.ceil(displayedWords.length * 0.72));
    const idealIdx = Math.round(displayedWords.length * 0.58);
    let bestDist = Infinity;
    for (let i = minIdx; i <= maxIdx; i++) {
      if (WAQF_MARK_RE.test(displayedWords[i].text)) {
        const dist = Math.abs(i - idealIdx);
        if (dist < bestDist) {
          bestDist = dist;
          waqfBreakIndex = i;
        }
      }
    }
  }

  const getWordTooltip = (word: VerseItem['words'][number]): string => {
    if (translationOption.langCode === 'tr') {
      return (word.meaningTr || '').trim();
    }
    if (translationOption.langCode === 'ar') {
      return '';
    }
    const dynamicMeaning = wordMeanings?.[word.position];
    if (dynamicMeaning) return dynamicMeaning;
    if (translationOption.langCode === 'en') {
      return (word.meaningEn || '').trim();
    }
    return '';
  };

  const renderWordSpan = (word: VerseItem['words'][number]) => {
    const tooltip = showWordTooltip ? getWordTooltip(word) : '';
    const isAllahWord = highlightLafzatullah && isLafzatullah(word.text);
    return (
      <span
        data-word-pos={word.position}
        ref={(el) => {
          if (el) {
            wordNodesRef.current.set(word.position, el);
          } else {
            wordNodesRef.current.delete(word.position);
          }
        }}
        className={`ayah-word ${isAllahWord ? 'is-lafzatullah' : ''}`}
        role="button"
        tabIndex={0}
        onClick={() => onWordClick(word.position)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onWordClick(word.position);
          }
        }}
      >
        {word.text}
        {tooltip && (
          <span className="word-tooltip" aria-hidden="true">
            {tooltip}
          </span>
        )}
      </span>
    );
  };

  return (
    <main className="stage">
      {/* Pinned steady ayah number at the top of the stage — never jumps between 1-line & 2-line verses */}
      <div className="stage-ayah-header" aria-live="polite">
        {ui.ayahNumberLabel(verse.verseNumber)}
      </div>

      <div className="ayah-container" key={`${verse.verseKey}-c${safeChunkIdx}`}>

        {/* Authentic Mushaf Bismillah shown at the start of every surah (except Al-Fatihah & At-Tawbah) */}
        {verse.verseNumber === 1 &&
          safeChunkIdx === 0 &&
          (chapter ? chapter.bismillahPre : verse.verseKey !== '1:1' && verse.verseKey !== '9:1') && (
            <div
              className={`bismillah-banner ${isBismillahIntro && isPlaying ? 'is-active' : ''}`}
              aria-live="polite"
            >
              {highlightLafzatullah
                ? ui.bismillah.split(' ').map((token, idx, arr) => (
                    <span key={idx}>
                      {isLafzatullah(token) ? (
                        <span className="lafzatullah-word">{token}</span>
                      ) : (
                        token
                      )}
                      {idx < arr.length - 1 ? ' ' : ''}
                    </span>
                  ))
                : ui.bismillah}
            </div>
          )}

        {/* Word-by-word Arabic chunk — always spacious (~1–2 large lines max!), zero ellipses */}
        <p
          className={`arabic-verse ${verseLengthClass} ${isPlaying ? 'is-reciting' : ''}`}
          dir="rtl"
          lang="ar"
        >
          {leadingWords.map((word, idx) => (
            <span key={word.position}>
              {renderWordSpan(word)}
              {idx === waqfBreakIndex ? <br /> : ' '}
            </span>
          ))}

          {lastWord && (
            <span className="last-word-group" key={lastWord.position}>
              {renderWordSpan(lastWord)}
              {currentChunk.isLast && (
                <span className="ayah-medallion" aria-label={`${verse.verseNumber}`}>
                  <svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
                    <path
                      d="M24 2.5L28.8 7.1L35.4 6.6L37.5 12.9L43.4 15.8L42.1 22.3L45.8 27.7L41.2 32.5L41.7 39.1L35.4 41.2L32.5 47.1L26 45.8L20.6 49.5L15.8 44.9L9.2 45.4L7.1 39.1L1.2 36.2L2.5 29.7L-1.2 24.3L3.4 19.5L2.9 12.9L9.2 10.8L12.1 4.9L18.6 6.2L24 2.5Z"
                      transform="translate(1.5 -1.5) scale(0.94)"
                      fill="var(--medallion-bg)"
                      stroke="var(--medallion-stroke)"
                      strokeWidth="1.6"
                    />
                    <circle
                      cx="24"
                      cy="24"
                      r="15.5"
                      stroke="var(--medallion-stroke)"
                      strokeWidth="0.9"
                      strokeOpacity="0.65"
                    />
                  </svg>
                  <span className="ayah-medallion-num">{toArabicDigits(verse.verseNumber)}</span>
                </span>
              )}
            </span>
          )}
        </p>

        {/* Subtle chunk progress bar for multi-chunk long verses */}
        {isMultiChunk && (
          <div className="chunk-dots" role="tablist" aria-label={ui.ayahChunksLabel}>
            {chunks.map((c) => (
              <button
                key={c.index}
                type="button"
                role="tab"
                aria-selected={c.index === safeChunkIdx}
                className={`chunk-dot ${c.index === safeChunkIdx ? 'is-active' : c.index < safeChunkIdx ? 'is-done' : ''}`}
                title={ui.chunkLabel(c.index + 1, chunks.length)}
                aria-label={ui.chunkLabel(c.index + 1, chunks.length)}
                onClick={() => onSelectChunk(c.index)}
              />
            ))}
          </div>
        )}

        {/* Large, bright, high-readability Meal */}
        {showTranslation && displayMeal && (
          <p className={`translation-text ${translationOption.rtl ? 'rtl-text' : ''}`}>
            {displayMeal}
          </p>
        )}

        {/* Optional subtle Latin transliteration strip */}
        {showTransliteration && displayTranslit && (
          <div className="translit-strip">{displayTranslit}</div>
        )}
      </div>
    </main>
  );
}
