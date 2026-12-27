import { Events } from 'discord.js';

export default {
  name: Events.VoiceStateUpdate,
  execute(ctx, before, after) {
    if (after.guild.id !== ctx.config.guildId || before.channelId === after.channelId) return;
    if (after.id === ctx.client.user.id) ctx.voice.botMoved(after.channelId);
    else ctx.voice.checkEmpty();
  },
};
