import { A, N_ATR, type Atributo, type Especialidade, type Posicao } from '../core/tipos';
import type { Rng } from '../core/rng';
import { limitar } from '../core/util';

type Pesos = Partial<Record<Atributo, number>>;
const PESOS: Record<Posicao, Pesos> = {
  GOL: { goleiro: 9, posicionamento: 3, agilidade: 3, impulsao: 2, concentracao: 2, compostura: 1, decisao: 1, passe: 1 },
  LD: { marcacao: 3, desarme: 3, cruzamento: 3, velocidade: 3, aceleracao: 2, resistencia: 3, passe: 2, posicionamento: 2, decisao: 1, equipe: 1, drible: 1 },
  LE: { marcacao: 3, desarme: 3, cruzamento: 3, velocidade: 3, aceleracao: 2, resistencia: 3, passe: 2, posicionamento: 2, decisao: 1, equipe: 1, drible: 1 },
  ZAG: { marcacao: 5, desarme: 4, cabeceio: 3, forca: 3, posicionamento: 4, concentracao: 2, impulsao: 2, velocidade: 1, passe: 1, compostura: 1 },
  VOL: { marcacao: 3, desarme: 4, passe: 3, posicionamento: 3, resistencia: 3, decisao: 2, forca: 2, equipe: 2, controle: 1, visao: 1 },
  MC: { passe: 4, controle: 3, visao: 3, decisao: 3, resistencia: 3, tecnica: 2, equipe: 2, desarme: 1, posicionamento: 1, finalizacao: 1 },
  MD: { cruzamento: 3, velocidade: 3, drible: 3, passe: 3, resistencia: 3, controle: 2, aceleracao: 2, decisao: 1, equipe: 1, marcacao: 1 },
  ME: { cruzamento: 3, velocidade: 3, drible: 3, passe: 3, resistencia: 3, controle: 2, aceleracao: 2, decisao: 1, equipe: 1, marcacao: 1 },
  MEI: { passe: 4, visao: 4, tecnica: 3, controle: 3, drible: 3, decisao: 3, finalizacao: 2, compostura: 1, agilidade: 1 },
  PD: { drible: 4, velocidade: 4, aceleracao: 3, cruzamento: 2, finalizacao: 3, controle: 3, tecnica: 2, agilidade: 2, decisao: 1 },
  PE: { drible: 4, velocidade: 4, aceleracao: 3, cruzamento: 2, finalizacao: 3, controle: 3, tecnica: 2, agilidade: 2, decisao: 1 },
  ATA: { finalizacao: 6, compostura: 3, posicionamento: 3, cabeceio: 2, controle: 2, velocidade: 2, aceleracao: 2, forca: 2, decisao: 2, impulsao: 1, tecnica: 1 },
};
export const VETOR: Record<Posicao, readonly number[]> = Object.fromEntries(
  Object.entries(PESOS).map(([pos, w]) => {
    const total = Object.values(w).reduce((a, b) => a + b, 0);
    const v = new Array<number>(N_ATR).fill(0);
    for (const [k, x] of Object.entries(w)) v[A[k as Atributo]] = x / total;
    return [pos, v];
  }),
) as unknown as Record<Posicao, readonly number[]>;

const FISICOS = [A.velocidade, A.aceleracao, A.resistencia, A.forca, A.agilidade, A.impulsao];
export const GRUPOS_ATR = {
  tecnicos: ['passe', 'finalizacao', 'drible', 'cruzamento', 'controle', 'marcacao', 'desarme', 'cabeceio', 'tecnica', 'goleiro'] as Atributo[],
  fisicos: ['velocidade', 'aceleracao', 'resistencia', 'forca', 'agilidade', 'impulsao'] as Atributo[],
  mentais: ['visao', 'decisao', 'posicionamento', 'concentracao', 'equipe', 'lideranca', 'compostura'] as Atributo[],
};
export const ehFisico = (i: number): boolean => FISICOS.includes(i as 10);

/** Média ponderada dos atributos relevantes para a posição. */
export function calcularOvr(atr: readonly number[], pos: Posicao): number {
  const v = VETOR[pos];
  let s = 0;
  for (let i = 0; i < N_ATR; i++) s += v[i]! * atr[i]!;
  return Math.round(s * 10) / 10;
}

