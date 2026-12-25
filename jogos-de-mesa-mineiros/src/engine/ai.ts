import { analyzeHand, outsFor, solveFull } from './melds';
import { biggestGroup, hasQuadra, type BurroSignal } from './burroEngine';
import { canTryCut, findKnock, meldContext, pifeViewFor, topDiscard, type PifeState } from './pifeEngine';
import { pick, secureRng, type Rng } from './rng';
import type { Card, SeatKind } from './types';

const suitKey = (c: { rank: number; suit: string }) => `${c.suit}${c.rank}`;

/**
 * O esperto conta quantas cópias de cada carta ainda podem aparecer, usando só
 * o que está à vista dele. O casual avalia os pares sem contar cartas.
 */
function analysisFor(view: PifeState, hand: Card[], kind: SeatKind) {
  const ctx = meldContext(view);
  if (kind !== 'esperto') return analyzeHand(hand, ctx);
  const seen = new Map<string, number>();
  const visible = [...hand, ...view.discard, ...(view.vira ? [view.vira] : [])];
  for (const c of visible) seen.set(suitKey(c), (seen.get(suitKey(c)) ?? 0) + 1);
  return analyzeHand(hand, ctx, (a, b) =>
    outsFor(a, b, ctx).reduce((sum, o) => sum + Math.max(0, view.rules.decks - (seen.get(suitKey(o)) ?? 0)), 0),
  );
}

/** Nota da mão depois do melhor descarte possível. */
function bestAfterDiscard(view: PifeState, hand: Card[], kind: SeatKind, keep?: string): number {
  const a = analysisFor(view, hand, kind);
  return Math.max(...hand.map((c, i) => (c.id === keep ? -1 : a.best(a.full ^ (1 << i)))));
}

const handOf = (s: PifeState, id: string) => s.players.find((p) => p.id === id)!;

export function chooseDraw(state: PifeState, playerId: string, rng: Rng = secureRng): 'stock' | 'discard' {
  // O bot decide pela mesma visão que uma pessoa teria: sem espiar mão alheia nem o monte.
  const s = pifeViewFor(state, playerId);
  const top = topDiscard(s);
  if (!top) return 'stock';
  const { hand, kind } = handOf(s, playerId);
  if (findKnock([...hand, top], meldContext(s), top.id)) return 'discard';
  const now = analysisFor(s, hand, kind);
  const gain = bestAfterDiscard(s, [...hand, top], kind, top.id) - now.best(now.full);
  // Casual às vezes nem repara no lixo. Esperto só pega se fechar um jogo novo.
  if (kind === 'casual') return gain > 0 && rng() < 0.7 ? 'discard' : 'stock';
  return gain >= 60 ? 'discard' : 'stock';
}

export type PifePlay = { type: 'knock'; discardId: string | null } | { type: 'discard'; cardId: string };

export function choosePlay(state: PifeState, playerId: string, rng: Rng = secureRng): PifePlay {
  const s = pifeViewFor(state, playerId);
  const { hand, kind } = handOf(s, playerId);
  const win = findKnock(hand, meldContext(s));
  if (win) return { type: 'knock', discardId: win.discardId };
  const a = analysisFor(s, hand, kind);
  const barred = s.drawn?.from === 'discard' ? s.drawn.cardId : null;
  const noise = kind === 'casual' ? 5 : 0.5;
  let best = { id: '', score: -Infinity };
  hand.forEach((c, i) => {
    if (c.id === barred) return;
    const score = a.best(a.full ^ (1 << i)) + rng() * noise;
    if (score > best.score) best = { id: c.id, score };
  });
  return { type: 'discard', cardId: best.id };
}

export function wantsCut(state: PifeState, playerId: string, rng: Rng = secureRng): boolean {
  if (!canTryCut(state, playerId)) return false;
  const s = pifeViewFor(state, playerId);
  const { hand, kind } = handOf(s, playerId);
  const top = topDiscard(s)!;
  if (!findKnock([...hand, top], meldContext(s), top.id)) return false;
  return kind === 'esperto' || rng() < 0.6;
}

export const isReady = (state: PifeState, hand: Card[]) => solveFull(hand, meldContext(state)) !== null;

/** Passa uma carta do menor grupo; o empate é no sorteio, para a roda não travar. */
export function choosePass(hand: Card[], kind: SeatKind, rng: Rng = secureRng): string {
  const count = (c: Card) => hand.filter((x) => x.rank === c.rank).length;
  if (hasQuadra(hand)) return pick(hand, rng).id;
  const smallest = Math.min(...hand.map(count));
  let options = hand.filter((c) => count(c) === smallest);
  if (kind === 'casual' && rng() < 0.2) {
    const loose = hand.filter((c) => count(c) < biggestGroup(hand));
    if (loose.length) options = loose;
  }
  return pick(options, rng).id;
}

const between = (min: number, max: number, rng: Rng) => Math.round(min + (max - min) * rng());

/** Quanto o bot demora para perceber a própria quadra e dar o sinal. */
export const signalDelay = (kind: SeatKind, rng: Rng = secureRng) =>
  kind === 'esperto' ? between(700, 1500, rng) : between(1200, 2800, rng);

const SIGNAL_FACTOR: Record<BurroSignal, number> = { centro: 1, 'em-pe': 1.25, discreto: 1.9 };

/** Tempo de reação do bot depois do sinal, em ms. */
export const reactionDelay = (kind: SeatKind, how: BurroSignal, rng: Rng = secureRng) =>
  Math.round((kind === 'esperto' ? between(480, 900, rng) : between(750, 1600, rng)) * SIGNAL_FACTOR[how]);
