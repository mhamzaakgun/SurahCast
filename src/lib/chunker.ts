import type { WordItem } from '../types';

export interface AyahChunk {
  index: number;
  total: number;
  words: WordItem[];
  startPos: number;
  endPos: number;
  isLast: boolean;
}

const WAQF_REGEX = /[\u06D6-\u06DC]/; // ۖ ۗ ۘ ۙ ۚ ۛ ۜ

/**
 * Splits long verses (> 14 words) into spacious ~2-line chunks (typically 9-13 words),
 * preferring traditional Quranic Waqf (pause) marks whenever available so recitation
 * flows naturally without awkward mid-phrase breaks or tiny 1-2 word trailing chunks.
 */
export function splitVerseIntoChunks(words: WordItem[], maxPerChunk = 13): AyahChunk[] {
  if (words.length <= maxPerChunk + 1) {
    return [
      {
        index: 0,
        total: 1,
        words,
        startPos: words[0]?.position ?? 1,
        endPos: words[words.length - 1]?.position ?? 1,
        isLast: true
      }
    ];
  }

  const rawChunks: WordItem[][] = [];
  let cursor = 0;
  const totalWords = words.length;

  while (cursor < totalWords) {
    const remaining = totalWords - cursor;
    if (remaining <= maxPerChunk + 1) {
      rawChunks.push(words.slice(cursor));
      break;
    }

    // Target balanced chunk size so the final chunk is never a tiny stub
    const estimatedChunksLeft = Math.ceil(remaining / 11);
    const idealSize = Math.min(maxPerChunk, Math.max(8, Math.round(remaining / estimatedChunksLeft)));
    const minBreak = Math.min(remaining - 4, Math.max(6, idealSize - 4));
    const maxBreak = Math.min(remaining - 4, Math.min(maxPerChunk, idealSize + 3));

    // Look for a Waqf pause mark closest to idealSize inside [minBreak..maxBreak]
    let bestBreak = -1;
    let bestDist = Infinity;

    for (let size = minBreak; size <= maxBreak; size++) {
      const candidateWord = words[cursor + size - 1];
      if (candidateWord && WAQF_REGEX.test(candidateWord.text)) {
        const dist = Math.abs(size - idealSize);
        if (dist < bestDist) {
          bestDist = dist;
          bestBreak = size;
        }
      }
    }

    const chosenSize = bestBreak !== -1 ? bestBreak : idealSize;
    rawChunks.push(words.slice(cursor, cursor + chosenSize));
    cursor += chosenSize;
  }

  const total = rawChunks.length;
  return rawChunks.map((chunkWords, idx) => ({
    index: idx,
    total,
    words: chunkWords,
    startPos: chunkWords[0]?.position ?? 1,
    endPos: chunkWords[chunkWords.length - 1]?.position ?? 1,
    isLast: idx === total - 1
  }));
}

/**
 * Finds which chunk index contains the given 1-based word position.
 */
export function findChunkIndexForWord(chunks: AyahChunk[], wordPos: number | null): number {
  if (!wordPos || chunks.length <= 1) return 0;
  for (let i = 0; i < chunks.length; i++) {
    if (wordPos >= chunks[i].startPos && wordPos <= chunks[i].endPos) {
      return i;
    }
  }
  return 0;
}

/**
 * Proportionally maps a long translation string across N chunks along sentence
 * or clause boundaries so the user reads only the ~2-3 lines matching the current chunk.
 */
export function getTranslationSliceForChunk(
  fullText: string,
  chunks: AyahChunk[],
  chunkIndex: number
): string {
  if (!fullText || chunks.length <= 1) return fullText;

  const totalWords = chunks.reduce((acc, c) => acc + c.words.length, 0);
  if (totalWords === 0) return fullText;

  // Split translation into natural sentences/clauses while keeping punctuation
  const sentences = fullText
    .split(/(?<=[.!?؛;])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (sentences.length >= chunks.length) {
    // Group sentences proportionally by cumulative Arabic word ratio
    let wordsBefore = 0;
    for (let i = 0; i < chunkIndex; i++) wordsBefore += chunks[i].words.length;
    const wordsAfter = wordsBefore + chunks[chunkIndex].words.length;

    const startRatio = wordsBefore / totalWords;
    const endRatio = wordsAfter / totalWords;

    const totalChars = sentences.reduce((sum, s) => sum + s.length, 0);
    const targetStartChar = startRatio * totalChars;
    const targetEndChar = endRatio * totalChars;

    const picked: string[] = [];
    let accChars = 0;
    for (let i = 0; i < sentences.length; i++) {
      const s = sentences[i];
      const mid = accChars + s.length / 2;
      if (
        (mid >= targetStartChar && mid < targetEndChar) ||
        (chunkIndex === chunks.length - 1 && mid >= targetStartChar)
      ) {
        picked.push(s);
      }
      accChars += s.length;
    }
    if (picked.length > 0) return picked.join(' ');
  }

  // Fallback for single long sentence: split proportionally on word/comma boundaries
  const words = fullText.split(/\s+/);
  let wordsBefore = 0;
  for (let i = 0; i < chunkIndex; i++) wordsBefore += chunks[i].words.length;
  const startIdx = Math.floor((wordsBefore / totalWords) * words.length);
  const endIdx =
    chunkIndex === chunks.length - 1
      ? words.length
      : Math.max(
          startIdx + 3,
          Math.floor(((wordsBefore + chunks[chunkIndex].words.length) / totalWords) * words.length)
        );

  return words.slice(startIdx, endIdx).join(' ');
}
