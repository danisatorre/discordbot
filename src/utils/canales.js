import { PermissionFlagsBits, PermissionsBitField } from 'discord.js';
import { logger } from './logger.js';

const NEEDED = {
  [PermissionFlagsBits.ViewChannel]: 'Ver canal',
  [PermissionFlagsBits.SendMessages]: 'Enviar mensajes',
  [PermissionFlagsBits.EmbedLinks]: 'Insertar enlaces',
};

// Permisos que le faltan al bot para publicar paneles en un canal
export function missingSendPermissions(channel, me) {
  const perms = channel.permissionsFor(me) ?? new PermissionsBitField();
  return Object.keys(NEEDED).filter((bit) => !perms.has(BigInt(bit))).map((bit) => NEEDED[bit]);
}

// Publica en el canal elegido con /config. Devuelve si el mensaje ha salido.
export async function sendToConfigured(ctx, key, payload) {
  const { channelId, enabled } = ctx.settings.get(key);
  if (!channelId || !enabled) return false;
  try {
    const channel = await ctx.client.channels.fetch(channelId);
    await channel.send(payload);
    return true;
  } catch (err) {
    logger.warn(`No se pudo publicar en el canal de ${key}: ${err.message}`);
    return false;
  }
}
