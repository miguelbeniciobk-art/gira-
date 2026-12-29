import type { Formacao, Ponto, Posicao, Tatica } from '../core/tipos';

type V = [Posicao, number, number];
// x: 0 = linha do próprio gol, 1 = gol adversário; y: 0 = lateral esquerda, 1 = direita.
const L4: V[] = [['GOL', 0.04, 0.5], ['LD', 0.24, 0.86], ['ZAG', 0.18, 0.62], ['ZAG', 0.18, 0.38], ['LE', 0.24, 0.14]];
const L3: V[] = [['GOL', 0.04, 0.5], ['ZAG', 0.19, 0.74], ['ZAG', 0.17, 0.5], ['ZAG', 0.19, 0.26]];
export const FORMACOES: Record<Formacao, V[]> = {
  '4-4-2': [...L4, ['MD', 0.48, 0.86], ['MC', 0.42, 0.6], ['MC', 0.42, 0.4], ['ME', 0.48, 0.14], ['ATA', 0.72, 0.6], ['ATA', 0.72, 0.4]],
  '4-3-3': [...L4, ['VOL', 0.36, 0.5], ['MC', 0.46, 0.68], ['MC', 0.46, 0.32], ['PD', 0.68, 0.84], ['PE', 0.68, 0.16], ['ATA', 0.76, 0.5]],
  '4-2-3-1': [...L4, ['VOL', 0.37, 0.62], ['VOL', 0.37, 0.38], ['PD', 0.6, 0.84], ['MEI', 0.57, 0.5], ['PE', 0.6, 0.16], ['ATA', 0.76, 0.5]],
  '3-5-2': [...L3, ['MD', 0.45, 0.9], ['VOL', 0.36, 0.5], ['MC', 0.45, 0.66], ['MC', 0.45, 0.34], ['ME', 0.45, 0.1], ['ATA', 0.72, 0.6], ['ATA', 0.72, 0.4]],
  '3-4-3': [...L3, ['MD', 0.45, 0.88], ['MC', 0.4, 0.6], ['MC', 0.4, 0.4], ['ME', 0.45, 0.12], ['PD', 0.69, 0.78], ['PE', 0.69, 0.22], ['ATA', 0.76, 0.5]],
  '5-3-2': [['GOL', 0.04, 0.5], ['LD', 0.25, 0.9], ['ZAG', 0.18, 0.7], ['ZAG', 0.16, 0.5], ['ZAG', 0.18, 0.3], ['LE', 0.25, 0.1], ['VOL', 0.38, 0.5], ['MC', 0.45, 0.7], ['MC', 0.45, 0.3], ['ATA', 0.7, 0.6], ['ATA', 0.7, 0.4]],
  '4-1-4-1': [...L4, ['VOL', 0.33, 0.5], ['MD', 0.52, 0.86], ['MC', 0.47, 0.62], ['MC', 0.47, 0.38], ['ME', 0.52, 0.14], ['ATA', 0.75, 0.5]],
  '4-3-1-2': [...L4, ['VOL', 0.36, 0.5], ['MC', 0.43, 0.72], ['MC', 0.43, 0.28], ['MEI', 0.58, 0.5], ['ATA', 0.74, 0.62], ['ATA', 0.74, 0.38]],
};
export const LISTA_FORMACOES = Object.keys(FORMACOES) as Formacao[];
export const pontosDe = (f: Formacao): Ponto[] => FORMACOES[f].map(([, x, y]) => ({ x, y }));

/** A posição exercida depende de onde o jogador foi colocado no campo. */
export function posicaoNoPonto(p: Ponto): Posicao {
  const lado = p.y > 0.76 ? 'D' : p.y < 0.24 ? 'E' : 'C';
  if (p.x < 0.1) return 'GOL';
  if (p.x < 0.31) return lado === 'D' ? 'LD' : lado === 'E' ? 'LE' : 'ZAG';
  if (p.x < 0.55) return lado === 'D' ? 'MD' : lado === 'E' ? 'ME' : p.x < 0.39 ? 'VOL' : 'MC';
  if (p.x < 0.68) return lado === 'D' ? 'PD' : lado === 'E' ? 'PE' : 'MEI';
  return lado === 'D' ? 'PD' : lado === 'E' ? 'PE' : 'ATA';
}
/** Posição da vaga: a nominal da formação enquanto ninguém a arrastou; depois, a da zona do campo. */
export function posicaoDaVaga(t: Pick<Tatica, 'formacao' | 'pontos'>, i: number): Posicao {
  const v = FORMACOES[t.formacao][i]!;
  const p = t.pontos[i]!;
  return Math.abs(p.x - v[1]) < 0.015 && Math.abs(p.y - v[2]) < 0.015 ? v[0] : posicaoNoPonto(p);
}
export const taticaPadrao = (f: Formacao): Tatica => ({
  formacao: f, bloco: 'medio', estilo: 'equilibrado', construcaoCurta: false, foco: 'misto', linha: 'normal', pontos: pontosDe(f),
  titulares: new Array<string | null>(11).fill(null), banco: [], capitao: null, faltas: null, penaltis: null, escanteios: null, individuais: {},
});
