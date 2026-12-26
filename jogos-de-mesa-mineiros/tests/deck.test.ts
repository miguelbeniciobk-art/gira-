import { activeStyles, DEFAULT_SETUP, usualDecks } from '../src/store/setup';
import { checkPifeSetup } from '../src/engine/pifeEngine';
import { describe, expect, it } from 'vitest';
import { buildDecks, repeated, shuffle } from '../src/engine/deck';
import { secureRng, seededRng } from '../src/engine/rng';
import { createPife } from '../src/engine/pifeEngine';
import { cards, pifeRules, seats } from './helpers';

describe('multi-baralho', () => {
  it.each([1, 2, 3, 4])('%i baralho(s): quantidade certa e IDs únicos', (decks) => {
    const plain = buildDecks({ decks });
    expect(plain).toHaveLength(52 * decks);
    expect(new Set(plain.map((c) => c.id)).size).toBe(52 * decks);
    expect(buildDecks({ decks, jokers: true })).toHaveLength(54 * decks);
    expect(plain.filter((c) => c.rank === 7 && c.suit === 'H')).toHaveLength(decks);
  });

  it('recusa quantidade fora de 1 a 4', () => {
    expect(() => buildDecks({ decks: 0 })).toThrow(RangeError);
    expect(() => buildDecks({ decks: 5 })).toThrow(RangeError);
  });
});

describe('aleatoriedade', () => {
  it('embaralhar conserva as cartas e não mexe na entrada', () => {
    const deck = buildDecks({ decks: 3 });
    const before = deck.map((c) => c.id);
    const out = shuffle(deck);
    expect(deck.map((c) => c.id)).toEqual(before);
    expect(out.map((c) => c.id).sort()).toEqual([...before].sort());
  });

  it('cada carta cai em cada posição com a mesma chance (qui-quadrado)', () => {
    const n = 13;
    const rounds = 26000;
    const grid = Array.from({ length: n }, () => new Array<number>(n).fill(0));
    const items = Array.from({ length: n }, (_, i) => i);
    for (let r = 0; r < rounds; r++) shuffle(items, secureRng).forEach((item, pos) => grid[item][pos]++);
    const expected = rounds / n;
    const chi = grid.flat().reduce((s, x) => s + (x - expected) ** 2 / expected, 0);
    // 144 graus de liberdade: média 144, desvio ~17. 250 fica a mais de 6 desvios.
    expect(chi).toBeLessThan(250);
  });

  it('300 mãos seguidas de Pife e nenhuma repetida', () => {
    const seen = new Set<string>();
    const starters = new Set<number>();
    for (let i = 0; i < 300; i++) {
      const s = createPife(seats(4), pifeRules());
      seen.add(s.players[0].hand.map((c) => c.id).sort().join());
      starters.add(s.turn);
    }
    expect(seen.size).toBe(300);
    expect(starters.size).toBe(4);
  });

  it('a semente existe só para reproduzir testes', () => {
    expect(shuffle([1, 2, 3, 4, 5, 6], seededRng(9))).toEqual(shuffle([1, 2, 3, 4, 5, 6], seededRng(9)));
  });
});

it('baralhos de costume: 2, 3 e 4 pessoas saem com 1, 2 e 3, sem alerta em nenhum tipo de curinga', () => {
  expect([2, 3, 4].map((n) => usualDecks('pife', n))).toEqual([1, 2, 3]);
  for (const n of [2, 3, 4]) for (const wild of ['sem', 'coringa', 'vira'] as const) expect(checkPifeSetup(n, usualDecks('pife', n), wild).level).toBe('ok');
});

it('marca as cartas repetidas da mão, e só elas', () => {
  expect([...repeated(cards('6D 6D2 6H 7D JK1 JK2'))].sort()).toEqual(['b1-D-6', 'b2-D-6']);
  expect(repeated(cards('6D 6H 7D')).size).toBe(0);
});

it('com mais de um baralho, todos têm o mesmo desenho', () => {
  expect(activeStyles({ ...DEFAULT_SETUP, decks: 3, style: 'ingles' })).toEqual(['ingles', 'ingles', 'ingles']);
});
