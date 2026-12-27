import { SlashCommandSubcommandBuilder } from 'discord.js';
import { DEFAULT_MESSAGES, goodbyePanel, welcomePanel } from '../../services/bienvenida.js';
import { UserError } from '../../utils/user-error.js';
import { addChannelOptions, readChannelChanges, statePanel } from './canal.js';

export const define = (name, description) =>
  addChannelOptions(new SlashCommandSubcommandBuilder().setName(name).setDescription(description))
    .addStringOption((o) => o.setName('mensaje').setDescription('Variables: {usuario}, {servidor} y {miembros}. Usa \\n para saltar de línea').setMaxLength(1000))
    .addBooleanOption((o) => o.setName('prueba').setDescription('Enviar ahora una prueba contigo como ejemplo'));

const test = { bienvenida: welcomePanel, salida: goodbyePanel };

export async function execute(interaction, ctx) {
  const key = interaction.options.getSubcommand();
  let state = ctx.settings.get(key);
  const changes = readChannelChanges(interaction, state);
  const message = interaction.options.getString('mensaje');
  if (message) changes.message = message;
  if (Object.keys(changes).length) state = ctx.settings.update(key, changes);

  let content = Object.keys(changes).length ? '✅ Cambios guardados.' : '';
  if (interaction.options.getBoolean('prueba')) {
    if (!state.channelId) throw new UserError('Elige primero un canal con la opción `canal`.');
    try {
      const channel = await ctx.client.channels.fetch(state.channelId);
      await channel.send(test[key](interaction.member, state.message));
    } catch {
      throw new UserError(`No he podido enviar la prueba en <#${state.channelId}>. Revisa que el canal exista y mis permisos en él.`);
    }
    content += ` 📨 Prueba enviada a <#${state.channelId}>.`;
  }
  const title = key === 'bienvenida' ? 'Bienvenida' : 'Salida';
  await interaction.editReply({
    content: content.trim(),
    embeds: [statePanel(title, state, [{ name: 'Mensaje', value: (state.message ?? DEFAULT_MESSAGES[key]).slice(0, 1024) }])],
  });
}
