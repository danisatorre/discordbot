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
