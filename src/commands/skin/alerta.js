import { MessageFlags } from 'discord.js';
import { MAX_ALERTS, isPercent } from '../../services/alertas.js';
import { toCents } from '../../services/dinero.js';
import { displayName } from '../../services/precios.js';
import { describeAlert } from '../../services/avisos-precio.js';
import { UserError } from '../../utils/user-error.js';
import { MAX_EUROS, catalogOption, panel, priceText, readCatalog, skinName, suggestCatalog, suggestRows } from './comun.js';

const label = (alert) => `#${alert.id} ${skinName(alert)}: ${describeAlert(alert)}`;

export const define = (group) =>
  group
    .setName('alerta')
    .setDescription('Avisos cuando cambia el precio de una skin')
    .addSubcommand((sub) =>
      sub
        .setName('crear')
        .setDescription('Crea una alerta')
        .addStringOption(catalogOption)
        .addStringOption((o) =>
          o.setName('condicion').setDescription('Cuándo avisar').setRequired(true).addChoices(
            { name: 'Sube un porcentaje', value: 'sube_pct' },
            { name: 'Baja un porcentaje', value: 'baja_pct' },
            { name: 'Sube hasta un precio', value: 'sube_a' },
            { name: 'Baja hasta un precio', value: 'baja_a' },
          ))
        .addNumberOption((o) => o.setName('valor').setDescription('Porcentaje o precio en euros, según la condición').setRequired(true).setMinValue(0.01).setMaxValue(MAX_EUROS)))
    .addSubcommand((sub) => sub.setName('ver').setDescription('Muestra tus alertas'))
    .addSubcommand((sub) =>
      sub
        .setName('borrar')
        .setDescription('Borra una de tus alertas')
        .addIntegerOption((o) => o.setName('alerta').setDescription('Elige una de tus alertas').setRequired(true).setAutocomplete(true)));

async function create(interaction, ctx) {
  const userId = interaction.user.id;
  const { name, version } = readCatalog(interaction, ctx);
  const type = interaction.options.getString('condicion', true);
  const value = interaction.options.getNumber('valor', true);
  if (type === 'baja_pct' && value >= 100) throw new UserError('Un precio no puede bajar un 100 % o más.');
  if (ctx.alerts.list(userId).length >= MAX_ALERTS) throw new UserError(`Puedes tener ${MAX_ALERTS} alertas como máximo. Borra alguna antes.`);

  const threshold = toCents(value); // sirve igual para céntimos y para centésimas de porcentaje
  const alert = ctx.alerts.add({ userId, name, version, type, threshold });
  const notes = [];
  if (alert.triggered) notes.push('Ya se cumple ahora mismo: avisaré cuando deje de cumplirse y vuelva a hacerlo.');
  if (isPercent(type) && alert.base === null) notes.push('El precio actual es estimado: contaré el porcentaje desde el próximo precio real.');
  const { channelId, enabled } = ctx.settings.get('alertas');
  if (!channelId || !enabled) notes.push('Aún no hay canal de alertas. Alguien con permiso debe elegirlo con `/config alertas`.');
  const embed = panel(ctx, '🔔 Alerta creada')
    .setDescription(`**${displayName(name, version)}**\n${describeAlert({ type, threshold, base_cents: alert.base })}\n\n${notes.join('\n')}`)
    .addFields({ name: 'Precio actual', value: priceText(alert.price) });
  await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
}

async function show(interaction, ctx) {
  const lines = ctx.alerts.list(interaction.user.id).map((a) => {
    const now = priceText(ctx.prices.get(a.market_hash_name, a.version));
    return `**${label(a)}**\nAhora ${now}${a.triggered ? ' · condición cumplida, en espera' : ''}`;
  });
  const embed = panel(ctx, `🔔 Tus alertas (${lines.length})`).setDescription(lines.join('\n') || 'No tienes ninguna.');
  await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
}

async function remove(interaction, ctx) {
  if (!ctx.alerts.remove(interaction.user.id, interaction.options.getInteger('alerta', true))) {
    throw new UserError('No encuentro esa alerta entre las tuyas.');
  }
  await interaction.reply({ content: '🗑️ Alerta borrada.', flags: MessageFlags.Ephemeral });
}

const actions = { crear: create, ver: show, borrar: remove };

export const execute = (interaction, ctx) => actions[interaction.options.getSubcommand()](interaction, ctx);

export const autocomplete = (interaction, ctx) =>
  interaction.options.getSubcommand() === 'crear'
    ? suggestCatalog(interaction, ctx)
    : suggestRows(interaction, ctx.alerts.list(interaction.user.id), label);
