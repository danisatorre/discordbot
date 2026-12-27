CREATE TABLE levels (
  guild_id TEXT NOT NULL,
  user_id  TEXT NOT NULL,
  xp       INTEGER NOT NULL, -- total acumulada
  PRIMARY KEY (guild_id, user_id)
) WITHOUT ROWID;

CREATE TABLE level_roles (
  guild_id TEXT NOT NULL,
  level    INTEGER NOT NULL,
  role_id  TEXT NOT NULL,
  PRIMARY KEY (guild_id, level)
) WITHOUT ROWID;
