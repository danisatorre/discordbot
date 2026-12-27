import { ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } from 'discord.js';
import { ownSkinOption, readOwn, skinName, suggestOwn } from './comun.js';

export const define = (sub) =>
  sub.setName('eliminar').setDescription('Borra una skin guardada por error').addIntegerOption(ownSkinOption);

export const autocomplete = suggestOwn;

export async function execute(interaction, ctx) {
  const skin = readOwn(interaction, ctx);
  await interaction.reply({
    content: `¿Borrar **#${skin.id} ${skinName(skin)}** ×${skin.quantity}? No contará como venta y no se puede deshacer.`,
    components: [
      new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`skin-eliminar:${skin.id}`).setLabel('Eliminar').setStyle(ButtonStyle.Danger),
        new ButtonBuilder().setCustomId('skin-conservar').setLabel('Cancelar').setStyle(ButtonStyle.Secondary),
      ),
    ],
    flags: MessageFlags.Ephemeral,
  });
}

export const buttons = {
  // Solo borra si la skin es de quien pulsa, venga de donde venga el botón
  async 'skin-eliminar'(interaction, ctx, [id]) {
    const removed = ctx.skins.remove(interaction.user.id, Number(id));
    await interaction.update({ content: removed ? '🗑️ Skin eliminada.' : '⚠️ Esa skin ya no está entre las tuyas.', components: [] });
  },
  'skin-conservar': (interaction) => interaction.update({ content: 'No se ha borrado nada.', components: [] }),
};
