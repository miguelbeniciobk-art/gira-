import { describe, expect, it } from 'vitest';
import { deciders, viewFor } from '../src/engine/actions';
import { bestCapture, chooseEscopa } from '../src/engine/aiEscopa';
import { captures, createEscopa, escopaDeck, escopaTurn, escopaValue, nextEscopaRound, playEscopa, settleEscopa, tally, type EscopaState } from '../src/engine/escopaEngine';
import { seededRng } from '../src/engine/rng';
import type { SeatKind } from '../src/engine/types';
import { card, cards, seats } from './helpers';

const rules = { decks: 1, target: 15, pairs: true };
const ids = (codes: string) => cards(codes).map((c) => c.id);
const table = (hands: string[], open: string, over: Partial<EscopaState> = {}): EscopaState => {
  const s = createEscopa(seats(hands.length), rules, seededRng(1));
  return { ...s, turn: 0, starter: 0, stock: [], table: cards(open), players: s.players.map((p, i) => ({ ...p, hand: cards(hands[i]) })), ...over };
};

it('valores e baralho: 40 cartas, do Ás ao 10, cada uma vale o número', () => {
  expect(cards('AS 7H 8S 9S 10S').map(escopaValue)).toEqual([1, 7, 8, 9, 10]);
  expect(escopaDeck(1)).toHaveLength(40);
  expect(escopaDeck(1).every((c) => c.rank <= 10)).toBe(true);
  expect(escopaDeck(2)).toHaveLength(80);
});

it.each([[2, 1], [3, 1], [4, 1], [2, 2], [3, 2], [4, 2]])('%i pessoas com %i baralho(s): a distribuição fecha sem sobra', (n, decks) => {
  const s = createEscopa(seats(n), { ...rules, decks }, seededRng(2));
  expect(s.table).toHaveLength(4 * decks);
  expect(s.players.every((p) => p.hand.length === 3)).toBe(true);
  expect(s.stock.length % (3 * n)).toBe(0);
});

describe('pegar', () => {
  it('acha todas as somas de 15', () => {
    const found = captures(cards('5S 3S 2S 7D AS 8H'), card('7H')).map((c) => c.map((x) => x.id).sort().join());
    expect(found.sort()).toEqual([ids('8H').join(), ids('5S 3S').sort().join(), ids('7D AS').sort().join(), ids('5S 2S AS').sort().join()].sort());
  });
  it('pega, mostra na mesa e passa a vez; não pode largar carta que pega nem somar errado', () => {
    let s = table(['7H 2S', '4S 5S'], '5D 3S 10H');
    expect(() => playEscopa(s, 'p0', card('7H').id)).toThrow('pega');
    expect(() => playEscopa(s, 'p0', card('7H').id, ids('5D'))).toThrow('15');
    expect(() => playEscopa(s, 'p0', card('7H').id, ids('5S'))).toThrow('mesa');
    s = playEscopa(s, 'p0', card('7H').id, ids('5D 3S'));
    expect(s).toMatchObject({ phase: 'show', sweeps: [0, 0], lastTaker: 0 });
    expect(s.piles[0]).toHaveLength(3);
    s = settleEscopa(s);
    expect(escopaTurn(s).id).toBe('p1');
    s = playEscopa(s, 'p1', card('4S').id);
    expect(s.table.map((c) => c.id)).toEqual(ids('10H 4S'));
  });
  it('limpou a mesa: escopa', () => {
    expect(playEscopa(table(['7H 2S', '4S 5S'], '5D 3S'), 'p0', card('7H').id, ids('5D 3S'))).toMatchObject({ sweeps: [1, 0], last: { sweep: true } });
  });
  it('a sugestão prefere o sete de ouros', () => {
    expect(bestCapture(cards('7D AS 8H 5S 3S'), card('7H'))!.map((c) => c.id).sort()).toEqual(ids('7D AS').sort());
  });
});

describe('contagem', () => {
  it('cartas, ouros, setes, sete de ouros e escopas; empate não marca', () => {
    const [a, b] = tally([cards('7D 2D 3D 4S'), cards('7S 5D 6S 4H')], [2, 0]);
    expect(a).toMatchObject({ sweeps: 2, sevenGold: 1, most: { cards: false, golds: true, sevens: false }, points: 4 });
    expect(b.points).toBe(0);
  });
  it('acabou o baralho: o resto vai para quem pegou por último', () => {
    let s = table(['7H', '4S'], '5D 3S 10H');
    s = settleEscopa(playEscopa(s, 'p0', card('7H').id, ids('5D 3S')));
    s = playEscopa(s, 'p1', card('4S').id);
    expect(s.phase).toBe('roundEnd');
    expect(s.piles.map((p) => p.length)).toEqual([5, 0]);
  });
  it('em dupla, os dois ganham juntos', () => {
    const s = createEscopa(seats(4), rules, seededRng(1));
    expect(s.players.map((p) => p.team)).toEqual([0, 1, 0, 1]);
    expect(deciders({ ...s, matchWinner: 1 })).toEqual(['p1', 'p3']);
    expect(createEscopa(seats(4), { ...rules, pairs: false }).scores).toHaveLength(4);
  });
});

function match(kinds: SeatKind[], seed: number, decks = 1, pairs = true) {
  const rng = seededRng(seed);
  let s = createEscopa(seats(kinds.length).map((p, i) => ({ ...p, kind: kinds[i] })), { decks, target: 11, pairs }, rng);
  for (let steps = 0; s.matchWinner === null; steps++) {
    if (steps > 9000) throw new Error('partida sem fim');
    if (s.phase === 'roundEnd') {
      expect(new Set(s.piles.flat().map((c) => c.id)).size).toBe(40 * decks);
      s = nextEscopaRound(s, rng);
    } else if (s.phase === 'show') s = settleEscopa(s);
    else {
      const id = escopaTurn(s).id;
      const p = chooseEscopa(s, id, rng);
      s = playEscopa(s, id, p.cardId, p.take);
    }
  }
  return s;
}

it('partidas inteiras acabam, sem perder carta', () => {
  for (const n of [2, 3, 4]) for (const decks of [1, 2]) for (const pairs of [true, false]) match(Array(n).fill('esperto'), n * 10 + decks, decks, pairs);
}, 60000);

it('esconde mãos e monte, e o bot não espia', () => {
  const s = createEscopa(seats(3, 'craque'), rules, seededRng(5));
  const id = escopaTurn(s).id;
  const v = viewFor(s, id) as EscopaState;
  expect([...v.stock, ...v.players.filter((p) => p.id !== id).flatMap((p) => p.hand)].every((c) => c.hidden)).toBe(true);
  expect(chooseEscopa(s, id, seededRng(1))).toEqual(chooseEscopa(v, id, seededRng(1)));
});

it.each([['esperto', 'casual', 0.65], ['craque', 'esperto', 0.5]] as const)('na Escopa, %s ganha mais que %s', (a, b, min) => {
  let won = 0;
  for (let i = 0; i < 200; i++) if (match([a, b], i + 9).matchWinner === 0) won++;
  expect(won / 200, `${a} x ${b}`).toBeGreaterThan(min);
}, 60000);
