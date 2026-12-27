import { InteractionContextType, MessageFlags, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { UserError } from '../../utils/user-error.js';
import * as bienvenida from './bienvenida.js';

const subcommands = new Map([
  ['bienvenida', bienvenida.execute],
  ['salida', bienvenida.execute],
]);

const data = new SlashCommandBuilder()
  .setName('config')
  .setDescription('Configura el bot en este servidor')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .setContexts(InteractionContextType.Guild)
  .addSubcommand(bienvenida.define('bienvenida', 'Panel que se envía cuando entra alguien'))
  .addSubcommand(bienvenida.define('salida', 'Panel que se envía cuando se va alguien'));

export default {
  data,
  async execute(interaction, ctx) {
    // Un administrador puede cambiar quién ve el comando, así que se comprueba aquí también
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
      throw new UserError('Necesitas el permiso **Gestionar servidor** para usar este comando.');
    }
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    await subcommands.get(interaction.options.getSubcommand())(interaction, ctx);
  },
};
