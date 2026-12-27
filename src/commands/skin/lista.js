import { escapeMarkdown } from 'discord.js';
import { formatEuros, formatGain, formatIsoDate } from '../../utils/formato.js';
import { pageButtons, pageHandler, paginate } from '../../utils/paginas.js';
import { panel, priceText, skinName } from './comun.js';

const PAGE_SIZE = 6;

export const define = (sub) =>
  sub
    .setName('lista')
    .setDescription('Tus skins o las de otra persona')
    .addUserOption((o) => o.setName('usuario').setDescription('Por defecto, tú'));

function describe(skin) {
  const lines = [
    `**#${skin.id} ${skinName(skin)}** ×${skin.quantity}`,
    `Compra ${formatEuros(skin.buy_cents)} (${formatIsoDate(skin.bought_at)}) · Ahora ${priceText(skin.price)}`,
  ];
  if (skin.current) lines.push(formatGain(skin.current.diff, skin.current.pct));
  if (skin.note) lines.push(`📝 ${escapeMarkdown(skin.note)}`);
  return lines.join('\n');
}

function render(ctx, ownerId, page, userId) {
  const skins = ctx.skins.list(userId);
  const view = paginate(skins, page, PAGE_SIZE);
  const embed = panel(ctx, `🎒 Colección (${skins.length})`)
    .setDescription(`<@${userId}>\n\n${view.items.map(describe).join('\n\n') || 'No tiene ninguna skin guardada.'}`);
  return { embeds: [embed], components: pageButtons('skin-lista', ownerId, view, userId) };
}

export async function execute(interaction, ctx) {
  const user = interaction.options.getUser('usuario') ?? interaction.user;
  await interaction.reply(render(ctx, interaction.user.id, 0, user.id));
}

export const buttons = { 'skin-lista': pageHandler(render) };
