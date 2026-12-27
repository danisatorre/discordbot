import { displayName } from '../../services/precios.js';
import { catalogOption, panel, priceText, readCatalog, suggestCatalog } from './comun.js';

export const define = (sub) => sub.setName('precio').setDescription('Precio actual de cualquier skin').addStringOption(catalogOption);

export const autocomplete = suggestCatalog;

export async function execute(interaction, ctx) {
  const { name, version } = readCatalog(interaction, ctx);
  const embed = panel(ctx, displayName(name, version)).setDescription(`## ${priceText(ctx.prices.get(name, version))}`);
  await interaction.reply({ embeds: [embed] });
}
