import { EmbedBuilder, InteractionContextType, SlashCommandBuilder } from 'discord.js';
import { COLORS } from '../config.js';
import { formatNumber } from '../utils/formato.js';
import { isMember } from '../utils/miembros.js';
import { UserError } from '../utils/user-error.js';

const BAR = 14;

export function progressBar(current, needed) {
  const filled = Math.floor((current / needed) * BAR);
  return `${'🟩'.repeat(filled)}${'⬛'.repeat(BAR - filled)} ${Math.floor((current / needed) * 100)} %`;
}

export default {
  data: new SlashCommandBuilder()
    .setName('nivel')
    .setDescription('Nivel y XP de un miembro')
    .setContexts(InteractionContextType.Guild)
    .addUserOption((o) => o.setName('usuario').setDescription('Por defecto, tú')),

  async execute(interaction, ctx) {
    const user = interaction.options.getUser('usuario') ?? interaction.user;
    if (user.bot) throw new UserError('Los bots no ganan XP.');
    const { level, current, needed, total } = ctx.levels.get(user.id);
    const position = ctx.levels.ranking(isMember(ctx)).find((r) => r.userId === user.id)?.position;
    const embed = new EmbedBuilder()
      .setColor(COLORS.level)
      .setAuthor({ name: user.displayName, iconURL: user.displayAvatarURL() })
      .setTitle(`Nivel ${level}`)
      .setDescription(`${progressBar(current, needed)}\n${formatNumber(current)} / ${formatNumber(needed)} XP para el nivel ${level + 1}`)
      .addFields(
        { name: 'XP total', value: formatNumber(total), inline: true },
        { name: 'Posición', value: position ? `N.º ${position}` : 'Sin clasificar', inline: true },
      );
    await interaction.reply({ embeds: [embed] });
  },
};
