import { EmbedBuilder, InteractionContextType, MessageFlags, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { COLORS, EMPTY_CALL_TIMEOUT, JOIN_COMMAND } from '../config.js';
import { MAX_ALERTS } from '../services/alertas.js';
import { MESSAGE_XP, VOICE_XP } from '../services/niveles.js';

const section = (color, title, description, fields) =>
  new EmbedBuilder()
    .setColor(color)
    .setTitle(title)
    .setDescription(description)
    .addFields(Object.entries(fields).map(([name, value]) => ({ name, value })));

const skins = () =>
  section(
    COLORS.gain,
    '🔫 Skins de CS2',
    [
      '**Cómo elegir una skin**',
      '1. En `nombre`, escribe parte del nombre **en inglés**, por ejemplo `falchion bright water`.',
      '2. Espera un segundo **sin pulsar Enter**: encima aparece una lista.',
      '3. Pulsa la tuya, con su desgaste. Si envías solo lo que has escrito, no la reconoceré.',
      '',
      'Para afinar, añade el desgaste: `fn` recién fabricado, `mw` casi nuevo, `ft` algo desgastado, `ww` bastante desgastado o `bs` deplorable. Con `st` salen antes las StatTrak™. Las Doppler llevan su fase.',
    ].join('\n'),
    {
      '/skin añadir': 'Guarda una skin con su `precio` de compra **por unidad**. Opcionales: `fecha` (DD/MM/AAAA, hoy por defecto), `cantidad` y `nota`.',
      '/skin lista': 'Tus skins, o las de otro `usuario`, con lo que costaron, lo que valen y la ganancia. Pasa de página con los botones.',
      '/skin precio': 'Precio actual de cualquier skin, la tengas o no.',
      '/skin vender': 'Elige una de tus skins y pon lo que has recibido por unidad. Con `cantidad` vendes solo algunas.',
      '/skin eliminar': 'Borra una skin guardada por error. Pide confirmación y no cuenta como venta.',
      '/skin resumen': 'Lo que has invertido, lo que vale ahora y tu balance, ventas incluidas.',
      '/skin ranking': 'Quién gana más con sus skins en el servidor.',
      '/skin alerta crear': `Te aviso cuando una skin suba o baje un porcentaje, o llegue a un precio. En \`valor\` va el porcentaje o los euros. Máximo ${MAX_ALERTS} por persona.`,
      '/skin alerta ver y /skin alerta borrar': 'Consulta tus alertas o borra una eligiéndola de la lista.',
      'Sobre los precios': 'Son de Skinport y se actualizan una vez al día, igual que las alertas. «Estimado» significa que no hay anuncios fiables de esa skin exacta y se usa una referencia o una versión parecida.',
    },
  );

const activity = () =>
  section(COLORS.level, '🎧 Llamada y niveles', 'Ganas XP al escribir y al hablar en llamada.', {
    [`/${JOIN_COMMAND}`]: `Entro en tu canal de voz; tienes que estar dentro de uno. Si estoy en otro, me cambio. Me voy solo tras ${EMPTY_CALL_TIMEOUT / 60_000} minutos sin nadie. Ni escucho ni grabo.`,
    '/salir': 'Abandono la llamada.',
    '/nivel': 'Tu nivel, XP y posición, o los de otro `usuario`.',
    '/ranking': 'Clasificación de niveles del servidor.',
    'Cómo se gana XP': `Mensajes: entre ${MESSAGE_XP.min} y ${MESSAGE_XP.max} XP, como mucho una vez por minuto. Voz: ${VOICE_XP} XP por minuto si hay al menos 2 personas y no estás ensordecido ni en el canal AFK.`,
  });

const settings = () =>
  section(COLORS.info, '⚙️ Configuración', 'Solo para quien puede **Gestionar servidor**. Sin opciones, cada comando enseña cómo está ahora. Elegir `canal` también lo activa.', {
    '/config bienvenida y /config salida': 'Panel al entrar o salir alguien. En `mensaje` puedes usar {usuario}, {servidor} y {miembros}, y \\n para saltar de línea. Con `prueba` envío un ejemplo.',
    '/config niveles': 'Canal donde anuncio las subidas de nivel.',
    '/config alertas': 'Canal donde publico las alertas de precio.',
    '/config rol-nivel': 'Rol que se da al llegar a un `nivel`. Con `quitar` deja de darse. Mi rol debe estar por encima de él.',
  });

export default {
  data: new SlashCommandBuilder()
    .setName('ayuda')
    .setDescription('Todos mis comandos y cómo se usan')
    .setContexts(InteractionContextType.Guild),

  async execute(interaction) {
    const embeds = [skins(), activity()];
    if (interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) embeds.push(settings());
    await interaction.reply({ embeds, flags: MessageFlags.Ephemeral });
  },
};
