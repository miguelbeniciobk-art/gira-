import { describe, expect, it } from 'vitest';
import { choosePlay, chooseDraw, wantsCut } from '../src/engine/ai';
import { applyAction } from '../src/engine/actions';
import {
  canTryCut, checkPifeSetup, createPife, cut, discard, draw, knock, nextPifeRound, pifeViewFor, reorderHand, reshuffleDiscard,
  type PifeRules, type PifeState,
} from '../src/engine/pifeEngine';
import { seededRng } from '../src/engine/rng';
import { cards, card, pifeRules, seats } from './helpers';

const WIN = '4H 5H 6H 9S 9D 9C JC QC KC';
const JUNK = '2H 4S 6D 8C 10H QS AD 3C 5S';

/** Mesa montada: p0 na vez, com as mãos dadas. */
function table(hands: string[], over: Partial<PifeState> = {}, rules: Partial<PifeRules> = {}): PifeState {
  const s = createPife(seats(hands.length), pifeRules(rules), seededRng(1));
  return {
    ...s, turn: 0, starter: 0,
    players: s.players.map((p, i) => ({ ...p, hand: cards(hands[i]) })),
    stock: cards('2S3 3S3 4S3 5S3'), discard: [], ...over,
  };
}
const allIds = (s: PifeState) =>
  [...s.players.flatMap((p) => p.hand), ...s.stock, ...s.discard, ...(s.vira ? [s.vira] : [])].map((c) => c.id).sort();

describe('distribuição', () => {
  it.each([[2, 1], [3, 1], [4, 1], [4, 4]])('%i jogadores com %i baralho(s)', (n, decks) => {
    const s = createPife(seats(n), pifeRules({ decks, wildMode: 'vira' }));
    expect(s.players.every((p) => p.hand.length === 9)).toBe(true);
    expect(s.stock).toHaveLength(52 * decks - 9 * n - 1);
    expect(new Set(allIds(s)).size).toBe(52 * decks);
  });
  it('avisa quando a mesa fica apertada e sugere o ajuste', () => {
    expect(checkPifeSetup(2, 1, 'sem').level).toBe('ok');
    const tight = checkPifeSetup(4, 1, 'sem');
    expect(tight).toMatchObject({ level: 'alerta', suggested: 2 });
    expect(checkPifeSetup(4, tight.suggested, 'sem').level).toBe('ok');
    expect(checkPifeSetup(6, 1, 'sem').level).toBe('erro');
  });
});

describe('compra e descarte', () => {
  it('segue a vez e a ordem compra → descarte', () => {
    let s = table([JUNK, WIN]);
    expect(() => draw(s, 'p1', 'stock')).toThrow(/vez de/);
    expect(() => discard(s, 'p0', cards(JUNK)[0].id)).toThrow(/Compre/);
    expect(() => draw(s, 'p0', 'discard')).toThrow(/vazio/);
    s = draw(s, 'p0', 'stock');
    expect(s.players[0].hand).toHaveLength(10);
    expect(() => draw(s, 'p0', 'stock')).toThrow(/descarte/);
    s = discard(s, 'p0', card('2H').id);
    expect(s).toMatchObject({ turn: 1, phase: 'draw', lastDiscarder: 'p0' });
  });
  it('não devolve a carta que acabou de pegar do lixo', () => {
    const s = draw(table([JUNK, WIN], { discard: cards('KH') }), 'p0', 'discard');
    expect(() => discard(s, 'p0', card('KH').id)).toThrow(/devolver/);
  });
  it('reembaralha o lixo mantendo a carta do topo', () => {
    const s = table([JUNK, WIN], { stock: [], discard: cards('2D3 3D3 4D3 KH3') });
    const mixed = reshuffleDiscard(s);
    expect(mixed.discard.map((c) => c.id)).toEqual([card('KH3').id]);
    expect(mixed.stock).toHaveLength(3);
    const after = draw(s, 'p0', 'stock');
    expect(after.discard.map((c) => c.id)).toEqual([card('KH3').id]);
    expect(after.stock).toHaveLength(2);
    expect(allIds(after)).toEqual(allIds(s));
  });
  it('sem monte e sem lixo a rodada morre, sem punir ninguém', () => {
    const s = draw(table([JUNK, WIN], { stock: [], discard: cards('KH') }, { mode: 'vidas' }), 'p0', 'stock');
    expect(s.result).toMatchObject({ kind: 'morta', winnerId: null });
    expect(s.players.map((p) => p.score)).toEqual([3, 3]);
  });
});

