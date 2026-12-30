/**
 * RNG determinístico. O motor NUNCA usa Math.random nem Date.now.
 *
 * Em vez de um gerador global (cuja sequência muda se alguém inserir uma chamada
 * no meio), cada evento deriva seu próprio fluxo a partir de (seed, chaves...).
 * O resultado não depende da ordem em que as ligas são simuladas.
 */
export interface Rng {
  /** Real em [0, 1). */
  prox(): number;
  /** Inteiro em [min, max], inclusivo. */
  int(min: number, max: number): number;
  real(min: number, max: number): number;
  chance(p: number): boolean;
  escolher<T>(itens: readonly T[]): T;
  /** Índice sorteado proporcionalmente aos pesos. */
  ponderado(pesos: readonly number[]): number;
  normal(media: number, desvio: number): number;
  poisson(lambda: number): number;
  embaralhar<T>(itens: readonly T[]): T[];
  /** Estado interno (uint32), para salvar e retomar. */
  estado(): number;
}

/** FNV-1a com avalanche final. */
export function hash32(...partes: (string | number)[]): number {
  let h = 0x811c9dc5;
  const s = partes.join('|');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

export function criarRng(semente: number): Rng {
  let a = semente >>> 0;
  // mulberry32
  const prox = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    prox,
    int: (min, max) => min + Math.floor(prox() * (max - min + 1)),
    real: (min, max) => min + prox() * (max - min),
    chance: (p) => prox() < p,
    escolher: (itens) => itens[Math.floor(prox() * itens.length)],
    ponderado: (pesos) => {
      let total = 0;
      for (const p of pesos) total += p;
      let r = prox() * total;
      for (let i = 0; i < pesos.length; i++) {
        r -= pesos[i];
        if (r < 0) return i;
      }
      return pesos.length - 1;
    },
    normal: (media, desvio) =>
      media + desvio * Math.sqrt(-2 * Math.log(1 - prox())) * Math.cos(2 * Math.PI * prox()),
    poisson: (lambda) => {
      const limite = Math.exp(-lambda);
      let k = 0;
      let p = prox();
      while (p > limite && k < 15) {
        k++;
        p *= prox();
      }
      return k;
    },
    embaralhar: (itens) => {
      const v = [...itens];
      for (let i = v.length - 1; i > 0; i--) {
        const j = Math.floor(prox() * (i + 1));
        [v[i], v[j]] = [v[j], v[i]];
      }
      return v;
    },
    estado: () => a,
  };
}

export const rngDe = (...chaves: (string | number)[]): Rng => criarRng(hash32(...chaves));

/** Aceita número ou texto livre ("minha-carreira") como seed. */
export function normalizarSeed(entrada: string): number {
  const t = entrada.trim();
  return /^\d{1,9}$/.test(t) ? Number(t) : hash32(t);
}

export const limitar = (v: number, min: number, max: number) => (v < min ? min : v > max ? max : v);
