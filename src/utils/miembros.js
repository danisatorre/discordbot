// Filtro para las clasificaciones: quién sigue en el servidor. Si la lista de
// miembros no se pudo cargar, no se excluye a nadie.
export function isMember(ctx) {
  const members = ctx.client.guilds.cache.get(ctx.config.guildId)?.members.cache;
  return (userId) => !ctx.membersLoaded || !members || members.has(userId);
}

export const medal = (position) => ['🥇', '🥈', '🥉'][position - 1] ?? `**${position}.**`;
