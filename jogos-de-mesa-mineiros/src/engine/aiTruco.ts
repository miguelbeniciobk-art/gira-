import { shuffle } from './deck';
import { secureRng, type Rng } from './rng';
import { collectTruco, playTruco, raiseTo, teamOf, trickLeader, trucoDeck, trucoPower, trucoTurn, trucoViewFor, TRUCO_GOAL, type TrucoState } from './trucoEngine';
import type { Card } from './types';

const weakest = (cards: readonly Card[]) => cards.reduce((a, b) => (trucoPower(b) < trucoPower(a) ? b : a));
const strongest = (cards: readonly Card[]) => cards.reduce((a, b) => (trucoPower(b) > trucoPower(a) ? b : a));

/** Jogada de bom senso: ganha com a menor carta que serve e não atropela o parceiro. */
function sensible(s: TrucoState): Card {
  const me = trucoTurn(s);
  const lead = trickLeader(s, s.trick);
  if (!lead) {
    // Já fez uma: guarda a boa para depois, se a segunda puder ser perdida.
    if (s.wins.length === 1 && s.wins[0] === me.team && me.hand.length === 2) return weakest(me.hand);
    return strongest(me.hand);
  }
  const top = Math.max(...s.trick.map((t) => trucoPower(t.card)));
  const last = s.trick.length === s.players.length - 1;
  if (lead.team === me.team && (last || top >= 9)) return weakest(me.hand);
  const over = me.hand.filter((c) => trucoPower(c) > top);
  // Empatar já basta para quem fez a primeira.
  const tie = last && s.wins.some((w) => w === me.team) ? me.hand.find((c) => trucoPower(c) === top) : undefined;
  if (tie) return tie;
  if (!over.length) return weakest(me.hand);
  return last ? weakest(over) : strongest(over);
}

/** Um palpite honesto do que os outros têm: embaralha entre eles o que ainda não apareceu. */
function guess(view: TrucoState, rng: Rng): TrucoState {
  const seen = new Set([...view.trick, ...view.tricks.flat()].map((t) => t.card.id));
  for (const p of view.players) for (const c of p.hand) if (!c.hidden) seen.add(c.id);
  const pool = shuffle(trucoDeck().filter((c) => !seen.has(c.id)), rng);
  return { ...view, phase: view.phase === 'reply' || view.phase === 'ten' ? 'turn' : view.phase, players: view.players.map((p) => ({ ...p, hand: p.hand.map((c) => (c.hidden ? pool.pop()! : c)) })) };
}

function playOut(start: TrucoState, team: number): number {
  let s = start;
  while (s.phase !== 'roundEnd') s = s.phase === 'trickEnd' ? collectTruco(s) : playTruco(s, trucoTurn(s).id, sensible(s).id);
  return s.result!.team === team ? 1 : s.result!.team === null ? 0.5 : 0;
}

/** Chance de levar a mão, só com o que a pessoa vê. */
export function trucoOdds(state: TrucoState, playerId: string, rng: Rng = secureRng, samples = 60): number {
  const view = trucoViewFor(state, playerId);
  const team = teamOf(state, playerId);
  let won = 0;
  for (let i = 0; i < samples; i++) won += playOut(guess(view, rng), team);
  return won / samples;
}

export function chooseTruco(state: TrucoState, playerId: string, rng: Rng = secureRng): string {
  const view = trucoViewFor(state, playerId);
  const me = trucoTurn(view);
  if (me.kind === 'casual' && rng() < 0.6) return me.hand[Math.floor(rng() * me.hand.length)].id;
  if (me.kind !== 'craque' || me.hand.length === 1) return sensible(view).id;
  // Difícil: experimenta cada carta em muitas mãos possíveis.
  const scores = me.hand.map(() => 0);
  for (let i = 0; i < 70; i++) {
    const world = guess(view, rng);
    me.hand.forEach((c, k) => { scores[k] += playOut(playTruco(world, playerId, c.id), me.team); });
  }
  const best = Math.max(...scores);
  return weakest(me.hand.filter((_, k) => scores[k] >= best - 1)).id;
}

/** Hora de trucar? */
export function wantsRaise(state: TrucoState, playerId: string, rng: Rng = secureRng): boolean {
  if (raiseTo(state, playerId) === null) return false;
  const me = state.players.find((p) => p.id === playerId)!;
  // Se a mão já fecha a partida, aumentar só ajuda o outro lado.
  if (state.scores[me.team] + state.value >= TRUCO_GOAL) return false;
  const odds = trucoOdds(state, playerId, rng, me.kind === 'craque' ? 80 : 40);
  if (me.kind === 'casual') return odds > 0.6 && rng() < 0.25;
  if (me.kind === 'esperto') return odds > 0.76 && rng() < 0.7;
  return odds > 0.7 ? rng() < 0.85 : odds < 0.25 && rng() < 0.08;
}

export type TrucoReply = 'accept' | 'run' | 'raise';

export function replyTruco(state: TrucoState, playerId: string, rng: Rng = secureRng): TrucoReply {
  const me = state.players.find((p) => p.id === playerId)!;
  const odds = trucoOdds(state, playerId, rng, me.kind === 'craque' ? 90 : 45);
  if (state.phase === 'ten') return odds > 0.35 ? 'accept' : 'run';
  // Correr já entregaria a partida: não tem o que perder.
  if (state.scores[1 - me.team] + state.value >= TRUCO_GOAL) return 'accept';
  if (me.kind === 'casual') return rng() < 0.35 + odds * 0.5 ? 'accept' : 'run';
  if (raiseTo(state, playerId) !== null && odds > 0.86 && rng() < 0.7) return 'raise';
  // Quem pede costuma ter carta: exige um pouco mais que a conta seca.
  const risk = (state.raise!.to - state.value) / (2 * state.raise!.to);
  return odds > risk + (me.kind === 'craque' ? 0.12 : 0.18) ? 'accept' : 'run';
}

