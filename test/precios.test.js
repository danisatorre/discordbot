import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { choosePrice, createPrices, findPrice, retryDelay, TTL } from '../src/services/precios.js';

const logger = { info() {}, warn() {}, error() {} };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bot-precios-'));
after(() => fs.rmSync(dir, { recursive: true }));
const none = path.join(dir, 'no-existe.json');
const MIN = 60_000;

const item = (name, min, extra) => ({ market_hash_name: name, version: null, min_price: min, suggested_price: min, quantity: 10, ...extra });
const ok = (items) => ({ ok: true, status: 200, headers: new Headers(), json: async () => items });
const book = (entries) => new Map(Object.entries(entries).map(([k, cents]) => [k, { cents, estimated: false }]));

test('elige el anuncio más barato o el precio de referencia', () => {
  assert.deepEqual(choosePrice({ min_price: 10.1, suggested_price: 12, quantity: 3 }), { cents: 1010, estimated: false });
  assert.deepEqual(choosePrice({ min_price: null, suggested_price: 12, quantity: 0 }), { cents: 1200, estimated: true });
  assert.deepEqual(choosePrice({ min_price: 25, suggested_price: 12, quantity: 4 }), { cents: 1200, estimated: true });
  assert.deepEqual(choosePrice({ min_price: 25, suggested_price: 12, quantity: 5 }), { cents: 2500, estimated: false });
  assert.deepEqual(choosePrice({ min_price: 24, suggested_price: 12, quantity: 1 }), { cents: 2400, estimated: false });
  assert.deepEqual(choosePrice({ min_price: 5, suggested_price: null, quantity: 1 }), { cents: 500, estimated: false });
  assert.equal(choosePrice({ min_price: null, suggested_price: null, quantity: 0 }), null);
});

test('sin ese desgaste usa el más parecido y lo marca como estimado', () => {
  const prices = book({ 'AK | X (Factory New)#': 900, 'AK | X (Well-Worn)#': 300 });
  assert.deepEqual(findPrice(prices, 'AK | X (Well-Worn)', ''), { cents: 300, estimated: false });
  assert.deepEqual(findPrice(prices, 'AK | X (Battle-Scarred)', ''), { cents: 300, estimated: true });
  assert.deepEqual(findPrice(prices, 'AK | X (Minimal Wear)', ''), { cents: 900, estimated: true });
});

test('StatTrak: antes otro desgaste StatTrak que la versión normal', () => {
  const normal = { '★ Bayonet | X (Field-Tested)#': 100 };
  assert.deepEqual(findPrice(book(normal), '★ StatTrak™ Bayonet | X (Field-Tested)', ''), { cents: 100, estimated: true });
  const both = book({ ...normal, '★ StatTrak™ Bayonet | X (Battle-Scarred)#': 200 });
  assert.equal(findPrice(both, '★ StatTrak™ Bayonet | X (Field-Tested)', '').cents, 200);
});

test('las fases Doppler no se mezclan', () => {
  const prices = book({ '★ K | Doppler (Factory New)#Ruby': 5000, '★ K | Doppler (Factory New)#Phase 1': 700 });
  assert.equal(findPrice(prices, '★ K | Doppler (Factory New)', 'Phase 1').cents, 700);
  assert.equal(findPrice(prices, '★ K | Doppler (Minimal Wear)', 'Ruby').cents, 5000);
  assert.equal(findPrice(prices, '★ K | Doppler (Factory New)', 'Sapphire'), null);
});

test('la espera crece de 2 minutos a 1 hora y respeta Retry-After', () => {
  assert.deepEqual([1, 2, 3, 20].map((n) => retryDelay(null, n, 0) / MIN), [2, 4, 8, 60]);
  assert.equal(retryDelay('7200', 1, 0), 120 * MIN);
  assert.equal(retryDelay('10', 1, 0), 2 * MIN);
  assert.equal(retryDelay(new Date(90 * MIN).toUTCString(), 1, 0), 90 * MIN);
});

