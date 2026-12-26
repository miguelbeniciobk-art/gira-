import { buildDecks, hiddenCard, shuffle } from './deck';
import { randomInt, secureRng, type Rng } from './rng';
import { RuleError, type Card, type Seat, type Suit } from './types';

/**
 * Burro mineiro: quatro cartas para cada um. Quem começa puxa um naipe e todos têm que
 * acompanhar; quem não tem come do monte até achar. Quem sobrar com cartas na mão é o burro.
 */
export interface BurroRules {
  decks: number;
}

export interface BurroPlayer extends Seat {
  hand: Card[];
  /** Cartas que sobraram na mão, somadas em todas as vezes que ficou burro. */
  score: number;
}

export interface BurroState {
  game: 'mineiro';
  seq: number;
  rules: BurroRules;
  players: BurroPlayer[];
  /** `trickEnd`: todos jogaram; a mesa mostra quem levou antes de recolher. */
  phase: 'turn' | 'trickEnd' | 'roundEnd';
  turn: number;
  round: number;
  stock: Card[];
  /** Quem ainda joga nesta volta, na ordem. */
  queue: string[];
  trick: { playerId: string; card: Card }[];
  /** Voltas anteriores da rodada: saíram do jogo, mas ficam à vista. */
  tricks: { playerId: string; card: Card }[][];
  /** Naipes que se sabe, pelo que aconteceu na mesa, que a pessoa não tem. */
  voids: Record<string, Suit[]>;
  /** `loserId` nulo = as últimas cartas saíram juntas e ninguém ficou burro. */
  result: { loserId: string | null; left: number } | null;
}

export const HAND_SIZE = 4;

/** Do 2, a mais fraca, até o Ás, a mais forte. */
export const strength = (c: Card) => (c.rank === 1 ? 14 : c.rank);

export const burroTurn = (s: BurroState) => s.players[s.turn];
export const leadSuit = (s: BurroState) => (s.trick.length ? (s.trick[0].card.suit as Suit) : null);
/** A carta mais forte da volta; entre cartas iguais de baralhos diferentes, vale a primeira. */
export const trickBest = (s: BurroState) =>
  s.trick.reduce<BurroState['trick'][number] | null>((best, t) => (!best || strength(t.card) > strength(best.card) ? t : best), null);

export function playable(s: BurroState, hand: readonly Card[]): Card[] {
  const suit = leadSuit(s);
  return suit ? hand.filter((c) => c.suit === suit) : hand.slice();
}

/** Sem o naipe na mão: come do monte ou, se ele acabou, passa. */
export const mustEat = (s: BurroState) => s.phase === 'turn' && s.stock.length > 0 && !playable(s, burroTurn(s).hand).length;
export const mustPass = (s: BurroState) => s.phase === 'turn' && !s.stock.length && !playable(s, burroTurn(s).hand).length;

/** Uma volta nova, a partir de `first`, só com quem ainda tem carta. */
function openTrick(s: BurroState, first: number): BurroState {
  const n = s.players.length;
  const order = Array.from({ length: n }, (_, i) => (first + i) % n).filter((i) => s.players[i].hand.length);
  return { ...s, phase: 'turn', turn: order[0], queue: order.map((i) => s.players[i].id), trick: [] };
}

function dealBurro(s: BurroState, first: number, rng: Rng): BurroState {
  const stock = shuffle(buildDecks({ decks: s.rules.decks }), rng);
  const players = s.players.map((p) => ({ ...p, hand: stock.splice(-HAND_SIZE) }));
  return openTrick({ ...s, players, stock, tricks: [], voids: {}, result: null }, first);
}

export function createBurro(seats: Seat[], rules: BurroRules, rng: Rng = secureRng): BurroState {
  if (seats.length < 2 || seats.length > 4) throw new RuleError('O Burro é para 2 a 4 jogadores.');
  const base: BurroState = {
    game: 'mineiro', seq: 0, rules, phase: 'turn', turn: 0, round: 1, stock: [], queue: [], trick: [], tricks: [], voids: {}, result: null,
    players: seats.map((p) => ({ ...p, hand: [], score: 0 })),
  };
  return dealBurro(base, randomInt(seats.length, rng), rng);
}

export function nextBurroRound(s: BurroState, rng: Rng = secureRng): BurroState {
  if (s.phase !== 'roundEnd') throw new RuleError('A rodada ainda não acabou.');
  return dealBurro({ ...s, seq: s.seq + 1, round: s.round + 1 }, randomInt(s.players.length, rng), rng);
}

