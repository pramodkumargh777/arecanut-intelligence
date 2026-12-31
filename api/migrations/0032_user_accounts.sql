-- Optional visitor accounts (docs/ACCOUNTS.md). Additive: no market table is changed.
-- Markets and varieties are stored by the keys of the site's own catalogue (MARKET_PLACES and VARIETIES in
-- frontend/src/services), which the API checks on every write, so there is no second market list here.
-- These tables hold personal data. scripts/d1-backup.mjs leaves every `users` / `user_*` / `account_*` table out of the
-- long-lived backups, so deleting an account is final; keep that naming for any table added later.

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  picture_url TEXT,
  created_at TEXT NOT NULL,
  last_login_at TEXT NOT NULL
);

-- One row per sign-in provider account, so another provider can be added without changing `users`.
CREATE TABLE user_identities (
  provider TEXT NOT NULL,
  subject TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (provider, subject)
);
CREATE INDEX idx_user_identities_user ON user_identities (user_id);

-- The cookie holds a random token; only its SHA-256 is stored, so a copy of this table cannot sign anyone in.
CREATE TABLE user_sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE INDEX idx_user_sessions_user ON user_sessions (user_id);
CREATE INDEX idx_user_sessions_expiry ON user_sessions (expires_at);

CREATE TABLE user_favourite_markets (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  market_slug TEXT NOT NULL,
  variety_key TEXT NOT NULL,
  position INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, market_slug, variety_key)
);

-- Preferences only: nothing sends messages yet. market_slug NULL means the best cooperative rate in any town.
CREATE TABLE user_alerts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  market_slug TEXT,
  variety_key TEXT NOT NULL,
  alert_type TEXT NOT NULL,
  threshold_price INTEGER,
  channel TEXT NOT NULL DEFAULT 'site',
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL
);
CREATE UNIQUE INDEX idx_user_alerts_unique ON user_alerts (user_id, variety_key, alert_type, COALESCE(market_slug, ''));

CREATE TABLE user_saved_reports (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  page_path TEXT NOT NULL,
  configuration TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX idx_user_saved_reports_user ON user_saved_reports (user_id, updated_at);

-- Fixed windows per salted client hash (sign-in) or user id (changes).
CREATE TABLE account_rate_limits (
  bucket TEXT NOT NULL,
  window_start TEXT NOT NULL,
  request_count INTEGER NOT NULL,
  PRIMARY KEY (bucket, window_start)
);
CREATE INDEX idx_account_rate_limits_window ON account_rate_limits (window_start);
