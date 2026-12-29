export const limitar = (v: number, min: number, max: number): number => (v < min ? min : v > max ? max : v);
export const soma = (l: readonly number[]): number => l.reduce((a, b) => a + b, 0);
export const media = (l: readonly number[]): number => (l.length ? soma(l) / l.length : 0);
/** Arredonda dinheiro para valores "de contrato" (3 algarismos significativos). */
export function redondo(v: number): number {
  if (!(Math.abs(v) >= 1)) return 0;
  const e = Math.max(0, Math.floor(Math.log10(Math.abs(v))) - 2);
  const p = 10 ** e;
  return Math.round(v / p) * p;
}
export function dinheiro(v: number): string {
  const s = v < 0 ? '-' : '';
  const a = Math.abs(v);
  const f = (n: number, d: number) => n.toFixed(d).replace('.', ',').replace(/,0+$/, '');
  if (a >= 999_500_000) return `${s}R$ ${f(a / 1e9, 2)} bi`;
  if (a >= 999_500) return `${s}R$ ${f(a / 1e6, a >= 1e8 ? 0 : 1)} mi`;
  if (a >= 1000) return `${s}R$ ${f(a / 1e3, 0)} mil`;
  return `${s}R$ ${Math.round(a)}`;
}
/** Cópia profunda de JSON puro (mais rápida que structuredClone para estados deste formato). */
export function copiar<T>(v: T): T {
  if (v === null || typeof v !== 'object') return v;
  if (Array.isArray(v)) {
    const n = v.length;
    const r = new Array(n);
    for (let i = 0; i < n; i++) {
      const x = v[i];
      r[i] = x !== null && typeof x === 'object' ? copiar(x) : x;
    }
    return r as T;
  }
  const r: Record<string, unknown> = {};
  for (const k in v) {
    const x = (v as Record<string, unknown>)[k];
    r[k] = x !== null && typeof x === 'object' ? copiar(x) : x;
  }
  return r as T;
}
