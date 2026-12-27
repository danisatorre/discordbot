import { InteractionContextType, MessageFlags, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { JOIN_COMMAND } from '../config.js';
import { UserError } from '../utils/user-error.js';

function checkAccess(channel, me) {
  const perms = channel.permissionsFor(me);
  const missing = [];
  if (!perms?.has(PermissionFlagsBits.ViewChannel)) missing.push('Ver canal');
  if (!perms?.has(PermissionFlagsBits.Connect)) missing.push('Conectar');
  if (missing.length) throw new UserError(`No puedo entrar en ${channel}: me falta el permiso **${missing.join('** y **')}**.`);
  const full = channel.userLimit > 0 && channel.members.size >= channel.userLimit;
  if (full && !perms.has(PermissionFlagsBits.MoveMembers)) throw new UserError(`${channel} está lleno.`);
}

export default {
  data: new SlashCommandBuilder()
    .setName(JOIN_COMMAND)
    .setDescription('Me uno a tu canal de voz')
    .setContexts(InteractionContextType.Guild),

  async execute(interaction, ctx) {
    const channel = interaction.member.voice?.channel;
    if (!channel) throw new UserError('Entra primero en un canal de voz y vuelve a intentarlo.');
    const me = interaction.guild.members.me;
    if (ctx.voice.channelId === channel.id && me.voice.channelId === channel.id) {
      throw new UserError(`Ya estoy en ${channel}.`);
    }
    checkAccess(channel, me);
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    if (!(await ctx.voice.join(channel.id))) throw new UserError(`No he conseguido conectarme a ${channel}. Inténtalo de nuevo.`);
    await interaction.editReply(`🎧 Estoy en ${channel}. Usa \`/salir\` para que me vaya.`);
  },
};
