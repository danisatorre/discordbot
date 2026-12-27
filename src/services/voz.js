import { joinVoiceChannel, VoiceConnectionStatus } from '@discordjs/voice';
import { EMPTY_CALL_TIMEOUT } from '../config.js';

const FIRST_JOIN_TIMEOUT = 20_000;
const GRACE = 20_000; // margen para que la conexión se recupere por sí sola
const MAX_WAIT = 5 * 60_000;
const SESSION_LOSS_WINDOW = 15_000;

export const countPeople = (channel) => channel?.members.filter((m) => !m.user.bot).size ?? 0;

// Mantiene al bot en una llamada: `target` es dónde debe estar. Mientras lo haya,
// cualquier corte acaba en un nuevo intento, cada vez más espaciado.
export function createVoice({ logger, getGuild, join = joinVoiceChannel }) {
  let target = null; // id del canal
  let connection = null;
  let attempts = 0;
  let watchdog = null;
  let emptyTimer = null;
  let sessionStartedAt = 0;
  let waiting = null; // quien espera la primera conexión

  const settle = (ok) => {
    waiting?.(ok);
    waiting = null;
  };

  function drop(tellDiscord) {
    const old = connection;
    connection = null; // antes de destruirla, para ignorar sus últimos eventos
    clearTimeout(watchdog);
    watchdog = null;
    if (old && old.state.status !== VoiceConnectionStatus.Destroyed) old.destroy(tellDiscord);
  }

  function arm() {
    watchdog ??= setTimeout(() => {
      watchdog = null;
      reconnect();
    }, Math.min(MAX_WAIT, GRACE * 2 ** attempts));
  }

  function connect() {
    const guild = getGuild();
    if (!guild) return arm();
    const current = join({
      channelId: target,
      guildId: guild.id,
      adapterCreator: guild.voiceAdapterCreator,
      selfDeaf: true, // no escucha a nadie
      selfMute: true,
    });
    connection = current;
    const check = () => {
      if (connection !== current) return;
      if (current.state.status === VoiceConnectionStatus.Ready) {
        clearTimeout(watchdog);
        watchdog = null;
        if (attempts) logger.info('Llamada recuperada');
        attempts = 0;
        settle(true);
      } else arm();
    };
    current.on('stateChange', (before, now) => before.status !== now.status && check());
    current.on('error', (err) => logger.warn(`Error en la llamada: ${err.message}`));
    check();
  }

  function reconnect() {
    if (!target) return;
    attempts++;
    logger.warn(`Llamada cortada. Intento de reconexión ${attempts}`);
    drop(false); // sin avisar a Discord: parecería que el bot se ha ido
    connect();
  }

  function leave() {
    target = null;
    attempts = 0;
    clearTimeout(emptyTimer);
    emptyTimer = null;
    drop(true);
    settle(false);
  }

  // Empieza la cuenta atrás si no quedan personas y la cancela si vuelve alguien
  function checkEmpty() {
    const people = target ? countPeople(getGuild()?.channels.cache.get(target)) : 0;
    if (!target || people) {
      clearTimeout(emptyTimer);
      emptyTimer = null;
      return;
    }
    emptyTimer ??= setTimeout(() => {
      emptyTimer = null;
      if (countPeople(getGuild()?.channels.cache.get(target))) return;
      logger.info('Salgo de la llamada: no queda nadie');
      leave();
    }, EMPTY_CALL_TIMEOUT);
  }

  return {
    get channelId() {
      return target;
    },
    leave,
    checkEmpty,

    // Entra en el canal, o se cambia a él. Devuelve si lo ha conseguido.
    async join(channelId) {
      settle(false);
      drop(false);
      target = channelId;
      attempts = 0;
      const connected = new Promise((resolve) => { waiting = resolve; });
      const timeout = setTimeout(() => settle(false), FIRST_JOIN_TIMEOUT);
      connect();
      const ok = await connected;
      clearTimeout(timeout);
      if (ok) checkEmpty();
      else if (target === channelId) leave();
      return ok;
    },

    // La sesión principal con Discord ha empezado de cero y la llamada se ha perdido
    sessionStarted() {
      sessionStartedAt = Date.now();
      if (target) reconnect();
    },

    // Alguien ha movido o desconectado al bot
    botMoved(channelId) {
      if (!target) return;
      if (channelId) {
        target = channelId;
        checkEmpty();
      } else if (Date.now() - sessionStartedAt > SESSION_LOSS_WINDOW) {
        logger.info('Me han desconectado de la llamada');
        leave();
      }
    },
  };
}