test('descarga una vez al día, comparte la petición y guarda la caché', async () => {
  let time = 1_000_000;
  let calls = 0;
  const cacheFile = path.join(dir, 'cache.json');
  const options = { seedFile: none, cacheFile, logger, now: () => time };
  const prices = createPrices({ ...options, fetch: async () => (calls++, ok([item('A', 1.5), item('B', 2, { version: 'Ruby' })])) });
  await Promise.all([prices.refresh(), prices.refresh(), prices.refresh()]);
  assert.equal(calls, 1);
  assert.equal(prices.get('B', 'Ruby').cents, 200);
  time += TTL - 1;
  await prices.refresh();
  assert.equal(calls, 1);

  // Al reiniciar se lee la caché y no se descarga otra vez
  const again = createPrices({ ...options, fetch: () => assert.fail('no debía descargar') });
  assert.equal(again.get('A', '').cents, 150);
  assert.equal(await again.refresh(), false);
  time += 1;
  await prices.refresh();
  assert.equal(calls, 2);
});

test('si la descarga falla conserva los precios, espera y no toca la caché', async () => {
  let time = TTL * 2;
  let calls = 0;
  const seedFile = path.join(dir, 'seed.json');
  const cacheFile = path.join(dir, 'fallo.json');
  fs.writeFileSync(seedFile, JSON.stringify({ updatedAt: 1, prices: [['A#', 3, 1]] }));
  const prices = createPrices({
    seedFile, cacheFile, logger, now: () => time,
    fetch: async () => (calls++, { ok: false, status: 429, headers: new Headers({ 'retry-after': '600' }) }),
  });
  assert.equal(await prices.refresh(), false);
  assert.deepEqual(prices.get('A', ''), { cents: 300, estimated: true });
  assert.equal(fs.existsSync(cacheFile), false);
  time += 9 * MIN;
  await prices.refresh();
  assert.equal(calls, 1);
  time += MIN;
  await prices.refresh();
  assert.equal(calls, 2);
});

test('arranca con el archivo más reciente aunque el otro esté dañado', () => {
  const file = (name, content) => {
    const full = path.join(dir, name);
    fs.writeFileSync(full, content);
    return full;
  };
  const old = file('viejo.json', JSON.stringify({ updatedAt: 1, prices: [['A#', 1, 0]] }));
  const recent = file('nuevo.json', JSON.stringify({ updatedAt: 2, prices: [['A#', 2, 0]] }));
  const broken = file('roto.json', '{"updatedAt": 3, "pri');
  const cents = (seedFile, cacheFile) => createPrices({ seedFile, cacheFile, logger }).get('A', '').cents;
  assert.equal(cents(old, recent), 200);
  assert.equal(cents(recent, old), 200);
  assert.equal(cents(old, broken), 100);
});

test('el autocompletado encuentra por palabras y abreviaturas, con un máximo de 25', async () => {
  const names = ['AK-47 | Redline (Field-Tested)', 'AK-47 | Redline (Minimal Wear)', 'StatTrak™ AK-47 | Redline (Field-Tested)', 'x'.repeat(120)];
  const many = Array.from({ length: 40 }, (_, i) => `Pegatina ${i}`);
  const prices = createPrices({ seedFile: none, cacheFile: path.join(dir, 'busca.json'), logger, fetch: async () => ok([...names, ...many].map((n) => item(n, 1))) });
  await prices.refresh();
  assert.deepEqual(prices.search('ak redline ft'), [`${names[0]}#`, `${names[2]}#`]);
  assert.equal(prices.search('st redline')[0], `${names[2]}#`);
  assert.equal(prices.search('pegatina').length, 25);
  assert.deepEqual(prices.search('xxxx'), []);
  assert.deepEqual(prices.search(''), []);
  assert.deepEqual(prices.resolve('ak-47 | redline (field-tested)'), { name: names[0], version: '' });
  assert.deepEqual(prices.resolve('AK-47 | Redline (Well-Worn)'), { name: 'AK-47 | Redline (Well-Worn)', version: '' });
  assert.equal(prices.resolve('AK-47 | Inventada'), null);
});