/** Desloca os atributos relevantes até que o overall alcance o alvo. */
export function ajustarPara(atr: number[], pos: Posicao, alvo: number): void {
  const v = VETOR[pos];
  for (let t = 0; t < 6; t++) {
    const dif = alvo - calcularOvr(atr, pos);
    if (Math.abs(dif) < 0.3) return;
    for (let i = 0; i < N_ATR; i++) if (v[i]! > 0) atr[i] = limitar(Math.round(atr[i]! + dif), 1, 99);
  }
}

export function gerarAtributos(rng: Rng, pos: Posicao, alvo: number): number[] {
  const v = VETOR[pos];
  const atr: number[] = [];
  for (let i = 0; i < N_ATR; i++) {
    let x: number;
    if (v[i]! > 0) x = alvo + rng.gauss(v[i]! * 12, 5.5);
    else if (i === A.goleiro) x = rng.range(3, 14);
    else if (pos === 'GOL' && i < 10) x = rng.gauss(alvo - 36, 6);
    else x = rng.gauss(alvo - 11, 8);
    atr.push(Math.round(limitar(x, 1, 97)));
  }
  ajustarPara(atr, pos, alvo);
  return atr;
}

const PROXIMAS: Record<Posicao, Posicao[]> = {
  GOL: [], LD: ['MD', 'ZAG', 'LE'], LE: ['ME', 'ZAG', 'LD'], ZAG: ['VOL', 'LD', 'LE'], VOL: ['MC', 'ZAG'], MC: ['VOL', 'MEI'],
  MD: ['PD', 'LD', 'ME'], ME: ['PE', 'LE', 'MD'], MEI: ['MC', 'ATA', 'PD', 'PE'], PD: ['MD', 'PE', 'ATA'], PE: ['ME', 'PD', 'ATA'], ATA: ['PD', 'PE', 'MEI'],
};
export const posicoesProximas = (p: Posicao): Posicao[] => PROXIMAS[p];

/** Penalidade por atuar fora de posição: 1 = natural; goleiro improvisado é um desastre. */
export function familiaridade(pos: Posicao, pos2: readonly Posicao[], onde: Posicao): number {
  if (pos === onde) return 1;
  if (pos === 'GOL' || onde === 'GOL') return 0.45;
  if (pos2.includes(onde)) return 0.97;
  if (PROXIMAS[pos].includes(onde)) return 0.9;
  return 0.8;
}
export const rendimento = (j: { atr: number[]; pos: Posicao; pos2: Posicao[] }, onde: Posicao): number =>
  calcularOvr(j.atr, onde) * familiaridade(j.pos, j.pos2, onde);

const REGRAS: Record<Especialidade, [Atributo, Atributo]> = {
  cobrador: ['tecnica', 'passe'], velocista: ['velocidade', 'aceleracao'], cabeceador: ['cabeceio', 'impulsao'], finalizador: ['finalizacao', 'compostura'],
  maestro: ['visao', 'passe'], muralha: ['marcacao', 'desarme'], driblador: ['drible', 'agilidade'], motor: ['resistencia', 'equipe'], paredao: ['goleiro', 'agilidade'],
};
export const ESPECIALIDADES = Object.keys(REGRAS) as Especialidade[];
export const ROTULO_ESP: Record<Especialidade, string> = { cobrador: 'Cobrador', velocista: 'Velocista', cabeceador: 'Cabeceador', finalizador: 'Finalizador', maestro: 'Maestro', muralha: 'Muralha', driblador: 'Driblador', motor: 'Motor', paredao: 'Paredão' };
/** Uma especialidade surge quando os dois atributos-chave superam claramente o overall. */
export function especialidadesDe(atr: readonly number[], ovr: number, pos: Posicao): Especialidade[] {
  return ESPECIALIDADES.filter((e) => {
    if ((e === 'paredao') !== (pos === 'GOL')) return false;
    const [a, b] = REGRAS[e];
    return atr[A[a]]! >= ovr + 5 && atr[A[b]]! >= ovr + 2 && atr[A[a]]! >= 50;
  }).slice(0, 3);
}
