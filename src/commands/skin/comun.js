// Piezas compartidas por los subcomandos de /skin
import { EmbedBuilder } from 'discord.js';
import { COLORS } from '../../config.js';
import { displayName, splitKey } from '../../services/precios.js';
import { formatDateTime, formatEuros } from '../../utils/formato.js';
import { UserError } from '../../utils/user-error.js';

export const MAX_EUROS = 1_000_000;
export const MAX_QUANTITY = 10_000;

const cut = (text) => (text.length > 100 ? `${text.slice(0, 99)}…` : text);

export const skinName = (row) => displayName(row.market_hash_name, row.version);
export const priceText = (price) => (price ? `${formatEuros(price.cents)}${price.estimated ? ' (estimado)' : ''}` : 'sin precio');
export const pricesDate = (ctx) =>
  ctx.prices.updatedAt ? `Precios de Skinport del ${formatDateTime(ctx.prices.updatedAt)}` : 'Aún no hay precios descargados';

export const panel = (ctx, title, color = COLORS.info) => new EmbedBuilder().setColor(color).setTitle(title).setFooter({ text: pricesDate(ctx) });
export const gainColor = (cents) => (cents > 0 ? COLORS.gain : cents < 0 ? COLORS.loss : COLORS.info);

export const catalogOption = (o) =>
  o.setName('nombre').setDescription('Escribe parte del nombre y elige. Ejemplo: ak redline ft').setRequired(true).setAutocomplete(true);
export const ownSkinOption = (o) =>
  o.setName('skin').setDescription('Elige una de tus skins').setRequired(true).setAutocomplete(true);

export const suggestCatalog = (interaction, ctx) =>
  ctx.prices.search(interaction.options.getFocused()).map((key) => {
    const { name, version } = splitKey(key);
    return { name: cut(displayName(name, version)), value: key };
  });

// Opciones con número como valor, filtradas por lo que se va escribiendo
export function suggestRows(interaction, rows, label) {
  const words = interaction.options.getFocused().toLowerCase().split(/\s+/).filter(Boolean);
  return rows
    .map((row) => ({ name: cut(label(row)), value: row.id }))
    .filter(({ name }) => words.every((w) => name.toLowerCase().includes(w)))
    .slice(0, 25);
}

export const suggestOwn = (interaction, ctx) =>
  suggestRows(interaction, ctx.skins.list(interaction.user.id), (s) => `#${s.id} ×${s.quantity} ${skinName(s)} (${formatEuros(s.buy_cents)})`);

export function readCatalog(interaction, ctx) {
  if (!ctx.prices.size) throw new UserError('Todavía no hay precios. Inténtalo dentro de unos minutos.');
  const found = ctx.prices.resolve(interaction.options.getString('nombre', true));
  if (!found) throw new UserError('No conozco esa skin. Elige una de las sugerencias; si es Doppler, con su fase.');
  return found;
}

export function readOwn(interaction, ctx) {
  const skin = ctx.skins.get(interaction.user.id, interaction.options.getInteger('skin', true));
  if (!skin) throw new UserError('No encuentro esa skin entre las tuyas. Elige una de las sugerencias.');
  return skin;
}
