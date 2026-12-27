// Recorre los comandos de principio a fin con una interacción simulada
import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { Collection, PermissionsBitField } from 'discord.js';
import { DATA_DIR } from '../src/config.js';
import interactionCreate from '../src/events/interactionCreate.js';
import { loadCommands } from '../src/loader.js';
import { createSettings } from '../src/services/ajustes.js';
import { createAlerts } from '../src/services/alertas.js';
import { openDatabase } from '../src/services/db.js';
import { createLevels } from '../src/services/niveles.js';
import { createPrices } from '../src/services/precios.js';
import { createSkins } from '../src/services/skins.js';

const guildId = '100000000000000001';
const logger = { info() {}, warn() {}, error() {} };
const KEY = 'AK-47 | Redline (Field-Tested)#';

async function setup() {
  const db = openDatabase(':memory:');
  const sent = [];
  const channel = { id: '5', send: async (m) => sent.push(m), permissionsFor: () => new PermissionsBitField(PermissionsBitField.All), toString: () => '<#5>' };
  const guild = { id: guildId, name: 'Prueba', memberCount: 3, iconURL: () => null, members: { cache: new Collection(), me: {} }, channels: { cache: new Collection() } };
  const prices = createPrices({ seedFile: path.join(DATA_DIR, 'prices-seed.json'), cacheFile: 'no-existe', logger, fetch: () => assert.fail('los tests no descargan precios') });
  const ctx = {
    ...(await loadCommands()),
    config: { guildId }, db, prices, sent, channel, guild,
    settings: createSettings({ db, guildId }),
    levels: createLevels({ db, guildId }),
    skins: createSkins({ db, guildId, prices }),
    alerts: createAlerts({ db, guildId, prices, logger }),
    voice: { channelId: null },
    client: { guilds: { cache: new Collection([[guildId, guild]]) }, channels: { fetch: async () => channel } },
  };
  return ctx;
}

const makeUser = (id) => ({
  id, username: id, displayName: id, globalName: id, bot: false, createdAt: new Date(0),
  displayAvatarURL: () => 'https://cdn.discordapp.com/a.png', toString: () => `<@${id}>`,
});

// Ejecuta algo como lo haría Discord y devuelve la última respuesta en JSON
async function run(ctx, kind, { user = 'ana', admin = false, commandName, customId, group = null, sub = null, options = {}, focused = '' }) {
  let answer;
  const keep = (method) => async (value) => {
    if (method === 'deferReply') interaction.deferred = true;
    else {
      interaction.replied = true;
      answer = JSON.parse(JSON.stringify(value));
    }
  };
  const read = (name) => options[name] ?? null;
  const interaction = {
    guildId, guild: ctx.guild, user: makeUser(user), commandName, customId,
    member: { id: user, user: makeUser(user), guild: ctx.guild, joinedTimestamp: 1, voice: {} },
    memberPermissions: new PermissionsBitField(admin ? 'ManageGuild' : []),
    options: {
      getSubcommand: () => sub, getSubcommandGroup: () => group, getFocused: () => focused,
      getString: read, getNumber: read, getInteger: read, getBoolean: read, getUser: read, getChannel: read, getRole: read,
    },
    isAutocomplete: () => kind === 'autocomplete',
    isChatInputCommand: () => kind === 'command',
    isButton: () => kind === 'button',
  };
  for (const method of ['reply', 'editReply', 'followUp', 'update', 'respond', 'deferReply']) interaction[method] = keep(method);
  await interactionCreate.execute(ctx, interaction);
  return answer;
}
const text = (answer) => JSON.stringify(answer).replace(/\u00a0/g, ' ');
const skin = (ctx, sub, options = {}, extra = {}) => run(ctx, 'command', { commandName: 'skin', sub, options, ...extra });

