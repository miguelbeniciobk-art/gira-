import { describe, expect, it } from 'vitest';
import { actorOf, applyAction, deciders, viewFor } from '../src/engine/actions';
import { chooseTruco, replyTruco, wantsRaise } from '../src/engine/aiTruco';
import { seededRng } from '../src/engine/rng';
import { acceptTruco, collectTruco, createTruco, handWinner, nextTrucoRound, playTruco, raiseTo, raiseTruco, runTruco, trucoDeck, trucoPower, trucoTurn, type TrucoState } from '../src/engine/trucoEngine';
import type { SeatKind } from '../src/engine/types';
import { card, cards, seats } from './helpers';

const table = (hands: string[], over: Partial<TrucoState> = {}): TrucoState => {
  const s = createTruco(seats(hands.length), seededRng(1));
  return { ...s, turn: 0, starter: 0, players: s.players.map((p, i) => ({ ...p, hand: cards(hands[i]) })), ...over };
};
/** Joga as cartas na ordem da vez e recolhe quando a vaza fecha. */
const run = (s: TrucoState, codes: string) => cards(codes).reduce((x, c) => {
  const y = playTruco(x, trucoTurn(x).id, c.id);
  return y.phase === 'trickEnd' ? collectTruco(y) : y;
}, s);

it('ordem: Zap, sete de copas, espadilha, sete de ouros, 3, 2, Ás, K, J, Q, 7, 6, 5, 4', () => {
  const power = cards('4C 7H AS 7D 3S 2H AC KD JS QH 7S 6D 5C 4H').map(trucoPower);
  expect(power).toEqual([13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0]);
  expect(trucoDeck()).toHaveLength(40);
  expect(trucoPower(card('7C'))).toBe(trucoPower(card('7S')));
});

it('é para 2 ou 4: a quatro, parceiros de frente', () => {
  expect(() => createTruco(seats(3))).toThrow();
  expect(createTruco(seats(4)).players.map((p) => [p.team, p.hand.length])).toEqual([[0, 3], [1, 3], [0, 3], [1, 3]]);
});

describe('vazas', () => {
  it('melhor de três, valendo 2; quem ganha a vaza começa a próxima', () => {
    let s = run(table(['3S 5S 4C', '2S 7H 4D']), '3S 2S');
    expect(trucoTurn(s).id).toBe('p0');
    s = run(s, '5S 7H');
    expect(trucoTurn(s).id).toBe('p1');
    s = run(s, '4D 4C');
    expect(s).toMatchObject({ phase: 'roundEnd', scores: [2, 0], result: { team: 0, points: 2, how: 'vazas' } });
  });
  it('empates', () => {
    expect(handWinner([null])).toBeUndefined();
    expect(handWinner([null, 1])).toBe(1);
    expect(handWinner([0, null])).toBe(0);
    expect(handWinner([0, 1, null])).toBe(0);
    expect(handWinner([null, null, 1])).toBe(1);
    expect(handWinner([null, null, null])).toBeNull();
    expect(handWinner([0, 1])).toBeUndefined();
  });
  it('cangou: quem jogou primeiro a carta mais forte começa; empate entre parceiros não canga', () => {
    expect(trucoTurn(run(table(['3S 5S 4C', '3H 7H 4D']), '3S 3H')).id).toBe('p0');
    expect(run(table(['3S 5S 4C', '2S 7H 4D', '3H 5H 6H', '4S 6S 6D']), '3S 2S 3H 4S').wins).toEqual([0]);
  });
});

