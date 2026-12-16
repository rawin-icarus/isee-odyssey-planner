-- Short share links (/s/<code>). Rows expire a year after the last copy; a daily cron deletes them.
CREATE TABLE links (
  code TEXT PRIMARY KEY,
  payload TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX links_created_at ON links (created_at);
CREATE INDEX links_expires_at ON links (expires_at);
