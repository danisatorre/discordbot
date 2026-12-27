// Niveles por actividad. La XP vive en memoria y flush() la guarda en SQLite.
export const MESSAGE_XP = { min: 15, max: 25 };
export const MESSAGE_COOLDOWN = 60_000;
export const VOICE_XP = 10; // por minuto

// XP para pasar del nivel n al siguiente
export const xpForNext = (n) => 5 * n ** 2 + 50 * n + 100;

// Nivel que corresponde a una XP total, con lo que se lleva y lo que pide el siguiente
export function progress(totalXp) {
  let level = 0;
  let current = totalXp;
  while (current >= xpForNext(level)) current -= xpForNext(level++);
  return { level, current, needed: xpForNext(level) };
}

// Usuarios que ganan XP de voz. Cada canal es { afk, members: [{ id, bot, deaf }] }
export function voiceEarners(channels) {
  return channels.flatMap(({ afk, members }) => {
    const people = members.filter((m) => !m.bot);
    return afk || people.length < 2 ? [] : people.filter((m) => !m.deaf).map((m) => m.id);
  });
}

export function createLevels({ db, guildId, now = Date.now, random = Math.random }) {
  const save = db.prepare(`INSERT INTO levels (guild_id, user_id, xp) VALUES (?, ?, ?)
    ON CONFLICT (guild_id, user_id) DO UPDATE SET xp = excluded.xp`);
  const saveRole = db.prepare(`INSERT INTO level_roles (guild_id, level, role_id) VALUES (?, ?, ?)
    ON CONFLICT (guild_id, level) DO UPDATE SET role_id = excluded.role_id`);
  const deleteRole = db.prepare('DELETE FROM level_roles WHERE guild_id = ? AND level = ?');

  const xp = new Map(db.prepare('SELECT user_id, xp FROM levels WHERE guild_id = ?').all(guildId).map((r) => [r.user_id, r.xp]));
  const roles = new Map(db.prepare('SELECT level, role_id FROM level_roles WHERE guild_id = ?').all(guildId).map((r) => [r.level, r.role_id]));
  const dirty = new Set();
  const lastMessage = new Map();

  function add(userId, amount) {
    const before = xp.get(userId) ?? 0;
    const after = before + amount;
    xp.set(userId, after);
    dirty.add(userId);
    const level = progress(after).level;
    return { userId, level, leveledUp: level > progress(before).level };
  }

  return {
    add,
    get: (userId) => {
      const total = xp.get(userId) ?? 0;
      return { total, ...progress(total) };
    },

    // null si aún no ha pasado la espera entre mensajes
    addMessage(userId) {
      const time = now();
      if (time - (lastMessage.get(userId) ?? -Infinity) < MESSAGE_COOLDOWN) return null;
      lastMessage.set(userId, time);
      const { min, max } = MESSAGE_XP;
      return add(userId, min + Math.floor(random() * (max - min + 1)));
    },

    // Una sola transacción, y ninguna escritura si nadie ha ganado XP
    flush() {
      if (!dirty.size) return 0;
      db.transaction(() => {
        for (const userId of dirty) save.run(guildId, userId, xp.get(userId));
      })();
      const saved = dirty.size;
      dirty.clear();
      return saved;
    },

    // De más a menos XP. `include` deja fuera a quien ya no está en el servidor
    ranking: (include = () => true) =>
      [...xp]
        .filter(([userId]) => include(userId))
        .sort((a, b) => b[1] - a[1])
        .map(([userId, total], i) => ({ userId, position: i + 1, total, ...progress(total) })),

    setRole(level, roleId) {
      saveRole.run(guildId, level, roleId);
      roles.set(level, roleId);
    },
    removeRole(level) {
      deleteRole.run(guildId, level);
      return roles.delete(level);
    },
    roles: () => [...roles].sort((a, b) => a[0] - b[0]).map(([level, roleId]) => ({ level, roleId })),
  };
}
