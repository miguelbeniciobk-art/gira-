/** Gerador mulberry32 + hash de fluxo. Nenhum estado global: cada evento cria o seu próprio fluxo. */
export interface Rng {
  next(): number;
  int(min: number, max: number): number;
  range(min: number, max: number): number;
  gauss(media?: number, desvio?: number): number;
  chance(p: number): boolean;
  pick<T>(lista: readonly T[]): T;
  poisson(lambda: number): number;
  embaralhar<T>(lista: readonly T[]): T[];
}

export function mulberry32(semente: number): () => number {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function misturar(h: number, k: number): number {
  k = Math.imul(k, 0xcc9e2d51);
  k = (k << 15) | (k >>> 17);
  k = Math.imul(k, 0x1b873593);
  h ^= k;
  h = (h << 13) | (h >>> 19);
  return (Math.imul(h, 5) + 0xe6546b64) | 0;
}

function finalizar(h: number): number {
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

export function hashTexto(texto: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) h = Math.imul(h ^ texto.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

/** hash(seed, temporada, rodada, evento, id) — a chave de todo fluxo aleatório do motor. */
export function hash(seed: number, temporada: number, rodada: number, evento: string, id: number | string): number {
  let h = misturar(0x9747b28c, seed | 0);
  h = misturar(h, temporada | 0);
  h = misturar(h, rodada | 0);
  h = misturar(h, hashTexto(evento));
  h = misturar(h, typeof id === 'number' ? id | 0 : hashTexto(id));
  return finalizar(h);
}

export function criarRng(semente: number): Rng {
  const next = mulberry32(semente);
  const gauss = (media = 0, desvio = 1): number => {
    const u = 1 - next();
    const v = next();
    return media + desvio * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  return {
    next,
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    range: (min, max) => min + next() * (max - min),
    gauss,
    chance: (p) => next() < p,
    pick: (lista) => {
      if (lista.length === 0) throw new Error('pick em lista vazia');
      return lista[Math.floor(next() * lista.length)] as (typeof lista)[number];
    },
    poisson: (lambda) => {
      const limite = Math.exp(-Math.max(0, lambda));
      let k = 0;
      let p = next();
      while (p > limite && k < 30) {
        k++;
        p *= next();
      }
      return k;
    },
    embaralhar: (lista) => {
      const r = lista.slice();
      for (let i = r.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [r[i], r[j]] = [r[j]!, r[i]!];
      }
      return r;
    },
  };
}

export const fluxo = (seed: number, temporada: number, rodada: number, evento: string, id: number | string): Rng =>
  criarRng(hash(seed, temporada, rodada, evento, id));
