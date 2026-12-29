import { A, type Estado, type Jogador, type Posicao } from '../core/tipos';
import { hash } from '../core/rng';
import { limitar, redondo } from '../core/util';
import { PAISES, paisDoClube } from '../world/paises';
import { salarioDe } from '../players/valor';
import { buscarJogador } from '../players/externos';

export const JANELAS = [[1, 6], [19, 23]] as const;
export const janelaAberta = (r: number): boolean => JANELAS.some(([a, b]) => r >= a && r <= b);
export const chaveJanela = (e: Estado): string => `${e.temporada}-${e.rodada < 19 ? 1 : 2}`;
export const MIN_ELENCO = 16;
export const MAX_ELENCO = 40;
export const principais = (e: Estado, clube: number): Jogador[] => (e.elencos[clube] ?? []).map((id) => e.jogadores[id]!).filter((j) => !j.base);
export const multDe = (clube: number): number => PAISES[paisDoClube(clube)]!.multFinanceiro;
export const GRUPO_POS: Record<Posicao, string> = { GOL: 'GOL', LD: 'LD', LE: 'LE', ZAG: 'ZAG', VOL: 'MC', MC: 'MC', MEI: 'MEI', MD: 'PD', PD: 'PD', ME: 'PE', PE: 'PE', ATA: 'ATA' };

/** Transforma um estrangeiro gerado sob demanda em registro persistente. */
export function materializar(e: Estado, id: string): Jogador | null {
  if (e.jogadores[id]) return e.jogadores[id]!;
  const j = buscarJogador(e, id);
  if (!j) return null;
  e.jogadores[id] = j;
  e.externosPersistidos[id] = e.temporada;
  (e.elencos[j.clube] ??= []).push(id);
  return j;
}
/** Salário que o atleta aceita para jogar (ou ficar) no clube. */
export function salarioExigido(e: Estado, j: Jogador, clube: number, renovacao = false): number {
  const base = salarioDe(Math.max(j.ovr, j.idade < 22 ? j.ovr + (j.pot - j.ovr) * 0.25 : j.ovr), j.idade, multDe(clube));
  const nivel = limitar(1 + (j.ovr - e.reputacao[clube]!) * 0.02, 0.92, 1.5);
  const p = j.personalidade === 'ambicioso' ? 1.12 : j.personalidade === 'leal' && renovacao ? 0.9 : 1;
  const moral = renovacao ? 1 + (60 - j.moral) * 0.004 : 1;
  return redondo(Math.max(base * nivel * p * moral, renovacao ? j.salario * 0.85 : j.clube < 0 ? 0 : j.salario * 0.95));
}
const PEDIDA = { conservador: 1.25, desenvolvedor: 1.3, agressivo: 1.15, formador: 1.02, competitivo: 1.38, reconstrutor: 0.96 } as const;
/** Quanto o clube proprietário quer pelo atleta nesta janela. Estável dentro da janela. */
export function precoPedido(e: Estado, j: Jogador): number {
  const perfil = e.identidades[j.clube]!.perfil;
  const importancia = limitar(1 + (j.ovr - e.forca[j.clube]!) * 0.05, 0.85, 1.6);
  const caixa = e.clubes[j.clube] && e.clubes[j.clube]!.fin.saldo < 0 ? 0.85 : 1;
  const ruido = 0.94 + (hash(e.seed, e.temporada, e.rodada < 19 ? 1 : 2, 'pedida', j.id) % 1000) / 1000 * 0.12;
  return redondo(j.valor * PEDIDA[perfil] * importancia * caixa * (j.listado ? 0.8 : 1) * ruido);
}
/** O quanto os atributos do atleta combinam com o estilo coletivo do clube (0,9–1,1). */
export function adequacao(e: Estado, clube: number, j: Jogador): number {
  const c = e.clubes[clube];
  if (!c) return 1;
  const k = { posse: [A.passe, A.tecnica], contra: [A.velocidade, A.aceleracao], direto: [A.cabeceio, A.forca], equilibrado: [A.decisao, A.equipe] }[c.tatica.estilo];
  return limitar(1 + ((j.atr[k[0]!]! + j.atr[k[1]!]!) / 2 - j.ovr) * 0.006, 0.9, 1.1);
}
