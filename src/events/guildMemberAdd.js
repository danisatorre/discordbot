import { Events } from 'discord.js';
import { welcomePanel } from '../services/bienvenida.js';
import { sendToConfigured } from '../utils/canales.js';

export default {
  name: Events.GuildMemberAdd,
  async execute(ctx, member) {
    if (member.guild.id !== ctx.config.guildId) return;
    await sendToConfigured(ctx, 'bienvenida', welcomePanel(member, ctx.settings.get('bienvenida').message));
  },
};
