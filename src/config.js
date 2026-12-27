import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DATA_DIR = path.join(ROOT, 'data');
export const DB_FILE = path.join(DATA_DIR, 'bot.db');
export const PRICES_CACHE = path.join(DATA_DIR, 'prices-cache.json');
export const PRICES_SEED = path.join(DATA_DIR, 'prices-seed.json');

// Nombre del comando que mete al bot en la llamada. Si lo cambias, ejecuta
// después: npm run deploy-commands
export const JOIN_COMMAND = 'sumajestad';

export const EMPTY_CALL_TIMEOUT = 5 * 60_000;
export const TICK_INTERVAL = 60_000; // XP de voz y volcado a SQLite
export const SHUTDOWN_TIMEOUT = 8_000; // menor que el kill_timeout de pm2
export const EXIT_CONFIG = 78; // pm2 no reinicia con este código

export const COLORS = {
  welcome: 0x57f287,
  goodbye: 0xed4245,
  info: 0x5865f2,
  level: 0xfee75c,
  gain: 0x57f287,
  loss: 0xed4245,
};

export class ConfigError extends Error {}

export function validateEnv(env) {
  const problems = [];
  const read = (name) => (env[name] ?? '').trim();
  const token = read('DISCORD_TOKEN');
  if (!token) problems.push('Falta DISCORD_TOKEN (Developer Portal > Bot > Reset Token).');
  else if (/\s/.test(token) || token.split('.').length !== 3) problems.push('DISCORD_TOKEN no tiene formato de token de bot.');
  for (const name of ['CLIENT_ID', 'GUILD_ID']) {
    const value = read(name);
    if (!value) problems.push(`Falta ${name}.`);
    else if (!/^\d{17,20}$/.test(value)) problems.push(`${name} debe ser un ID de Discord (entre 17 y 20 cifras).`);
  }
  if (problems.length) {
    throw new ConfigError(`Revisa el archivo .env (tienes un ejemplo en .env.example):\n- ${problems.join('\n- ')}`);
  }
  return { token, clientId: read('CLIENT_ID'), guildId: read('GUILD_ID') };
}

export function loadConfig() {
  try {
    process.loadEnvFile(path.join(ROOT, '.env'));
  } catch (err) {
    if (err.code !== 'ENOENT') throw new ConfigError(`No se pudo leer .env: ${err.message}`);
  }
  return validateEnv(process.env);
}