describe('truco', () => {
  it('4, 8, 10 e 12, uma equipe de cada vez', () => {
    let s = table(['3S 5S 4C', '2S 7H 4D']);
    s = raiseTruco(s, 'p0');
    expect(s).toMatchObject({ phase: 'reply', value: 2, asked: 'p1', raise: { to: 4 } });
    expect(actorOf(s)).toBe('p1');
    expect(() => playTruco(s, 'p0', card('3S').id)).toThrow('responda');
    expect(() => acceptTruco(s, 'p0')).toThrow();
    s = raiseTruco(s, 'p1');
    expect(s).toMatchObject({ value: 4, raise: { to: 8 }, asked: 'p0' });
    s = raiseTruco(raiseTruco(s, 'p0'), 'p1');
    expect(s).toMatchObject({ value: 10, raise: { to: 12 } });
    expect(raiseTo(s, 'p0')).toBeNull();
    s = acceptTruco(s, 'p0');
    expect(s).toMatchObject({ phase: 'turn', value: 12 });
    s = run(s, '4C 2S 3S 7H 4D 5S');
    expect(s).toMatchObject({ matchWinner: 0, scores: [12, 0] });
    expect(deciders(s)).toEqual(['p0']);
  });
  it('quem pediu não pode pedir de novo', () => {
    const s = acceptTruco(raiseTruco(table(['3S 5S 4C', '2S 7H 4D']), 'p0'), 'p1');
    expect(s.value).toBe(4);
    expect(raiseTo(s, 'p0')).toBeNull();
    expect(raiseTo(playTruco(s, 'p0', card('3S').id), 'p1')).toBe(8);
  });
  it('correu: a outra equipe leva o que a mão já valia', () => {
    const s = raiseTruco(table(['3S 5S 4C', '2S 7H 4D']), 'p0');
    expect(runTruco(s, 'p1')).toMatchObject({ scores: [2, 0], result: { how: 'correu', points: 2 } });
    expect(runTruco(raiseTruco(s, 'p1'), 'p0')).toMatchObject({ scores: [0, 4] });
  });
  it('a resposta fica com a pessoa da dupla, não com o bot', () => {
    const s = table(['3S 5S 4C', '2S 7H 4D', '3H 5H 6H', '4S 6S 6D']);
    const mixed = { ...s, players: s.players.map((p, i) => ({ ...p, kind: i === 1 ? ('craque' as const) : p.kind })) };
    expect(raiseTruco(mixed, 'p0').asked).toBe('p3');
  });
});

describe('mão de dez', () => {
  const ten = (scores: number[], n = 4) => nextTrucoRound({ ...createTruco(seats(n), seededRng(3)), phase: 'roundEnd', scores }, seededRng(4));
  it('a dupla vê as cartas uma da outra e decide; jogar vale 4 e correr dá 2', () => {
    const s = ten([10, 6]);
    expect(s.phase).toBe('ten');
    const mine = viewFor(s, 'p0') as TrucoState;
    expect(mine.players.map((p) => p.hand.some((c) => c.hidden))).toEqual([false, true, false, true]);
    expect((viewFor(s, 'p1') as TrucoState).players[0].hand.every((c) => c.hidden)).toBe(true);
    const go = acceptTruco(s, s.asked!);
    expect(go).toMatchObject({ phase: 'turn', value: 4 });
    expect((viewFor(go, 'p0') as TrucoState).players[2].hand.every((c) => c.hidden)).toBe(true);
    expect(() => raiseTruco(go, trucoTurn(go).id)).toThrow('dez');
    expect(runTruco(s, s.asked!).scores).toEqual([10, 8]);
  });
  it('dez a dez joga direto, valendo 2 e sem truco', () => {
    const s = ten([10, 10], 2);
    expect(s).toMatchObject({ phase: 'turn', value: 2 });
    expect(raiseTo(s, trucoTurn(s).id)).toBeNull();
  });
});

function match(kinds: SeatKind[], seed: number) {
  const rng = seededRng(seed);
  let s = createTruco(seats(kinds.length).map((p, i) => ({ ...p, kind: kinds[i] })), rng);
  for (let steps = 0; s.matchWinner === null; steps++) {
    if (steps > 4000) throw new Error('partida sem fim');
    if (s.phase === 'roundEnd') { s = nextTrucoRound(s, rng); continue; }
    if (s.phase === 'trickEnd') { s = collectTruco(s); continue; }
    const id = actorOf(s);
    if (s.asked) s = applyAction(s, id, { t: replyTruco(s, id, rng) }) as TrucoState;
    else if (wantsRaise(s, id, rng)) s = applyAction(s, id, { t: 'raise' }) as TrucoState;
    else s = applyAction(s, id, { t: 'play', cardId: chooseTruco(s, id, rng) }) as TrucoState;
  }
  return s;
}

it('partidas inteiras a 2 e a 4 sempre acabam em 12', () => {
  for (let i = 0; i < 12; i++) for (const n of [2, 4]) expect(Math.max(...match(Array(n).fill(i % 2 ? 'casual' : 'esperto'), i).scores)).toBe(12);
}, 60000);

it('ninguém espia: a jogada é a mesma com as cartas alheias escondidas', () => {
  for (let i = 0; i < 10; i++) {
    const s = createTruco(seats(4, 'craque'), seededRng(i));
    const id = trucoTurn(s).id;
    expect(chooseTruco(s, id, seededRng(2))).toBe(chooseTruco(viewFor(s, id) as TrucoState, id, seededRng(2)));
  }
});

it.each([['esperto', 'casual', 0.55, 160], ['craque', 'esperto', 0.5, 160]] as const)('no Truco, %s ganha mais que %s', (a, b, min, n) => {
  let won = 0;
  for (let i = 0; i < n; i++) if (match([a, b], i + 50).matchWinner === 0) won++;
  expect(won / n, `${a} x ${b}`).toBeGreaterThan(min);
}, 60000);
