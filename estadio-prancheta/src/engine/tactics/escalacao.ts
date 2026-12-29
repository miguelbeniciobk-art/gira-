import { A, type Jogador, type Posicao, type Tatica } from '../core/tipos';
import { rendimento } from '../players/atributos';
import { posicaoDaVaga } from './formacoes';

export const TAM_BANCO = 9;
/** Rendimento esperado hoje: qualidade na função, condição, moral e ritmo. */
export const aptidao = (j: Jogador, pos: Posicao): number => rendimento(j, pos) * (0.72 + 0.28 * (j.condicao / 100)) * (0.97 + j.moral / 2000) * (1 - Math.max(0, j.fadiga - 60) / 400);

export interface Escalacao { titulares: (string | null)[]; banco: string[]; posicoes: Posicao[] }
/** Escolha gulosa pelos melhores pares (vaga, atleta); goleiro é sempre a primeira vaga. */
export function escalar(t: Pick<Tatica, 'formacao' | 'pontos'>, aptos: readonly Jogador[]): Escalacao {
  const posicoes = Array.from({ length: 11 }, (_, i) => posicaoDaVaga(t, i));
  const titulares = new Array<string | null>(11).fill(null);
  const usados = new Set<string>();
  const pares: { v: number; j: Jogador; n: number }[] = [];
  for (let v = 0; v < 11; v++) for (const j of aptos) pares.push({ v, j, n: aptidao(j, posicoes[v]!) + (posicoes[v] === 'GOL' && j.pos === 'GOL' ? 100 : 0) - (j.pos === 'GOL' && posicoes[v] !== 'GOL' ? 50 : 0) });
  pares.sort((a, b) => b.n - a.n || a.v - b.v || (a.j.id < b.j.id ? -1 : 1));
  for (const { v, j } of pares) {
    if (titulares[v] !== null || usados.has(j.id)) continue;
    titulares[v] = j.id;
    usados.add(j.id);
  }
  return { titulares, banco: montarBanco(aptos.filter((j) => !usados.has(j.id))), posicoes };
}
export function montarBanco(resto: readonly Jogador[]): string[] {
  const ordem = resto.slice().sort((a, b) => aptidao(b, b.pos) - aptidao(a, a.pos) || (a.id < b.id ? -1 : 1));
  const gol = ordem.find((j) => j.pos === 'GOL');
  return [...(gol ? [gol] : []), ...ordem.filter((j) => j.pos !== 'GOL')].slice(0, TAM_BANCO).map((j) => j.id);
}
export function funcoes(titulares: readonly Jogador[]): { capitao: string | null; faltas: string | null; penaltis: string | null; escanteios: string | null } {
  const linha = titulares.filter((j) => j.pos !== 'GOL');
  const melhor = (f: (j: Jogador) => number, l = linha): string | null => l.slice().sort((a, b) => f(b) - f(a) || (a.id < b.id ? -1 : 1))[0]?.id ?? null;
  return {
    capitao: melhor((j) => j.atr[A.lideranca]! + j.idade, titulares.slice()),
    faltas: melhor((j) => j.atr[A.tecnica]! + j.atr[A.finalizacao]! + (j.especialidades.includes('cobrador') ? 15 : 0)),
    penaltis: melhor((j) => j.atr[A.finalizacao]! + j.atr[A.compostura]!),
    escanteios: melhor((j) => j.atr[A.cruzamento]! + j.atr[A.tecnica]! * 0.5),
  };
}
