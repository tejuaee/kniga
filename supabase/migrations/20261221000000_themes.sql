-- Themes: Christmas Mode ($1 one-time theme) and the free dark theme. christmas_unlocked_at is set only after a payment is verified on the
-- server; christmas_mode is the reader's on/off choice and only counts while the theme is unlocked.
ALTER TABLE users ADD COLUMN IF NOT EXISTS christmas_unlocked_at TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS christmas_mode INTEGER NOT NULL DEFAULT 0;
-- The free dark theme preference (Light / Dark / Christmas picker).
ALTER TABLE users ADD COLUMN IF NOT EXISTS dark_mode INTEGER NOT NULL DEFAULT 0;
