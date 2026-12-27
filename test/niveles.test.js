import assert from 'node:assert/strict';
import { test } from 'node:test';
import { progressBar } from '../src/commands/nivel.js';
import { openDatabase } from '../src/services/db.js';
import { createLevels, progress, voiceEarners, xpForNext } from '../src/services/niveles.js';
import { paginate } from '../src/utils/paginas.js';

test('la fórmula de XP por nivel', () => {
  assert.deepEqual([0, 1, 2, 10].map(xpForNext), [100, 155, 220, 1100]);
});

test('el nivel cambia justo al llegar a la XP pedida', () => {
  assert.deepEqual(progress(0), { level: 0, current: 0, needed: 100 });
  assert.deepEqual(progress(99), { level: 0, current: 99, needed: 100 });
  assert.deepEqual(progress(100), { level: 1, current: 0, needed: 155 });
  assert.deepEqual(progress(256), { level: 2, current: 1, needed: 220 });
});

test('los mensajes dan entre 15 y 25 XP, con 60 segundos de espera', () => {
  let time = 1000;
  let dice = 0;
  const levels = createLevels({ db: openDatabase(':memory:'), guildId: 'g', now: () => time, random: () => dice });
  levels.addMessage('a');
  assert.equal(levels.get('a').total, 15);
  time += 59_999;
  assert.equal(levels.addMessage('a'), null);
  time += 1;
  dice = 0.9999;
  levels.addMessage('a');
  assert.equal(levels.get('a').total, 40);
});

test('avisa solo al subir de nivel', () => {
  const levels = createLevels({ db: openDatabase(':memory:'), guildId: 'g' });
  assert.equal(levels.add('a', 99).leveledUp, false);
  assert.deepEqual(levels.add('a', 1), { userId: 'a', level: 1, leveledUp: true });
  assert.equal(levels.add('a', 1).leveledUp, false);
});

test('la XP de voz exige dos personas, sin bots, ensordecidos ni canal AFK', () => {
  const p = (id, extra) => ({ id, bot: false, deaf: false, ...extra });
  assert.deepEqual(voiceEarners([{ afk: false, members: [p('a'), p('b')] }]), ['a', 'b']);
  assert.deepEqual(voiceEarners([{ afk: false, members: [p('a'), p('x', { bot: true })] }]), []);
  assert.deepEqual(voiceEarners([{ afk: false, members: [p('a'), p('b', { deaf: true })] }]), ['a']);
  assert.deepEqual(voiceEarners([{ afk: true, members: [p('a'), p('b')] }]), []);
});

test('el volcado guarda solo los cambios y se recupera al reiniciar', () => {
  const db = openDatabase(':memory:');
  const levels = createLevels({ db, guildId: 'g' });
  levels.add('a', 50);
  levels.add('b', 200);
  assert.equal(levels.flush(), 2);
  assert.equal(levels.flush(), 0);
  const again = createLevels({ db, guildId: 'g' });
  assert.deepEqual(again.ranking().map((r) => [r.userId, r.position, r.total]), [['b', 1, 200], ['a', 2, 50]]);
  assert.deepEqual(again.ranking((id) => id === 'a').map((r) => r.position), [1]);
});

test('barra de progreso y paginación en los extremos', () => {
  assert.match(progressBar(0, 100), /^⬛+ 0 %$/);
  assert.equal(paginate([], 3, 10).pages, 1);
  assert.deepEqual(paginate([1, 2, 3], 9, 2), { page: 1, pages: 2, items: [3] });
});
