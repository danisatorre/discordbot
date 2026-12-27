import { ChannelType, EmbedBuilder } from 'discord.js';
import { COLORS } from '../../config.js';
import { missingSendPermissions } from '../../utils/canales.js';
import { UserError } from '../../utils/user-error.js';

export const addChannelOptions = (sub) =>
  sub
    .addChannelOption((o) => o.setName('canal').setDescription('Canal donde se publicará').addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement))
    .addBooleanOption((o) => o.setName('activar').setDescription('Activar o desactivar los avisos'));

// Cambios de canal y de activación pedidos en el comando. Elegir canal también activa.
export function readChannelChanges(interaction, current) {
  const channel = interaction.options.getChannel('canal');
  const enabled = interaction.options.getBoolean('activar');
  const changes = {};
  if (channel) {
    const missing = missingSendPermissions(channel, interaction.guild.members.me);
    if (missing.length) throw new UserError(`Me faltan permisos en ${channel}: **${missing.join(', ')}**.`);
    changes.channelId = channel.id;
    changes.enabled = true;
  }
  if (enabled !== null) changes.enabled = enabled;
  if (changes.enabled && !channel && !current.channelId) throw new UserError('Elige primero un canal con la opción `canal`.');
  return changes;
}

export const statePanel = (title, state, extra = []) =>
  new EmbedBuilder()
    .setColor(COLORS.info)
    .setTitle(`⚙️ ${title}`)
    .addFields(
      { name: 'Estado', value: state.enabled ? '✅ Activado' : '⛔ Desactivado', inline: true },
      { name: 'Canal', value: state.channelId ? `<#${state.channelId}>` : 'Sin elegir', inline: true },
      ...extra,
    );
