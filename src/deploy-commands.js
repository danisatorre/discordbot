import { REST, Routes } from 'discord.js';
import { ConfigError, loadConfig } from './config.js';
import { loadCommands } from './loader.js';
import { logger } from './utils/logger.js';

try {
  const { token, clientId, guildId } = loadConfig();
  const { commands } = await loadCommands();
  const body = [...commands.values()].map((c) => c.data.toJSON());
  await new REST().setToken(token).put(Routes.applicationGuildCommands(clientId, guildId), { body });
  logger.info(`Comandos registrados: ${body.map((c) => `/${c.name}`).join(', ')}`);
} catch (err) {
  if (err instanceof ConfigError) logger.error(err.message);
  else if (err.status === 401) logger.error('Discord rechaza DISCORD_TOKEN. Genera otro en el Developer Portal.');
  else if (err.code === 50001) logger.error('El bot no está en ese servidor, o CLIENT_ID o GUILD_ID no son correctos.');
  else logger.error('No se pudieron registrar los comandos', err);
  process.exitCode = 1;
}
