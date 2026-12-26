import { analyzeHand, outsFor, solveFull } from './melds';
import { canTryCut, findKnock, meldContext, pifeViewFor, topDiscard, type PifeState } from './pifeEngine';
import { pick, secureRng, type Rng } from './rng';
import { leadSuit, burroViewFor, playable, strength, trickBest, type BurroState } from './burroEngine';
import { GOAL, handTotal, vinteViewFor, type VinteState } from './vinteEngine';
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

/** Total com que um adversário costuma terminar o 21 (parando em 17), e a chance de cada um. */
const FINAL_ODDS: readonly [total: number, chance: number][] = [[17, 0.145], [18, 0.139], [19, 0.133], [20, 0.18], [21, 0.12]];

/** O bot pede mais uma carta? Decide só com a própria mão e com o que está aberto na mesa. */
export function wantsHit(state: VinteState, playerId: string, rng: Rng = secureRng): boolean {
  const s = vinteViewFor(state, playerId);
  const me = s.players.find((p) => p.id === playerId)!;
  const { total, soft } = handTotal(me.hand);
  if (total >= GOAL) return false;
  // Fácil: vai no palpite, ora medroso, ora afobado.
  if (me.kind === 'casual') return total < 11 + Math.floor(rng() * 9);
  // Médio: a regra de bolso de quem joga sempre.
  if (me.kind !== 'craque') return total < (soft ? 18 : 17);
  // Difícil: faz as contas com as cartas que ainda não viu.
  const left = Array<number>(11).fill(0);
  for (let r = 1; r <= 13; r++) left[Math.min(r, 10)] += 4 * s.rules.decks;
  for (const p of s.players) for (const c of p.hand) if (!c.hidden) left[Math.min(c.rank, 10)]--;
  const rivals = s.players.filter((p) => p !== me && p.status !== 'estourou');
  const chance = (t: number) =>
    rivals.reduce((acc, p) => {
      const bust = p.status === 'parou' ? 0 : 0.283;
      const scale = (1 - bust) / 0.717;
      return acc * (bust + FINAL_ODDS.reduce((sum, [x, c]) => sum + (x < t ? c : x === t ? c / 2 : 0), 0) * scale);
    }, 1);
  const worth = (low: number, ace: boolean, stop: boolean): number => {
    if (low > GOAL) return 0;
    const t = ace && low + 10 <= GOAL ? low + 10 : low;
    const stay = chance(t);
    if (stop || t === GOAL) return stay;
    return Math.max(stay, draw(low, ace));
  };
  const draw = (low: number, ace: boolean): number => {
    const all = left.reduce((a, b) => a + b, 0);
    let sum = 0;
    for (let v = 1; v <= 10; v++) {
      if (left[v] <= 0) continue;
      const share = left[v] / all;
      left[v]--;
      sum += share * worth(low + v, ace || v === 1, false);
      left[v]++;
    }
    return sum;
  };
  const low = me.hand.reduce((sum, c) => sum + Math.min(c.rank, 10), 0);
  const ace = me.hand.some((c) => c.rank === 1);
  return draw(low, ace) > worth(low, ace, true);
}

/** Que carta jogar no Burro. Só chama quando há carta que serve. */
export function chooseCard(state: BurroState, playerId: string, rng: Rng = secureRng): string {
  const s = burroViewFor(state, playerId);
  const me = s.players.find((p) => p.id === playerId)!;
  const options = playable(s, me.hand);
  // Fácil: qualquer uma que sirva.
  if (me.kind === 'casual') return options[Math.floor(rng() * options.length)].id;
  const ranked = [...options].sort((a, b) => strength(a) - strength(b));
  if (leadSuit(s)) {
    // Quem puxa nunca come: vale brigar pela volta. Se não dá para ganhar, sai a mais fraca.
    const best = strength(trickBest(s)!.card);
    const winners = ranked.filter((c) => strength(c) > best);
    if (!winners.length) return ranked[0].id;
    return (s.queue.length === 1 ? winners[0] : winners[winners.length - 1]).id;
  }
  const rivals = s.players.filter((p) => p !== me && p.hand.length);
  const seen = [...me.hand, ...s.tricks.flat().map((t) => t.card)];
  const worth = (c: Card) => {
    const same = me.hand.filter((x) => x.suit === c.suit).length;
    // Médio: puxa do naipe de que tem mais, para não ficar sem nenhum, com a carta mais forte.
    let score = same * 2 + strength(c) / 14;
    if (me.kind !== 'craque') return score;
    // Difícil: lembra quem não tem o naipe e quantas cartas mais fortes ainda estão por aí.
    const stronger = (14 - strength(c)) * s.rules.decks - seen.filter((x) => x.suit === c.suit && strength(x) > strength(c)).length;
    const hidden = s.stock.length + rivals.reduce((n, p) => n + p.hand.length, 0);
    const held = rivals.reduce((n, p) => n + p.hand.length, 0) / Math.max(1, hidden);
    score += 3 * Math.pow(1 - held, stronger);
    score += 2 * rivals.filter((p) => s.voids[p.id]?.includes(c.suit as never)).length;
    const left = 13 * s.rules.decks - seen.filter((x) => x.suit === c.suit).length;
    return score + (left <= 2 ? 1.5 : 0);
  };
  return ranked.reduce((a, b) => (worth(b) > worth(a) ? b : a)).id;
}
