import { formatEuros, formatGain, formatNumber } from '../../utils/formato.js';
import { gainColor, panel } from './comun.js';

export const define = (sub) => sub.setName('resumen').setDescription('Lo que has invertido, lo que vale ahora y tu balance');

export async function execute(interaction, ctx) {
  const s = ctx.skins.summary(interaction.user.id);
  const notes = [];
  if (s.unpriced) notes.push(`⚠️ ${s.unpriced} sin precio: no cuentan en el valor ni en el balance.`);
  if (s.estimated) notes.push(`ℹ️ ${s.estimated} con precio estimado.`);
  const embed = panel(ctx, '📊 Resumen de tu colección', gainColor(s.total))
    .setDescription(`${interaction.user}\n${notes.join('\n')}`)
    .addFields(
      { name: 'Skins', value: formatNumber(s.units), inline: true },
      { name: 'Invertido', value: formatEuros(s.invested), inline: true },
      { name: 'Valor actual', value: formatEuros(s.value), inline: true },
      { name: 'Balance de lo que conservas', value: formatGain(s.unrealized, s.unrealizedPct) },
      { name: 'Balance de lo vendido', value: formatGain(s.realized, s.realizedPct) },
      { name: 'Balance total', value: formatGain(s.total, s.totalPct) },
    );
  await interaction.reply({ embeds: [embed] });
}
