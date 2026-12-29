/** LOD 3 — partidas internacionais: modelo estatístico determinístico, sem materializar atletas. */
import { fluxo } from '../core/rng';
import type { Estado } from '../core/tipos';
import { limitar } from '../core/util';
import { MANDO } from './lod2';

export interface ResultadoLod3 { gc: number; gf: number; ca: [number, number]; cv: [number, number]; les: [number, number] }
export function simularLod3(seed: number, temporada: number, rodada: number, casa: number, fora: number, fc: number, ff: number, desfC = 0, desfF = 0): ResultadoLod3 {
  const rng = fluxo(seed, temporada, rodada, 'lod3', casa * 4096 + fora);
  // Desfalques (lesões/suspensões em aberto) reduzem levemente a força.
  const dif = (fc - desfC * 0.25 - (ff - desfF * 0.25)) * 0.048;
  const gc = rng.poisson(limitar(1.27 * Math.exp(dif + MANDO), 0.15, 5));
  const gf = rng.poisson(limitar(1.27 * Math.exp(-dif - MANDO), 0.15, 5));
  return { gc, gf, ca: [rng.poisson(1.9), rng.poisson(2.2)], cv: [rng.poisson(0.09), rng.poisson(0.11)], les: [rng.poisson(0.2), rng.poisson(0.2)] };
}
export function aplicarLod3(e: Estado, casa: number, fora: number): ResultadoLod3 {
  const a = e.campanhas[casa]!, b = e.campanhas[fora]!;
  const r = simularLod3(e.seed, e.temporada, e.rodada, casa, fora, e.forca[casa]!, e.forca[fora]!, a.les, b.les);
  a.ca += r.ca[0]; b.ca += r.ca[1]; a.cv += r.cv[0]; b.cv += r.cv[1];
  // `les` guarda desfalques em aberto; cada rodada recupera cerca de 1/4 deles.
  a.les = Math.round((a.les * 0.75 + r.les[0]) * 100) / 100;
  b.les = Math.round((b.les * 0.75 + r.les[1]) * 100) / 100;
  return r;
}
