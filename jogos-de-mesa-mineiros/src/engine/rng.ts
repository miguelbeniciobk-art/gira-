/** Fonte de aleatoriedade: devolve um número em [0, 1). Injetável para os testes. */
export type Rng = () => number;

/**
 * Sorteio imprevisível, vindo do gerador criptográfico do aparelho.
 * Não há semente nem sequência a repetir: nenhuma mão pode ser antecipada.
 */
export const secureRng: Rng = () => {
  const buf = new Uint32Array(2);
  globalThis.crypto.getRandomValues(buf);
  // 53 bits, a precisão inteira de um double.
  return ((buf[0] >>> 5) * 67108864 + (buf[1] >>> 6)) / 9007199254740992;
};

/** Gerador com semente. Só para testes e simulações reproduzíveis. */
export function seededRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const randomInt = (max: number, rng: Rng) => Math.floor(rng() * max);
export const pick = <T>(list: readonly T[], rng: Rng): T => list[randomInt(list.length, rng)];
