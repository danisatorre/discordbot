import { Client, Events, GatewayIntentBits, Options, Partials } from 'discord.js';
import { ConfigError, DB_FILE, EXIT_CONFIG, PRICES_CACHE, PRICES_SEED, SHUTDOWN_TIMEOUT, loadConfig } from './config.js';
import { loadCommands, registerEvents } from './loader.js';
import { createSettings } from './services/ajustes.js';
import { createAlerts } from './services/alertas.js';
import { openDatabase } from './services/db.js';
import { createLevels } from './services/niveles.js';
import { createPrices } from './services/precios.js';
import { createSkins } from './services/skins.js';
import { createVoice } from './services/voz.js';
import { logger } from './utils/logger.js';

const ctx = { stopping: false };

// Cada paso va por separado: si uno falla, los demás se hacen igualmente.
const shutdownSteps = [
  ['detener los temporizadores', () => ctx.stopTimers?.()],
  ['detener los precios', () => ctx.prices?.stop()],
  ['guardar la XP', () => ctx.levels?.flush()],
  ['salir de la llamada', () => ctx.voice?.leave()],
  ['cerrar la base de datos', () => ctx.db?.close()],
  ['desconectar el cliente', () => ctx.client?.destroy()],
];

async function shutdown(reason, code = 0) {
  if (ctx.stopping) return;
  ctx.stopping = true;
  logger.info(`Apagando (${reason})…`);
  setTimeout(() => process.exit(code || 1), SHUTDOWN_TIMEOUT).unref();
  for (const [name, step] of shutdownSteps) {
    try {
      await step();
    } catch (err) {
      logger.error(`No se pudo ${name}`, err);
    }
  }
  process.exit(code);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('message', (msg) => msg === 'shutdown' && shutdown('pm2')); // pm2 en Windows
process.on('unhandledRejection', (err) => logger.error('Promesa sin controlar', err));
process.on('uncaughtException', (err) => {
  logger.error('Error sin controlar', err);
  shutdown('error grave', 1);
});

async function main() {
  ctx.config = loadConfig();
  const { guildId } = ctx.config;
  Object.assign(ctx, await loadCommands());
  ctx.db = openDatabase(DB_FILE);
  ctx.settings = createSettings({ db: ctx.db, guildId });
  ctx.levels = createLevels({ db: ctx.db, guildId });
  ctx.prices = createPrices({ seedFile: PRICES_SEED, cacheFile: PRICES_CACHE, logger });
  ctx.skins = createSkins({ db: ctx.db, guildId, prices: ctx.prices });
  ctx.alerts = createAlerts({ db: ctx.db, guildId, prices: ctx.prices, logger });
  ctx.client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMembers,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.GuildVoiceStates,
    ],
    partials: [Partials.GuildMember], // para recibir la salida de quien no esté en caché
    makeCache: Options.cacheWithLimits({ ...Options.DefaultMakeCacheSettings, MessageManager: 0 }), // el bot no relee mensajes
    allowedMentions: { parse: [] }, // nadie recibe avisos salvo que se indique en el mensaje
  });
  ctx.voice = createVoice({ logger, getGuild: () => ctx.client.guilds.cache.get(guildId) });
  ctx.client.on(Events.Error, (err) => logger.error('Error del cliente de Discord', err));
  await registerEvents(ctx);
  await ctx.client.login(ctx.config.token);
}

function explain(err) {
  if (err instanceof ConfigError) return err.message;
  if (err.code === 'TokenInvalid' || err.status === 401) return 'Discord rechaza DISCORD_TOKEN. Genera otro en el Developer Portal y ponlo en .env.';
  if (/disallowed intents/i.test(err.message)) return 'Activa «Server Members Intent» en el Developer Portal (Bot > Privileged Gateway Intents).';
  return null;
}

main().catch((err) => {
  const help = explain(err);
  if (help) logger.error(help);
  else logger.error('No se pudo arrancar', err);
  shutdown('fallo al arrancar', help ? EXIT_CONFIG : 1);
});
