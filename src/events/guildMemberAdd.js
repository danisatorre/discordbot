import { Events } from 'discord.js';
import { syncLevelRoles } from '../services/actividad.js';
import { welcomePanel } from '../services/bienvenida.js';
import { sendToConfigured } from '../utils/canales.js';

export default {
  name: Events.GuildMemberAdd,
  async execute(ctx, member) {
    if (member.guild.id !== ctx.config.guildId) return;
    await sendToConfigured(ctx, 'bienvenida', welcomePanel(member, ctx.settings.get('bienvenida').message));
    await syncLevelRoles(ctx, member); // quien vuelve recupera los roles de su nivel
  },
};