describe('batida', () => {
  it('nove encaixadas e uma no lixo', () => {
    const s = knock(draw(table([WIN, JUNK]), 'p0', 'stock'), 'p0', card('5S3').id);
    expect(s.result).toMatchObject({ kind: 'batida', winnerId: 'p0' });
    expect(s.result!.melds).toHaveLength(3);
    expect(s.matchWinner).toBe('p0');
  });
  it('dez encaixadas, sem descartar', () => {
    const s = knock(draw(table([WIN, JUNK], { stock: cards('3H') }), 'p0', 'stock'), 'p0', null);
    expect(s.result?.winnerId).toBe('p0');
  });
  it('não bate fora da vez nem antes de comprar', () => {
    expect(() => knock(table([WIN, JUNK]), 'p0', null)).toThrow(/Compre/);
    expect(() => knock(draw(table([WIN, WIN]), 'p0', 'stock'), 'p1', null)).toThrow(/vez de/);
  });
});

describe('falsa batida', () => {
  it('perde o jogo e a mesa continua', () => {
    const before = table([JUNK, JUNK, WIN], {}, { mode: 'vidas' });
    const s = knock(draw(before, 'p0', 'stock'), 'p0', card('2H').id);
    expect(s.phase).toBe('draw');
    expect(s.turn).toBe(1);
    expect(s.players[0]).toMatchObject({ out: true, eliminated: true, score: 0, hand: [] });
    expect(s.falseKnock).toMatchObject({ playerId: 'p0' });
    expect(s.falseKnock!.hand).toHaveLength(10);
    expect(allIds(s)).toEqual(allIds(before)); // nenhuma carta some
  });
  it('bater escolhendo a carta errada para descartar também é falsa', () => {
    const s = knock(draw(table([WIN, JUNK, JUNK]), 'p0', 'stock'), 'p0', card('4H').id);
    expect(s.players[0].out).toBe(true);
    expect(s.matchWinner).toBeNull();
  });
  it.each(['vidas', 'pontos'] as const)('em %s, fica fora das próximas rodadas e só volta na partida seguinte', (mode) => {
    let s = knock(draw(table([JUNK, WIN, JUNK], {}, { mode, target: 2 }), 'p0', 'stock'), 'p0', null);
    s = draw(s, 'p1', 'stock');
    s = knock(s, 'p1', s.drawn!.cardId);
    expect(s.matchWinner).toBeNull();
    s = nextPifeRound(s);
    expect(s.players.map((p) => p.hand.length)).toEqual([0, 9, 9]);
    // Mais uma falsa: sobra um só, e a partida acaba.
    const id = s.players[s.turn].id;
    s = { ...s, players: s.players.map((p) => (p.id === id ? { ...p, hand: cards(JUNK) } : p)), stock: cards('2S3 3S3') };
    s = knock(draw(s, id, 'stock'), id, null);
    expect(s.result?.kind).toBe('sobrou');
    expect(s.matchWinner).toBe(s.players.find((p) => !p.eliminated)!.id);
    expect(nextPifeRound(s).players.every((p) => p.hand.length === 9 && !p.out)).toBe(true);
  });
  it('sem lixo, a mão vai para o fundo do monte', () => {
    const s = knock(draw(table([JUNK, JUNK, JUNK]), 'p0', 'stock'), 'p0', null);
    expect(s.discard).toEqual([]);
    expect(s.stock).toHaveLength(13);
  });
  it('carta velha que volta ao topo não serve para cortar', () => {
    const s = table([JUNK, JUNK, JUNK, JUNK], { discard: cards('KH KD'), lastDiscarder: 'p3' });
    const after = knock(draw(s, 'p0', 'discard'), 'p0', null);
    expect(after.players.some((p) => canTryCut(after, p.id))).toBe(false);
  });
  it('se sobra um só, ele leva', () => {
    const s = knock(draw(table([JUNK, JUNK]), 'p0', 'stock'), 'p0', null);
    expect(s.result).toMatchObject({ kind: 'sobrou', winnerId: 'p1' });
  });
});

describe('cortar no descarte', () => {
  const HALF = '4H 5H 6H 9S 9D 9C JC QC 2D';
  const ready = (rules = {}) => table([JUNK, JUNK, HALF], { turn: 1, lastDiscarder: 'p0', discard: cards('KC') }, rules);
  it('fora da vez, fecha e leva', () => {
    const s = cut(ready(), 'p2');
    expect(s.result).toMatchObject({ kind: 'corte', winnerId: 'p2' });
    expect(s.discard.map((c) => c.id)).toEqual([card('2D').id]);
  });
  it('corte furado é falsa batida, e a vez não muda', () => {
    const before = table([JUNK, JUNK, JUNK, HALF], { turn: 1, lastDiscarder: 'p0', discard: cards('KD') });
    const s = cut(before, 'p2');
    expect(s.players[2].out).toBe(true);
    expect(s.turn).toBe(1);
    expect(s.discard[s.discard.length - 1].id).toBe(card('KD').id);
    expect(allIds(s)).toEqual(allIds(before));
  });
  it('quem descartou, quem está na vez e mesa sem a regra não cortam', () => {
    expect(() => cut(ready(), 'p0')).toThrow();
    expect(() => cut(ready(), 'p1')).toThrow();
    expect(() => cut(ready({ cutOnDiscard: false }), 'p2')).toThrow(/não vale cortar/);
  });
});

