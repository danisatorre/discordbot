import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ConfigError, validateEnv } from '../src/config.js';
import { loadCommands } from '../src/loader.js';
import { createSettings } from '../src/services/ajustes.js';
import { migrate, openDatabase } from '../src/services/db.js';

const good = { DISCORD_TOKEN: 'a.b.c', CLIENT_ID: '123456789012345678', GUILD_ID: '123456789012345679' };

test('el .env correcto se acepta y el incorrecto explica cada fallo', () => {
  assert.equal(validateEnv(good).guildId, good.GUILD_ID);
  assert.throws(() => validateEnv({}), (err) => err instanceof ConfigError && /DISCORD_TOKEN[^]*CLIENT_ID[^]*GUILD_ID/.test(err.message));
  assert.throws(() => validateEnv({ ...good, GUILD_ID: 'mi servidor' }), /GUILD_ID debe ser/);
});

test('un error de .env no enseña el token', () => {
  assert.throws(() => validateEnv({ ...good, DISCORD_TOKEN: 'secreto' }), (err) => !err.message.includes('secreto'));
});

test('las migraciones se aplican una sola vez', () => {
  const db = openDatabase(':memory:');
  const version = db.pragma('user_version', { simple: true });
  assert.ok(version >= 1);
  migrate(db);
  assert.equal(db.pragma('user_version', { simple: true }), version);
});

test('los ajustes se conservan al reabrir', () => {
  const db = openDatabase(':memory:');
  createSettings({ db, guildId: '1' }).update('bienvenida', { channelId: '5' });
  createSettings({ db, guildId: '1' }).update('bienvenida', { enabled: true });
  assert.deepEqual(createSettings({ db, guildId: '1' }).get('bienvenida'), { channelId: '5', enabled: true });
  assert.deepEqual(createSettings({ db, guildId: '2' }).get('bienvenida'), {});
});

test('todos los comandos cargan y tienen una definición válida', async () => {
  const { commands } = await loadCommands();
  for (const command of commands.values()) assert.ok(command.data.toJSON().description);
});
