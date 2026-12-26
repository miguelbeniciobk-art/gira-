import { byRank, RANKS, SUITS } from './deck';
import type { Card, Rank, Suit } from './types';

export type WildMode = 'sem' | 'coringa' | 'vira';

export interface MeldRules {
  wildMode: WildMode;
  /** Trinca exige três naipes diferentes, mesmo com vários baralhos na mesa. */
  distinctSuits: boolean;
  /** O Ás também fecha por cima: Q-K-A. */
  aceHigh: boolean;
}

/** Curinga da rodada no modo "vira": a carta seguinte, do mesmo naipe. */
export interface WildCard {
  rank: Rank;
  suit: Suit;
}

export interface MeldContext {
  rules: MeldRules;
  wild: WildCard | null;
}

export type MeldKind = 'trinca' | 'sequencia';
export interface Meld {
  kind: MeldKind;
  /** Já na ordem de leitura, com o curinga no lugar da carta que ele substitui. */
  cards: Card[];
}

export function wildFromVira(vira: Card): WildCard {
  if (vira.suit === 'JOKER') throw new Error('O vira não pode ser um coringa impresso');
  return { rank: ((vira.rank % 13) + 1) as Rank, suit: vira.suit };
}

export function isWild(card: Card, ctx: MeldContext): boolean {
  if (card.hidden) return false;
  if (card.suit === 'JOKER') return ctx.rules.wildMode === 'coringa';
  return (
    ctx.rules.wildMode === 'vira' &&
    ctx.wild !== null &&
    card.rank === ctx.wild.rank &&
    card.suit === ctx.wild.suit
  );
}

function trinca(naturals: Card[], wild: Card | null, ctx: MeldContext): Meld | null {
  const size = naturals.length + (wild ? 1 : 0);
  if (size < 3 || naturals.some((c) => c.rank !== naturals[0].rank)) return null;
  if (ctx.rules.distinctSuits) {
    if (new Set(naturals.map((c) => c.suit)).size !== naturals.length || size > 4) return null;
  }
  return { kind: 'trinca', cards: wild ? [...naturals, wild] : naturals };
}

function sequencia(naturals: Card[], wild: Card | null, ctx: MeldContext): Meld | null {
  const size = naturals.length + (wild ? 1 : 0);
  if (size < 3 || naturals.some((c) => c.suit !== naturals[0].suit)) return null;
  for (const aceAsHigh of ctx.rules.aceHigh ? [false, true] : [false]) {
    const at = (c: Card) => (c.rank === 1 && aceAsHigh ? 14 : c.rank);
    const sorted = naturals.slice().sort((a, b) => at(a) - at(b));
    let gapAt = -1;
    let ok = true;
    for (let i = 1; i < sorted.length && ok; i++) {
      const step = at(sorted[i]) - at(sorted[i - 1]);
      if (step === 1) continue;
      if (step === 2 && wild && gapAt < 0) gapAt = i;
      else ok = false;
    }
    if (!ok) continue;
    if (!wild) return { kind: 'sequencia', cards: sorted };
    if (gapAt >= 0) sorted.splice(gapAt, 0, wild);
    else if (at(sorted[sorted.length - 1]) < (ctx.rules.aceHigh ? 14 : 13)) sorted.push(wild);
    else if (at(sorted[0]) > 1) sorted.unshift(wild);
    else continue;
    return { kind: 'sequencia', cards: sorted };
  }
  return null;
}

/**
 * Reconhece uma trinca ou sequência. Cada jogo aceita no máximo um curinga;
 * a carta-curinga do vira também pode valer por ela mesma.
 */
export function readMeld(cards: Card[], ctx: MeldContext): Meld | null {
  if (cards.length < 3) return null;
  if (cards.every((c) => c.suit !== 'JOKER')) {
    const plain = trinca(cards, null, ctx) ?? sequencia(cards, null, ctx);
    if (plain) return plain;
  }
  for (const wild of cards) {
    if (!isWild(wild, ctx)) continue;
    const rest = cards.filter((c) => c !== wild);
    if (rest.some((c) => c.suit === 'JOKER')) continue;
    const meld = trinca(rest, wild, ctx) ?? sequencia(rest, wild, ctx);
    if (meld) return meld;
  }
  return null;
}

/** Cartas (valor + naipe) que transformariam o par num jogo de três. */
export function outsFor(a: Card, b: Card, ctx: MeldContext): { rank: Rank; suit: Suit }[] {
  const outs: { rank: Rank; suit: Suit }[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      const probe: Card = { id: 'sonda', deck: 0, rank, suit };
      if (readMeld([a, b, probe], ctx)) outs.push({ rank, suit });
    }
  }
  return outs;
}

export interface Arrangement {
  melds: Meld[];
  pairs: Card[][];
  loose: Card[];
  score: number;
}

export type PairValue = (a: Card, b: Card) => number;

/** Valor padrão de um par: quanto mais cartas o completam, melhor. */
export const defaultPairValue =
  (ctx: MeldContext): PairValue =>
  (a, b) =>
    Math.min(outsFor(a, b, ctx).length, 6);

const MELD_POINTS = 100; // por carta encaixada; sempre domina qualquer soma de pares

export interface HandAnalysis {
  best(mask: number): number;
  arrange(mask: number): Arrangement;
  full: number;
}

/**
 * Programação dinâmica sobre subconjuntos da mão (até 10 cartas): acha a divisão
 * que encaixa mais cartas em jogos e, no que sobra, os pares mais promissores.
 */
