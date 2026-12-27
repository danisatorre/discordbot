// Skins de cada usuario. Este módulo no depende de Discord.
import { percent, profit } from './dinero.js';

const sum = (rows, pick) => rows.reduce((total, row) => total + pick(row), 0);

// Totales de una colección. Lo que no tiene precio cuenta como invertido, pero no
// entra en el balance: parecería una pérdida total.
export function summarize(skins, sales) {
  const priced = skins.filter((s) => s.current);
  const value = sum(priced, (s) => s.current.value);
  const pricedCost = sum(priced, (s) => s.current.invested);
  const soldCost = sum(sales, (s) => s.buy_cents * s.quantity);
  const realized = sum(sales, (s) => (s.sell_cents - s.buy_cents) * s.quantity);
  const unrealized = value - pricedCost;
  const total = unrealized + realized;
  return {
    units: sum(skins, (s) => s.quantity),
    invested: sum(skins, (s) => s.buy_cents * s.quantity),
    value,
    unrealized,
    unrealizedPct: percent(unrealized, pricedCost),
    realized,
    realizedPct: percent(realized, soldCost),
    total,
    totalPct: percent(total, pricedCost + soldCost),
    unpriced: skins.length - priced.length,
    estimated: priced.filter((s) => s.price.estimated).length,
  };
}

export function createSkins({ db, guildId, prices }) {
  const sql = {
    add: db.prepare(`INSERT INTO skins (guild_id, user_id, market_hash_name, version, quantity, buy_cents, bought_at, note)
      VALUES (@guildId, @userId, @name, @version, @quantity, @buyCents, @boughtAt, @note)`),
    get: db.prepare('SELECT * FROM skins WHERE id = ? AND guild_id = ? AND user_id = ?'),
    list: db.prepare('SELECT * FROM skins WHERE guild_id = ? AND user_id = ? ORDER BY id DESC'),
    take: db.prepare('UPDATE skins SET quantity = quantity - ? WHERE id = ?'),
    remove: db.prepare('DELETE FROM skins WHERE id = ? AND guild_id = ? AND user_id = ?'),
    addSale: db.prepare(`INSERT INTO sales (guild_id, user_id, market_hash_name, version, quantity, buy_cents, sell_cents, bought_at, sold_at, note)
      VALUES (@guild_id, @user_id, @market_hash_name, @version, @sold, @buy_cents, @sellCents, @bought_at, @soldAt, @note)`),
    sales: db.prepare('SELECT * FROM sales WHERE guild_id = ? AND user_id = ?'),
    users: db.prepare('SELECT user_id FROM skins WHERE guild_id = ? UNION SELECT user_id FROM sales WHERE guild_id = ?'),
  };

  function withPrice(skin) {
    const price = prices.get(skin.market_hash_name, skin.version);
    return { ...skin, price, current: price && profit(skin.buy_cents, price.cents, skin.quantity) };
  }

  const get = (userId, id) => sql.get.get(id, guildId, userId) ?? null;
  const list = (userId) => sql.list.all(guildId, userId).map(withPrice);
  const summary = (userId) => summarize(list(userId), sql.sales.all(guildId, userId));

  return {
    get,
    list,
    summary,
    add: (skin) => Number(sql.add.run({ guildId, note: null, ...skin }).lastInsertRowid),
    remove: (userId, id) => sql.remove.run(id, guildId, userId).changes > 0,

    // Vende todas las unidades o solo algunas. Devuelve null si no es suya o no tiene tantas.
    sell: db.transaction((userId, id, { quantity, sellCents, soldAt }) => {
      const skin = get(userId, id);
      const sold = quantity ?? skin?.quantity;
      if (!skin || sold > skin.quantity) return null;
      sql.addSale.run({ ...skin, sold, sellCents, soldAt });
      if (sold === skin.quantity) sql.remove.run(id, guildId, userId);
      else sql.take.run(sold, id);
      return { skin, sold, left: skin.quantity - sold, ...profit(skin.buy_cents, sellCents, sold) };
    }),

    // Por ganancia total, contando las ventas
    ranking: (include = () => true) =>
      sql.users
        .all(guildId, guildId)
        .filter((r) => include(r.user_id))
        .map((r) => ({ userId: r.user_id, ...summary(r.user_id) }))
        .sort((a, b) => b.total - a.total)
        .map((r, i) => ({ ...r, position: i + 1 })),
  };
}
