const ZONE = 'Europe/Madrid';
const dateFmt = new Intl.DateTimeFormat('es-ES', { timeZone: ZONE, day: '2-digit', month: '2-digit', year: 'numeric' });
const dateTimeFmt = new Intl.DateTimeFormat('es-ES', { timeZone: ZONE, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const numberFmt = new Intl.NumberFormat('es-ES', { useGrouping: 'always' });

export const formatDate = (date) => dateFmt.format(date);
export const formatDateTime = (date) => dateTimeFmt.format(date);
export const formatNumber = (n) => numberFmt.format(n);

const DAY = 86_400_000;
const UNITS = [
  [365 * DAY, 'año', 'años'],
  [30 * DAY, 'mes', 'meses'],
  [DAY, 'día', 'días'],
  [3_600_000, 'hora', 'horas'],
  [60_000, 'minuto', 'minutos'],
];

// Duración aproximada con las dos unidades mayores: «1 año y 2 meses»
export function formatDuration(ms) {
  const parts = [];
  let rest = ms;
  for (const [size, one, many] of UNITS) {
    const n = Math.floor(rest / size);
    rest -= n * size;
    if (n && parts.length < 2) parts.push(`${n} ${n === 1 ? one : many}`);
  }
  return parts.join(' y ') || 'menos de un minuto';
}

const euroFmt = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', useGrouping: 'always' });
const pctFmt = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: 'exceptZero' });

export const formatEuros = (cents) => euroFmt.format(cents / 100);
export const formatPercent = (pct) => (pct === null ? '—' : `${pctFmt.format(pct)} %`);

// «🟢 +4,00 € (+20,0 %)»
export function formatGain(cents, pct) {
  const icon = cents > 0 ? '🟢' : cents < 0 ? '🔴' : '⚪';
  return `${icon} ${cents > 0 ? '+' : ''}${formatEuros(cents)} (${formatPercent(pct)})`;
}

// Fecha de hoy en Madrid, como AAAA-MM-DD
export const today = (now = new Date()) => now.toLocaleDateString('sv-SE', { timeZone: ZONE });
export const formatIsoDate = (iso) => iso.split('-').reverse().join('/');

// «5/3/2026» → «2026-03-05», o null si no existe
export function parseDate(text) {
  const match = text.trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (!match) return null;
  const iso = `${match[3]}-${match[2].padStart(2, '0')}-${match[1].padStart(2, '0')}`;
  const date = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== iso ? null : iso;
}
