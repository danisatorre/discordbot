import { Events } from 'discord.js';
import { announceLevelUp } from '../services/actividad.js';

export default {
  name: Events.MessageCreate,
  async execute(ctx, message) {
    if (message.guildId !== ctx.config.guildId || message.author.bot || message.webhookId || message.system) return;
    const result = ctx.levels.addMessage(message.author.id);
    if (!result?.leveledUp) return;
    const member = message.member ?? (await message.guild.members.fetch(message.author.id));
    await announceLevelUp(ctx, member, result.level);
  },
};
