// Ajustes del servidor (canales, mensajes…). Se leen de la memoria y solo se
// escribe en disco al cambiarlos.
export function createSettings({ db, guildId }) {
  const save = db.prepare(`INSERT INTO settings (guild_id, key, value) VALUES (?, ?, ?)
    ON CONFLICT (guild_id, key) DO UPDATE SET value = excluded.value`);
  const cache = new Map(
    db.prepare('SELECT key, value FROM settings WHERE guild_id = ?').all(guildId).map((r) => [r.key, JSON.parse(r.value)]),
  );
  return {
    get: (key) => cache.get(key) ?? {},
    update(key, changes) {
      const next = { ...cache.get(key), ...changes };
      save.run(guildId, key, JSON.stringify(next));
      cache.set(key, next);
      return next;
    },
  };
}
