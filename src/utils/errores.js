import { MessageFlags } from 'discord.js';
import { logger } from './logger.js';
import { UserError } from './user-error.js';

export async function replyError(interaction, err) {
  const expected = err instanceof UserError;
  if (!expected) logger.error(`Fallo en ${interaction.commandName ?? interaction.customId}`, err);
  const content = expected ? `⚠️ ${err.message}` : '❌ Algo ha fallado. El error ha quedado registrado; inténtalo de nuevo en un momento.';
  try {
    if (interaction.deferred && !interaction.replied) await interaction.editReply({ content, embeds: [], components: [] });
    else if (interaction.replied) await interaction.followUp({ content, flags: MessageFlags.Ephemeral });
    else await interaction.reply({ content, flags: MessageFlags.Ephemeral });
  } catch (replyErr) {
    logger.warn(`No se pudo avisar del error al usuario: ${replyErr.message}`);
  }
}
