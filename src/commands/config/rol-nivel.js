import { EmbedBuilder, PermissionFlagsBits, SlashCommandSubcommandBuilder } from 'discord.js';
import { COLORS } from '../../config.js';
import { syncLevelRoles } from '../../services/actividad.js';
import { UserError } from '../../utils/user-error.js';

export const define = () =>
  new SlashCommandSubcommandBuilder()
    .setName('rol-nivel')
    .setDescription('Rol que se da al llegar a un nivel. Sin opciones, muestra la lista')
    .addIntegerOption((o) => o.setName('nivel').setDescription('Nivel que hay que alcanzar').setMinValue(1).setMaxValue(500))
    .addRoleOption((o) => o.setName('rol').setDescription('Rol que se asigna'))
    .addBooleanOption((o) => o.setName('quitar').setDescription('Dejar de dar un rol en ese nivel'));

function checkRole(interaction, role) {
  const { guild, member } = interaction;
  const me = guild.members.me;
  if (role.id === guild.id || role.managed) throw new UserError('Ese rol no se puede asignar a mano. Elige otro.');
  if (!me.permissions.has(PermissionFlagsBits.ManageRoles)) throw new UserError('Me falta el permiso **Gestionar roles**.');
  if (me.roles.highest.comparePositionTo(role) <= 0) throw new UserError(`Sube mi rol por encima de ${role} en los ajustes del servidor.`);
  // Sin esto, alguien podría darse a través del bot un rol que no puede dar él mismo
  const allowed = guild.ownerId === member.id
    || (member.permissions.has(PermissionFlagsBits.ManageRoles) && member.roles.highest.comparePositionTo(role) > 0);
  if (!allowed) throw new UserError('Solo puedes elegir roles que tú también puedas asignar.');
}

export async function execute(interaction, ctx) {
  const level = interaction.options.getInteger('nivel');
  const role = interaction.options.getRole('rol');
  const remove = interaction.options.getBoolean('quitar');
  let content = '';

  if (level === null && (role || remove)) throw new UserError('Indica también el `nivel`.');
  if (level !== null && remove) {
    if (!ctx.levels.removeRole(level)) throw new UserError(`El nivel ${level} no tenía ningún rol.`);
    content = `✅ El nivel ${level} ya no da ningún rol. Quien lo tenía lo conserva.`;
  } else if (level !== null) {
    if (!role) throw new UserError('Indica el `rol`, o usa `quitar`.');
    checkRole(interaction, role);
    ctx.levels.setRole(level, role.id);
    let given = 0;
    for (const { userId, level: reached } of ctx.levels.ranking()) {
      const member = reached >= level && interaction.guild.members.cache.get(userId);
      if (member && (await syncLevelRoles(ctx, member)).includes(role.id)) given++;
    }
    content = `✅ ${role} se dará al llegar al nivel ${level}.${given ? ` Ya lo han recibido ${given} miembros.` : ''}`;
  }

  const lines = ctx.levels.roles().map((r) => `Nivel **${r.level}** → <@&${r.roleId}>`);
  const embed = new EmbedBuilder()
    .setColor(COLORS.info)
    .setTitle('⚙️ Roles por nivel')
    .setDescription(lines.join('\n').slice(0, 4000) || 'No hay ninguno.');
  await interaction.editReply({ content, embeds: [embed] });
}
