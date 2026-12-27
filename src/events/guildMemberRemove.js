import { Events } from 'discord.js';
import { goodbyePanel } from '../services/bienvenida.js';
import { sendToConfigured } from '../utils/canales.js';

export default {
  name: Events.GuildMemberRemove,
  async execute(ctx, member) {
    // Si se expulsa al propio bot ya no hay dónde escribir
    if (member.guild.id !== ctx.config.guildId || member.id === ctx.client.user.id) return;
    await sendToConfigured(ctx, 'salida', goodbyePanel(member, ctx.settings.get('salida').message));
  },
};
