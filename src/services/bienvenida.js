import { EmbedBuilder, escapeMarkdown, time, TimestampStyles } from 'discord.js';
import { COLORS } from '../config.js';
import { formatDate, formatDuration, formatNumber } from '../utils/formato.js';

export const DEFAULT_MESSAGES = {
  bienvenida: '¡Bienvenido/a a **{servidor}**, {usuario}! Ya somos {miembros}.',
  salida: '**{usuario}** se ha ido de {servidor}. Quedamos {miembros}.',
};

export const renderMessage = (template, vars) =>
  template
    .replaceAll('\\n', '\n')
    .replace(/\{(usuario|servidor|miembros)\}/g, (_, name) => vars[name])
    .slice(0, 4000);

export function welcomePanel(member, template = DEFAULT_MESSAGES.bienvenida) {
  const { user, guild } = member;
  const vars = { usuario: `${user}`, servidor: escapeMarkdown(guild.name), miembros: formatNumber(guild.memberCount) };
  return {
    // La mención va fuera del panel porque dentro no avisa a nadie
    content: `${user}`,
    allowedMentions: { users: [user.id] },
    embeds: [
      new EmbedBuilder()
        .setColor(COLORS.welcome)
        .setAuthor({ name: guild.name, iconURL: guild.iconURL() ?? undefined })
        .setTitle('👋 ¡Nuevo miembro!')
        .setDescription(renderMessage(template, vars))
        .setThumbnail(user.displayAvatarURL({ size: 256 }))
        .addFields(
          { name: 'Miembro', value: `N.º ${vars.miembros}`, inline: true },
          { name: 'Cuenta creada', value: `${formatDate(user.createdAt)} (${time(user.createdAt, TimestampStyles.RelativeTime)})`, inline: true },
        )
        .setTimestamp(),
    ],
  };
}

export function goodbyePanel(member, template = DEFAULT_MESSAGES.salida, now = Date.now()) {
  const { user, guild } = member;
  const name = escapeMarkdown(user.globalName ?? user.username);
  const vars = { usuario: name, servidor: escapeMarkdown(guild.name), miembros: formatNumber(guild.memberCount) };
  // Discord no dice cuándo entró quien se va: si no estaba en caché, no se sabe
  const stay = member.joinedTimestamp ? formatDuration(now - member.joinedTimestamp) : 'Desconocido';
  return {
    embeds: [
      new EmbedBuilder()
        .setColor(COLORS.goodbye)
        .setTitle('🚪 Un miembro se ha ido')
        .setDescription(renderMessage(template, vars))
        .setThumbnail(user.displayAvatarURL({ size: 256 }))
        .addFields(
          { name: 'Usuario', value: `${name} (${escapeMarkdown(user.username)})`, inline: true },
          { name: 'Estuvo aquí', value: stay, inline: true },
          { name: 'Miembros', value: vars.miembros, inline: true },
        )
        .setTimestamp(),
    ],
  };
}
