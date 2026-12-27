-- Importes en céntimos y por unidad. Fechas AAAA-MM-DD.
CREATE TABLE skins (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  guild_id         TEXT NOT NULL,
  user_id          TEXT NOT NULL,
  market_hash_name TEXT NOT NULL,
  version          TEXT NOT NULL DEFAULT '', -- fase Doppler
  quantity         INTEGER NOT NULL CHECK (quantity > 0),
  buy_cents        INTEGER NOT NULL CHECK (buy_cents >= 0),
  bought_at        TEXT NOT NULL,
  note             TEXT
);
CREATE INDEX skins_owner ON skins (guild_id, user_id);

CREATE TABLE sales (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  guild_id         TEXT NOT NULL,
  user_id          TEXT NOT NULL,
  market_hash_name TEXT NOT NULL,
  version          TEXT NOT NULL DEFAULT '',
  quantity         INTEGER NOT NULL CHECK (quantity > 0),
  buy_cents        INTEGER NOT NULL,
  sell_cents       INTEGER NOT NULL CHECK (sell_cents >= 0),
  bought_at        TEXT NOT NULL,
  sold_at          TEXT NOT NULL,
  note             TEXT
);
CREATE INDEX sales_owner ON sales (guild_id, user_id);

CREATE TABLE alerts (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  guild_id         TEXT NOT NULL,
  user_id          TEXT NOT NULL,
  market_hash_name TEXT NOT NULL,
  version          TEXT NOT NULL DEFAULT '',
  type             TEXT NOT NULL CHECK (type IN ('sube_pct', 'baja_pct', 'sube_a', 'baja_a')),
  threshold        INTEGER NOT NULL, -- céntimos, o centésimas de punto porcentual
  base_cents       INTEGER,          -- precio de referencia de los porcentajes
  triggered        INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX alerts_owner ON alerts (guild_id, user_id);
