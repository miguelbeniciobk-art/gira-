import { buildDecks, hiddenCard, shuffle } from './deck';
import { randomInt, secureRng, type Rng } from './rng';
import { RuleError, type Card, type Seat } from './types';

/**
 * Vinte e um de mesa, sem banca e sem aposta: todos jogam contra todos e quem
 * chega mais perto de 21, sem passar, leva a rodada.
 */
export interface VinteRules {
  decks: number;
  /** Rodadas ganhas para vencer a partida. */
  target: number;
}

export interface VintePlayer extends Seat {
  hand: Card[];
  status: 'jogando' | 'parou' | 'estourou';
  score: number;
}

export interface VinteState {
  game: 'vinte';
  seq: number;
  rules: VinteRules;
  players: VintePlayer[];
  phase: 'turn' | 'roundEnd';
  turn: number;
  starter: number;
  round: number;
  stock: Card[];
  /** `winnerId` nulo = empate na melhor mão: ninguém marca. */
  result: { winnerId: string | null; kind: 'natural' | 'pontos' | 'sobrou' } | null;
  matchWinner: string | null;
}

export const GOAL = 21;

/** Soma da mão. O Ás vale 11 enquanto couber; depois, 1. `soft` = tem Ás valendo 11. */
export function handTotal(hand: readonly { rank: number }[]): { total: number; soft: boolean } {
  const low = hand.reduce((sum, c) => sum + Math.min(c.rank, 10), 0);
  const soft = low + 10 <= GOAL && hand.some((c) => c.rank === 1);
  return { total: soft ? low + 10 : low, soft };
}

export const isNatural = (hand: readonly Card[]) => hand.length === 2 && handTotal(hand).total === GOAL;
export const naturals = (s: VinteState) => s.players.filter((p) => isNatural(p.hand));
export const vinteTurn = (s: VinteState) => s.players[s.turn];

function dealVinte(s: VinteState, rng: Rng): VinteState {
  const stock = shuffle(buildDecks({ decks: s.rules.decks }), rng);
  const players = s.players.map((p) => ({ ...p, hand: [stock.pop()!, stock.pop()!], status: 'jogando' as const }));
  return { ...s, stock, players };
}

export function createVinte(seats: Seat[], rules: VinteRules, rng: Rng = secureRng): VinteState {
  if (seats.length < 2 || seats.length > 4) throw new RuleError('O 21 é para 2 a 4 jogadores.');
  const starter = randomInt(seats.length, rng);
  return dealVinte(
    {
      game: 'vinte', seq: 0, rules, phase: 'turn', turn: starter, starter, round: 1, stock: [], result: null, matchWinner: null,
      players: seats.map((p) => ({ ...p, hand: [], status: 'jogando', score: 0 })),
    },
    rng,
  );
}

export function nextVinteRound(s: VinteState, rng: Rng = secureRng): VinteState {
  if (s.phase !== 'roundEnd') throw new RuleError('A rodada ainda não acabou.');
  const starter = (s.starter + 1) % s.players.length;
  return dealVinte(
    {
      ...s, seq: s.seq + 1, phase: 'turn', turn: starter, starter, round: s.matchWinner ? 1 : s.round + 1, result: null, matchWinner: null,
      players: s.matchWinner ? s.players.map((p) => ({ ...p, score: 0 })) : s.players,
    },
    rng,
  );
}

function finish(s: VinteState, kind: NonNullable<VinteState['result']>['kind'], best: VintePlayer[]): VinteState {
  const winnerId = best.length === 1 ? best[0].id : null;
  const players = s.players.map((p) => (p.id === winnerId ? { ...p, score: p.score + 1 } : p));
  const champion = players.find((p) => p.score >= s.rules.target);
  return { ...s, seq: s.seq + 1, players, phase: 'roundEnd', result: { winnerId, kind }, matchWinner: champion?.id ?? null };
}

/** Alguém recebeu 21 nas duas primeiras cartas: a rodada acaba ali. */
export function closeNatural(s: VinteState): VinteState {
  const best = naturals(s);
  if (s.phase !== 'turn' || !best.length) throw new RuleError('Ninguém tem 21 de mão.');
  return finish(s, 'natural', best);
}

function requireTurn(s: VinteState, playerId: string): VintePlayer {
  if (s.phase !== 'turn') throw new RuleError('A rodada já acabou.');
  const player = vinteTurn(s);
  if (player.id !== playerId) throw new RuleError(`Agora é a vez de ${player.name}.`);
  return player;
}

/** Pedir mais uma carta. Com 21 ou mais não há o que pedir. */
export function hit(s: VinteState, playerId: string): VinteState {
  const player = requireTurn(s, playerId);
  if (naturals(s).length) return closeNatural(s);
  if (handTotal(player.hand).total >= GOAL) throw new RuleError('Sua mão já fechou.');
  const stock = s.stock.slice();
  const card = stock.pop()!;
  return { ...s, seq: s.seq + 1, stock, players: s.players.map((p) => (p === player ? { ...p, hand: [...p.hand, card] } : p)) };
}

/** Encerrar a própria vez: parando ou, se passou de 21, estourando. */
export function stand(s: VinteState, playerId: string): VinteState {
  const player = requireTurn(s, playerId);
  if (naturals(s).length) return closeNatural(s);
  const status = handTotal(player.hand).total > GOAL ? 'estourou' : 'parou';
  const next: VinteState = { ...s, seq: s.seq + 1, players: s.players.map((p) => (p === player ? { ...p, status } : p)) };
  const alive = next.players.filter((p) => p.status !== 'estourou');
  if (alive.length === 1) return finish(next, 'sobrou', alive);
  for (let step = 1; step < next.players.length; step++) {
    const turn = (s.turn + step) % next.players.length;
    if (next.players[turn].status === 'jogando') return { ...next, turn };
  }
  const top = Math.max(...alive.map((p) => handTotal(p.hand).total));
  return finish(next, 'pontos', alive.filter((p) => handTotal(p.hand).total === top));
}

/** Mão alheia só aparece quando estoura ou no fim da rodada. */
export function vinteViewFor(s: VinteState, viewerId: string | null): VinteState {
  return {
    ...s,
    players: s.players.map((p) =>
      s.phase === 'roundEnd' || p.id === viewerId || p.status === 'estourou' ? p : { ...p, hand: p.hand.map((c, i) => hiddenCard(c.deck, `${p.id}-${i}`)) },
    ),
    stock: s.stock.map((c, i) => hiddenCard(i === s.stock.length - 1 ? c.deck : 0, `monte-${i}`)),
  };
}
