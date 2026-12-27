// Une los niveles con Discord: reparte la XP de voz, anuncia subidas y da los roles.
import { EmbedBuilder } from 'discord.js';
import { COLORS, TICK_INTERVAL } from '../config.js';
import { sendToConfigured } from '../utils/canales.js';
import { logger } from '../utils/logger.js';
import { VOICE_XP, voiceEarners } from './niveles.js';

// Da al miembro los roles de todos los niveles que ya tiene
export async function syncLevelRoles(ctx, member) {
  const { level } = ctx.levels.get(member.id);
  const pending = ctx.levels
    .roles()
    .filter((r) => r.level <= level && !member.roles.cache.has(r.roleId) && member.guild.roles.cache.has(r.roleId))
    .map((r) => r.roleId);
  if (!pending.length) return [];
  try {
    await member.roles.add(pending, 'Nivel alcanzado');
    return pending;
  } catch (err) {
    logger.warn(`No se pudieron dar los roles de nivel a ${member.id}: ${err.message}`);
    return [];
  }
}

export async function announceLevelUp(ctx, member, level) {
  const gained = await syncLevelRoles(ctx, member);
  const embed = new EmbedBuilder()
    .setColor(COLORS.level)
    .setTitle('🎉 ¡Subida de nivel!')
    .setDescription(`${member} ha llegado al **nivel ${level}**.`)
    .setThumbnail(member.displayAvatarURL({ size: 256 }));
  if (gained.length) embed.addFields({ name: 'Rol conseguido', value: gained.map((id) => `<@&${id}>`).join(' ') });
  await sendToConfigured(ctx, 'niveles', { content: `${member}`, allowedMentions: { users: [member.id] }, embeds: [embed] });
}

async function giveVoiceXp(ctx) {
  const guild = ctx.client.guilds.cache.get(ctx.config.guildId);
  if (!guild) return;
  const channels = guild.channels.cache
    .filter((c) => c.isVoiceBased() && c.members.size)
    .map((c) => ({
      afk: c.id === guild.afkChannelId,
      members: c.members.map((m) => ({ id: m.id, bot: m.user.bot, deaf: Boolean(m.voice.deaf) })),
    }));
  // Primero toda la XP y después los anuncios, que dependen de la red
  const results = voiceEarners(channels).map((id) => ctx.levels.add(id, VOICE_XP));
  for (const { userId, level, leveledUp } of results) {
    const member = leveledUp && guild.members.cache.get(userId);
    if (member) await announceLevelUp(ctx, member, level);
  }
}

// Cada minuto: XP de voz y volcado a disco
export function startActivity(ctx) {
  const timer = setInterval(() => {
    const announcing = giveVoiceXp(ctx).catch((err) => logger.error('Fallo al repartir la XP de voz', err));
    try {
      ctx.levels.flush();
    } catch (err) {
      logger.error('No se pudo guardar la XP; se reintentará en un minuto', err);
    }
    return announcing;
  }, TICK_INTERVAL);
  return () => clearInterval(timer);
}
