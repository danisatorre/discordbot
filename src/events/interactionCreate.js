import { Events } from 'discord.js';
import { replyError } from '../utils/errores.js';
import { logger } from '../utils/logger.js';
import { UserError } from '../utils/user-error.js';

export default {
  name: Events.InteractionCreate,
  async execute(ctx, interaction) {
    if (interaction.guildId !== ctx.config.guildId) return;

    if (interaction.isAutocomplete()) {
      try {
        const choices = (await ctx.commands.get(interaction.commandName)?.autocomplete?.(interaction, ctx)) ?? [];
        await interaction.respond(choices.slice(0, 25));
      } catch (err) {
        logger.warn(`Fallo en el autocompletado de /${interaction.commandName}`, err);
      }
      return;
    }

    try {
      if (interaction.isChatInputCommand()) {
        const command = ctx.commands.get(interaction.commandName);
        if (!command) throw new UserError('Ese comando ya no existe.');
        await command.execute(interaction, ctx);
      } else if (interaction.isButton()) {
        const [prefix, ...args] = interaction.customId.split(':');
        const handler = ctx.buttons.get(prefix);
        if (!handler) throw new UserError('Ese botón ya no está disponible.');
        await handler(interaction, ctx, args);
      }
    } catch (err) {
      await replyError(interaction, err);
    }
  },
};
