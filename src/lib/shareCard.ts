import type { AccentColor, ArabicFontKey, MealFontKey, ThemeMode, WordItem } from '../types';
import { formatTime, toArabicDigits } from './catalog';
import { isLafzatullah } from './quranHighlight';

export interface ShareCardOptions {
  theme: ThemeMode;
  accent: AccentColor;
  arabicFont: ArabicFontKey;
  mealFont: MealFontKey;
  mealFontScale?: number;
  reciterName: string;
  surahName: string;
  verseNumber: number;
  ayahLabel?: string;
  words: WordItem[];
  activeWordPos: number | null;
  highlightLafzatullah?: boolean;
  showMedallion: boolean;
  mealText: string;
  mealSource: string;
  showMeal: boolean;
  isRtlMeal: boolean;
  showPlayerBar: boolean;
  progressRatio: number; // 0..1
  elapsedMs: number;
  durationMs: number;
  isPlaying: boolean;
}

interface CardPalette {
  bg: string;
  surface: string;
  border: string;
  text: string;
  textMuted: string;
  rail: string;
  btnBg: string;
  btnFg: string;
  isLight: boolean;
}

const CARD_PALETTES: Record<ThemeMode, CardPalette> = {
  kiswah: {
    bg: '#0A0908',
    surface: '#13100C',
    border: 'rgba(218, 178, 96, 0.28)',
    text: '#F4EFE2',
    textMuted: '#9D8E73',
    rail: 'rgba(218, 178, 96, 0.22)',
    btnBg: '#DAB260',
    btnFg: '#0A0908',
    isLight: false
  },
  midnight: {
    bg: '#0F141E',
    surface: '#141B28',
    border: 'rgba(244, 240, 232, 0.11)',
    text: '#EEEAE0',
    textMuted: '#8F99AA',
    rail: 'rgba(244, 240, 232, 0.16)',
    btnBg: '#EEEAE0',
    btnFg: '#0F141E',
    isLight: false
  },
  oled: {
    bg: '#000000',
    surface: '#0A0A0D',
    border: 'rgba(255, 255, 255, 0.1)',
    text: '#ECE8DE',
    textMuted: '#8A8A92',
    rail: 'rgba(255, 255, 255, 0.16)',
    btnBg: '#ECE8DE',
    btnFg: '#000000',
    isLight: false
  },
  emerald: {
    bg: '#091814',
    surface: '#0E221C',
    border: 'rgba(235, 244, 238, 0.11)',
    text: '#EEF1EC',
    textMuted: '#8BA89C',
    rail: 'rgba(235, 244, 238, 0.16)',
    btnBg: '#EEF1EC',
    btnFg: '#091814',
    isLight: false
  },
  espresso: {
    bg: '#15110D',
    surface: '#1D1712',
    border: 'rgba(247, 235, 215, 0.12)',
    text: '#F0EADF',
    textMuted: '#A69783',
    rail: 'rgba(247, 235, 215, 0.18)',
    btnBg: '#F0EADF',
    btnFg: '#15110D',
    isLight: false
  },
  burgundy: {
    bg: '#180E12',
    surface: '#211319',
    border: 'rgba(248, 234, 238, 0.11)',
    text: '#F2EBED',
    textMuted: '#AA939B',
    rail: 'rgba(248, 234, 238, 0.16)',
    btnBg: '#F2EBED',
    btnFg: '#180E12',
    isLight: false
  },
  mushaf: {
    bg: '#F5F0E4',
    surface: '#FBF8F0',
    border: 'rgba(34, 28, 19, 0.12)',
    text: '#1C1914',
    textMuted: '#6C6457',
    rail: 'rgba(34, 28, 19, 0.16)',
    btnBg: '#1C1914',
    btnFg: '#F5F0E4',
    isLight: true
  },
  ivory: {
    bg: '#F8F8F7',
    surface: '#FFFFFF',
    border: 'rgba(20, 22, 26, 0.11)',
    text: '#14161A',
    textMuted: '#69707C',
    rail: 'rgba(20, 22, 26, 0.16)',
    btnBg: '#14161A',
    btnFg: '#FFFFFF',
    isLight: true
  }
};

function getAccentHex(accent: AccentColor, isLight: boolean): string {
  if (isLight) {
    switch (accent) {
      case 'emerald':
        return '#0F7652';
      case 'sky':
        return '#0E6BA8';
      case 'amber':
        return '#B45309';
      default:
        return '#9A6510';
    }
  }
  switch (accent) {
    case 'emerald':
      return '#7BBF9E';
    case 'sky':
      return '#88BBD6';
    case 'amber':
      return '#D89F72';
    default:
      return '#D4B475';
  }
}