describe('partida', () => {
  it('vidas: perdedores pagam e o último de pé vence', () => {
    let s = table([WIN, JUNK, JUNK], {}, { mode: 'vidas', target: 1 });
    s = knock(draw(s, 'p0', 'stock'), 'p0', card('5S3').id);
    expect(s.players.map((p) => p.score)).toEqual([1, 0, 0]);
    expect(s.matchWinner).toBe('p0');
    const again = nextPifeRound(s);
    expect(again).toMatchObject({ round: 1, matchWinner: null });
    expect(again.players.every((p) => p.score === 1 && !p.out)).toBe(true);
  });
  it('eliminado não recebe cartas na rodada seguinte', () => {
    let s = table([WIN, JUNK, JUNK], {}, { mode: 'vidas', target: 2 });
    s = { ...s, players: s.players.map((p, i) => (i === 1 ? { ...p, score: 1 } : p)) };
    s = nextPifeRound(knock(draw(s, 'p0', 'stock'), 'p0', card('5S3').id));
    expect(s.players.map((p) => p.hand.length)).toEqual([9, 0, 9]);
    expect(s.turn).toBe(2);
  });
  it('pontos: só acaba ao chegar na meta', () => {
    let s = table([WIN, JUNK], {}, { mode: 'pontos', target: 2 });
    s = knock(draw(s, 'p0', 'stock'), 'p0', card('5S3').id);
    expect(s.matchWinner).toBeNull();
    expect(nextPifeRound(s).players[0].score).toBe(1);
  });
});

describe('bots', () => {
  const play = (seed: number, n: number, rules: PifeRules) => {
    const rng = seededRng(seed);
    let s = createPife(seats(n, 'esperto').map((p, i) => ({ ...p, kind: i % 2 ? 'casual' : 'esperto' })), rules, rng);
    const total = allIds(s).length;
    let moves = 0;
    while (!s.matchWinner && moves++ < 20000) {
      if (s.phase === 'roundEnd') { s = nextPifeRound(s, rng); continue; }
      const cutter = s.phase === 'draw' ? s.players.find((p) => wantsCut(s, p.id, rng)) : undefined;
      if (cutter) { s = cut(s, cutter.id); continue; }
      const id = s.players[s.turn].id;
      if (s.phase === 'draw') s = draw(s, id, chooseDraw(s, id, rng), rng);
      else {
        const p = choosePlay(s, id, rng);
        s = p.type === 'knock' ? knock(s, id, p.discardId) : discard(s, id, p.cardId);
      }
      expect(new Set(allIds(s)).size).toBe(total);
      expect(s.falseKnock).toBeNull(); // bot nunca bate em falso
    }
    return { s, moves };
  };
  it.each([
    [2, { decks: 1 }], [4, { decks: 1 }], [4, { decks: 2, wildMode: 'vira' }],
    [3, { decks: 3, wildMode: 'coringa', mode: 'vidas' }], [4, { decks: 4, distinctSuits: false, mode: 'pontos' }],
  ] as [number, Partial<PifeRules>][])('%i bots terminam a partida %o', (n, r) => {
    for (let seed = 1; seed <= 4; seed++) expect(play(seed, n, pifeRules(r)).s.matchWinner).not.toBeNull();
  }, 60000);
});

it('arrumar a mão recusa cartas trocadas', () => {
  const s = table([JUNK, WIN]);
  const ids = s.players[0].hand.map((c) => c.id);
  expect(reorderHand(s, 'p0', [...ids].reverse()).players[0].hand[0].id).toBe(ids[8]);
  expect(reorderHand(s, 'p0', ids.map(() => ids[0]))).toBe(s);
  expect(applyAction(s, 'p0', { t: 'order', ids: ['x'] })).toBe(s);
});

it('a visão esconde mão alheia, monte e carta comprada', () => {
  const s = draw(table([JUNK, WIN]), 'p0', 'stock');
  const seen = JSON.stringify(pifeViewFor(s, 'p1'));
  for (const c of [...s.players[0].hand, ...s.stock]) expect(seen).not.toContain(`"${c.id}"`);
  for (const c of s.players[1].hand) expect(seen).toContain(`"${c.id}"`);
});
