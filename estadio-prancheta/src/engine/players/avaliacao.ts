import { hash } from '../core/rng';
import type { Estado, Jogador } from '../core/tipos';
import { limitar } from '../core/util';
import { nivelCargo } from '../clubs/comissao';

/** Faixa de potencial vista pelo clube: olheiro e análise de dados estreitam a margem de erro. */
export function potencialEstimado(e: Estado, j: Jogador): { min: number; max: number } {
  const c = e.clubes[e.usuario.clube]!, meu = j.clube === c.id;
  const olho = (nivelCargo(c, 'olheiro') + c.instalacoes.dados) / 40;
  const margem = Math.round((meu ? 3 : 7) * (1.15 - olho) * limitar((30 - j.idade) / 10, 0, 1));
  if (margem <= 0) return { min: Math.max(j.pot, Math.round(j.ovr)), max: Math.max(j.pot, Math.round(j.ovr)) };
  const desvio = (hash(e.seed, 0, 0, 'olheiro', j.id) % (margem * 2 + 1)) - margem;
  const centro = j.pot + desvio;
  return { min: Math.max(Math.round(j.ovr), centro - margem), max: Math.min(99, Math.max(Math.round(j.ovr), centro + margem)) };
}
/** Nível de detalhe do relatório sobre o adversário (0–3). */
export const nivelAnalise = (e: Estado): number => {
  const c = e.clubes[e.usuario.clube]!, n = (nivelCargo(c, 'analista') + c.instalacoes.dados) / 2;
  return n >= 13 ? 3 : n >= 7 ? 2 : n >= 3 ? 1 : 0;
};
