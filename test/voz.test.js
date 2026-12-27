import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { beforeEach, mock, test } from 'node:test';
import { createVoice } from '../src/services/voz.js';

const logger = { info() {}, warn() {}, error() {} };
let people, joins, voice;

class FakeConnection extends EventEmitter {
  state = { status: 'signalling' };
  set(status) {
    const before = this.state;
    this.state = { status };
    this.emit('stateChange', before, this.state);
  }
  destroy(tell) {
    this.told = tell;
    this.set('destroyed');
  }
}

beforeEach(() => {
  mock.timers.reset();
  mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000_000 });
  people = 1;
  joins = [];
  const channel = { members: { filter: () => ({ size: people }) } };
  const guild = { id: 'g', channels: { cache: { get: () => channel } } };
  voice = createVoice({
    logger,
    getGuild: () => guild,
    join: (options) => {
      const connection = new FakeConnection();
      joins.push({ connection, channelId: options.channelId });
      return connection;
    },
  });
});

async function connected(id = 'a') {
  const joining = voice.join(id);
  joins.at(-1).connection.set('ready');
  assert.equal(await joining, true);
}

test('si no conecta en 20 segundos, desiste', async () => {
  const joining = voice.join('a');
  mock.timers.tick(20_000);
  assert.equal(await joining, false);
  assert.equal(voice.channelId, null);
});

test('un corte que no se arregla solo provoca otra conexión sin avisar a Discord', async () => {
  await connected();
  joins[0].connection.set('disconnected');
  mock.timers.tick(20_000);
  assert.equal(joins.length, 2);
  assert.equal(joins[0].connection.told, false);
  mock.timers.tick(39_000); // la segunda espera es el doble
  assert.equal(joins.length, 2);
  mock.timers.tick(1_000);
  assert.equal(joins.length, 3);
});

test('un corte breve no provoca otra conexión', async () => {
  await connected();
  joins[0].connection.set('connecting');
  mock.timers.tick(5_000);
  joins[0].connection.set('ready');
  mock.timers.tick(600_000);
  assert.equal(joins.length, 1);
});

test('sale a los 5 minutos sin personas, salvo que vuelva alguien', async () => {
  await connected();
  people = 0;
  voice.checkEmpty();
  mock.timers.tick(299_000);
  people = 1;
  voice.checkEmpty();
  mock.timers.tick(10_000);
  assert.equal(voice.channelId, 'a');
  people = 0;
  voice.checkEmpty();
  mock.timers.tick(300_000);
  assert.equal(voice.channelId, null);
});

test('si lo desconecta una persona no vuelve; si se perdió la sesión, sí', async () => {
  await connected();
  voice.botMoved(null);
  assert.equal(voice.channelId, null);
  await connected();
  voice.sessionStarted();
  voice.botMoved(null);
  assert.equal(voice.channelId, 'a');
  assert.equal(joins.length, 3);
});

test('cambiar de canal sustituye la conexión', async () => {
  await connected('a');
  await connected('b');
  assert.equal(voice.channelId, 'b');
  assert.equal(joins[0].connection.told, false);
});
