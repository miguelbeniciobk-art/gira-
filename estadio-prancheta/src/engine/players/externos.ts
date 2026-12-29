/**
 * Elencos estrangeiros sob demanda. Nada é guardado no save: cada vaga (clube, slot) tem uma sequência
 * determinística de carreiras, e o atleta de uma temporada é função pura de (seed, clube, slot, temporada).
 * Ao ser negociado, o atleta vira registro persistente e a vaga fica marcada em `externosPersistidos`.
 */
import { criarRng, hash } from '../core/rng';
import { type Estado, type Jogador } from '../core/tipos';
import { limitar } from '../core/util';
import { PAISES, paisDoClube } from '../world/paises';
import { ajustarPara, calcularOvr, especialidadesDe } from './atributos';
import { curvaIdade, gerarJogador, sortearNacionalidade, VAGAS } from './gerador';
import { salarioDe, valorDe } from './valor';

export const ANO_INICIAL = 2027;
interface Carreira { n: number; inicio: number; idadeInicio: number; fim: number }

function carreiraEm(seed: number, clube: number, slot: number, temporada: number): Carreira {
  const chave = clube * 32 + slot;
  let r = criarRng(hash(seed, 0, 0, 'ext-carreira', chave));
  let inicio = ANO_INICIAL - r.int(0, 11);
  for (let n = 0; ; n++) {
    const idadeInicio = n === 0 ? r.int(18, 22) : r.int(18, 25);
    const anos = Math.max(3, Math.min(r.int(7, 15), 36 - idadeInicio));
    if (temporada < inicio + anos) return { n, inicio, idadeInicio, fim: inicio + anos };
    inicio += anos;
    r = criarRng(hash(seed, n + 1, 0, 'ext-carreira', chave));
  }
}

export function gerarExterno(seed: number, clube: number, slot: number, temporada: number, forcaBase: number): Jogador {
  const c = carreiraEm(seed, clube, slot, temporada);
  const id = `e${clube}-${slot}-${c.n}`;
  const rng = criarRng(hash(seed, 0, c.n, 'ext-jogador', clube * 32 + slot));
  const pais = paisDoClube(clube);
  const pos = VAGAS[slot]!;
  const auge = limitar(forcaBase + (slot < 11 ? rng.gauss(2, 2.6) : rng.gauss(-3.5, 3)), 32, 94);
  const idade = c.idadeInicio + (temporada - c.inicio);
  // Atributos-base do auge são fixos; só a curva de idade desloca o conjunto entre temporadas.
  const j = gerarJogador(rng, { id, pos, ovr: auge, idade, pot: auge, nac: sortearNacionalidade(rng, pais), clube, pais, temporada });
  ajustarPara(j.atr, pos, auge + curvaIdade(idade) * 0.8);
  j.ovr = calcularOvr(j.atr, pos);
  j.pot = Math.max(Math.round(auge), Math.round(j.ovr));
  const mult = PAISES[pais]!.multFinanceiro;
  j.contratoAte = Math.min(c.fim, temporada + (hash(seed, 0, 0, 'ext-contrato', id) + c.fim - temporada) % 3 + 1);
  j.salario = salarioDe(j.ovr, idade, mult);
  j.valor = valorDe(j.ovr, j.pot, idade, j.contratoAte - temporada + 1, mult);
  j.especialidades = especialidadesDe(j.atr, j.ovr, pos);
  return j;
}

/** Elenco visível de um clube estrangeiro: ocupantes gerados + persistentes que jogam lá. */
export function elencoExterno(e: Estado, clube: number): Jogador[] {
  const r: Jogador[] = (e.elencos[clube] ?? []).map((id) => e.jogadores[id]!);
  for (let s = 0; s < VAGAS.length; s++) {
    const j = gerarExterno(e.seed, clube, s, e.temporada, forcaBaseDe(e, clube));
    if (e.externosPersistidos[j.id] === undefined) r.push(j);
  }
  return r;
}
/** A força-base vem da criação do mundo e nunca muda, para que ninguém seja recriado diferente. */
export const forcaBaseDe = (e: Estado, clube: number): number => e.identidades[clube]!.forcaBase;

/** Localiza qualquer atleta do universo pelo id. */
export function buscarJogador(e: Estado, id: string): Jogador | null {
  const p = e.jogadores[id];
  if (p) return p;
  const m = /^e(\d+)-(\d+)-(\d+)$/.exec(id);
  if (!m || e.externosPersistidos[id] !== undefined) return null;
  const clube = Number(m[1]), slot = Number(m[2]);
  if (!e.identidades[clube] || slot >= VAGAS.length || paisDoClube(clube) === e.pais) return null;
  const j = gerarExterno(e.seed, clube, slot, e.temporada, forcaBaseDe(e, clube));
  return j.id === id ? j : null;
}
export const elencoDe = (e: Estado, clube: number): Jogador[] =>
  paisDoClube(clube) === e.pais ? (e.elencos[clube] ?? []).map((id) => e.jogadores[id]!) : elencoExterno(e, clube);
