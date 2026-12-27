// Escribe en la consola (pm2 lo guarda en sus logs). Solo lo importante, para no
// gastar la microSD, y nunca el token.
function clean(text) {
  const token = process.env.DISCORD_TOKEN?.trim();
  return token ? text.replaceAll(token, '[token]') : text;
}

const describe = (err) => (err instanceof Error ? err.stack ?? `${err.name}: ${err.message}` : String(err));

function write(method, level, message, err) {
  const time = new Date().toLocaleString('sv-SE', { timeZone: 'Europe/Madrid' });
  console[method](clean(`${time} [${level}] ${message}${err === undefined ? '' : `\n${describe(err)}`}`));
}

export const logger = {
  info: (message) => write('log', 'INFO', message),
  warn: (message, err) => write('warn', 'AVISO', message, err),
  error: (message, err) => write('error', 'ERROR', message, err),
};
