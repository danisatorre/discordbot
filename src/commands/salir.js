import { InteractionContextType, MessageFlags, SlashCommandBuilder } from 'discord.js';
import { UserError } from '../utils/user-error.js';

export default {
  data: new SlashCommandBuilder()
    .setName('salir')
    .setDescription('Abandono la llamada')
    .setContexts(InteractionContextType.Guild),

  async execute(interaction, ctx) {
    if (!ctx.voice.channelId) throw new UserError('No estoy en ninguna llamada.');
    ctx.voice.leave();
    await interaction.reply({ content: '👋 He salido de la llamada.', flags: MessageFlags.Ephemeral });
  },
};
