import { describe, expect, it } from 'vitest';
import { applyAction, matchOver, viewFor } from '../src/engine/actions';
import { chooseCard } from '../src/engine/ai';
import { burroTurn, burroViewFor, collect, createBurro, eat, mustEat, mustPass, nextBurroRound, passTurn, playCard, strength, trickBest, type BurroState } from '../src/engine/burroEngine';
import { seededRng } from '../src/engine/rng';
import type { SeatKind } from '../src/engine/types';
import { card, cards, seats } from './helpers';

/** Mesa montada: `p0` puxa; a última carta do monte é a primeira a sair. */
const table = (hands: string[], stock = ''): BurroState => {
  const s = createBurro(seats(hands.length), { decks: 1 }, seededRng(1));
  return { ...s, turn: 0, queue: s.players.map((p) => p.id), stock: stock ? cards(stock) : [], players: s.players.map((p, i) => ({ ...p, hand: cards(hands[i]) })) };
};
const play = (s: BurroState, id: string, code: string) => playCard(s, id, card(code).id);

it('força: o 2 é a mais fraca e o Ás a mais forte', () => {
  const order = cards('2S 3S 4S 5S 6S 7S 8S 9S 10S JS QS KS AS').map(strength);
  expect(order).toEqual([...order].sort((a, b) => a - b));
  expect(new Set(order).size).toBe(13);
});

it('quatro cartas para cada um e o resto no monte; quem começa é sorteado', () => {
  const starters = new Set<number>();
  for (let i = 0; i < 60; i++) {
    const s = createBurro(seats(4), { decks: 1 });
    expect(s.players.map((p) => p.hand.length)).toEqual([4, 4, 4, 4]);
    expect(s.stock).toHaveLength(36);
    starters.add(s.turn);
  }
  expect(starters.size).toBe(4);
});

describe('a volta', () => {
  it('rei de copas ganha do 7 e do 5; quem não tem copas come até achar e joga; o rei puxa de novo', () => {
    let s = table(['KH 2S', '7H 3S', '5H 4S', '9C 9D'], 'AC 6H 2D 8C');
    s = play(play(play(s, 'p0', 'KH'), 'p1', '7H'), 'p2', '5H');
    expect(mustEat(s)).toBe(true);
    expect(() => play(s, 'p3', '9C')).toThrow('mesmo naipe');
    s = eat(eat(eat(s, 'p3'), 'p3'), 'p3');
    expect(mustEat(s)).toBe(false);
    expect(() => eat(s, 'p3')).toThrow();
    s = play(s, 'p3', '6H');
    expect(s.phase).toBe('trickEnd');
    expect(trickBest(s)!.playerId).toBe('p0');
    s = collect(s);
    expect(burroTurn(s).id).toBe('p0');
    // Acumulou: 9♣ 9♦ mais o 8♣ e o 2♦ que vieram antes do 6♥.
    expect(s.players[3].hand.map((c) => c.id).sort()).toEqual(cards('9C 9D 8C 2D').map((c) => c.id).sort());
    expect(s.voids.p3).toContain('H');
  });
  it('quem tem o naipe é obrigado a seguir, e não pode comer', () => {
    const s = play(table(['KH 2S', '7H 3S'], '4C'), 'p0', 'KH');
    expect(() => play(s, 'p1', '3S')).toThrow();
    expect(() => eat(s, 'p1')).toThrow();
    expect(() => play(s, 'p0', '2S')).toThrow('vez');
  });
  it('Ás ganha do rei', () => {
    const s = play(play(table(['KH 2S', 'AH 3S']), 'p0', 'KH'), 'p1', 'AH');
    expect(burroTurn(collect(s)).id).toBe('p1');
  });
  it('monte vazio: passa a vez sem jogar', () => {
    let s = play(table(['KH 2S', '7C 3S', '5H 4S']), 'p0', 'KH');
    expect(mustPass(s)).toBe(true);
    s = passTurn(s, 'p1');
    expect(burroTurn(s).id).toBe('p2');
    expect(s.players[1].hand).toHaveLength(2);
    expect(() => passTurn(play(table(['KH 2S', '7C 3S'], '4C'), 'p0', 'KH'), 'p1')).toThrow('monte');
  });
});

