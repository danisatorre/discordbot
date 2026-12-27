import { Events } from 'discord.js';
import { logger } from '../utils/logger.js';

export default {
  name: Events.ClientReady,
  once: true,
  async execute(ctx, client) {
    logger.info(`Conectado como ${client.user.tag}`);
    const guild = client.guilds.cache.get(ctx.config.guildId);
    if (!guild) {
      logger.warn('El bot no está en el servidor de GUILD_ID. Invítalo con el enlace del README.');
    }
  },
};
