// Cálculos con importes en céntimos enteros
export const toCents = (euros) => Math.round(Number((euros * 100).toFixed(4)));

// Porcentaje de ganancia, o null si no se pagó nada
export const percent = (diff, invested) => (invested ? (diff / invested) * 100 : null);

export function profit(buyCents, currentCents, quantity) {
  const invested = buyCents * quantity;
  const value = currentCents * quantity;
  return { invested, value, diff: value - invested, pct: percent(value - invested, invested) };
}
