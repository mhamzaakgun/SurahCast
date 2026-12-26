CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  category TEXT NOT NULL,
  category_label TEXT NOT NULL,
  chapter_id INTEGER NOT NULL,
  surah_name TEXT NOT NULL,
  verse_number INTEGER NOT NULL,
  verse_key TEXT NOT NULL,
  reciter_id TEXT NOT NULL,
  reciter_name TEXT NOT NULL,
  translation_id TEXT NOT NULL,
  translation_label TEXT NOT NULL,
  arabic_font TEXT NOT NULL,
  elapsed_label TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  country TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open'
);

CREATE INDEX IF NOT EXISTS idx_reports_created_at ON reports (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reports_verse_key ON reports (verse_key);
CREATE INDEX IF NOT EXISTS idx_reports_reciter_id ON reports (reciter_id);
