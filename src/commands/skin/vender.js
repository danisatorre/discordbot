import { toCents } from '../../services/dinero.js';
import { formatEuros, formatGain, today } from '../../utils/formato.js';
import { UserError } from '../../utils/user-error.js';
import { MAX_EUROS, MAX_QUANTITY, gainColor, ownSkinOption, panel, readOwn, skinName, suggestOwn } from './comun.js';

export const define = (sub) =>
  sub
    .setName('vender')
    .setDescription('Marca una skin como vendida y calcula el beneficio')
    .addIntegerOption(ownSkinOption)
    .addNumberOption((o) => o.setName('precio').setDescription('Lo que has recibido por unidad, en euros').setRequired(true).setMinValue(0).setMaxValue(MAX_EUROS))
    .addIntegerOption((o) => o.setName('cantidad').setDescription('Por defecto, todas').setMinValue(1).setMaxValue(MAX_QUANTITY));

export const autocomplete = suggestOwn;

export async function execute(interaction, ctx) {
  const skin = readOwn(interaction, ctx);
  const sellCents = toCents(interaction.options.getNumber('precio', true));
  const quantity = interaction.options.getInteger('cantidad') ?? undefined;
  const sale = ctx.skins.sell(interaction.user.id, skin.id, { quantity, sellCents, soldAt: today() });
  if (!sale) throw new UserError(`Solo tienes ${skin.quantity} de esa skin.`);
  const embed = panel(ctx, '💰 Skin vendida', gainColor(sale.diff))
    .setDescription(`**${skinName(skin)}** ×${sale.sold}${sale.left ? `\nTe quedan ${sale.left}.` : ''}`)
    .addFields(
      { name: 'Compra', value: formatEuros(sale.invested), inline: true },
      { name: 'Venta', value: formatEuros(sale.value), inline: true },
      { name: 'Beneficio', value: formatGain(sale.diff, sale.pct), inline: true },
    );
  await interaction.reply({ embeds: [embed] });
}
