import { analyzeHand, outsFor, solveFull } from './melds';
import { biggestGroup, hasQuadra, type BurroSignal } from './burroEngine';
import { canTryCut, findKnock, meldContext, pifeViewFor, topDiscard, type PifeState } from './pifeEngine';
import { pick, secureRng, type Rng } from './rng';
import type { Card, SeatKind } from './types';

const suitKey = (c: { rank: number; suit: string }) => `${c.suit}${c.rank}`;

/**
 * Nenhum nível trapaceia: todos decidem só com o que uma pessoa no lugar deles veria.
 * - Fácil: distraído. Nem sempre repara no lixo, no corte ou no melhor descarte.
 * - Médio: conta as cartas que já saíram e não perde batida.
 * - Difícil: além disso, perto do fim escolhe a espera com mais cartas para ganhar,
 *   e evita largar carta que ainda serve para os outros.
 *
 * O esperto conta quantas cópias de cada carta ainda podem aparecer, usando só
 * o que está à vista dele. O casual avalia os pares sem contar cartas.
 */
function analysisFor(view: PifeState, hand: Card[], kind: SeatKind) {
  const ctx = meldContext(view);
  if (kind === 'casual') return analyzeHand(hand, ctx, (a, b) => (outsFor(a, b, ctx).length ? 1 : 0));
  const left = unseen(view, hand);
  return analyzeHand(hand, ctx, (a, b) => outsFor(a, b, ctx).reduce((sum, o) => sum + left(o), 0));
}

/** Quantas cópias de uma carta ainda não apareceram para este jogador. */
function unseen(view: PifeState, hand: Card[]) {
  const seen = new Map<string, number>();
  const visible = [...hand, ...view.discard, ...(view.vira ? [view.vira] : [])];
  for (const c of visible) seen.set(suitKey(c), (seen.get(suitKey(c)) ?? 0) + 1);
  return (c: { rank: number; suit: string }) => Math.max(0, view.rules.decks - (seen.get(suitKey(c)) ?? 0));
}

/** Com estas nove cartas, quantas das que faltam fecham o jogo na próxima compra. */
function winningOuts(view: PifeState, nine: Card[], left: (c: Card) => number): number {
  const ctx = meldContext(view);
  const probes = new Map<string, Card>();
  for (let i = 0; i < nine.length; i++) {
    for (let j = i + 1; j < nine.length; j++) {
      for (const o of outsFor(nine[i], nine[j], ctx)) probes.set(suitKey(o), { id: 'sonda', deck: 0, ...o });
    }
  }
  let total = 0;
  for (const probe of probes.values()) {
    const copies = left(probe);
    if (!copies) continue;
    const a = analyzeHand([...nine, probe], ctx, () => 0);
    if (a.best(a.full) >= 900) total += copies;
  }
  return total;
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
  if (findKnock([...hand, top], meldContext(s), top.id)) return kind === 'casual' && rng() < 0.25 ? 'stock' : 'discard';
  const now = analysisFor(s, hand, kind);
  const gain = bestAfterDiscard(s, [...hand, top], kind, top.id) - now.best(now.full);
  // Casual às vezes nem repara no lixo. Esperto só pega se fechar um jogo novo.
  if (kind === 'casual') return gain >= 60 && rng() < 0.6 ? 'discard' : 'stock';
  return gain >= 60 ? 'discard' : 'stock';
}

/** O quanto uma carta descartada ainda pode servir para os outros. */
function usefulness(card: Card, left: (c: { rank: number; suit: string }) => number): number {
  let total = 0;
  for (const suit of ['S', 'H', 'D', 'C']) if (suit !== card.suit) total += left({ rank: card.rank, suit });
  for (const step of [-2, -1, 1, 2]) {
    const rank = card.rank + step;
    if (rank >= 1 && rank <= 13) total += left({ rank, suit: card.suit });
  }
  return total;
}

export type PifePlay = { type: 'knock'; discardId: string | null } | { type: 'discard'; cardId: string };

