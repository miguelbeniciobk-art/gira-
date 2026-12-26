import { buildDecks, hiddenCard, shuffle } from './deck';
import { randomInt, secureRng, type Rng } from './rng';
import { RuleError, type Card, type Rank, type Seat } from './types';

/**
 * Truco Mineiro: 40 cartas, três para cada um e manilhas fixas. Dois jogadores, ou quatro
 * em duplas (parceiros de frente um para o outro). A mão vale 2 tentos e a partida, 12.
 */
export interface TrucoPlayer extends Seat {
  hand: Card[];
  /** 0 ou 1. A dois, cada um é a sua equipe. */
  team: number;
}

export type TrucoTrick = { playerId: string; card: Card }[];

export interface TrucoState {
  game: 'truco';
  seq: number;
  players: TrucoPlayer[];
  /** `reply`: alguém trucou e falta a resposta. `ten`: mão de dez, a equipe decide se joga. */
  phase: 'turn' | 'reply' | 'ten' | 'trickEnd' | 'roundEnd';
  turn: number;
  /** Quem começou a mão; a vez de começar roda. */
  starter: number;
  round: number;
  trick: TrucoTrick;
  /** Vazas já jogadas nesta mão. */
  tricks: TrucoTrick[];
  /** Equipe que fez cada vaza; nulo = cangou (empate). */
  wins: (number | null)[];
  scores: number[];
  value: number;
  /** Pedido no ar: quem pediu e quanto a mão passa a valer. */
  raise: { playerId: string; to: number } | null;
  /** Última equipe que aumentou: agora só a outra pode aumentar. */
  raisedBy: number | null;
  /** Quem tem que responder ao pedido ou decidir a mão de dez. */
  asked: string | null;
  result: { team: number | null; points: number; how: 'vazas' | 'correu' } | null;
  matchWinner: number | null;
}

export const TRUCO_GOAL = 12;
const TRUCO_RANKS: readonly Rank[] = [1, 2, 3, 4, 5, 6, 7, 11, 12, 13];
const VALUES = [2, 4, 8, 10, 12];
/** O grito que leva a mão a cada valor. */
export const CALL: Record<number, string> = { 4: 'Truco', 8: 'Seis', 10: 'Nove', 12: 'Doze' };
/** Da mais forte para a mais fraca: Zap, sete de copas, espadilha e sete de ouros. */
const MANILHAS = ['C4', 'H7', 'S1', 'D7'];
const MANILHA_NAME: Record<string, string> = { C4: 'Zap', H7: 'Sete de copas', S1: 'Espadilha', D7: 'Sete de ouros' };
export const manilhaName = (c: Card): string | undefined => MANILHA_NAME[`${c.suit}${c.rank}`];
const COMMON: readonly number[] = [4, 5, 6, 7, 12, 11, 13, 1, 2, 3];

/** Força na mesa: comuns de 0 (o 4) a 9 (o 3); manilhas de 10 a 13. */
export function trucoPower(c: Card): number {
  const m = MANILHAS.indexOf(`${c.suit}${c.rank}`);
  return m >= 0 ? 13 - m : COMMON.indexOf(c.rank);
}

export const trucoDeck = () => buildDecks({ decks: 1, ranks: TRUCO_RANKS });
export const trucoTurn = (s: TrucoState) => s.players[s.turn];
export const teamOf = (s: TrucoState, id: string) => s.players.find((p) => p.id === id)!.team;
export const isTenHand = (s: TrucoState) => s.scores.some((x) => x >= 10);

/** Quem está ganhando a vaza. Cartas de mesma força em equipes diferentes: cangou, e `team` fica nulo. */
export function trickLeader(s: Pick<TrucoState, 'players'>, trick: TrucoTrick): { playerId: string; team: number | null } | null {
  if (!trick.length) return null;
  const top = Math.max(...trick.map((t) => trucoPower(t.card)));
  const best = trick.filter((t) => trucoPower(t.card) === top);
  const teams = new Set(best.map((t) => s.players.find((p) => p.id === t.playerId)!.team));
  return { playerId: best[0].playerId, team: teams.size > 1 ? null : [...teams][0] };
}

