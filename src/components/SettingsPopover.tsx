import { useEffect } from 'react';
import { Check, Compass, Download, Info, Trash2, X } from 'lucide-react';
import type {
  AccentColor,
  AppSettings,
  ArabicFontKey,
  MealFontKey,
  PatternStyle,
  ThemeMode
} from '../types';
import type { UiStrings } from '../lib/catalog';

interface SettingsPopoverProps {
  open: boolean;
  settings: AppSettings;
  ui: UiStrings;
  onChange: (patch: Partial<AppSettings>) => void;
  onReplayTour: () => void;
  onOpenAbout: () => void;
  onClose: () => void;
  offlineSupported: boolean;
  isCurrentSurahOffline: boolean;
  offlineProgress: { done: number; total: number } | null;
  offlineSavedCount: number;
  offlineUsageMb: number | null;
  onSaveSurahOffline: () => void;
  onRemoveCurrentOffline: () => void;
  onClearOfflineCache: () => void;
}

const THEME_SWATCHES: Array<{ id: ThemeMode; swatch: string; ring: string }> = [
  { id: 'kiswah', swatch: '#0a0908', ring: '#dab260' },
  { id: 'oled', swatch: '#000000', ring: '#c8c4b8' },
  { id: 'midnight', swatch: '#131c2c', ring: '#ecc26c' },
  { id: 'emerald', swatch: '#0b221c', ring: '#52dfa0' },
  { id: 'espresso', swatch: '#1f1712', ring: '#eab664' },
  { id: 'burgundy', swatch: '#241219', ring: '#ebbf7a' },
  { id: 'mushaf', swatch: '#f3ebd8', ring: '#9a6510' },
  { id: 'ivory', swatch: '#ffffff', ring: '#0f7652' }
];

const ACCENT_SWATCHES: Array<{ id: AccentColor; color: string }> = [
  { id: 'gold', color: '#ecc26c' },
  { id: 'emerald', color: '#4ade9a' },
  { id: 'sky', color: '#64c5f0' },
  { id: 'amber', color: '#f59e56' }
];

const ARABIC_FONT_KEYS: ArabicFontKey[] = [
  'scheherazade',
  'uthmantaha',
  'mequran',
  'amiri',
  'alqalam',
  'noto'
];

const MEAL_FONT_KEYS: MealFontKey[] = ['jakarta', 'lora', 'inter', 'merriweather'];

const PATTERN_STYLES: PatternStyle[] = ['none', 'kiswah', 'tezhip', 'andalus', 'girih'];

