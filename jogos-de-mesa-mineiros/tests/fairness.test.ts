import { expect, it } from 'vitest';
import { createPife, currentPlayer, discard, draw, canTryCut, knock } from '../src/engine/pifeEngine';
import { seededRng } from '../src/engine/rng';
import { pifeRules, seats } from './helpers';

it('quem comprou do monte e bateu em falso não reabre o corte da carta anterior', () => {
  let s = createPife(seats(3), pifeRules(), seededRng(3));
  const first = currentPlayer(s);
  s = draw(s, first.id, 'stock');
  s = discard(s, first.id, s.players.find((p) => p.id === first.id)!.hand[0].id);
  const second = currentPlayer(s);
  s = draw(s, second.id, 'stock');
  s = knock(s, second.id, s.players.find((p) => p.id === second.id)!.hand[0].id);
  expect(s.falseKnock?.playerId).toBe(second.id);
  expect(s.players.some((p) => canTryCut(s, p.id))).toBe(false);
});
