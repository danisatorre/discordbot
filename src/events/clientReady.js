import { Events } from 'discord.js';
import { startActivity } from '../services/actividad.js';
import { checkAlerts } from '../services/avisos-precio.js';
import { logger } from '../utils/logger.js';

export default {
  name: Events.ClientReady,
  once: true,
  async execute(ctx, client) {
    logger.info(`Conectado como ${client.user.tag}`);
    ctx.stopTimers = startActivity(ctx);
    const guild = client.guilds.cache.get(ctx.config.guildId);
    if (!guild) {
      logger.warn('El bot no está en el servidor de GUILD_ID. Invítalo con el enlace del README y reinícialo.');
      return;
    }
    // Con todos los miembros en memoria se sabe cuándo entró quien se vaya
    try {
      await guild.members.fetch();
      ctx.membersLoaded = true;
    } catch (err) {
      logger.warn('No se pudo cargar la lista de miembros', err);
    }
    // Las que quedaran pendientes al apagar, y después tras cada descarga
    await checkAlerts(ctx);
    if (!ctx.stopping) ctx.prices.start(() => checkAlerts(ctx));
  },
};
