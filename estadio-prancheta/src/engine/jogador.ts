import { pais, PAISES, CONTINENTES } from './paises';
import { limitar, rngDe, type Rng } from './rng';
import { nomeDePessoa } from './nomes';
import { ATRIBUTOS, type Atributo, type Atributos, type Clube, type EstadoJogo, type Jogador, type Posicao } from './tipos';

/** Peso de cada atributo no overall, por posição (soma 1). */
export const PESOS: Record<Posicao, Partial<Atributos>> = {
  GOL: { gol: 0.75, fis: 0.1, pas: 0.1, vel: 0.05 },
  ZAG: { def: 0.55, fis: 0.22, vel: 0.13, pas: 0.1 },
  LAT: { def: 0.34, vel: 0.24, pas: 0.18, dri: 0.12, fis: 0.12 },
  VOL: { def: 0.36, pas: 0.3, fis: 0.22, dri: 0.12 },
  MEI: { pas: 0.4, dri: 0.28, fin: 0.16, fis: 0.1, def: 0.06 },
  PON: { dri: 0.34, vel: 0.28, fin: 0.2, pas: 0.18 },
  CA: { fin: 0.52, dri: 0.16, fis: 0.16, vel: 0.16 },
};
export function overallEm(at: Atributos, pos: Posicao): number {
  let s = 0;
  const w = PESOS[pos];
  for (const k in w) s += at[k as Atributo] * w[k as Atributo]!;
  return Math.round(s * 5);
}
export const overall = (j: Pick<Jogador, 'at' | 'pos'>) => overallEm(j.at, j.pos);

const VIZINHAS: Record<Posicao, Partial<Record<Posicao, number>>> = {
  GOL: {}, ZAG: { LAT: 0.88, VOL: 0.9 }, LAT: { ZAG: 0.87, PON: 0.88, VOL: 0.86 },
  VOL: { ZAG: 0.89, MEI: 0.93 }, MEI: { VOL: 0.92, PON: 0.93, CA: 0.86 },
  PON: { MEI: 0.92, CA: 0.92, LAT: 0.85 }, CA: { PON: 0.92, MEI: 0.86 },
};
/** Encaixe de um jogador da posição `de` atuando em `em`. */
export const encaixe = (de: Posicao, em: Posicao): number =>
  de === em ? 1 : de === 'GOL' || em === 'GOL' ? 0.35 : (VIZINHAS[de][em] ?? 0.76);

export const elencoMedio = (rep: number) => 35 + rep * 0.5;

/** Composição padrão de 24 jogadores. */
export const COMPOSICAO: readonly Posicao[] = [
  'GOL', 'ZAG', 'ZAG', 'LAT', 'LAT', 'VOL', 'MEI', 'MEI', 'PON', 'PON', 'CA',
  'GOL', 'ZAG', 'ZAG', 'LAT', 'LAT', 'VOL', 'VOL', 'MEI', 'PON', 'CA', 'CA',
  'GOL', 'MEI',
];
export const estatZero = () => ({ jogos: 0, gols: 0, assist: 0, somaNotas: 0, amarelos: 0, vermelhos: 0 });
export const dinheiroDe = (cod: string) => CONTINENTES[pais(cod).cont].dinheiro;

/** Arredonda para dois algarismos significativos. */
export function arredondar(v: number): number {
  if (v <= 0) return 0;
  const m = 10 ** Math.max(0, Math.floor(Math.log10(v)) - 1);
  return Math.round(v / m) * m;
}
/** Salário mensal de mercado para um overall. */
export const salarioDeMercado = (ovr: number, cod: string) =>
  arredondar(1500 * Math.exp(0.14 * (ovr - 35)) * dinheiroDe(cod));

export function valorDeMercado(j: Jogador, temporada: number): number {
  const o = overall(j);
  const idade = j.idade <= 23 ? 1 + Math.max(0, j.potencial - o) * 0.05
    : j.idade <= 28 ? 1.05 : Math.max(0.08, 1.05 - (j.idade - 28) * 0.13);
  const contrato = limitar(0.55 + (j.contratoAte - temporada) * 0.2, 0.55, 1.15);
  return Math.max(10_000, arredondar(22_000 * Math.exp((o - 40) * 0.17) * idade * contrato));
}

