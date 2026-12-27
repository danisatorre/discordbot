import { ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } from 'discord.js';

// Recorta la página pedida a las que hay ahora mismo
export function paginate(items, page, size) {
  const pages = Math.max(1, Math.ceil(items.length / size));
  const current = Math.min(Math.max(0, page), pages - 1);
  return { page: current, pages, items: items.slice(current * size, (current + 1) * size) };
}

// Todo lo necesario va en el customId: los botones siguen vivos tras reiniciar el bot.
// Formato: prefijo:quien los puede usar:página:datos
export function pageButtons(prefix, ownerId, { page, pages }, ...data) {
  if (pages === 1) return [];
  const id = (target) => [prefix, ownerId, target, ...data].join(':');
  return [
    new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(id(page - 1)).setEmoji('◀️').setStyle(ButtonStyle.Secondary).setDisabled(page === 0),
      new ButtonBuilder().setCustomId('pagina').setLabel(`${page + 1} / ${pages}`).setStyle(ButtonStyle.Secondary).setDisabled(true),
      new ButtonBuilder().setCustomId(id(page + 1)).setEmoji('▶️').setStyle(ButtonStyle.Secondary).setDisabled(page === pages - 1),
    ),
  ];
}

// Crea la función de los botones a partir de la que dibuja cada página
export const pageHandler = (render) => async (interaction, ctx, [ownerId, page, ...data]) => {
  if (interaction.user.id !== ownerId) {
    await interaction.reply({ content: '⚠️ Solo puede pasar página quien usó el comando.', flags: MessageFlags.Ephemeral });
    return;
  }
  await interaction.update(render(ctx, ownerId, Number(page), ...data));
};
