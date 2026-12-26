import { describe, expect, it } from 'vitest';
import { wantsHit } from '../src/engine/ai';
import { applyAction, viewFor } from '../src/engine/actions';
import { seededRng } from '../src/engine/rng';
import type { SeatKind } from '../src/engine/types';
import { closeNatural, createVinte, handTotal, hit, naturals, nextVinteRound, stand, vinteTurn, vinteViewFor, type VinteState } from '../src/engine/vinteEngine';
import { cards, seats } from './helpers';

const table = (hands: string[], stock = '2C 3C 4C', target = 1): VinteState => {
  const s = createVinte(seats(hands.length), { decks: 1, target }, seededRng(1));
  return { ...s, turn: 0, starter: 0, stock: cards(stock), players: s.players.map((p, i) => ({ ...p, hand: cards(hands[i]) })) };
};

describe('soma', () => {
  it.each([['A K', 21], ['A A', 12], ['A 9 A', 21], ['A 5 10', 16], ['J Q K', 30], ['A A A 8', 21], ['7 7 7', 21]])('%s = %i', (ranks, total) => {
    expect(handTotal(cards(ranks.split(' ').map((r, i) => r + 'SHDC'[i]).join(' '))).total).toBe(total);
  });
});

describe('rodada', () => {
  it('ganha quem chega mais perto', () => {
    const s = stand(stand(table(['10S 9S', '10H 8H']), 'p0'), 'p1');
    expect(s).toMatchObject({ phase: 'roundEnd', result: { winnerId: 'p0', kind: 'pontos' }, matchWinner: 'p0' });
  });
  it('estourou perde; se só sobra um, ele ganha sem jogar', () => {
    let s = table(['10S 9S', '10H 8H'], '2C 5D');
    s = hit(s, 'p0');
    expect(() => hit(s, 'p0')).toThrow();
    s = stand(s, 'p0');
    expect(s).toMatchObject({ phase: 'roundEnd', result: { winnerId: 'p1', kind: 'sobrou' } });
    expect(s.players[0].status).toBe('estourou');
  });
  it('empate não marca para ninguém', () => {
    const s = stand(stand(table(['10S 9S', '10H 9H']), 'p0'), 'p1');
    expect(s).toMatchObject({ result: { winnerId: null }, matchWinner: null });
    expect(s.players.every((p) => p.score === 0)).toBe(true);
  });
  it('21 de mão encerra na hora, mesmo com outra jogada a caminho', () => {
    const s = table(['10S 9S', 'AH KH']);
    expect(naturals(s).map((p) => p.id)).toEqual(['p1']);
    expect(closeNatural(s)).toMatchObject({ result: { winnerId: 'p1', kind: 'natural' } });
    expect(applyAction(s, 'p0', { t: 'hit' })).toMatchObject({ phase: 'roundEnd', result: { winnerId: 'p1' } });
  });
  it('fora da vez não joga', () => expect(() => hit(table(['10S 9S', '10H 8H']), 'p1')).toThrow());
  it('a partida vai até a meta, a largada roda e a revanche zera', () => {
    let s = table(['10S 9S', '10H 8H'], '2C', 2);
    s = stand(stand(s, 'p0'), 'p1');
    expect(s).toMatchObject({ matchWinner: null });
    s = nextVinteRound(s, seededRng(2));
    expect(s).toMatchObject({ round: 2, starter: 1, turn: 1 });
    expect(s.players[0].score).toBe(1);
    const again = nextVinteRound({ ...s, phase: 'roundEnd', matchWinner: 'p0' }, seededRng(3));
    expect(again).toMatchObject({ round: 1 });
    expect(again.players.every((p) => p.score === 0 && p.hand.length === 2)).toBe(true);
  });
  it('a visão esconde a mão alheia e o monte, mas mostra quem estourou', () => {
    const s = table(['10S 9S', '10H 8H']);
    const seen = JSON.stringify(viewFor(s, 'p1'));
    for (const c of [...s.players[0].hand, ...s.stock]) expect(seen).not.toContain(`"${c.id}"`);
    const burst: VinteState = { ...s, players: s.players.map((p, i) => (i ? p : { ...p, status: 'estourou' })) };
    expect(vinteViewFor(burst, 'p1').players[0].hand).toEqual(s.players[0].hand);
  });
});

function duel(a: SeatKind, b: SeatKind, n: number) {
  const rng = seededRng(11);
  let won = 0;
  let decided = 0;
  let s = createVinte(seats(2).map((p, i) => ({ ...p, kind: i ? b : a })), { decks: 1, target: 1e9 }, rng);
  for (let g = 0; g < n; g++) {
    while (s.phase === 'turn') {
      if (naturals(s).length) { s = closeNatural(s); break; }
      const p = vinteTurn(s);
      const more = wantsHit(s, p.id, seededRng(g * 31 + p.hand.length));
      expect(more).toBe(wantsHit(vinteViewFor(s, p.id), p.id, seededRng(g * 31 + p.hand.length)));
      s = more ? hit(s, p.id) : stand(s, p.id);
    }
    if (s.result!.winnerId) decided++;
    if (s.result!.winnerId === 'p0') won++;
    s = nextVinteRound(s, rng);
  }
  return won / decided;
}
it.each([['esperto', 'casual', 0.52], ['craque', 'casual', 0.53], ['craque', 'esperto', 0.49]] as const)('no 21, %s ganha mais que %s', (a, b, min) => {
  const rate = duel(a, b, 3000);
  console.log(`21: ${a} x ${b}: ${(rate * 100).toFixed(1)}%`);
  expect(rate).toBeGreaterThan(min);
}, 60000);
