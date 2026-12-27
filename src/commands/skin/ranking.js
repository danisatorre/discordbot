import { formatEuros, formatGain } from '../../utils/formato.js';
import { isMember, medal } from '../../utils/miembros.js';
import { pageButtons, pageHandler, paginate } from '../../utils/paginas.js';
import { panel } from './comun.js';

export const define = (sub) => sub.setName('ranking').setDescription('Compara las ganancias de los miembros, ventas incluidas');

function render(ctx, ownerId, page) {
  const view = paginate(ctx.skins.ranking(isMember(ctx)), page, 10);
  const lines = view.items.map((r) => `${medal(r.position)} <@${r.userId}> · ${formatGain(r.total, r.totalPct)}\nColección: ${formatEuros(r.value)}`);
  const embed = panel(ctx, '🏆 Clasificación de skins').setDescription(lines.join('\n') || 'Todavía no hay ninguna skin guardada.');
  return { embeds: [embed], components: pageButtons('skin-ranking', ownerId, view) };
}

export const execute = (interaction, ctx) => interaction.reply(render(ctx, interaction.user.id, 0));

export const buttons = { 'skin-ranking': pageHandler(render) };
