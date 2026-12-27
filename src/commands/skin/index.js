import { InteractionContextType, SlashCommandBuilder } from 'discord.js';
import * as alerta from './alerta.js';
import * as anadir from './anadir.js';
import * as eliminar from './eliminar.js';
import * as lista from './lista.js';
import * as precio from './precio.js';
import * as ranking from './ranking.js';
import * as resumen from './resumen.js';
import * as vender from './vender.js';

const subcommands = { añadir: anadir, lista, precio, vender, eliminar, resumen, ranking };

const data = new SlashCommandBuilder().setName('skin').setDescription('Tus skins de CS2').setContexts(InteractionContextType.Guild);
for (const { define } of Object.values(subcommands)) data.addSubcommand(define);
data.addSubcommandGroup(alerta.define);

const find = ({ options }) => (options.getSubcommandGroup() === 'alerta' ? alerta : subcommands[options.getSubcommand()]);

export default {
  data,
  execute: (interaction, ctx) => find(interaction).execute(interaction, ctx),
  autocomplete: (interaction, ctx) => find(interaction).autocomplete(interaction, ctx),
  buttons: { ...lista.buttons, ...eliminar.buttons, ...ranking.buttons },
};
