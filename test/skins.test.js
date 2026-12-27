import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAlerts, decide } from '../src/services/alertas.js';
import { openDatabase } from '../src/services/db.js';
import { profit, toCents } from '../src/services/dinero.js';
import { createSkins } from '../src/services/skins.js';
import { formatEuros, formatGain, parseDate, today } from '../src/utils/formato.js';

const logger = { error() {} };

function setup(book) {
  const db = openDatabase(':memory:');
  const prices = { get: (name) => book[name] ?? null };
  const options = { db, guildId: 'g', prices, logger };
  return { skins: createSkins(options), alerts: createAlerts(options) };
}
const skin = (userId, name, buyCents, quantity = 1) => ({ userId, name, version: '', buyCents, quantity, boughtAt: '2026-01-01' });

test('euros a céntimos sin errores de coma flotante', () => {
  assert.deepEqual([0.1, 19.99, 1.005, 4.35, 1_000_000].map(toCents), [10, 1999, 101, 435, 100_000_000]);
});

test('beneficio en euros y en porcentaje', () => {
  assert.deepEqual(profit(1000, 1250, 2), { invested: 2000, value: 2500, diff: 500, pct: 25 });
  assert.equal(profit(1000, 500, 1).pct, -50);
  assert.equal(profit(0, 500, 1).pct, null);
});

test('resumen con ventas parciales y skins sin precio', () => {
  const { skins } = setup({ A: { cents: 1500, estimated: true } });
  const id = skins.add(skin('u', 'A', 1000, 3));
  skins.add(skin('u', 'B', 700));
  const sale = skins.sell('u', id, { quantity: 1, sellCents: 800, soldAt: '2026-02-01' });
  assert.deepEqual([sale.diff, sale.left], [-200, 2]);
  const s = skins.summary('u');
  assert.deepEqual([s.invested, s.value, s.unrealized, s.realized, s.total], [2700, 3000, 1000, -200, 800]);
  assert.deepEqual([s.unpriced, s.estimated, s.units], [1, 1, 3]);
  assert.equal(s.totalPct, (800 / 3000) * 100);
});

test('vender más de las que hay no cambia nada; venderlas todas la quita', () => {
  const { skins } = setup({});
  const id = skins.add(skin('u', 'A', 1000, 2));
  assert.equal(skins.sell('u', id, { quantity: 3, sellCents: 1, soldAt: '2026-02-01' }), null);
  assert.equal(skins.get('u', id).quantity, 2);
  skins.sell('u', id, { sellCents: 1200, soldAt: '2026-02-01' });
  assert.equal(skins.get('u', id), null);
  assert.equal(skins.summary('u').realized, 400);
});

test('nadie puede tocar las skins ni las alertas de otra persona', () => {
  const { skins, alerts } = setup({ A: { cents: 100, estimated: false } });
  const id = skins.add(skin('u', 'A', 1000));
  assert.equal(skins.get('otro', id), null);
  assert.equal(skins.remove('otro', id), false);
  assert.equal(skins.sell('otro', id, { sellCents: 1, soldAt: '2026-02-01' }), null);
  const alert = alerts.add({ userId: 'u', name: 'A', version: '', type: 'sube_a', threshold: 500 });
  assert.equal(alerts.remove('otro', alert.id), false);
  assert.equal(alerts.remove('u', alert.id), true);
  assert.equal(skins.remove('u', id), true);
});

test('la clasificación ordena por ganancia total', () => {
  const { skins } = setup({ A: { cents: 1500, estimated: false } });
  skins.add(skin('uno', 'A', 1400));
  skins.add(skin('dos', 'A', 1000));
  skins.add(skin('fuera', 'A', 1));
  assert.deepEqual(skins.ranking((id) => id !== 'fuera').map((r) => [r.position, r.userId, r.total]), [[1, 'dos', 500], [2, 'uno', 100]]);
});

test('condiciones de las alertas, justo en el límite', () => {
  const fires = (type, threshold, cents, base = null) => decide({ type, threshold, base_cents: base, triggered: 0 }, { cents, estimated: false }) === 'fire';
  assert.deepEqual([fires('sube_a', 500, 500), fires('sube_a', 500, 499)], [true, false]);
  assert.deepEqual([fires('baja_a', 500, 500), fires('baja_a', 500, 501)], [true, false]);
  assert.deepEqual([fires('sube_pct', 1000, 1100, 1000), fires('sube_pct', 1000, 1099, 1000)], [true, false]);
  assert.deepEqual([fires('baja_pct', 1000, 900, 1000), fires('baja_pct', 1000, 901, 1000)], [true, false]);
});

test('una alerta avisa una vez y se rearma al dejar de cumplirse', async () => {
  const book = { A: { cents: 400, estimated: false } };
  const { alerts } = setup(book);
  alerts.add({ userId: 'u', name: 'A', version: '', type: 'sube_a', threshold: 500 });
  let sent = 0;
  const check = async (cents, estimated = false) => {
    book.A = { cents, estimated };
    await alerts.check(async () => ++sent > 0);
    return sent;
  };
  assert.equal(await check(600, true), 0); // estimado: no avisa
  assert.equal(await check(600), 1);
  assert.equal(await check(700), 1);
  assert.equal(await check(300, true), 1); // estimado: tampoco rearma
  assert.equal(await check(700), 1);
  assert.equal(await check(400), 1);
  assert.equal(await check(500), 2);
});

test('si no se puede avisar, la alerta queda pendiente', async () => {
  const book = { A: { cents: 400, estimated: false } };
  const { alerts } = setup(book);
  alerts.add({ userId: 'u', name: 'A', version: '', type: 'baja_a', threshold: 300 });
  book.A.cents = 200;
  await alerts.check(async () => false);
  await alerts.check(async () => { throw new Error('sin red'); });
  assert.equal(alerts.list('u')[0].triggered, 0);
  await Promise.all([alerts.check(async () => true), alerts.check(() => assert.fail('repetida'))]);
  assert.equal(alerts.list('u')[0].triggered, 1);
});

test('si ya se cumple al crearla, espera al siguiente cruce', () => {
  const { alerts } = setup({ A: { cents: 400, estimated: false } });
  assert.equal(alerts.add({ userId: 'u', name: 'A', version: '', type: 'sube_a', threshold: 300 }).triggered, true);
});

test('con precio estimado, el porcentaje se cuenta desde el primer precio real', async () => {
  const book = { A: { cents: 9999, estimated: true } };
  const { alerts } = setup(book);
  assert.equal(alerts.add({ userId: 'u', name: 'A', version: '', type: 'baja_pct', threshold: 1000 }).base, null);
  book.A = { cents: 1000, estimated: false };
  await alerts.check(() => assert.fail('no debía avisar'));
  assert.equal(alerts.list('u')[0].base_cents, 1000);
});

test('fechas de Madrid y formatos en español', () => {
  assert.equal(today(new Date('2026-06-30T22:30:00Z')), '2026-07-01');
  assert.equal(parseDate('5/3/2026'), '2026-03-05');
  assert.deepEqual([parseDate('31/02/2026'), parseDate('2026-03-05'), parseDate('hola')], [null, null, null]);
  assert.equal(formatEuros(123456).replace(/\s/g, ' '), '1.234,56 €');
  assert.equal(formatGain(-250, -12.5).replace(/\s/g, ' '), '🔴 -2,50 € (-12,5 %)');
});