export function criarJogador(rng: Rng, o: {
  id: string; clubeId: string; paisCod: string; pos: Posicao; idade: number; ovr: number; potencial?: number; temporada: number;
}): Jogador {
  const nac = rng.chance(0.78) ? o.paisCod : rng.escolher(PAISES).cod;
  const meta = limitar(o.ovr, 18, 95);
  const at = {} as Atributos;
  for (const a of ATRIBUTOS) {
    const peso = PESOS[o.pos][a] ?? 0;
    const base = a === 'gol' ? (o.pos === 'GOL' ? meta / 5 : 2) : peso > 0 ? meta / 5 : meta / 7.4;
    at[a] = limitar(Math.round(base + rng.normal(0, a === 'gol' ? 0.6 : 1.5)), 1, 20);
  }
  // Ajusta os atributos-chave até o overall bater com a meta.
  const chaves = Object.keys(PESOS[o.pos]) as Atributo[];
  for (let i = 0; i < 40; i++) {
    const dif = meta - overallEm(at, o.pos);
    if (Math.abs(dif) <= 1) break;
    const k = chaves[i % chaves.length];
    at[k] = limitar(at[k] + Math.sign(dif), 1, 20);
  }
  const real = overallEm(at, o.pos);
  const potencial = limitar(Math.round(o.potencial ?? real + Math.max(0, 25 - o.idade) * rng.real(0.3, 2.2)), real, 96);
  return {
    id: o.id, nome: nomeDePessoa(rng, pais(nac).idioma), idade: o.idade, nac, pos: o.pos, at, potencial,
    clubeId: o.clubeId, salario: salarioDeMercado(real, o.paisCod),
    contratoAte: o.temporada + rng.int(0, 4), moral: rng.int(60, 80), condicao: 100, lesao: 0, suspensao: 0,
    formadoEm: rng.chance(0.2) ? o.clubeId : '', listado: 'nao', est: estatZero(),
  };
}

/**
 * Elencos fora do país do usuário não ficam no save (seriam ~50 mil jogadores):
 * são funções puras de (seed, clube, slot, temporada). Cada slot tem ciclos de 6
 * temporadas, então o atleta existe por anos, envelhece e um dia é substituído.
 */
export function jogadorVirtual(seed: number, clube: Clube, slot: number, temporada: number): Jogador {
  const desloc = slot % 6;
  const ciclo = Math.floor((temporada + desloc) / 6);
  const inicio = ciclo * 6 - desloc;
  const rng = rngDe(seed, 'virtual', clube.id, slot, ciclo);
  const idade = rng.int(18, 28) + (temporada - inicio);
  const titular = slot < 11 ? 2.5 : slot < 22 ? -2.5 : -7;
  const curva = idade < 24 ? (idade - 24) * 1.1 : idade > 31 ? (31 - idade) * 1.2 : 0;
  const ovr = Math.round(elencoMedio(clube.rep) + titular + rng.normal(0, 2.2) + curva);
  const j = criarJogador(rngDe(seed, 'virtualp', clube.id, slot, ciclo), {
    id: `v:${clube.id}:${slot}:${ciclo}`, clubeId: clube.id, paisCod: clube.pais, pos: COMPOSICAO[slot], idade, ovr, temporada,
  });
  j.contratoAte = inicio + 5;
  return j;
}

/** Elenco de qualquer clube, guardado ou virtual. */
export function elencoDe(s: EstadoJogo, clubeId: string): Jogador[] {
  const c = s.clubes[clubeId];
  if (c.elenco.length) return c.elenco.map((id) => s.jogadores[id]);
  const virt = COMPOSICAO.map((_, i) => jogadorVirtual(s.seed, c, i, s.temporada)).filter((j) => !c.saidas.includes(j.id));
  return [...virt, ...Object.values(s.jogadores).filter((j) => j.clubeId === clubeId)];
}
/** Localiza um jogador guardado ou virtual pelo id. */
export function acharJogador(s: EstadoJogo, id: string): Jogador | null {
  if (s.jogadores[id]) return s.jogadores[id];
  const [v, clubeId, slot] = id.split(':');
  const c = s.clubes[clubeId];
  if (v !== 'v' || !c || c.elenco.length || c.saidas.includes(id)) return null;
  const j = jogadorVirtual(s.seed, c, Number(slot), s.temporada);
  return j.id === id ? j : null;
}
export const notaMedia = (j: Jogador) => (j.est.jogos ? j.est.somaNotas / j.est.jogos : 0);