export function analyzeHand(hand: Card[], ctx: MeldContext, pairValue?: PairValue): HandAnalysis {
  const n = hand.length;
  const full = (1 << n) - 1;
  const melds = new Map<number, Meld>();
  const pairs = new Map<number, number>();
  const value = pairValue ?? defaultPairValue(ctx);

  for (let mask = 1; mask <= full; mask++) {
    const cards = hand.filter((_, i) => mask & (1 << i));
    if (cards.length === 2) {
      const v = value(cards[0], cards[1]);
      if (v > 0) pairs.set(mask, v);
      // Jogos de 6 ou mais sempre se dividem em jogos menores.
    } else if (cards.length >= 3 && cards.length <= 5) {
      const meld = readMeld(cards, ctx);
      if (meld) melds.set(mask, meld);
    }
  }

  const memo = new Map<number, { score: number; take: number }>();
  const solve = (mask: number): { score: number; take: number } => {
    if (mask === 0) return { score: 0, take: 0 };
    const known = memo.get(mask);
    if (known) return known;
    const low = mask & -mask;
    let bestMove = { score: solve(mask ^ low).score, take: 0 };
    const rest = mask ^ low;
    for (let sub = rest; sub > 0; sub = (sub - 1) & rest) {
      const group = sub | low;
      const meld = melds.get(group);
      const gain = meld ? meld.cards.length * MELD_POINTS : (pairs.get(group) ?? 0);
      if (!gain) continue;
      const score = gain + solve(mask ^ group).score;
      if (score > bestMove.score) bestMove = { score, take: group };
    }
    memo.set(mask, bestMove);
    return bestMove;
  };

  return {
    full,
    best: (mask) => solve(mask).score,
    arrange(mask) {
      const out: Arrangement = { melds: [], pairs: [], loose: [], score: solve(mask).score };
      while (mask) {
        const { take } = solve(mask);
        if (!take) {
          const low = mask & -mask;
          out.loose.push(hand[Math.log2(low)]);
          mask ^= low;
          continue;
        }
        const meld = melds.get(take);
        if (meld) out.melds.push(meld);
        else out.pairs.push(hand.filter((_, i) => take & (1 << i)));
        mask ^= take;
      }
      return out;
    },
  };
}

/** Divide TODAS as cartas em jogos válidos, ou devolve null se sobrar alguma. */
export function solveFull(hand: Card[], ctx: MeldContext): Meld[] | null {
  if (hand.length < 3) return null;
  const analysis = analyzeHand(hand, ctx, () => 0);
  if (analysis.best(analysis.full) !== hand.length * MELD_POINTS) return null;
  return analysis.arrange(analysis.full).melds;
}

/**
 * Modo inteligente: jogos prontos primeiro e, depois, as cartas que faltam em fila,
 * cada uma ao lado daquelas com que está mais perto de virar jogo. Com 7♦ 7♥ 8♦ 8♥
 * sai 7♦ 7♥ 8♥ 8♦: todo vizinho serve ao outro, pelo valor ou pelo naipe.
 */
export function autoGroup(hand: Card[], ctx: MeldContext): Card[] {
  const analysis = analyzeHand(hand, ctx);
  const { melds, pairs, loose } = analysis.arrange(analysis.full);
  const rest = [...pairs.flat(), ...loose].sort((a, b) => Number(isWild(a, ctx)) - Number(isWild(b, ctx)) || byRank(a, b));
  const plain = rest.filter((c) => !isWild(c, ctx));
  return [...melds.flatMap((m) => m.cards), ...closestPath(plain, defaultPairValue(ctx)), ...rest.slice(plain.length)];
}

/** A fila com a maior soma de afinidade entre vizinhos. Até 10 cartas, dá para achar a melhor exata. */
function closestPath(cards: Card[], value: PairValue): Card[] {
  const n = cards.length;
  if (n < 3) return cards;
  // Entre afinidades iguais, mantém os iguais juntos (7♦ 7♥ 8♥ 8♦, e não 8♥ 7♥ 7♦ 8♦) e prefere valores próximos.
  const near = cards.map((a) => cards.map((b) => (a === b ? 0 : value(a, b) + (a.rank === b.rank ? 0.1 : 0) + (13 - Math.abs(a.rank - b.rank)) / 200)));
  const size = 1 << n;
  const best = new Float64Array(size * n).fill(-1);
  const from = new Int8Array(size * n).fill(-1);
  for (let i = 0; i < n; i++) best[(1 << i) * n + i] = 0;
  for (let set = 1; set < size; set++) {
    for (let end = 0; end < n; end++) {
      const score = best[set * n + end];
      if (score < 0) continue;
      for (let next = 0; next < n; next++) {
        if (set & (1 << next)) continue;
        const to = (set | (1 << next)) * n + next;
        if (score + near[end][next] <= best[to] + 1e-9) continue;
        best[to] = score + near[end][next];
        from[to] = end;
      }
    }
  }
  let set = size - 1;
  let end = 0;
  for (let i = 1; i < n; i++) if (best[set * n + i] > best[set * n + end] + 1e-9) end = i;
  const path: Card[] = [];
  while (end >= 0) {
    path.push(cards[end]);
    const prev = from[set * n + end];
    set ^= 1 << end;
    end = prev;
  }
  // Da menor para a maior, como se arruma na mão.
  return path[0].rank > path[n - 1].rank ? path.reverse() : path;
}
