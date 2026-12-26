import { describe, expect, it } from 'vitest';
import { readMeld, solveFull, wildFromVira, autoGroup } from '../src/engine/melds';
import { card, cards, ctx } from './helpers';

const kind = (codes: string, c = ctx()) => readMeld(cards(codes), c)?.kind ?? null;

describe('trinca', () => {
  it('três naipes diferentes', () => expect(kind('7H 7S 7D')).toBe('trinca'));
  it('naipe repetido não vale na regra de naipes diferentes', () => {
    expect(kind('7H 7H2 7D')).toBeNull();
    expect(kind('7H 7H2 7H3')).toBeNull();
  });
  it('naipe repetido vale quando a casa libera', () => {
    const livre = ctx({ distinctSuits: false });
    expect(kind('7H 7H2 7D', livre)).toBe('trinca');
    expect(kind('7H 7H2 7H3', livre)).toBe('trinca');
  });
  it('quatro naipes valem; valores misturados não', () => {
    expect(kind('7H 7S 7D 7C')).toBe('trinca');
    expect(kind('7H 7S 8D')).toBeNull();
  });
});

describe('sequência', () => {
  it('mesmo naipe, em qualquer ordem', () => expect(kind('6H 4H 5H')).toBe('sequencia'));
  it('naipes misturados ou buraco não valem', () => {
    expect(kind('4H 5S 6H')).toBeNull();
    expect(kind('4H 5H 7H')).toBeNull();
    expect(kind('4H 5H 5H2')).toBeNull();
  });
  it('Ás por baixo sempre; por cima só com a regra', () => {
    expect(kind('AS 2S 3S')).toBe('sequencia');
    expect(kind('QS KS AS')).toBe('sequencia');
    expect(readMeld(cards('AS KS QS'), ctx())!.cards.map((c) => c.rank)).toEqual([12, 13, 1]);
    expect(kind('QS KS AS', ctx({ aceHigh: false }))).toBeNull();
    expect(kind('AS 2S 3S', ctx({ aceHigh: false }))).toBe('sequencia');
  });
  it('não dá a volta: K-A-2 nunca vale', () => {
    expect(kind('KS AS 2S')).toBeNull();
    expect(kind('QS KS AS 2S')).toBeNull();
  });
});

describe('curinga', () => {
  const jk = ctx({ wildMode: 'coringa' });
  it('coringa completa trinca, buraco e ponta', () => {
    expect(kind('7H 7S JK', jk)).toBe('trinca');
    expect(readMeld(cards('4H 6H JK'), jk)!.cards[1].suit).toBe('JOKER');
    expect(kind('QS KS JK', jk)).toBe('sequencia');
    expect(kind('QS KS JK', ctx({ wildMode: 'coringa', aceHigh: false }))).toBe('sequencia');
  });
  it('um curinga por jogo, e coringa não vale na mesa "sem"', () => {
    expect(kind('7H JK1 JK2', jk)).toBeNull();
    expect(kind('4H 7H JK', jk)).toBeNull();
    expect(kind('7H 7S JK')).toBeNull();
  });
  it('vira: o curinga é a carta seguinte do mesmo naipe', () => {
    expect(wildFromVira(card('KH'))).toEqual({ rank: 1, suit: 'H' });
    const vira = ctx({ wildMode: 'vira' }, wildFromVira(card('4D'))); // 5 de ouros
    expect(kind('9H 9S 5D', vira)).toBe('trinca');
    expect(kind('9H 9S 5C', vira)).toBeNull();
    expect(kind('4D2 5D 6D', vira)).toBe('sequencia'); // valendo por ela mesma
    expect(kind('5D 5D2 9H', vira)).toBeNull();
    expect(kind('5D 5D2 5S', vira)).toBe('trinca'); // uma natural, outra curinga
  });
});

describe('mão completa', () => {
  it('acha a divisão mesmo quando as cartas disputam jogos', () => {
    expect(solveFull(cards('5H 6H 7H 7S 7D 7C 8C 9C 10C'), ctx())).not.toBeNull();
    expect(solveFull(cards('4H 5H 6H 7H 8H 9H 10H JH QH'), ctx())).not.toBeNull();
    expect(solveFull(cards('5H 6H 7H 7S 7D 2C 8C 9C 10C'), ctx())).toBeNull();
  });
  it('auto-agrupar conserva as cartas e põe os jogos na frente', () => {
    const hand = cards('KD 5H 2C 7H 9S 6H 9D 9C 3S');
    const out = autoGroup(hand, ctx());
    expect(out.map((c) => c.id).sort()).toEqual(hand.map((c) => c.id).sort());
    expect(readMeld(out.slice(0, 3), ctx())).not.toBeNull();
    expect(readMeld(out.slice(3, 6), ctx())).not.toBeNull();
  });
});

describe('modo inteligente', () => {
  const near = (a: string, b: string, out: string[]) => Math.abs(out.indexOf(a) - out.indexOf(b)) === 1;
  it.each([true, false])('dois 7 e dois 8 saem 7 7 8 8, com o 7 e o 8 do meio no mesmo naipe (naipes diferentes: %s)', (distinctSuits) => {
    for (const hand of ['7D 7H 8D 8H', '8H 8D 7H 7D', '8D 7H 2C 8H KS 7D', '7D 7H 8D 8H 2S QC KC 4S JS']) {
      const out = autoGroup(cards(hand), ctx({ distinctSuits })).map((c) => c.id.slice(3)).join(' ');
      expect(out).toMatch(/H-7 D-7 D-8 H-8|D-7 H-7 H-8 D-8|H-8 D-8 D-7 H-7|D-8 H-8 H-7 D-7/);
    }
  });
  it('jogo pronto vem primeiro, e nenhuma carta some', () => {
    const hand = cards('8D 5C 7H 6C 2S 7C 8H QD 9S KD');
    const out = autoGroup(hand, ctx());
    expect(out.slice(0, 3).map((c) => c.id)).toEqual(['b1-C-5', 'b1-C-6', 'b1-C-7']);
    expect([...out].map((c) => c.id).sort()).toEqual(hand.map((c) => c.id).sort());
    const ids = out.map((c) => c.id.slice(3));
    expect(near('D-12', 'D-13', ids) && near('D-8', 'H-8', ids) && near('H-7', 'H-8', ids)).toBe(true);
  });
});
