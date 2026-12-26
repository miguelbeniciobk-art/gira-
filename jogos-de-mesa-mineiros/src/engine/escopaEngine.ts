import { buildDecks, hiddenCard, shuffle } from './deck';
import { randomInt, secureRng, type Rng } from './rng';
import { RuleError, type Card, type Rank, type Seat } from './types';

/** Escopa de 15: a carta da mão pega da mesa as que, somadas com ela, dão 15. */
export interface EscopaRules {
  decks: number;
  target: number;
  /** Quatro pessoas em duplas, parceiros de frente. */
  pairs: boolean;
}

export interface EscopaPlayer extends Seat {
  hand: Card[];
  team: number;
}

export interface EscopaMove {
  playerId: string;
  card: Card;
  taken: Card[];
  sweep: boolean;
  /** A mesa como estava antes da jogada. */
  board: Card[];
}

export interface EscopaTally {
  sweeps: number;
  /** Quantas cartas, ouros e setes a equipe juntou, e quantos setes de ouros. */
  cards: number;
  golds: number;
  sevens: number;
  sevenGold: number;
  most: { cards: boolean; golds: boolean; sevens: boolean };
  points: number;
}

export interface EscopaState {
  game: 'escopa';
  seq: number;
  rules: EscopaRules;
  players: EscopaPlayer[];
  /** `show`: alguém pegou; a mesa mostra as cartas antes de recolher. */
  phase: 'turn' | 'show' | 'roundEnd';
  turn: number;
  starter: number;
  round: number;
  stock: Card[];
  table: Card[];
  last: EscopaMove | null;
  /** A última vez que alguém pegou: continua à vista. */
  lastTake: EscopaMove | null;
  /** Cartas pegas, escopas e placar de cada equipe. */
  piles: Card[][];
  sweeps: number[];
  scores: number[];
  lastTaker: number | null;
  result: EscopaTally[] | null;
  matchWinner: number | null;
}

