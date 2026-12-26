import { captures, escopaDeck, escopaSum, escopaTurn, escopaValue, escopaViewFor, FIFTEEN, isSevenGold, type EscopaState } from './escopaEngine';
import { secureRng, type Rng } from './rng';
import type { Card } from './types';

export interface EscopaPlay {
  cardId: string;
  take: string[];
}

/** O quanto estas cartas valem no fim da rodada, em pontos. */
const worth = (cards: readonly Card[]) => cards.reduce((n, c) => n + 0.05 + (c.suit === 'D' ? 0.13 : 0) + (c.rank === 7 ? 0.28 : 0) + (isSevenGold(c) ? 1 : 0), 0);
const gain = (card: Card, taken: readonly Card[], table: readonly Card[]) => worth([card, ...taken]) + (taken.length === table.length ? 1 : 0);

/** A melhor maneira de pegar com esta carta; nulo = não pega nada. */
export function bestCapture(table: readonly Card[], card: Card): Card[] | null {
  return captures(table, card).reduce<Card[] | null>((a, b) => (!a || gain(card, b, table) > gain(card, a, table) ? b : a), null);
}

export function chooseEscopa(state: EscopaState, playerId: string, rng: Rng = secureRng): EscopaPlay {
  const s = escopaViewFor(state, playerId);
  const me = escopaTurn(s);
  const plays = me.hand.flatMap((card) => {
    const options = captures(s.table, card);
    return (options.length ? options : [[]]).map((taken) => ({ card, taken }));
  });
  const result = (p: { card: Card; taken: Card[] }): EscopaPlay => ({ cardId: p.card.id, take: p.taken.map((c) => c.id) });
  // Fácil: costuma pegar alguma coisa, mas não escolhe.
  if (me.kind === 'casual') {
    const takes = plays.filter((p) => p.taken.length);
    const pool = takes.length && rng() < 0.7 ? takes : plays;
    return result(pool[Math.floor(rng() * pool.length)]);
  }
  const seen = new Set([...me.hand, ...s.table, ...s.piles.flat()].map((c) => c.id));
  const hidden = escopaDeck(s.rules.decks).filter((c) => !seen.has(c.id));
  const next = s.players[(s.turn + 1) % s.players.length];
  const danger = (table: Card[]) => {
    if (!next.hand.length || !hidden.length) return 0;
    const sum = escopaSum(table);
    if (me.kind !== 'craque') return sum >= 5 && sum < FIFTEEN ? 0.35 : worth(table) * 0.3;
    // Difícil: para cada carta que o próximo pode ter, o que ele levaria.
    const byValue = new Map<number, number>();
    let total = 0;
    for (const c of hidden) {
      const v = escopaValue(c);
      if (!byValue.has(v)) {
        const best = bestCapture(table, c);
        byValue.set(v, best ? gain(c, best, table) : 0);
      }
      total += byValue.get(v)!;
    }
    // Ele escolhe a melhor de até três cartas.
    return Math.min(1.8, (total / hidden.length) * next.hand.length * 0.75);
  };
  const score = (p: { card: Card; taken: Card[] }) => {
    const table = p.taken.length ? s.table.filter((c) => !p.taken.includes(c)) : [...s.table, p.card];
    return (p.taken.length ? gain(p.card, p.taken, s.table) : -worth([p.card]) * 0.6) - danger(table) + rng() * 0.01;
  };
  return result(plays.map((p) => ({ p, v: score(p) })).reduce((a, b) => (b.v > a.v ? b : a)).p);
}
