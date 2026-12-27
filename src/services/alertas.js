// Alertas de precio. Este módulo no depende de Discord: recibe la función que avisa.
export const MAX_ALERTS = 25; // por usuario

export const isPercent = (type) => type.endsWith('_pct');

// ¿Se cumple con este precio? Todo en enteros: los porcentajes van en centésimas.
export function isMet({ type, threshold, base_cents: base }, cents) {
  switch (type) {
    case 'sube_a': return cents >= threshold;
    case 'baja_a': return cents <= threshold;
    case 'sube_pct': return cents * 10_000 >= base * (10_000 + threshold);
    case 'baja_pct': return cents * 10_000 <= base * (10_000 - threshold);
    default: throw new Error(`Tipo de alerta desconocido: ${type}`);
  }
}

// Qué hacer con una alerta: 'base' (fijar referencia), 'fire', 'rearm' o null
export function decide(alert, price) {
  if (!price || price.estimated) return null; // un precio estimado no dice nada fiable
  if (isPercent(alert.type) && alert.base_cents === null) return 'base';
  const met = isMet(alert, price.cents);
  if (met && !alert.triggered) return 'fire';
  if (!met && alert.triggered) return 'rearm';
  return null;
}

export function createAlerts({ db, guildId, prices, logger }) {
  const sql = {
    add: db.prepare(`INSERT INTO alerts (guild_id, user_id, market_hash_name, version, type, threshold, base_cents, triggered)
      VALUES (@guildId, @userId, @name, @version, @type, @threshold, @base, @triggered)`),
    list: db.prepare('SELECT * FROM alerts WHERE guild_id = ? AND user_id = ? ORDER BY id'),
    all: db.prepare('SELECT * FROM alerts WHERE guild_id = ? ORDER BY id'),
    remove: db.prepare('DELETE FROM alerts WHERE id = ? AND guild_id = ? AND user_id = ?'),
    triggered: db.prepare('UPDATE alerts SET triggered = ? WHERE id = ?'),
    base: db.prepare('UPDATE alerts SET base_cents = ? WHERE id = ?'),
  };
  let queue = Promise.resolve();

  async function run(notify) {
    for (const alert of sql.all.all(guildId)) {
      const price = prices.get(alert.market_hash_name, alert.version);
      const action = decide(alert, price);
      if (action === 'base') sql.base.run(price.cents, alert.id);
      else if (action === 'rearm') sql.triggered.run(0, alert.id);
      else if (action === 'fire') {
        try {
          // Si no se ha podido avisar, queda pendiente para la próxima revisión
          if (await notify(alert, price)) sql.triggered.run(1, alert.id);
        } catch (err) {
          logger.error(`Fallo al avisar de la alerta ${alert.id}`, err);
        }
      }
    }
  }

  return {
    list: (userId) => sql.list.all(guildId, userId),
    remove: (userId, id) => sql.remove.run(id, guildId, userId).changes > 0,

    // Si la condición ya se cumple al crearla, espera a que deje de cumplirse
    add({ userId, name, version, type, threshold }) {
      const price = prices.get(name, version);
      const real = price && !price.estimated ? price.cents : null;
      const base = isPercent(type) ? real : null;
      const triggered = !isPercent(type) && real !== null && isMet({ type, threshold }, real);
      const { lastInsertRowid } = sql.add.run({ guildId, userId, name, version, type, threshold, base, triggered: +triggered });
      return { id: Number(lastInsertRowid), base, triggered, price };
    },

    // Las revisiones van de una en una, para no avisar dos veces de lo mismo
    check(notify) {
      queue = queue.then(() => run(notify)).catch((err) => logger.error('Fallo al revisar las alertas', err));
      return queue;
    },
  };
}
