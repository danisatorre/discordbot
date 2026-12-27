// Une las alertas de precio con Discord: las describe y las publica.
import { EmbedBuilder } from 'discord.js';
import { COLORS } from '../config.js';
import { sendToConfigured } from '../utils/canales.js';
import { formatDateTime, formatEuros, formatNumber } from '../utils/formato.js';
import { isMember } from '../utils/miembros.js';
import { displayName } from './precios.js';

export function describeAlert({ type, threshold, base_cents: base }) {
  const from = base === null ? '' : ` desde ${formatEuros(base)}`;
  switch (type) {
    case 'sube_pct': return `sube un ${formatNumber(threshold / 100)} %${from}`;
    case 'baja_pct': return `baja un ${formatNumber(threshold / 100)} %${from}`;
    case 'sube_a': return `sube hasta ${formatEuros(threshold)}`;
    default: return `baja hasta ${formatEuros(threshold)}`;
  }
}

export const checkAlerts = (ctx) =>
  ctx.alerts.check((alert, price) => {
    if (ctx.stopping || !isMember(ctx)(alert.user_id)) return false;
    const up = alert.type.startsWith('sube');
    const embed = new EmbedBuilder()
      .setColor(up ? COLORS.gain : COLORS.loss)
      .setTitle(`${up ? '📈' : '📉'} Alerta de precio`)
      .setDescription(`**${displayName(alert.market_hash_name, alert.version)}** está a **${formatEuros(price.cents)}**.\nTu alerta: ${describeAlert(alert)}.`)
      .setFooter({ text: `Precios de Skinport del ${formatDateTime(ctx.prices.updatedAt)}` });
    return sendToConfigured(ctx, 'alertas', { content: `<@${alert.user_id}>`, allowedMentions: { users: [alert.user_id] }, embeds: [embed] });
  });