export const FIFTEEN = 15;
const ESCOPA_RANKS: readonly Rank[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
/** O número da carta. Figuras só existem em partidas guardadas da 1.4.0: dama 8, valete 9 e rei 10. */
export const escopaValue = (c: { rank: number }) => (c.rank === 12 ? 8 : c.rank === 11 ? 9 : c.rank === 13 ? 10 : c.rank);
export const escopaSum = (cards: readonly Card[]) => cards.reduce((n, c) => n + escopaValue(c), 0);
export const escopaDeck = (decks: number) => buildDecks({ decks, ranks: ESCOPA_RANKS });
export const escopaTurn = (s: EscopaState) => s.players[s.turn];
export const isSevenGold = (c: Card) => c.rank === 7 && c.suit === 'D';

/** Todas as maneiras de pegar com esta carta. */
export function captures(table: readonly Card[], card: Card): Card[][] {
  const sorted = [...table].sort((a, b) => escopaValue(a) - escopaValue(b));
  const out: Card[][] = [];
  const walk = (from: number, left: number, got: Card[]) => {
    if (left === 0) return void out.push(got);
    for (let i = from; i < sorted.length && escopaValue(sorted[i]) <= left; i++) walk(i + 1, left - escopaValue(sorted[i]), [...got, sorted[i]]);
  };
  walk(0, FIFTEEN - escopaValue(card), []);
  return out;
}

const teamCount = (players: number, rules: EscopaRules) => (players === 4 && rules.pairs ? 2 : players);

function dealHands(s: EscopaState): EscopaState {
  const stock = s.stock.slice();
  return { ...s, players: s.players.map((p) => ({ ...p, hand: stock.splice(-3) })), stock };
}

function dealEscopa(s: EscopaState, rng: Rng): EscopaState {
  const stock = shuffle(escopaDeck(s.rules.decks), rng);
  // Com 2 baralhos, 4 cartas na mesa deixariam sobra na última distribuição; com 8, fecha certo.
  const table = stock.splice(-4 * s.rules.decks);
  const none = s.scores.map(() => 0);
  return dealHands({ ...s, phase: 'turn', turn: s.starter, stock, table, last: null, lastTake: null, piles: none.map(() => []), sweeps: none, lastTaker: null, result: null, matchWinner: null });
}

export function createEscopa(seats: Seat[], rules: EscopaRules, rng: Rng = secureRng): EscopaState {
  if (seats.length < 2 || seats.length > 4) throw new RuleError('A Escopa é para 2 a 4 jogadores.');
  if (rules.decks !== 1 && rules.decks !== 2) throw new RuleError('A Escopa usa 1 ou 2 baralhos.');
  const teams = teamCount(seats.length, rules);
  const starter = randomInt(seats.length, rng);
  return dealEscopa(
    {
      game: 'escopa', seq: 0, rules, phase: 'turn', turn: starter, starter, round: 1, stock: [], table: [], last: null, lastTake: null, piles: [], sweeps: [],
      scores: Array<number>(teams).fill(0), lastTaker: null, result: null, matchWinner: null,
      players: seats.map((p, i) => ({ ...p, hand: [], team: i % teams })),
    },
    rng,
  );
}

export function nextEscopaRound(s: EscopaState, rng: Rng = secureRng): EscopaState {
  if (s.phase !== 'roundEnd') throw new RuleError('A rodada ainda não acabou.');
  const over = s.matchWinner !== null;
  return dealEscopa({ ...s, seq: s.seq + 1, round: over ? 1 : s.round + 1, starter: (s.starter + 1) % s.players.length, scores: over ? s.scores.map(() => 0) : s.scores }, rng);
}

/** Só quem tem mais que todos marca; empatou, ninguém marca. */
const leads = (counts: number[], i: number) => counts.every((n, j) => j === i || n < counts[i]);

export function tally(piles: readonly Card[][], sweeps: readonly number[]): EscopaTally[] {
  const cards = piles.map((p) => p.length);
  const golds = piles.map((p) => p.filter((c) => c.suit === 'D').length);
  const sevens = piles.map((p) => p.filter((c) => c.rank === 7).length);
  return piles.map((p, i) => {
    const sevenGold = p.filter(isSevenGold).length;
    const most = { cards: leads(cards, i), golds: leads(golds, i), sevens: leads(sevens, i) };
    return { sweeps: sweeps[i], cards: cards[i], golds: golds[i], sevens: sevens[i], sevenGold, most, points: sweeps[i] + sevenGold + Number(most.cards) + Number(most.golds) + Number(most.sevens) };
  });
}

function advance(s: EscopaState): EscopaState {
  const turn = (s.turn + 1) % s.players.length;
  if (s.players.some((p) => p.hand.length)) return { ...s, phase: 'turn', turn };
  if (s.stock.length) return { ...dealHands(s), phase: 'turn', turn };
  // Fim do baralho: o que sobrou na mesa fica com quem pegou por último.
  const piles = s.piles.map((p, i) => (i === s.lastTaker ? [...p, ...s.table] : p));
  const result = tally(piles, s.sweeps);
  const scores = s.scores.map((x, i) => x + result[i].points);
  const top = Math.max(...scores);
  // Empatou lá em cima: joga mais uma.
  const champion = top >= s.rules.target && scores.filter((x) => x === top).length === 1 ? scores.indexOf(top) : null;
  return { ...s, phase: 'roundEnd', turn, table: [], piles, result, scores, matchWinner: champion };
}

export function playEscopa(s: EscopaState, playerId: string, cardId: string, take: readonly string[] = []): EscopaState {
  if (s.phase !== 'turn') throw new RuleError('Espere a mesa recolher as cartas.');
  const player = escopaTurn(s);
  if (player.id !== playerId) throw new RuleError(`Agora é a vez de ${player.name}.`);
  const card = player.hand.find((c) => c.id === cardId);
  if (!card) throw new RuleError('Essa carta não está na sua mão.');
  const taken = s.table.filter((c) => take.includes(c.id));
  if (taken.length !== take.length) throw new RuleError('Escolha cartas que estão na mesa.');
  const players = s.players.map((p) => (p === player ? { ...p, hand: p.hand.filter((c) => c !== card) } : p));
  const base = { ...s, seq: s.seq + 1, players };
  if (!taken.length) {
    if (captures(s.table, card).length) throw new RuleError('Essa carta pega da mesa: escolha o que levar.');
    return advance({ ...base, table: [...s.table, card], last: { playerId, card, taken, sweep: false, board: s.table } });
  }
  if (escopaSum([card, ...taken]) !== FIFTEEN) throw new RuleError('As cartas têm que somar 15.');
  const table = s.table.filter((c) => !taken.includes(c));
  const sweep = !table.length;
  const move: EscopaMove = { playerId, card, taken, sweep, board: s.table };
  return {
    ...base, phase: 'show', table, last: move, lastTake: move, lastTaker: player.team,
    piles: s.piles.map((p, i) => (i === player.team ? [...p, card, ...taken] : p)),
    sweeps: s.sweeps.map((n, i) => (i === player.team && sweep ? n + 1 : n)),
  };
}

/** Recolhe as cartas mostradas e passa a vez. */
export function settleEscopa(s: EscopaState): EscopaState {
  if (s.phase !== 'show') throw new RuleError('Nada para recolher.');
  return advance({ ...s, seq: s.seq + 1 });
}

export function escopaViewFor(s: EscopaState, viewerId: string | null): EscopaState {
  return {
    ...s,
    players: s.players.map((p) => (p.id === viewerId ? p : { ...p, hand: p.hand.map((c, i) => hiddenCard(c.deck, `${p.id}-${i}`)) })),
    stock: s.stock.map((c, i) => hiddenCard(i === s.stock.length - 1 ? c.deck : 0, `monte-${i}`)),
  };
}