/** Uma equipe responde por uma pessoa só: gente antes de bot; entre iguais, a próxima da roda. */
function spokesman(s: TrucoState, team: number, from: number): string {
  const n = s.players.length;
  const order = Array.from({ length: n }, (_, i) => s.players[(from + i) % n]).filter((p) => p.team === team);
  return (order.find((p) => p.kind === 'human') ?? order[0]).id;
}

function dealTruco(s: TrucoState, rng: Rng): TrucoState {
  const deck = shuffle(trucoDeck(), rng);
  const players = s.players.map((p) => ({ ...p, hand: deck.splice(-3) }));
  const base: TrucoState = { ...s, players, phase: 'turn', turn: s.starter, trick: [], tricks: [], wins: [], value: 2, raise: null, raisedBy: null, asked: null, result: null, matchWinner: null };
  const tens = [0, 1].filter((t) => s.scores[t] >= 10);
  // Dez a dez: vale 2 e ninguém truca. Só uma equipe com dez: ela olha as cartas e decide.
  return tens.length === 1 ? { ...base, phase: 'ten', asked: spokesman(base, tens[0], s.starter) } : base;
}

export function createTruco(seats: Seat[], rng: Rng = secureRng): TrucoState {
  if (seats.length !== 2 && seats.length !== 4) throw new RuleError('O Truco é para 2 ou 4 jogadores.');
  const starter = randomInt(seats.length, rng);
  return dealTruco(
    {
      game: 'truco', seq: 0, phase: 'turn', turn: starter, starter, round: 1, trick: [], tricks: [], wins: [], scores: [0, 0], value: 2,
      raise: null, raisedBy: null, asked: null, result: null, matchWinner: null,
      players: seats.map((p, i) => ({ ...p, hand: [], team: i % 2 })),
    },
    rng,
  );
}

export function nextTrucoRound(s: TrucoState, rng: Rng = secureRng): TrucoState {
  if (s.phase !== 'roundEnd') throw new RuleError('A mão ainda não acabou.');
  const over = s.matchWinner !== null;
  return dealTruco({ ...s, seq: s.seq + 1, round: over ? 1 : s.round + 1, starter: (s.starter + 1) % s.players.length, scores: over ? [0, 0] : s.scores }, rng);
}

function finish(s: TrucoState, team: number | null, points: number, how: 'vazas' | 'correu'): TrucoState {
  const scores = s.scores.map((x, i) => (i === team ? Math.min(TRUCO_GOAL, x + points) : x));
  const champion = scores.findIndex((x) => x >= TRUCO_GOAL);
  return { ...s, phase: 'roundEnd', raise: null, asked: null, scores, result: { team, points: team === null ? 0 : points, how }, matchWinner: champion < 0 ? null : champion };
}

export function playTruco(s: TrucoState, playerId: string, cardId: string): TrucoState {
  if (s.phase === 'reply') throw new RuleError('Primeiro responda ao truco.');
  if (s.phase === 'ten') throw new RuleError('Mão de dez: falta decidir se joga.');
  if (s.phase !== 'turn') throw new RuleError('Espere a mesa recolher as cartas.');
  const player = trucoTurn(s);
  if (player.id !== playerId) throw new RuleError(`Agora é a vez de ${player.name}.`);
  const card = player.hand.find((c) => c.id === cardId);
  if (!card) throw new RuleError('Essa carta não está na sua mão.');
  const trick = [...s.trick, { playerId, card }];
  const players = s.players.map((p) => (p === player ? { ...p, hand: p.hand.filter((c) => c !== card) } : p));
  const done = trick.length === players.length;
  return { ...s, seq: s.seq + 1, players, trick, phase: done ? 'trickEnd' : 'turn', turn: done ? s.turn : (s.turn + 1) % players.length };
}

