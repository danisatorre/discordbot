import { escapeMarkdown } from 'discord.js';
import { profit, toCents } from '../../services/dinero.js';
import { displayName } from '../../services/precios.js';
import { formatEuros, formatGain, formatIsoDate, parseDate, today } from '../../utils/formato.js';
import { UserError } from '../../utils/user-error.js';
import { MAX_EUROS, MAX_QUANTITY, catalogOption, panel, priceText, readCatalog, suggestCatalog } from './comun.js';

export const define = (sub) =>
  sub
    .setName('añadir')
    .setDescription('Añade una skin a tu colección')
    .addStringOption(catalogOption)
    .addNumberOption((o) => o.setName('precio').setDescription('Precio de compra por unidad, en euros').setRequired(true).setMinValue(0).setMaxValue(MAX_EUROS))
    .addStringOption((o) => o.setName('fecha').setDescription('Fecha de compra, DD/MM/AAAA. Por defecto, hoy').setMaxLength(10))
    .addIntegerOption((o) => o.setName('cantidad').setDescription('Por defecto, 1').setMinValue(1).setMaxValue(MAX_QUANTITY))
    .addStringOption((o) => o.setName('nota').setDescription('Lo que quieras recordar').setMaxLength(200));

export const autocomplete = suggestCatalog;

export async function execute(interaction, ctx) {
  const { name, version } = readCatalog(interaction, ctx);
  const dateText = interaction.options.getString('fecha');
  const boughtAt = dateText ? parseDate(dateText) : today();
  if (!boughtAt) throw new UserError('La fecha debe ser válida y tener el formato DD/MM/AAAA.');
  if (boughtAt > today()) throw new UserError('La fecha de compra no puede ser futura.');
  const buyCents = toCents(interaction.options.getNumber('precio', true));
  const quantity = interaction.options.getInteger('cantidad') ?? 1;
  const note = interaction.options.getString('nota');
  const id = ctx.skins.add({ userId: interaction.user.id, name, version, quantity, buyCents, boughtAt, note });

  const price = ctx.prices.get(name, version);
  const embed = panel(ctx, '✅ Skin añadida')
    .setDescription(`**${displayName(name, version)}** ×${quantity}`)
    .addFields(
      { name: 'Compra', value: `${formatEuros(buyCents)} · ${formatIsoDate(boughtAt)}`, inline: true },
      { name: 'Precio actual', value: priceText(price), inline: true },
    );
  if (price) {
    const { diff, pct } = profit(buyCents, price.cents, quantity);
    embed.addFields({ name: 'Ganancia', value: formatGain(diff, pct), inline: true });
  }
  if (note) embed.addFields({ name: 'Nota', value: escapeMarkdown(note) });
  await interaction.reply({ content: `Guardada con el número **#${id}**.`, embeds: [embed] });
}
