import type { Campanha } from '../core/tipos';
import { DIVISOES } from '../world/paises';
import { classificar } from './classificacao';

export interface Movimento { clube: number; de: number; para: number }
/** Quatro sobem e quatro caem entre D1↔D2 e D2↔D3. D3 não tem rebaixamento. Sempre preserva 20 clubes por divisão. */
export function aplicarAcessos(ligas: readonly (readonly number[])[], campanhas: readonly Campanha[]): { ligas: number[][]; movimentos: Movimento[] } {
  const novas = ligas.map((l) => l.slice());
  const movimentos: Movimento[] = [];
  for (let base = 0; base < ligas.length; base += DIVISOES) {
    const t = [0, 1, 2].map((d) => classificar(ligas[base + d]!, campanhas));
    for (let d = 0; d < DIVISOES - 1; d++) {
      const caem = t[d]!.slice(-4), sobem = t[d + 1]!.slice(0, 4);
      novas[base + d] = novas[base + d]!.filter((c) => !caem.includes(c)).concat(sobem);
      novas[base + d + 1] = novas[base + d + 1]!.filter((c) => !sobem.includes(c)).concat(caem);
      caem.forEach((c) => movimentos.push({ clube: c, de: d + 1, para: d + 2 }));
      sobem.forEach((c) => movimentos.push({ clube: c, de: d + 2, para: d + 1 }));
    }
  }
  return { ligas: novas.map((l) => l.sort((a, b) => a - b)), movimentos };
}
