import type { Card, Rank, Seat, Suit } from '../src/engine/types';
import type { MeldContext, MeldRules, WildCard } from '../src/engine/melds';
import type { PifeRules } from '../src/engine/pifeEngine';
import type { BurroRules } from '../src/engine/burroEngine';

const RANK: Record<string, Rank> = { A: 1, J: 11, Q: 12, K: 13 };
/** "7H" = 7 de copas do baralho 1; "7H2" = a cópia do baralho 2; "JK" = coringa. */
export function card(code: string): Card {
  if (code.startsWith('JK')) {
    const copy = code.slice(2) || '1';
    return { id: `b1-JOKER-${copy}`, deck: 0, rank: 0, suit: 'JOKER' };
  }
  const [, r, suit, d] = /^(10|[2-9AJQK])([SHDC])([1-4]?)$/.exec(code)!;
  const deck = Number(d || 1);
  const rank = RANK[r] ?? (Number(r) as Rank);
  return { id: `b${deck}-${suit}-${rank}`, deck: deck - 1, rank, suit: suit as Suit };
}
export const cards = (codes: string) => codes.trim().split(/\s+/).map(card);

export const ctx = (rules: Partial<MeldRules> = {}, wild: WildCard | null = null): MeldContext => ({
  rules: { wildMode: 'sem', distinctSuits: true, aceHigh: true, ...rules },
  wild,
});

export const seats = (n: number, kind: Seat['kind'] = 'human'): Seat[] =>
  Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `Jogador ${i + 1}`, kind }));

export const pifeRules = (r: Partial<PifeRules> = {}): PifeRules => ({
  decks: 2, wildMode: 'sem', distinctSuits: true, aceHigh: true, cutOnDiscard: true, autoKnock: false, mode: 'avulsa', target: 3, ...r,
});

export const burroRules = (r: Partial<BurroRules> = {}): BurroRules => ({
  decks: 1, deckMode: 'auto', ranks: [], signal: 'centro', windowMs: 3000, toleranceMs: 80, word: 'BURRO', calm: false, ...r,
});
