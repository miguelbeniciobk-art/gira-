import type { Rng } from '../core/rng';
import type { Estadio } from '../core/tipos';
import { limitar, redondo } from '../core/util';

/** Capacidade típica para uma reputação (curva logística: D3 ~2–5 mil, gigantes ~60 mil). */
export const capacidadeRef = (rep: number): number => Math.round((2000 + 70000 / (1 + Math.exp(-(rep - 76) / 7))) / 100) * 100;

export function gerarEstadio(rng: Rng, nome: string, rep: number, receita: number): Estadio {
  const capRef = capacidadeRef(rep);
  const capacidade = Math.round((capRef * rng.range(0.85, 1.25)) / 100) * 100;
  const s = rng.next();
  const precoRef = limitar(Math.round((receita * 0.25) / 19 / (capRef * 0.62)), 8, 400);
  const niv = limitar(Math.round((rep - 45) / 9), 0, 5);
  return {
    nome, capacidade, capacidadeRef: capRef, assentos: Math.round(capacidade * limitar(0.4 + rep / 160, 0.4, 1)), gramado: rng.int(65, 92), aquecimento: rep > 74 && rng.chance(0.6),
    propriedade: s < (rep > 66 ? 0.75 : 0.45) ? 'proprio' : s < 0.82 ? 'municipal' : 'alugado', preco: precoRef, precoRef, conservacao: rng.int(60, 92),
    modernizacao: niv, iluminacao: limitar(niv + rng.int(0, 1), 1, 5), cobertura: limitar(niv - rng.int(0, 1), 0, 5), ultimoPublico: 0,
  };
}
/** Valor anual de aluguel/uso pago por quem não é dono. */
export const aluguelAnual = (e: Estadio): number => (e.propriedade === 'alugado' ? redondo(e.capacidade * e.precoRef * 1.4) : e.propriedade === 'municipal' ? redondo(e.capacidade * e.precoRef * 0.6) : 0);
export const manutencaoAnual = (e: Estadio): number => redondo(e.capacidade * e.precoRef * (e.propriedade === 'alugado' ? 0.2 : 0.7) * (1 + e.modernizacao * 0.04) + (e.aquecimento ? 250000 : 0));