export function SettingsPopover({
  open,
  settings,
  ui,
  onChange,
  onReplayTour,
  onOpenAbout,
  onClose,
  offlineSupported,
  isCurrentSurahOffline,
  offlineProgress,
  offlineSavedCount,
  offlineUsageMb,
  onSaveSurahOffline,
  onRemoveCurrentOffline,
  onClearOfflineCache
}: SettingsPopoverProps) {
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
    <div className="settings-backdrop" onClick={onClose}>
      <div
        className="settings-popover"
        role="dialog"
        aria-modal="true"
        aria-label={ui.settings}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="settings-header">
          <span className="settings-title">{ui.settings}</span>
          <button
            type="button"
            className="ctrl-btn"
            onClick={onClose}
            aria-label={ui.close}
            style={{ width: 32, height: 32, padding: 0 }}
          >
            <X size={17} />
          </button>
        </div>
      {/* 1. 7 Curated Themes */}
      <div className="setting-col">
        <span className="setting-heading">{ui.themeCountLabel}</span>
        <div className="theme-grid">
          {THEME_SWATCHES.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`theme-chip ${settings.theme === t.id ? 'active' : ''}`}
              onClick={() => onChange({ theme: t.id })}
            >
              <span
                className="theme-dot"
                style={{ backgroundColor: t.swatch, boxShadow: `inset 0 0 0 2px ${t.ring}` }}
              />
              <span>{ui.themes[t.id]}</span>
            </button>
          ))}
        </div>
      </div>

      {/* 2. Word Highlight Color */}
      <div className="setting-col">
        <span className="setting-heading">{ui.accentLabel}</span>
        <div className="accent-row">
          {ACCENT_SWATCHES.map((a) => (
            <button
              key={a.id}
              type="button"
              className={`accent-chip ${settings.accent === a.id ? 'active' : ''}`}
              onClick={() => onChange({ accent: a.id })}
            >
              <span className="accent-dot" style={{ backgroundColor: a.color }} />
              <span>{ui.accents[a.id]}</span>
            </button>
          ))}
        </div>
      </div>

      {/* 3. Arabic Calligraphy Font Selector */}
      <div className="setting-col">
        <span className="setting-heading">{ui.arabicFontLabel}</span>
        <div className="font-grid">
          {ARABIC_FONT_KEYS.map((id) => {
            const meta = ui.arabicFonts[id];
            return (
              <button
                key={id}
                type="button"
                className={`font-card ${settings.arabicFont === id ? 'active' : ''}`}
                onClick={() => onChange({ arabicFont: id })}
              >
                <span className={`font-sample font-sample-${id}`} dir="rtl" lang="ar">
                  بِسْمِ ٱللَّهِ
                </span>
                <span className="font-label">{meta.label}</span>
                <span className="font-sub">{meta.sub}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Meal / Translation Font Selector */}
      <div className="setting-col">
        <span className="setting-heading">{ui.mealFontLabel}</span>
        <div className="font-grid">
          {MEAL_FONT_KEYS.map((id) => {
            const meta = ui.mealFonts[id];
            return (
              <button
                key={id}
                type="button"
                className={`font-card meal-font-card ${settings.mealFont === id ? 'active' : ''}`}
                onClick={() => onChange({ mealFont: id })}
              >
                <span className={`meal-sample meal-sample-${id}`}>Aa</span>
                <span className="font-label">{meta.label}</span>
                <span className="font-sub">{meta.sub}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 5. Separate Arabic & Meal font scales */}
      <div className="setting-col">
        <div className="setting-row">
          <span>{ui.arabicFontSize}</span>
          <span>{Math.round(settings.fontScale * 100)}%</span>
        </div>
        <input
          type="range"
          min={0.85}
          max={1.6}
          step={0.05}
          value={settings.fontScale}
          className="setting-slider"
          onChange={(e) => onChange({ fontScale: Number(e.target.value) })}
        />
      </div>

      <div className="setting-col">
        <div className="setting-row">
          <span>{ui.mealFontSize}</span>
          <span>{Math.round((settings.mealFontScale ?? 1) * 100)}%</span>
        </div>
        <input
          type="range"
          min={0.75}
          max={1.5}
          step={0.05}
          value={settings.mealFontScale ?? 1}
          className="setting-slider"
          onChange={(e) => onChange({ mealFontScale: Number(e.target.value) })}
        />
      </div>

      {/* 6. Visibility & Comfort Toggles */}
      <div className="setting-toggles">
        <div className="setting-row">
          <span>{ui.autoNextSurah}</span>
          <button
            role="switch"
            aria-checked={settings.autoNextSurah}
            className={`switch-btn ${settings.autoNextSurah ? 'checked' : ''}`}
            onClick={() => onChange({ autoNextSurah: !settings.autoNextSurah })}
          />
        </div>

        <div className="setting-row">
          <span>{ui.tvMode}</span>
          <button
            role="switch"
            aria-checked={settings.tvMode}
            className={`switch-btn ${settings.tvMode ? 'checked' : ''}`}
            onClick={() => onChange({ tvMode: !settings.tvMode })}
          />
        </div>

        <div className="setting-row">
          <span>{ui.showTranslation}</span>
          <button
            role="switch"
            aria-checked={settings.showTranslation}
            className={`switch-btn ${settings.showTranslation ? 'checked' : ''}`}
            onClick={() => onChange({ showTranslation: !settings.showTranslation })}
          />
        </div>

        <div className="setting-row">
          <span>{ui.showTransliteration}</span>
          <button
            role="switch"
            aria-checked={settings.showTransliteration}
            className={`switch-btn ${settings.showTransliteration ? 'checked' : ''}`}
            onClick={() => onChange({ showTransliteration: !settings.showTransliteration })}
          />
        </div>

        <div className="setting-row">
          <span>{ui.showWordTooltip}</span>
          <button
            role="switch"
            aria-checked={settings.showWordTooltip}
            className={`switch-btn ${settings.showWordTooltip ? 'checked' : ''}`}
            onClick={() => onChange({ showWordTooltip: !settings.showWordTooltip })}
          />
        </div>

        <div className="setting-row">
          <span>{ui.highlightLafzatullah}</span>
          <button
            role="switch"
            aria-checked={settings.highlightLafzatullah !== false}
            className={`switch-btn ${settings.highlightLafzatullah !== false ? 'checked' : ''}`}
            onClick={() => onChange({ highlightLafzatullah: !(settings.highlightLafzatullah !== false) })}
          />
        </div>

        <div className="setting-row">
          <span>{ui.showAyahStrip}</span>
          <button
            role="switch"
            aria-checked={settings.showAyahStrip}
            className={`switch-btn ${settings.showAyahStrip ? 'checked' : ''}`}
            onClick={() => onChange({ showAyahStrip: !settings.showAyahStrip })}
          />
        </div>
      </div>

      {/* 6b. Selectable Background Tezhip Patterns */}
      <div className="setting-col">
        <span className="setting-heading">{ui.showPattern}</span>
        <div className="pattern-grid">
          {PATTERN_STYLES.map((style) => {
            const rawPattern = settings.patternStyle;
            const activePattern: PatternStyle =
              rawPattern && PATTERN_STYLES.includes(rawPattern)
                ? rawPattern
                : settings.showPattern
                  ? 'girih'
                  : 'none';
            const isActive = activePattern === style;
            return (
              <button
                key={style}
                type="button"
                className={`pattern-chip ${isActive ? 'active' : ''}`}
                onClick={() =>
                  onChange({ patternStyle: style, showPattern: style !== 'none' })
                }
              >
                <span className={`pattern-thumb pattern-thumb-${style}`} aria-hidden="true" />
                <span>{ui.patterns[style]}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 7. Bluetooth / Audio fine sync offset */}
      <div className="setting-col">
        <div className="setting-row">
          <span>{ui.syncOffset}</span>
          <span>
            {settings.syncOffsetMs > 0 ? `+${settings.syncOffsetMs}` : settings.syncOffsetMs} ms
          </span>
        </div>
        <input
          type="range"
          min={-300}
          max={300}
          step={25}
          value={settings.syncOffsetMs}
          className="setting-slider"
          onChange={(e) => onChange({ syncOffsetMs: Number(e.target.value) })}
        />
      </div>

      {/* 8. Offline Cache (PWA) */}
      <div className="setting-col offline-card">
        <div className="setting-row">
          <span className="setting-heading" style={{ margin: 0 }}>{ui.offlineHeading}</span>
          {offlineSavedCount > 0 && (
            <span className="offline-meta-pill">
              {ui.offlineCountLabel(offlineSavedCount)}
              {offlineUsageMb !== null && offlineUsageMb > 0 ? ` · ${offlineUsageMb} MB` : ''}
            </span>
          )}
        </div>
        {!offlineSupported ? (
          <div className="offline-note">{ui.offlineUnsupported}</div>
        ) : (
          <div className="offline-actions-row">
            {isCurrentSurahOffline && !offlineProgress ? (
              <div className="offline-saved-row">
                <span className="offline-saved-badge">
                  <Check size={14} />
                  <span>{ui.offlineSaved}</span>
                </span>
                <button
                  type="button"
                  className="offline-mini-btn"
                  onClick={onRemoveCurrentOffline}
                  title={ui.offlineRemove}
                >
                  <Trash2 size={13} />
                  <span>{ui.offlineRemove}</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="offline-save-btn"
                disabled={Boolean(offlineProgress)}
                onClick={onSaveSurahOffline}
              >
                <Download size={14} />
                <span>
                  {offlineProgress
                    ? ui.offlineSaving(offlineProgress.done, offlineProgress.total)
                    : ui.offlineSaveSurah}
                </span>
              </button>
            )}
            {offlineSavedCount > 0 && !offlineProgress && (
              <button
                type="button"
                className="offline-clear-link"
                onClick={onClearOfflineCache}
              >
                {ui.offlineClearAll}
              </button>
            )}
          </div>
        )}
      </div>

      {/* 9. Tour & Minimal About / Data Sources Links */}
      <div className="settings-footer-links">
        <button type="button" className="tour-replay-btn" onClick={onReplayTour}>
          <Compass size={15} />
          <span>{ui.tourReplayBtn}</span>
        </button>
        <button type="button" className="about-link-btn" onClick={onOpenAbout}>
          <Info size={14} />
          <span>{ui.aboutLink}</span>
        </button>
      </div>
      </div>
    </div>
  );
}
