// Precios de mercado en EUR, tomados de la API pública de Skinport. Una sola
// petición trae todos los objetos. Skinport limita las peticiones por IP y, si se
// abusa, bloquea durante un buen rato: hay que pedir poco y respetar su espera.
// Este módulo no depende de Discord.
import fs from 'node:fs';
import path from 'node:path';

const API_URL = 'https://api.skinport.com/v1/items?app_id=730&currency=EUR&tradable=0';
export const TTL = 24 * 60 * 60_000; // una descarga al día
export const MIN_RETRY = 2 * 60_000;
export const MAX_RETRY = 60 * 60_000;
const MAX_TIMER = 2 ** 31 - 1;

// De menos a más desgaste
const WEARS = [
  ['Factory New', 'fn'],
  ['Minimal Wear', 'mw'],
  ['Field-Tested', 'ft'],
  ['Well-Worn', 'ww'],
  ['Battle-Scarred', 'bs'],
];
const WEAR_NAMES = WEARS.map(([name]) => name);
const WEAR_END = new RegExp(` \\((${WEAR_NAMES.join('|')})\\)$`);

export const makeKey = (name, version) => `${name}#${version || ''}`;
export function splitKey(key) {
  const at = key.lastIndexOf('#');
  return at < 0 ? { name: key, version: '' } : { name: key.slice(0, at), version: key.slice(at + 1) };
}
export const displayName = (name, version) => (version ? `${name} · ${version}` : name);

// Precio = anuncio más barato a la venta ahora mismo. Si no hay ninguno, o solo
// quedan anuncios sueltos disparatados, se usa el precio de referencia.
export function choosePrice({ min_price: min, suggested_price: suggested, quantity }) {
  const outlier = suggested != null && quantity < 5 && min > suggested * 2;
  if (min != null && !outlier) return { cents: Math.round(min * 100), estimated: false };
  return suggested != null ? { cents: Math.round(suggested * 100), estimated: true } : null;
}

// Precio exacto o, si no lo hay, el del desgaste más parecido; y si no hay
// StatTrak, el de la versión normal.
export function findPrice(prices, name, version) {
  const exact = prices.get(makeKey(name, version));
  if (exact) return exact;
  const wear = name.match(WEAR_END)?.[1];
  const base = wear ? name.replace(WEAR_END, '') : name;
  const at = WEAR_NAMES.indexOf(wear);
  const endings = wear
    ? [...WEAR_NAMES].sort((a, b) => Math.abs(WEAR_NAMES.indexOf(a) - at) - Math.abs(WEAR_NAMES.indexOf(b) - at)).map((w) => ` (${w})`)
    : [''];
  for (const candidate of new Set([base, base.replace('StatTrak™ ', '')])) {
    for (const ending of endings) {
      const price = prices.get(makeKey(candidate + ending, version));
      if (price) return { cents: price.cents, estimated: true };
    }
  }
  return null;
}

// Retry-After puede venir en segundos o como fecha
export function retryDelay(retryAfter, failures, now) {
  const seconds = Number(retryAfter);
  const asked = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(retryAfter) - now;
  return Math.max(asked || 0, Math.min(MAX_RETRY, MIN_RETRY * 2 ** (failures - 1)));
}

