import { describe, expect, it } from 'vitest';
import { chooseDraw, choosePlay, reactionDelay, wantsCut } from '../src/engine/ai';
import { createPife, cut, discard, draw, knock, pifeViewFor } from '../src/engine/pifeEngine';
import { seededRng } from '../src/engine/rng';
import type { SeatKind } from '../src/engine/types';
import { pifeRules, seats } from './helpers';

/** Vitórias de `a` em `n` partidas a dois; quem começa é sorteado. */
function duel(a: SeatKind, b: SeatKind, n: number, seed: number) {
  const rng = seededRng(seed);
  let won = 0;
  for (let g = 0; g < n; g++) {
    let s = createPife(seats(2).map((p, i) => ({ ...p, kind: i ? b : a })), pifeRules(), rng);
    while (s.phase !== 'roundEnd') {
      const cutter = s.phase === 'draw' ? s.players.find((p) => wantsCut(s, p.id, rng)) : undefined;
      if (cutter) { s = cut(s, cutter.id); continue; }
      const id = s.players[s.turn].id;
      if (s.phase === 'draw') s = draw(s, id, chooseDraw(s, id, rng), rng);
      else {
        const p = choosePlay(s, id, rng);
        s = p.type === 'knock' ? knock(s, id, p.discardId) : discard(s, id, p.cardId);
      }
    }
    if (s.result!.winnerId === 'p0') won++;
  }
  return won / n;
}

describe('níveis de dificuldade', () => {
  it.each([['esperto', 'casual', 0.65], ['craque', 'casual', 0.65], ['craque', 'esperto', 0.48]] as const)('%s ganha mais que %s', (a, b, min) => {
    const rate = duel(a, b, 150, 7);
    console.log(`${a} x ${b}: ${(rate * 100).toFixed(1)}%`);
    expect(rate).toBeGreaterThan(min);
  }, 60000);
  it('no Burro, quanto mais difícil, mais rápida a reação', () => {
    const mean = (k: SeatKind) => Array.from({ length: 400 }, () => reactionDelay(k, 'centro')).reduce((x, y) => x + y) / 400;
    expect(mean('craque')).toBeLessThan(mean('esperto'));
    expect(mean('esperto')).toBeLessThan(mean('casual'));
  });
  it('nenhum nível espia: a decisão é a mesma com as cartas alheias escondidas', () => {
    for (const kind of ['casual', 'esperto', 'craque'] as const) {
      for (let seed = 0; seed < 8; seed++) {
        const dealt = createPife(seats(3, kind), pifeRules({ wildMode: 'vira' }), seededRng(seed));
        const s = draw(dealt, dealt.players[dealt.turn].id, 'stock');
        const id = s.players[s.turn].id;
        expect(choosePlay(s, id, seededRng(1))).toEqual(choosePlay(pifeViewFor(s, id), id, seededRng(1)));
      }
    }
  });
});
