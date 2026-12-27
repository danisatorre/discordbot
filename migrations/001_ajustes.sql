CREATE TABLE settings (
  guild_id TEXT NOT NULL,
  key      TEXT NOT NULL,
  value    TEXT NOT NULL, -- JSON
  PRIMARY KEY (guild_id, key)
) WITHOUT ROWID;