const normalize = (text) =>
  text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export function createPrices({ seedFile, cacheFile, logger, fetch = globalThis.fetch, now = Date.now }) {
  let prices = new Map(); // clave → { cents, estimated }
  let index = []; // para el autocompletado: { key, text }
  let byLowerKey = new Map();
  let updatedAt = null;
  let nextTry = 0;
  let failures = 0;
  let pending = null;
  let timer = null;
  let onUpdate = null;

  function use(entries, date) {
    prices = entries;
    updatedAt = date;
    nextTry = date + TTL;
    byLowerKey = new Map([...entries.keys()].map((key) => [key.toLowerCase(), key]));
    index = [...entries.keys()].map((key) => {
      const short = WEARS.find(([name]) => key.includes(`(${name})`))?.[1] ?? '';
      return { key, text: ` ${normalize(key)} ${short}${key.includes('StatTrak™') ? ' st' : ''}` };
    }).sort((a, b) => a.text.length - b.text.length);
  }

  // Se arranca con los precios más recientes que haya en disco
  const saved = [seedFile, cacheFile].flatMap((file) => {
    try {
      const data = JSON.parse(fs.readFileSync(file, 'utf8'));
      return typeof data.updatedAt === 'number' && typeof data.prices[0]?.[1] === 'number' ? [data] : [];
    } catch {
      return []; // no existe todavía, o quedó dañado
    }
  }).sort((a, b) => b.updatedAt - a.updatedAt)[0];
  if (saved) {
    use(new Map(saved.prices.map(([key, euros, estimated]) => [key, { cents: Math.round(euros * 100), estimated: Boolean(estimated) }])), saved.updatedAt);
  }

  // Se escribe aparte y se renombra: un corte de luz no deja la caché a medias
  async function saveCache() {
    try {
      await fs.promises.mkdir(path.dirname(cacheFile), { recursive: true });
      const data = { updatedAt, prices: [...prices].map(([key, p]) => [key, p.cents / 100, +p.estimated]) };
      await fs.promises.writeFile(`${cacheFile}.tmp`, JSON.stringify(data));
      await fs.promises.rename(`${cacheFile}.tmp`, cacheFile);
    } catch (err) {
      logger.warn(`No se pudo guardar la caché de precios: ${err.message}`);
    }
  }

  async function download() {
    let res;
    try {
      // Skinport exige aceptar brotli
      res = await fetch(API_URL, { headers: { 'Accept-Encoding': 'br' }, signal: AbortSignal.timeout(10_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const next = new Map();
      for (const item of await res.json()) {
        const price = choosePrice(item);
        if (price) next.set(makeKey(item.market_hash_name, item.version), price);
      }
      if (!next.size) throw new Error('respuesta vacía');
      use(next, now());
      failures = 0;
    } catch (err) {
      // Se siguen usando los últimos precios conocidos
      failures++;
      const delay = retryDelay(res?.headers.get('retry-after'), failures, now());
      nextTry = now() + delay;
      logger.warn(`No se pudieron actualizar los precios (${err.message}). Nuevo intento en ${Math.round(delay / 60_000)} min.`);
      return false;
    }
    logger.info(`Precios actualizados: ${prices.size} objetos`);
    await saveCache();
    return true;
  }

  // Descarga solo si toca. Las llamadas que coincidan comparten la misma petición.
  function refresh() {
    if (pending) return pending;
    if (now() < nextTry) return Promise.resolve(false);
    pending = download().finally(() => { pending = null; });
    return pending;
  }

  function schedule() {
    timer = setTimeout(async () => {
      const updated = await refresh();
      if (timer === null) return; // detenido mientras descargaba
      schedule();
      try {
        if (updated) await onUpdate?.();
      } catch (err) {
        logger.error('Fallo después de actualizar los precios', err);
      }
    }, Math.min(MAX_TIMER, Math.max(0, nextTry - now())));
  }

  return {
    refresh,
    get updatedAt() {
      return updatedAt;
    },
    get size() {
      return prices.size;
    },
    start(callback) {
      onUpdate = callback;
      schedule();
    },
    stop() {
      clearTimeout(timer);
      timer = null;
    },
    get: (name, version) => findPrice(prices, name, version),

    // Lo que escribió o eligió el usuario → { name, version } exactos, o null
    resolve(input) {
      const text = input.trim();
      const key = byLowerKey.get(text.toLowerCase()) ?? byLowerKey.get(`${text.toLowerCase()}#`);
      if (key) return splitKey(key);
      const { name, version } = splitKey(text);
      return findPrice(prices, name, version) ? { name, version } : null; // sin anuncios de ese desgaste
    },

    // Claves que contienen todas las palabras. Admite «fn», «mw»… y «st»
    search(query, limit = 25) {
      const words = normalize(query).split(' ').filter(Boolean);
      const found = [];
      if (!words.length) return found;
      // Primero las que tienen palabras que empiezan así; después el resto
      const starts = words.map((w) => ` ${w}`);
      const rest = [];
      for (const { key, text } of index) {
        if (key.length > 100) continue; // límite de Discord por valor
        if (starts.every((w) => text.includes(w))) found.push(key);
        else if (rest.length < limit && words.every((w) => text.includes(w))) rest.push(key);
        if (found.length === limit) break;
      }
      return [...found, ...rest].slice(0, limit);
    },
  };
}