function requireTurn(s: BurroState, playerId: string): BurroPlayer {
  if (s.phase !== 'turn') throw new RuleError('Espere a mesa recolher as cartas.');
  const player = burroTurn(s);
  if (player.id !== playerId) throw new RuleError(`Agora é a vez de ${player.name}.`);
  return player;
}

function advance(s: BurroState): BurroState {
  const queue = s.queue.slice(1);
  if (!queue.length) return { ...s, queue, phase: 'trickEnd' };
  return { ...s, queue, turn: s.players.findIndex((p) => p.id === queue[0]) };
}

const withVoid = (s: BurroState, id: string, suits: Suit[]) => ({ ...s.voids, [id]: suits });

export function playCard(s: BurroState, playerId: string, cardId: string): BurroState {
  const player = requireTurn(s, playerId);
  const card = player.hand.find((c) => c.id === cardId);
  if (!card) throw new RuleError('Essa carta não está na sua mão.');
  if (!playable(s, player.hand).includes(card)) throw new RuleError('Tem que jogar do mesmo naipe.');
  const players = s.players.map((p) => (p === player ? { ...p, hand: p.hand.filter((c) => c !== card) } : p));
  return advance({ ...s, seq: s.seq + 1, players, trick: [...s.trick, { playerId, card }] });
}

/** Come uma carta do monte. Repete até aparecer o naipe. */
export function eat(s: BurroState, playerId: string): BurroState {
  const player = requireTurn(s, playerId);
  if (playable(s, player.hand).length) throw new RuleError(s.trick.length ? 'Você tem carta desse naipe.' : 'Você começa: jogue uma carta.');
  if (!s.stock.length) throw new RuleError('O monte acabou.');
  const stock = s.stock.slice();
  const card = stock.pop()!;
  const suit = leadSuit(s)!;
  // Achou: vai jogá-la agora e volta a não ter o naipe. O que comeu antes, os outros não viram.
  const first = !(s.voids[playerId] ?? []).includes(suit);
  const known = card.suit === suit ? (first ? [...(s.voids[playerId] ?? []), suit] : s.voids[playerId]) : [suit];
  return { ...s, seq: s.seq + 1, stock, voids: withVoid(s, playerId, known), players: s.players.map((p) => (p === player ? { ...p, hand: [...p.hand, card] } : p)) };
}

export function passTurn(s: BurroState, playerId: string): BurroState {
  const player = requireTurn(s, playerId);
  if (playable(s, player.hand).length) throw new RuleError('Você tem carta para jogar.');
  if (s.stock.length) throw new RuleError('Ainda tem monte: coma até achar o naipe.');
  const known = s.voids[playerId] ?? [];
  const suit = leadSuit(s)!;
  return advance({ ...s, seq: s.seq + 1, voids: withVoid(s, playerId, known.includes(suit) ? known : [...known, suit]) });
}

/** Recolhe a volta: quem jogou a mais forte puxa a próxima; se ficou sem cartas, puxa o seguinte. */
export function collect(s: BurroState): BurroState {
  if (s.phase !== 'trickEnd') throw new RuleError('A volta ainda não acabou.');
  const winner = s.players.findIndex((p) => p.id === trickBest(s)!.playerId);
  const next = { ...s, seq: s.seq + 1, tricks: [...s.tricks, s.trick] };
  const holding = s.players.filter((p) => p.hand.length);
  if (holding.length > 1) return openTrick(next, winner);
  const loser = holding[0];
  const left = loser?.hand.length ?? 0;
  return {
    ...next, phase: 'roundEnd', trick: [], result: { loserId: loser?.id ?? null, left },
    players: s.players.map((p) => (p === loser ? { ...p, score: p.score + left } : p)),
  };
}

export function burroViewFor(s: BurroState, viewerId: string | null): BurroState {
  if (s.phase === 'roundEnd') return { ...s, stock: s.stock.map((c, i) => hiddenCard(c.deck, `monte-${i}`)) };
  return {
    ...s,
    players: s.players.map((p) => (p.id === viewerId ? p : { ...p, hand: p.hand.map((c, i) => hiddenCard(c.deck, `${p.id}-${i}`)) })),
    stock: s.stock.map((c, i) => hiddenCard(i === s.stock.length - 1 ? c.deck : 0, `monte-${i}`)),
  };
}
