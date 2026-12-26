import type { VerseTiming, WordSegment } from '../types';

export interface SyncPosition {
  verseIndex: number;
  isBismillahIntro: boolean;
  activeWordPos: number | null;
  spokenUpToPos: number;
}

export interface AyahWordSync {
  activeWordPos: number | null;
  spokenUpToPos: number;
}

/**
 * Matches playback elapsed time (ms within a single ayah MP3) against
 * per-ayah EveryAyah word segments `[wordPos1Based, startMs, endMs]`.
 */
export function findActiveWordInSegments(
  segments: WordSegment[] | undefined,
  timeMs: number
): AyahWordSync {
  if (!segments || segments.length === 0) {
    return { activeWordPos: null, spokenUpToPos: 0 };
  }

  let activeWordPos: number | null = null;
  let spokenUpToPos = 0;

  for (let i = 0; i < segments.length; i++) {
    const [wordPos, startMs, endMs] = segments[i];
    if (timeMs >= startMs && timeMs < endMs) {
      activeWordPos = wordPos;
      spokenUpToPos = Math.max(spokenUpToPos, wordPos - 1);
      break;
    }
    if (timeMs >= endMs) {
      spokenUpToPos = Math.max(spokenUpToPos, wordPos);
    }
  }

  if (activeWordPos === null && segments.length > 1) {
    for (let i = 0; i < segments.length - 1; i++) {
      const [currPos, , currEnd] = segments[i];
      const [, nextStart] = segments[i + 1];
      if (timeMs >= currEnd && timeMs < nextStart) {
        activeWordPos = currPos;
        break;
      }
    }
  }

  return { activeWordPos, spokenUpToPos };
}

export function findSegmentStartMs(
  segments: WordSegment[] | undefined,
  wordPosition: number
): number | null {
  if (!segments) return null;
  for (let i = 0; i < segments.length; i++) {
    if (segments[i][0] === wordPosition) {
      return segments[i][1];
    }
  }
  return null;
}

/**
 * Anticipation window (ms) before the next verse begins so the user's eyes
 * settle on the incoming ayah right as the reciter starts pronouncing it.
 */
const NEXT_VERSE_ANTICIPATION_MS = 120;

export function findSyncPosition(verses: VerseTiming[], timeMs: number): SyncPosition {
  if (verses.length === 0) {
    return { verseIndex: 0, isBismillahIntro: false, activeWordPos: null, spokenUpToPos: 0 };
  }

  // Before verse 1 begins (Bismillah / initial silence)
  if (timeMs < Math.max(0, verses[0].fromMs - NEXT_VERSE_ANTICIPATION_MS)) {
    return {
      verseIndex: 0,
      isBismillahIntro: verses[0].fromMs > 1200,
      activeWordPos: null,
      spokenUpToPos: 0
    };
  }

  // Binary search for the latest verse whose (fromMs - anticipation) <= timeMs
  let lo = 0;
  let hi = verses.length - 1;
  let verseIndex = 0;

  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const triggerMs = mid === 0 ? verses[mid].fromMs - NEXT_VERSE_ANTICIPATION_MS : verses[mid].fromMs - NEXT_VERSE_ANTICIPATION_MS;
    if (triggerMs <= timeMs) {
      verseIndex = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }

  const verse = verses[verseIndex];
  const segments = verse.segments;

  let activeWordPos: number | null = null;
  let spokenUpToPos = 0;

  // Segments are typically 3-35 words per ayah; binary search or tight linear scan
  for (let i = 0; i < segments.length; i++) {
    const [wordPos, startMs, endMs] = segments[i];
    if (timeMs >= startMs && timeMs < endMs) {
      activeWordPos = wordPos;
      spokenUpToPos = Math.max(spokenUpToPos, wordPos - 1);
      break;
    }
    if (timeMs >= endMs) {
      spokenUpToPos = Math.max(spokenUpToPos, wordPos);
    }
  }

  // If we are inside a tiny micro-gap between two words of the same verse,
  // hold the previous word very gently or let spokenUpToPos mark progress
  if (activeWordPos === null && timeMs >= verse.fromMs && timeMs <= verse.toMs && segments.length > 0) {
    for (let i = 0; i < segments.length - 1; i++) {
      const [currPos, , currEnd] = segments[i];
      const [, nextStart] = segments[i + 1];
      if (timeMs >= currEnd && timeMs < nextStart) {
        activeWordPos = currPos;
        break;
      }
    }
  }

  return {
    verseIndex,
    isBismillahIntro: false,
    activeWordPos,
    spokenUpToPos
  };
}

export function findWordStartMs(verse: VerseTiming | undefined, wordPosition: number): number | null {
  if (!verse) return null;
  for (let i = 0; i < verse.segments.length; i++) {
    if (verse.segments[i][0] === wordPosition) {
      return verse.segments[i][1];
    }
  }
  return verse.fromMs;
}
