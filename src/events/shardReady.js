import { Events } from 'discord.js';

export default {
  name: Events.ShardReady,
  execute(ctx) {
    ctx.voice.sessionStarted();
  },
};
