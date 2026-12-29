import { fluxo } from '../core/rng';
import type { Clube, Estado } from '../core/tipos';
import { limitar } from '../core/util';
import { posicaoDoClube } from '../competitions/classificacao';

export const capacidadeEfetiva = (c: Clube): number => Math.round(c.estadio.capacidade * (c.obra?.tipo === 'expansao' ? 0.75 : 1) * (c.estadio.conservacao < 40 ? 0.85 : 1));
const ELASTICIDADE = 1.25;
/** Demanda por ingressos: reputação, fase do time, adversário, conforto e preço. */
export function demanda(e: Estado, casa: number, fora: number, preco = e.clubes[casa]!.estadio.preco): number {
  const c = e.clubes[casa]!, s = c.estadio, forma = e.campanhas[casa]!.forma;
  const pts = [...forma].reduce((a, x) => a + (x === 'V' ? 3 : x === 'E' ? 1 : 0), 0) / Math.max(1, forma.length * 3);
  const pos = e.rodada > 5 ? 1 + (10.5 - posicaoDoClube(e, casa)) * 0.008 : 1;
  return s.capacidadeRef * 0.64 * (Math.max(1, preco) / s.precoRef) ** -ELASTICIDADE * (0.55 + c.torcida.humor * 0.0075) * (forma ? 0.85 + pts * 0.33 : 1) * pos
    * limitar(1 + (e.reputacao[fora]! - e.reputacao[casa]!) * 0.015, 0.8, 1.35) * (0.94 + s.modernizacao * 0.015 + s.cobertura * 0.012 + s.iluminacao * 0.01) * (0.85 + s.conservacao * 0.002);
}
export function publicoDaPartida(e: Estado, casa: number, fora: number): number {
  const rng = fluxo(e.seed, e.temporada, e.rodada, 'publico', casa);
  return Math.round(limitar(demanda(e, casa, fora) * rng.range(0.94, 1.06), 50, capacidadeEfetiva(e.clubes[casa]!)));
}
