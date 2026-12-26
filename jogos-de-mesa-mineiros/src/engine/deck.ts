import { randomInt, secureRng, type Rng } from './rng';
import type { Card, Rank, Suit } from './types';

export const SUITS: readonly Suit[] = ['S', 'H', 'C', 'D'];
export const RANKS: readonly Rank[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
export const MAX_DECKS = 4;
const JOKERS_PER_DECK = 2;

const RANK_LABEL = ['★', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const SUIT_SYMBOL = { S: '♠', H: '♥', D: '♦', C: '♣', JOKER: '' } as const;

export const rankLabel = (rank: Rank) => RANK_LABEL[rank];
export const suitSymbol = (suit: Card['suit']) => SUIT_SYMBOL[suit];
export const cardLabel = (c: Card) =>
  c.suit === 'JOKER' ? 'Coringa' : `${rankLabel(c.rank)}${suitSymbol(c.suit)}`;
export const isRed = (c: Card) => c.suit === 'H' || c.suit === 'D';

export interface DeckOptions {
  decks: number;
  jokers?: boolean;
  ranks?: readonly Rank[];
}

export function buildDecks({ decks, jokers = false, ranks = RANKS }: DeckOptions): Card[] {
  if (!Number.isInteger(decks) || decks < 1 || decks > MAX_DECKS) {
    throw new RangeError(`Quantidade de baralhos inválida: ${decks}`);
  }
  const cards: Card[] = [];
  for (let deck = 0; deck < decks; deck++) {
    for (const suit of SUITS) {
      for (const rank of ranks) cards.push({ id: `b${deck + 1}-${suit}-${rank}`, deck, rank, suit });
    }
    if (jokers) {
      for (let j = 1; j <= JOKERS_PER_DECK; j++) {
        cards.push({ id: `b${deck + 1}-JOKER-${j}`, deck, rank: 0, suit: 'JOKER' });
      }
    }
  }
  return cards;
}

/** Fisher-Yates: todas as ordens possíveis têm a mesma chance. Não altera a entrada. */
export function shuffle<T>(items: readonly T[], rng: Rng = secureRng): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomInt(i + 1, rng);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const suitOrder = (c: Card) => (c.suit === 'JOKER' ? 9 : SUITS.indexOf(c.suit));
export const bySuit = (a: Card, b: Card) =>
  suitOrder(a) - suitOrder(b) || a.rank - b.rank || a.deck - b.deck;
export const byRank = (a: Card, b: Card) =>
  (a.rank || 99) - (b.rank || 99) || suitOrder(a) - suitOrder(b) || a.deck - b.deck;

export const hiddenCard = (deck: number, key: string): Card => ({
  id: `oculta-${key}`,
  deck,
  rank: 0,
  suit: 'JOKER',
  hidden: true,
});

/** Cartas iguais em valor e naipe na mesma mão (de baralhos diferentes). Coringa não conta. */
export function repeated(hand: readonly Card[]): Set<string> {
  const key = (c: Card) => `${c.suit}${c.rank}`;
  return new Set(hand.filter((c) => c.suit !== 'JOKER' && hand.some((o) => o.id !== c.id && key(o) === key(c))).map((c) => c.id));
}
