import { expect, it } from 'vitest';
import { choosePass } from '../src/engine/ai';
import { createBurro, quadraHolders, resolvePasses, selectPass } from '../src/engine/burroEngine';
import { createPife, currentPlayer, discard, draw, canTryCut, knock } from '../src/engine/pifeEngine';
import { seededRng } from '../src/engine/rng';
import { burroRules, pifeRules, seats } from './helpers';

it.each([[2, 'sorteio'], [2, 'estendido'], [3, 'sorteio'], [4, 'sorteio'], [4, 'estendido']] as const)('no Burro a %i (%s), nenhum lugar leva vantagem', (n, deckMode) => {
  const rng = seededRng(5);
  const alone = Array<number>(n).fill(0);
  for (let k = 0; k < 1500; k++) {
    let s = { ...createBurro(seats(n, 'esperto'), burroRules({ deckMode }), rng) };
    while (!quadraHolders(s).length) {
      for (const p of s.players) s = selectPass(s, p.id, choosePass(p.hand, p.kind, rng)) as typeof s;
      s = resolvePasses(s, rng) as typeof s;
    }
    const winners = quadraHolders(s);
    if (winners.length === 1) alone[s.players.indexOf(winners[0])]++;
  }
  expect(Math.max(...alone) / Math.min(...alone)).toBeLessThan(1.35);
}, 60000);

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
