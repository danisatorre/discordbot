import { EmbedBuilder, InteractionContextType, SlashCommandBuilder } from 'discord.js';
import { COLORS } from '../config.js';
import { formatNumber } from '../utils/formato.js';
import { isMember, medal } from '../utils/miembros.js';
import { pageButtons, pageHandler, paginate } from '../utils/paginas.js';

const PAGE_SIZE = 10;

function render(ctx, ownerId, page) {
  const all = ctx.levels.ranking(isMember(ctx));
  const view = paginate(all, page, PAGE_SIZE);
  const mine = all.find((r) => r.userId === ownerId);
  const lines = view.items.map((r) => `${medal(r.position)} <@${r.userId}> · nivel **${r.level}** · ${formatNumber(r.total)} XP`);
  const embed = new EmbedBuilder()
    .setColor(COLORS.level)
    .setTitle('🏆 Clasificación por niveles')
    .setDescription(lines.join('\n') || 'Todavía no hay nadie con XP.');
  if (mine) embed.setFooter({ text: `Tu posición: ${mine.position} de ${all.length}` });
  return { embeds: [embed], components: pageButtons('ranking', ownerId, view) };
}

export default {
  data: new SlashCommandBuilder()
    .setName('ranking')
    .setDescription('Clasificación de niveles del servidor')
    .setContexts(InteractionContextType.Guild),
  execute: (interaction, ctx) => interaction.reply(render(ctx, interaction.user.id, 0)),
  buttons: { ranking: pageHandler(render) },
};