function resolveArabicFontFamily(key: ArabicFontKey): string {
  switch (key) {
    case 'uthmantaha':
      return '"UthmanTaha", "Scheherazade New", serif';
    case 'mequran':
      return '"MeQuran2", "Scheherazade New", serif';
    case 'amiri':
      return '"Amiri Quran", "Scheherazade New", serif';
    case 'alqalam':
      return '"AlQalamQuran", "Scheherazade New", serif';
    case 'noto':
      return '"Noto Naskh Arabic", "Scheherazade New", serif';
    default:
      return '"Scheherazade New", "Amiri Quran", serif';
  }
}

function resolveMealFontFamily(key: MealFontKey): string {
  switch (key) {
    case 'lora':
      return '"Lora", Georgia, serif';
    case 'inter':
      return '"Inter", sans-serif';
    case 'merriweather':
      return '"Merriweather", Georgia, serif';
    default:
      return '"Plus Jakarta Sans", sans-serif';
  }
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapLtrText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = w;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function drawMedallion(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  verseNumber: number,
  accentColor: string,
  arabicFontFamily: string
): void {
  ctx.save();
  ctx.translate(cx, cy);

  // Subtle 12-point Mushaf rosette
  const points = 12;
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const angle = (i * Math.PI) / points - Math.PI / 2;
    const r = i % 2 === 0 ? radius : radius * 0.82;
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = `${accentColor}22`;
  ctx.fill();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = accentColor;
  ctx.stroke();

  // Inner subtle ring
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.68, 0, Math.PI * 2);
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = `${accentColor}99`;
  ctx.stroke();

  // Arabic-Indic verse number
  ctx.fillStyle = accentColor;
  ctx.font = `700 ${Math.round(radius * 0.86)}px ${arabicFontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.direction = 'ltr';
  ctx.fillText(toArabicDigits(verseNumber), 0, 2);

  ctx.restore();
}

/**
 * Renders a crisp 1920x1080 (16:9) HD shareable moment card directly onto the given canvas.
 */
export async function renderShareCard(
  canvas: HTMLCanvasElement,
  opts: ShareCardOptions
): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts) {
    await document.fonts.ready;
  }

  const W = 1920;
  const H = 1080;
  canvas.width = W;
  canvas.height = H;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const pal = CARD_PALETTES[opts.theme] || CARD_PALETTES.midnight;
  const accent = getAccentHex(opts.accent, pal.isLight);
  const uiFont = '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif';
  const arabicFont = resolveArabicFontFamily(opts.arabicFont);
  const mealFont = resolveMealFontFamily(opts.mealFont);

  // 1. Pure solid matte canvas (zero banding!)
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, W, H);

  // 2. Subtle outer editorial card frame
  const pad = 44;
  drawRoundedRect(ctx, pad, pad, W - pad * 2, H - pad * 2, 32);
  ctx.fillStyle = pal.surface;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = pal.border;
  ctx.stroke();

  // 3. Top Header Row (Reciter + Surah/Ayah left, Brand subtle right)
  const topY = 122;
  ctx.textBaseline = 'middle';
  ctx.direction = 'ltr';

  // Left: Reciter pill + Surah · Ayah
  ctx.textAlign = 'left';
  ctx.font = `600 28px ${uiFont}`;
  ctx.fillStyle = pal.text;
  const leftLabel = `${opts.reciterName}`;
  ctx.fillText(leftLabel, 112, topY);

  const recWidth = ctx.measureText(leftLabel).width;
  ctx.fillStyle = pal.textMuted;
  ctx.font = `500 26px ${uiFont}`;
  ctx.fillText(
    `  ·  ${opts.surahName}  ·  ${opts.ayahLabel || `${opts.verseNumber}. Ayet`}`,
    112 + recWidth,
    topY
  );

  // Right: Quiet brand signature
  ctx.textAlign = 'right';
  ctx.font = `600 26px ${uiFont}`;
  ctx.fillStyle = accent;
  ctx.fillText('SurahCast', W - 112, topY);

  // Subtle top hairline divider
  ctx.beginPath();
  ctx.moveTo(112, 168);
  ctx.lineTo(W - 112, 168);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = pal.border;
  ctx.stroke();

  // 4. Center Sanctuary Area (Arabic Verse + Meal)
  const contentTop = 195;
  const contentBottom = opts.showPlayerBar ? 820 : 965;
  const contentCenterY = (contentTop + contentBottom) / 2;

  // Dynamic Arabic font sizing based on word count
  const wordCount = opts.words.length;
  const arabicSize = wordCount <= 5 ? 116 : wordCount <= 10 ? 98 : 84;
  const arabicLineHeight = Math.round(arabicSize * 1.92);
  const maxArabicWidth = W - 260;

  ctx.font = `400 ${arabicSize}px ${arabicFont}`;
  const spaceW = Math.max(26, ctx.measureText(' ').width * 1.45);
  const medallionRadius = Math.round(arabicSize * 0.38);
  const medallionTotalW = opts.showMedallion ? medallionRadius * 2 + 28 : 0;

  // Measure and wrap Arabic words into balanced RTL lines
  interface MeasuredWord {
    word: WordItem;
    width: number;
  }
  const measured: MeasuredWord[] = opts.words.map((w) => ({
    word: w,
    width: ctx.measureText(w.text).width
  }));

  const arabicLines: MeasuredWord[][] = [];
  let curLine: MeasuredWord[] = [];
  let curW = 0;

  for (let i = 0; i < measured.length; i++) {
    const item = measured[i];
    const isLast = i === measured.length - 1;
    const extraW = (curLine.length > 0 ? spaceW : 0) + item.width + (isLast ? medallionTotalW : 0);
    if (curLine.length > 0 && curW + extraW > maxArabicWidth) {
      arabicLines.push(curLine);
      curLine = [item];
      curW = item.width;
    } else {
      curLine.push(item);
      curW += (curLine.length > 1 ? spaceW : 0) + item.width;
    }
  }
  if (curLine.length > 0) arabicLines.push(curLine);

  // Measure Meal lines
  const showMealNow = opts.showMeal && Boolean(opts.mealText.trim());
  const mealScale = Math.min(1.5, Math.max(0.75, opts.mealFontScale ?? 1));
  const mealSize = Math.round(40 * mealScale);
  const mealLineHeight = Math.round(mealSize * 1.55);
  let mealLines: string[] = [];

  if (showMealNow) {
    ctx.font = `500 ${mealSize}px ${opts.isRtlMeal ? arabicFont : mealFont}`;
    mealLines = wrapLtrText(ctx, opts.mealText, W - 340, 3);
  }

  const totalArabicH = arabicLines.length * arabicLineHeight;
  const gapBetween = showMealNow ? 78 : 0;
  const totalMealH = showMealNow ? mealLines.length * mealLineHeight : 0;
  const totalBlockH = totalArabicH + gapBetween + totalMealH;

  let cursorY = contentCenterY - totalBlockH / 2 + arabicLineHeight * 0.52;

  // Draw Arabic lines right-to-left with exact word-by-word color highlight!
  ctx.font = `400 ${arabicSize}px ${arabicFont}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'right';
  ctx.direction = 'rtl';

  const hasActiveWord = opts.activeWordPos !== null;
  // Use 100% pure opaque palette text (no dimming, no alpha) -> matches the live screen & zero Arabic join artifacts!
  ctx.globalAlpha = 1;

  for (let lineIdx = 0; lineIdx < arabicLines.length; lineIdx++) {
    const line = arabicLines[lineIdx];
    const isLastLine = lineIdx === arabicLines.length - 1;
    let lineW =
      line.reduce((acc, item) => acc + item.width, 0) +
      Math.max(0, line.length - 1) * spaceW;
    if (isLastLine && opts.showMedallion) {
      lineW += medallionTotalW;
    }

    // Start from right edge of centered line
    let drawX = W / 2 + lineW / 2;

    const lafzatullahHex = pal.isLight ? '#9E1F1F' : '#D43F3A';
    for (let i = 0; i < line.length; i++) {
      const { word, width } = line[i];
      const isActive = hasActiveWord && word.position === opts.activeWordPos;
      const isAllahWord = opts.highlightLafzatullah !== false && isLafzatullah(word.text);

      ctx.fillStyle = isActive ? accent : isAllahWord ? lafzatullahHex : pal.text;

      ctx.fillText(word.text, drawX, cursorY);
      drawX -= width + spaceW;
    }

    // Draw golden rosette medallion at the left end of the final Arabic line
    if (isLastLine && opts.showMedallion) {
      const medCx = drawX + spaceW - 22 - medallionRadius;
      drawMedallion(ctx, medCx, cursorY + 4, medallionRadius, opts.verseNumber, accent, arabicFont);
    }

    cursorY += arabicLineHeight;
  }

  // Draw Meal text centered cleanly beneath Arabic (100% pure opaque text)
  if (showMealNow) {
    cursorY = contentCenterY - totalBlockH / 2 + totalArabicH + gapBetween + mealLineHeight * 0.45;
    ctx.font = `500 ${mealSize}px ${opts.isRtlMeal ? arabicFont : mealFont}`;
    ctx.fillStyle = pal.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.direction = opts.isRtlMeal ? 'rtl' : 'ltr';

    for (const line of mealLines) {
      ctx.fillText(line, W / 2, cursorY);
      cursorY += mealLineHeight;
    }
  }

  // 5. Sleek Bottom Playback Dock (Progress Rail + Timestamps + Prev / Play-Pause / Next)
  if (opts.showPlayerBar) {
    const dockTop = 835;
    ctx.beginPath();
    ctx.moveTo(112, dockTop);
    ctx.lineTo(W - 112, dockTop);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = pal.border;
    ctx.stroke();

    // Progress bar + timestamps
    const barLeft = 228;
    const barRight = W - 228;
    const barW = barRight - barLeft;
    const barY = 890;
    const clampedRatio = Math.min(1, Math.max(0.06, opts.progressRatio || 0.35));

    ctx.direction = 'ltr';
    ctx.font = `500 24px ${uiFont}`;
    ctx.fillStyle = pal.textMuted;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'right';
    ctx.fillText(formatTime(opts.elapsedMs), barLeft - 24, barY);
    ctx.textAlign = 'left';
    ctx.fillText(formatTime(opts.durationMs), barRight + 24, barY);

    // Rail background
    drawRoundedRect(ctx, barLeft, barY - 4, barW, 8, 4);
    ctx.fillStyle = pal.rail;
    ctx.fill();

    // Active progress fill
    const fillW = Math.max(12, barW * clampedRatio);
    drawRoundedRect(ctx, barLeft, barY - 4, fillW, 8, 4);
    ctx.fillStyle = accent;
    ctx.fill();

    // Crisp thumb dot
    ctx.beginPath();
    ctx.arc(barLeft + fillW, barY, 9, 0, Math.PI * 2);
    ctx.fillStyle = accent;
    ctx.fill();

    // Centered Playback Buttons: Prev | Play/Pause Circle | Next
    const ctrlY = 966;
    const cx = W / 2;

    // Play/Pause circle button
    ctx.beginPath();
    ctx.arc(cx, ctrlY, 38, 0, Math.PI * 2);
    ctx.fillStyle = pal.btnBg;
    ctx.fill();

    ctx.fillStyle = pal.btnFg;
    if (opts.isPlaying) {
      // Crisp Pause bars
      drawRoundedRect(ctx, cx - 12, ctrlY - 14, 8, 28, 2.5);
      ctx.fill();
      drawRoundedRect(ctx, cx + 4, ctrlY - 14, 8, 28, 2.5);
      ctx.fill();
    } else {
      // Crisp Play triangle
      ctx.beginPath();
      ctx.moveTo(cx - 10, ctrlY - 15);
      ctx.lineTo(cx + 16, ctrlY);
      ctx.lineTo(cx - 10, ctrlY + 15);
      ctx.closePath();
      ctx.fill();
    }

    // Prev Ayah icon (left of center)
    const prevX = cx - 96;
    ctx.fillStyle = pal.textMuted;
    drawRoundedRect(ctx, prevX - 14, ctrlY - 12, 4, 24, 1.5);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(prevX + 12, ctrlY - 12);
    ctx.lineTo(prevX - 8, ctrlY);
    ctx.lineTo(prevX + 12, ctrlY + 12);
    ctx.closePath();
    ctx.fill();

    // Next Ayah icon (right of center)
    const nextX = cx + 96;
    ctx.beginPath();
    ctx.moveTo(nextX - 12, ctrlY - 12);
    ctx.lineTo(nextX + 8, ctrlY);
    ctx.lineTo(nextX - 12, ctrlY + 12);
    ctx.closePath();
    ctx.fill();
    drawRoundedRect(ctx, nextX + 10, ctrlY - 12, 4, 24, 1.5);
    ctx.fill();

    // Left subtle meal attribution inside dock footer
    if (opts.mealSource) {
      ctx.font = `500 22px ${uiFont}`;
      ctx.fillStyle = pal.textMuted;
      ctx.textAlign = 'left';
      ctx.fillText(opts.mealSource, 112, ctrlY);
    }

    // Right subtle 16:9 audio waveform bars accent
    const waveBaseX = W - 166;
    const heights = [12, 24, 18, 28, 14];
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.72;
    for (let i = 0; i < heights.length; i++) {
      const h = heights[i];
      drawRoundedRect(ctx, waveBaseX + i * 12, ctrlY - h / 2, 5, h, 2.5);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

export async function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png', 1);
  });
}