describe('o fim', () => {
  it('sobrou um com cartas: é o burro, marcado pelo número de cartas', () => {
    let s = play(play(table(['KH', '7H 3S 4S 9D']), 'p0', 'KH'), 'p1', '7H');
    s = collect(s);
    expect(s).toMatchObject({ phase: 'roundEnd', result: { loserId: 'p1', left: 3 } });
    expect(s.players.map((p) => p.score)).toEqual([0, 3]);
    expect(matchOver(s)).toBe('p1');
    const next = nextBurroRound(s, seededRng(4));
    expect(next).toMatchObject({ round: 2, phase: 'turn', result: null });
    expect(next.players.map((p) => p.score)).toEqual([0, 3]);
  });
  it('quem ganhou a volta com a última carta se salva, e o próximo com cartas puxa', () => {
    let s = play(play(play(table(['KH', '7H 3S', '5H 4S']), 'p0', 'KH'), 'p1', '7H'), 'p2', '5H');
    s = collect(s);
    expect(s).toMatchObject({ phase: 'turn', queue: ['p1', 'p2'] });
  });
  it('as últimas saíram juntas: ninguém é burro', () => {
    const s = collect(play(play(table(['KH', '7H']), 'p0', 'KH'), 'p1', '7H'));
    expect(s.result).toEqual({ loserId: null, left: 0 });
    expect(matchOver(s)).toBeNull();
  });
});

it('a visão esconde a mão alheia e o monte', () => {
  const s = createBurro(seats(3), { decks: 2 }, seededRng(2));
  const seen = JSON.stringify(viewFor(s, 'p1'));
  for (const c of [...s.players[0].hand, ...s.players[2].hand, ...s.stock]) expect(seen).not.toContain(`"${c.id}"`);
  for (const c of s.players[1].hand) expect(seen).toContain(`"${c.id}"`);
});

function round(kinds: SeatKind[], decks: number, seed: number) {
  const rng = seededRng(seed);
  let s = createBurro(seats(kinds.length).map((p, i) => ({ ...p, kind: kinds[i] })), { decks }, rng);
  let steps = 0;
  while (s.phase !== 'roundEnd') {
    if (++steps > 5000) throw new Error('rodada sem fim');
    if (s.phase === 'trickEnd') { s = collect(s); continue; }
    const id = burroTurn(s).id;
    if (mustEat(s)) s = applyAction(s, id, { t: 'eat' }) as BurroState;
    else if (mustPass(s)) s = applyAction(s, id, { t: 'skip' }) as BurroState;
    else {
      const pick = chooseCard(s, id, seededRng(seed + steps));
      expect(pick).toBe(chooseCard(burroViewFor(s, id), id, seededRng(seed + steps)));
      s = playCard(s, id, pick);
    }
    const all = [...s.stock, ...s.tricks.flat().map((t) => t.card), ...s.trick.map((t) => t.card), ...s.players.flatMap((p) => p.hand)];
    if (s.phase !== 'roundEnd' && new Set(all.map((c) => c.id)).size !== 52 * decks) throw new Error('carta sumiu ou repetiu');
  }
  return s;
}

it('toda rodada termina, sem perder carta, com 2 a 4 pessoas e 1 a 4 baralhos', () => {
  for (const n of [2, 3, 4]) for (const decks of [1, 2, 3, 4]) for (let i = 0; i < 12; i++) expect(round(Array(n).fill(i % 2 ? 'casual' : 'craque'), decks, i * 77 + n).phase).toBe('roundEnd');
}, 60000);

it('nenhum lugar leva vantagem', () => {
  const lost = [0, 0, 0, 0];
  for (let i = 0; i < 2400; i++) {
    const r = round(['esperto', 'esperto', 'esperto', 'esperto'], 1, i * 13 + 5).result!;
    if (r.loserId) lost[Number(r.loserId[1])]++;
  }
  expect(Math.max(...lost) / Math.min(...lost)).toBeLessThan(1.35);
}, 60000);

it.each([['esperto', 'casual', 0.53], ['craque', 'casual', 0.55], ['craque', 'esperto', 0.5]] as const)('no Burro, %s se salva mais que %s', (a, b, min) => {
  let saved = 0;
  let decided = 0;
  for (let i = 0; i < 2500; i++) {
    const r = round([a, b], 1, i * 31 + 9).result!;
    if (!r.loserId) continue;
    decided++;
    if (r.loserId === 'p1') saved++;
  }
  expect(saved / decided, `${a} x ${b}`).toBeGreaterThan(min);
}, 60000);