export function choosePlay(state: PifeState, playerId: string, rng: Rng = secureRng): PifePlay {
  const s = pifeViewFor(state, playerId);
  const { hand, kind } = handOf(s, playerId);
  const win = findKnock(hand, meldContext(s));
  if (win) return { type: 'knock', discardId: win.discardId };
  const a = analysisFor(s, hand, kind);
  const barred = s.drawn?.from === 'discard' ? s.drawn.cardId : null;
  const noise = kind === 'casual' ? 8 : 0.5;
  let best = { id: '', score: -Infinity };
  const options = hand
    .map((c, i) => ({ card: c, base: a.best(a.full ^ (1 << i)) }))
    .filter((o) => o.card.id !== barred)
    .sort((x, y) => y.base - x.base);
  // O fácil às vezes joga fora qualquer carta solta, sem pensar no par que tinha.
  if (kind === 'casual' && rng() < 0.3) {
    const melds = Math.floor(options[0].base / 100);
    return { type: 'discard', cardId: pick(options.filter((o) => Math.floor(o.base / 100) === melds), rng).card.id };
  }
  // Só vale contar a espera com dois jogos já feitos, e entre os descartes que os preservam.
  const waiting = kind === 'craque' && options[0].base >= 600 ? options.filter((o) => o.base >= 600).slice(0, 4) : [];
  const left = unseen(s, hand);
  for (const o of options) {
    let score = o.base + rng() * noise;
    if (waiting.length) score = waiting.includes(o) ? 10_000 + winningOuts(s, hand.filter((c) => c !== o.card), left) * 20 + score / 100 : score;
    if (kind === 'craque') score -= usefulness(o.card, left) * 0.05;
    if (score > best.score) best = { id: o.card.id, score };
  }
  return { type: 'discard', cardId: best.id };
}

export function wantsCut(state: PifeState, playerId: string, rng: Rng = secureRng): boolean {
  if (!canTryCut(state, playerId)) return false;
  const s = pifeViewFor(state, playerId);
  const { hand, kind } = handOf(s, playerId);
  const top = topDiscard(s)!;
  if (!findKnock([...hand, top], meldContext(s), top.id)) return false;
  return kind !== 'casual' || rng() < 0.5;
}

export const isReady = (state: PifeState, hand: Card[]) => solveFull(hand, meldContext(state)) !== null;

/** Passa uma carta do menor grupo; o empate é no sorteio, para a roda não travar. */
export function choosePass(hand: Card[], kind: SeatKind, rng: Rng = secureRng): string {
  const count = (c: Card) => hand.filter((x) => x.rank === c.rank).length;
  if (hasQuadra(hand)) return pick(hand, rng).id;
  const smallest = Math.min(...hand.map(count));
  let options = hand.filter((c) => count(c) === smallest);
  if (kind === 'casual' && rng() < 0.35) {
    const loose = hand.filter((c) => count(c) < biggestGroup(hand));
    if (loose.length) options = loose;
  }
  return pick(options, rng).id;
}

const between = (min: number, max: number, rng: Rng) => Math.round(min + (max - min) * rng());

/** Quanto o bot demora para perceber a própria quadra e dar o sinal. */
export const signalDelay = (kind: SeatKind, rng: Rng = secureRng) =>
  kind === 'craque' ? between(450, 950, rng) : kind === 'esperto' ? between(800, 1600, rng) : between(1500, 3000, rng);

const SIGNAL_FACTOR: Record<BurroSignal, number> = { centro: 1, 'em-pe': 1.25, discreto: 1.9 };

/** Tempo de reação do bot depois do sinal, em ms. */
export const reactionDelay = (kind: SeatKind, how: BurroSignal, rng: Rng = secureRng) =>
  Math.round((kind === 'craque' ? between(330, 620, rng) : kind === 'esperto' ? between(520, 1000, rng) : between(900, 1700, rng)) * SIGNAL_FACTOR[how]);
