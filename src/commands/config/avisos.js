import { SlashCommandSubcommandBuilder } from 'discord.js';
import { checkAlerts } from '../../services/avisos-precio.js';
import { addChannelOptions, readChannelChanges, statePanel } from './canal.js';

const TITLES = { niveles: 'Subidas de nivel', alertas: 'Alertas de precio' };

export const define = (name, description) =>
  addChannelOptions(new SlashCommandSubcommandBuilder().setName(name).setDescription(description));

// Ajustes que solo tienen canal y activación
export async function execute(interaction, ctx) {
  const key = interaction.options.getSubcommand();
  const changes = readChannelChanges(interaction, ctx.settings.get(key));
  const changed = Object.keys(changes).length > 0;
  const state = changed ? ctx.settings.update(key, changes) : ctx.settings.get(key);
  await interaction.editReply({ content: changed ? '✅ Cambios guardados.' : '', embeds: [statePanel(TITLES[key], state)] });
  if (key === 'alertas' && changed) await checkAlerts(ctx); // las que esperaban un canal
}
