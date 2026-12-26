import { expect, it } from 'vitest';
import { createEscopa, playEscopa, settleEscopa } from '../src/engine/escopaEngine';
import { seededRng } from '../src/engine/rng';
import { acceptTruco, collectTruco, createTruco, playTruco, raiseTruco, type TrucoState } from '../src/engine/trucoEngine';
import { cuesFor } from '../src/store/cues';
import { cards, seats } from './helpers';

const truco = (...hands: string[]): TrucoState => {
  const s = createTruco(seats(hands.length), seededRng(1));
  return { ...s, turn: 0, starter: 0, players: s.players.map((p, i) => ({ ...p, hand: cards(hands[i]) })) };
};

it('Truco: carta comum, manilha, pedido e a vez de quem olha', () => {
  const s = truco('4C 5H 6S', '3D 2H KS');
  const [a, b] = s.players.map((p) => p.id);
  const common = playTruco(s, a, s.players[0].hand[1].id);
  expect(cuesFor(s, common, a)).toEqual(['carta']);
  expect(cuesFor(s, common, b)).toEqual(['carta', 'vez']);
  const zap = playTruco(s, a, s.players[0].hand[0].id);
  expect(cuesFor(s, zap, a)).toEqual(['manilha']);
  const asked = raiseTruco(zap, b);
  expect(cuesFor(zap, asked, a)).toEqual(['truco']);
  expect(cuesFor(asked, acceptTruco(asked, a), a)).toEqual(['carta']);
  const closed = playTruco(zap, b, s.players[1].hand[0].id);
  expect(cuesFor(closed, collectTruco(closed), a)).toEqual(['compra', 'vez']);
});

it('Escopa: limpar a mesa soa diferente de pegar', () => {
  const base = createEscopa(seats(2), { decks: 1, target: 15, pairs: false }, seededRng(1));
  const start = (table: string) => ({ ...base, turn: 0, table: cards(table), players: base.players.map((p, i) => ({ ...p, hand: cards(i ? '2C 3C' : '7D 4S') })) });
  const play = (table: string, take: string[]) => {
    const s = start(table);
    const me = s.players[0];
    const next = playEscopa(s, me.id, me.hand[0].id, s.table.filter((_, i) => take.includes(String(i))).map((c) => c.id));
    return { s, next, me };
  };
  const sweep = play('8S', ['0']);
  expect(cuesFor(sweep.s, sweep.next, null)).toEqual(['escopa']);
  const take = play('8S 2H', ['0']);
  expect(cuesFor(take.s, take.next, null)).toEqual(['carta']);
  const settled = settleEscopa(take.next);
  expect(cuesFor(take.next, settled, settled.players[1].id)).toEqual(['compra', 'vez']);
});

it('nada mudou ou a mesa acabou de abrir: silêncio', () => {
  const s = truco('4C 5H 6S', '3D 2H KS');
  expect(cuesFor(null, s, null)).toEqual([]);
  expect(cuesFor(s, s, null)).toEqual([]);
});