/** Quem leva a mão com estas vazas. `undefined` = ainda não decidiu; nulo = cangaram as três. */
export function handWinner(wins: readonly (number | null)[]): number | null | undefined {
  for (const team of [0, 1]) if (wins.filter((w) => w === team).length === 2) return team;
  if (wins.length < 2) return undefined;
  // Cangou a primeira: leva quem fizer a seguinte. Cangou depois: leva quem fez a primeira.
  if (wins[0] === null) return wins.find((w) => w !== null) ?? (wins.length === 3 ? null : undefined);
  return wins.includes(null) ? wins[0] : undefined;
}

/** Recolhe a vaza. Quem ganhou começa a próxima; se cangou, quem jogou primeiro a carta mais forte. */
export function collectTruco(s: TrucoState): TrucoState {
  if (s.phase !== 'trickEnd') throw new RuleError('A vaza ainda não acabou.');
  const best = trickLeader(s, s.trick)!;
  const wins = [...s.wins, best.team];
  const next: TrucoState = { ...s, seq: s.seq + 1, wins, tricks: [...s.tricks, s.trick], trick: [] };
  const winner = handWinner(wins);
  if (winner !== undefined) return finish(next, winner, s.value, 'vazas');
  return { ...next, phase: 'turn', turn: s.players.findIndex((p) => p.id === best.playerId) };
}

const nextValue = (value: number) => VALUES[VALUES.indexOf(value) + 1];

/** Para quanto a pessoa pode pedir agora; nulo = não pode aumentar. */
export function raiseTo(s: TrucoState, playerId: string): number | null {
  if (isTenHand(s)) return null;
  if (s.phase === 'reply') return s.asked === playerId ? (nextValue(s.raise!.to) ?? null) : null;
  if (s.phase !== 'turn' || trucoTurn(s).id !== playerId || s.raisedBy === teamOf(s, playerId)) return null;
  return nextValue(s.value) ?? null;
}

export function raiseTruco(s: TrucoState, playerId: string): TrucoState {
  const to = raiseTo(s, playerId);
  if (to === null) throw new RuleError(isTenHand(s) ? 'Em mão de dez ninguém truca.' : 'Você não pode aumentar agora.');
  const from = s.players.findIndex((p) => p.id === playerId);
  const team = s.players[from].team;
  // Aumentar em cima do pedido é aceitar o anterior.
  const value = s.raise ? s.raise.to : s.value;
  return { ...s, seq: s.seq + 1, phase: 'reply', value, raise: { playerId, to }, raisedBy: team, asked: spokesman(s, 1 - team, from + 1) };
}

function requireAsked(s: TrucoState, playerId: string) {
  if (s.phase !== 'reply' && s.phase !== 'ten') throw new RuleError('Não tem pedido para responder.');
  if (s.asked !== playerId) throw new RuleError(`Quem responde é ${s.players.find((p) => p.id === s.asked)!.name}.`);
}

/** Aceita o truco, ou joga a mão de dez valendo 4. */
export function acceptTruco(s: TrucoState, playerId: string): TrucoState {
  requireAsked(s, playerId);
  return { ...s, seq: s.seq + 1, phase: 'turn', value: s.raise ? s.raise.to : 4, raise: null, asked: null };
}

/** Corre: a outra equipe leva o que a mão já valia. */
export function runTruco(s: TrucoState, playerId: string): TrucoState {
  requireAsked(s, playerId);
  return finish({ ...s, seq: s.seq + 1 }, 1 - teamOf(s, playerId), s.value, 'correu');
}

export function trucoViewFor(s: TrucoState, viewerId: string | null): TrucoState {
  const me = s.players.find((p) => p.id === viewerId);
  return {
    ...s,
    players: s.players.map((p) => {
      // Na mão de dez, os parceiros mostram as cartas um ao outro para decidir.
      const open = p.id === viewerId || (s.phase === 'ten' && !!me && me.team === p.team && s.scores[p.team] >= 10);
      return open ? p : { ...p, hand: p.hand.map((c, i) => hiddenCard(c.deck, `${p.id}-${i}`)) };
    }),
  };
}