test('ciclo completo de una skin', async () => {
  const ctx = await setup();
  const choices = await run(ctx, 'autocomplete', { commandName: 'skin', sub: 'añadir', focused: 'ak redline ft' });
  assert.ok(choices.some((c) => c.value === KEY));

  const added = text(await skin(ctx, 'añadir', { nombre: KEY, precio: 10, cantidad: 2, fecha: '1/2/2026', nota: 'regalo' }));
  assert.match(added, /#1/);
  assert.match(added, /01\/02\/2026/);
  assert.match(text(await skin(ctx, 'añadir', { nombre: 'nada', precio: 1 })), /No conozco esa skin/);
  assert.match(text(await skin(ctx, 'añadir', { nombre: KEY, precio: 1, fecha: '1/1/2999' })), /futura/);
  assert.match(text(await skin(ctx, 'precio', { nombre: KEY })), /€/);
  assert.match(text(await skin(ctx, 'lista')), /Redline/);
  assert.match(text(await skin(ctx, 'resumen')), /Balance total/);
  assert.match(text(await skin(ctx, 'ranking')), /🥇/u);

  assert.match(text(await skin(ctx, 'vender', { skin: 1, precio: 12 }, { user: 'eva' })), /No encuentro/);
  assert.match(text(await skin(ctx, 'vender', { skin: 1, precio: 12, cantidad: 1 })), /\+2,00 €/);

  const ask = await skin(ctx, 'eliminar', { skin: 1 });
  const { custom_id: customId } = ask.components[0].components[0];
  assert.match(text(await run(ctx, 'button', { user: 'eva', customId })), /ya no está/);
  assert.match(text(await run(ctx, 'button', { customId })), /eliminada/);
  assert.equal(ctx.skins.list('ana').length, 0);
});

test('la lista pasa de página y solo la mueve quien la pidió', async () => {
  const ctx = await setup();
  for (let i = 0; i < 8; i++) await skin(ctx, 'añadir', { nombre: KEY, precio: i });
  const first = await skin(ctx, 'lista');
  const next = first.components[0].components[2].custom_id;
  assert.match(text(await run(ctx, 'button', { user: 'eva', customId: next })), /Solo puede pasar página/);
  const second = await run(ctx, 'button', { customId: next });
  assert.match(text(second), /2 \/ 2/);
  assert.ok(second.components[0].components[2].disabled);
});

test('alertas: crear, avisar en el canal al configurarlo, ver y borrar', async () => {
  const ctx = await setup();
  const alert = (sub, options) => skin(ctx, sub, options, { group: 'alerta' });
  assert.match(text(await alert('crear', { nombre: KEY, condicion: 'sube_a', valor: 100000 })), /no hay canal/);
  ctx.db.prepare('UPDATE alerts SET threshold = 1').run();
  await run(ctx, 'command', { commandName: 'config', sub: 'alertas', admin: true, options: { canal: ctx.channel } });
  assert.equal(ctx.sent.length, 1);
  assert.match(text(await alert('ver')), /en espera/);
  assert.match(text(await alert('borrar', { alerta: 1 })), /borrada/);
});

test('config: exige permiso, guarda y envía la prueba', async () => {
  const ctx = await setup();
  const config = (sub, options, admin = true) => run(ctx, 'command', { commandName: 'config', sub, options, admin });
  assert.match(text(await config('bienvenida', {}, false)), /Gestionar servidor/);
  assert.match(text(await config('bienvenida', { prueba: true })), /Elige primero un canal/);
  assert.match(text(await config('bienvenida', { canal: ctx.channel, mensaje: 'Hola {usuario}', prueba: true })), /Prueba enviada/);
  assert.match(text(ctx.sent[0]), /Hola <@ana>/);
  assert.match(text(await config('salida', { canal: ctx.channel, prueba: true })), /Prueba enviada/);
  assert.match(text(await config('niveles', { canal: ctx.channel })), /Activado/);
  assert.match(text(await config('rol-nivel', {})), /No hay ninguno/);
});

test('niveles, voz y errores inesperados responden sin romper nada', async () => {
  const ctx = await setup();
  ctx.levels.add('ana', 120);
  assert.match(text(await run(ctx, 'command', { commandName: 'nivel' })), /Nivel 1/);
  assert.match(text(await run(ctx, 'command', { commandName: 'ranking' })), /120 XP/);
  assert.match(text(await run(ctx, 'command', { commandName: 'sumajestad' })), /Entra primero/);
  assert.match(text(await run(ctx, 'command', { commandName: 'salir' })), /No estoy/);
  ctx.commands.set('roto', { execute() { throw new Error('fallo de prueba'); } });
  const original = console.error;
  console.error = () => {};
  try {
    const answer = text(await run(ctx, 'command', { commandName: 'roto' }));
    assert.match(answer, /Algo ha fallado/);
    assert.ok(!answer.includes('fallo de prueba'));
  } finally {
    console.error = original;
  }
});

test('la ayuda explica todos los comandos y cabe en un mensaje', async () => {
  const ctx = await setup();
  const { embeds } = await run(ctx, 'command', { commandName: 'ayuda', admin: true });
  const titles = embeds.flatMap((e) => e.fields.map((f) => f.name)).join('\n');
  for (const { data } of ctx.commands.values()) {
    const { name, options = [] } = data.toJSON();
    const subs = options.filter((o) => o.type <= 2);
    const paths = subs.flatMap((s) => (s.type === 2 ? s.options.map((o) => `/${name} ${s.name} ${o.name}`) : `/${name} ${s.name}`));
    for (const command of paths.length ? paths : [`/${name}`]) {
      if (name !== 'ayuda') assert.ok(titles.includes(command), `falta ${command}`);
    }
  }
  const size = embeds.reduce((n, e) => n + e.title.length + e.description.length + e.fields.reduce((m, f) => m + f.name.length + f.value.length, 0), 0);
  assert.ok(size <= 6000, `ocupa ${size} caracteres`); // límite de Discord por mensaje
  const normal = await run(ctx, 'command', { commandName: 'ayuda' });
  assert.ok(!text(normal).includes('/config'));
});
