import { describe, expect, it } from 'vitest';
import { choosePass } from '../src/engine/ai';
import {
  allSelected, buildBurroDeck, burroViewFor, closeReaction, createBurro, hasQuadra, lastToReact, nextBurroRound, planBurro,
  quadraHolders, react, resolvePasses, selectPass, signal, type BurroRules, type BurroState,
} from '../src/engine/burroEngine';
import { seededRng } from '../src/engine/rng';
import type { Seat } from '../src/engine/types';
import { burroRules, cards, seats } from './helpers';

const Q = 'AS AH AC AD';
const MIX = ['KS KH QS QH', 'KC KD JS JH', 'QC QD JC JD'];
function table(kinds: Seat['kind'][], rules: Partial<BurroRules> = {}): BurroState {
  const list = seats(kinds.length).map((s, i) => ({ ...s, kind: kinds[i] }));
  const s = createBurro(list, burroRules(rules), seededRng(3));
  return { ...s, stock: [], players: s.players.map((p, i) => ({ ...p, hand: cards(i ? MIX[i - 1] : Q) })) };
}
const H4: Seat['kind'][] = ['human', 'human', 'human', 'human'];

describe('dimensionamento das quadras', () => {
  it.each([3, 4])('%i jogadores: N valores × 4 cartas', (n) => {
    const plan = planBurro(n, burroRules());
    expect(plan).toMatchObject({ ok: true, dealt: n * 4, total: n * 4, rotating: 0 });
    const s = createBurro(seats(n), burroRules());
    expect(s.players.every((p) => p.hand.length === 4 && !hasQuadra(p.hand))).toBe(true);
    for (const r of s.ranks) expect(s.players.flatMap((p) => p.hand).filter((c) => c.rank === r)).toHaveLength(4);
  });
  it.each([[2, false], [3, true], [4, true]])('%i jogadores, calmo=%s: um valor a mais gira no monte', (n, calm) => {
    expect(planBurro(n, burroRules({ calm }))).toMatchObject({ dealt: n * 4, total: n * 4 + 4, rotating: 4, ranksNeeded: n + 1 });
    expect(createBurro(seats(n), burroRules({ calm })).stock).toHaveLength(4);
  });
  it('automático usa A, K, Q, J', () => expect(createBurro(seats(4), burroRules()).ranks).toEqual([1, 13, 12, 11]));
  it('vários baralhos: quadra com quatro naipes, e o verso não entrega o valor', () => {
    const decksOfAce = new Set<string>();
    for (let i = 0; i < 60; i++) {
      const deck = buildBurroDeck([1, 13, 12, 11], 4, false);
      expect(new Set(deck.map((c) => `${c.rank}${c.suit}`)).size).toBe(16);
      decksOfAce.add(deck.filter((c) => c.rank === 1).map((c) => c.deck).join());
    }
    expect(decksOfAce.size).toBeGreaterThan(30);
  });
  it.each([1, 4])('estendido com %i baralho(s) deixa o resto girando', (decks) => {
    const plan = planBurro(4, burroRules({ decks, deckMode: 'estendido' }));
    expect(plan).toMatchObject({ dealt: 16, total: 24 * decks, rotating: 24 * decks - 16 });
    expect(createBurro(seats(4), burroRules({ decks, deckMode: 'estendido' })).stock).toHaveLength(plan.rotating);
  });
  it('escolha manual exige um valor por jogador', () => {
    expect(planBurro(4, burroRules({ deckMode: 'escolha', ranks: [1, 13, 13] })).ok).toBe(false);
    expect(() => createBurro(seats(4), burroRules({ deckMode: 'escolha', ranks: [1] }))).toThrow(/Escolha/);
  });
});

describe('passagem simultânea', () => {
  it('cada carta vai para o vizinho da esquerda', () => {
    let s = table(H4);
    expect(() => resolvePasses(s)).toThrow(/Ainda falta/);
    const sent = s.players.map((p) => p.hand[0].id);
    s.players.forEach((p, i) => (s = selectPass(s, p.id, sent[i])));
    expect(allSelected(s)).toBe(true);
    s = resolvePasses(s);
    s.players.forEach((p, i) => expect(p.hand.map((c) => c.id)).toContain(sent[(i + 3) % 4]));
    expect(s.selections).toEqual({});
  });
  it('no estendido a carta do último entra no fim da fila', () => {
    let s = createBurro(seats(3), burroRules({ deckMode: 'estendido' }));
    const front = s.stock[0].id;
    const last = s.players[2].hand[0].id;
    s.players.forEach((p) => (s = selectPass(s, p.id, p.hand[0].id)));
    s = resolvePasses(s, () => 0);
    expect(s.players[0].hand[0].id).toBe(front);
    expect(s.stock[s.stock.length - 1].id).toBe(last);
  });
  it('não passa carta que não tem', () => expect(() => selectPass(table(H4), 'p0', 'x')).toThrow());
});

describe('sinal e reação', () => {
  it('último a reagir leva a letra', () => {
    let s = signal(table(H4), 'p0');
    s = react(react(react(s, 'p2', 900), 'p1', 400), 'p3', 650);
    s = closeReaction(s);
    expect(s.result).toMatchObject({ loserId: 'p2', tieBreak: null });
    expect(s.players.map((p) => p.letters)).toEqual([0, 0, 1, 0]);
    expect(s.result!.order.map((o) => o.playerId)).toEqual(['p0', 'p1', 'p3', 'p2']);
  });
  it('sinal sem quadra custa uma letra', () => {
    expect(signal(table(H4), 'p1').result).toMatchObject({ reason: 'sinal-falso', loserId: 'p1' });
  });
  it('só a primeira reação conta', () => {
    const s = react(signal(table(H4), 'p0'), 'p1', 500);
    expect(react(s, 'p1', 10).reactions.p1).toBe(500);
  });
  it('não reagir ou queimar a largada perde de qualquer tempo', () => {
    let s = react(react(signal(table(H4), 'p0'), 'p1', 2900), 'p3', 2950);
    expect(lastToReact(s).loserId).toBe('p2');
    s = react(s, 'p2', -20);
    expect(lastToReact(s).loserId).toBe('p2');
    s = react(react(react(signal(table(H4), 'p0'), 'p1', 3500), 'p2', 500), 'p3', 600);
    expect(lastToReact(s).loserId).toBe('p1'); // estourou o tempo
  });
});

it('quem queima a largada perde de quem só não reagiu', () => {
  for (const id of ['p1', 'p2', 'p3']) expect(lastToReact(react(signal(table(H4), 'p0'), id, -50))).toEqual({ loserId: id, tieBreak: null });
});

describe('desempate de reação', () => {
  it('dentro da tolerância, perde quem está mais longe do sinal', () => {
    const s = react(react(react(signal(table(H4), 'p0'), 'p1', 700), 'p2', 660), 'p3', 300);
    expect(lastToReact(s)).toEqual({ loserId: 'p2', tieBreak: 'assento' });
  });
  it('fora da tolerância vale o cronômetro', () => {
    const s = react(react(react(signal(table(H4), 'p0'), 'p1', 700), 'p2', 600), 'p3', 300);
    expect(lastToReact(s)).toEqual({ loserId: 'p1', tieBreak: null });
  });
  it('empate entre pessoa e bot favorece a pessoa', () => {
    const s = react(react(react(signal(table(['human', 'casual', 'human', 'casual']), 'p0'), 'p1', 640), 'p2', 700), 'p3', 300);
    expect(lastToReact(s)).toEqual({ loserId: 'p1', tieBreak: 'tolerancia' });
  });
  it('dois sem reagir: decide o assento', () => {
    expect(lastToReact(react(signal(table(H4), 'p0'), 'p1', 500))).toEqual({ loserId: 'p3', tieBreak: 'assento' });
  });
});

describe('modo calmo', () => {
  const roda = (hands: string[], sent: string[]) => {
    let s = table(H4, { calm: true });
    s = { ...s, players: s.players.map((p, i) => ({ ...p, hand: cards(hands[i]) })) };
    sent.forEach((c, i) => (s = selectPass(s, `p${i}`, cards(c)[0].id)));
    return resolvePasses(s);
  };
  it.each([2, 3, 4])('com %i jogadores a partida sempre acaba', (n) => {
    const rng = seededRng(n);
    let s = createBurro(seats(n, 'esperto'), burroRules({ calm: true }), rng);
    let rounds = 0;
    let empty = 0;
    while (!s.matchLoser && rounds < 300) {
      if (s.phase === 'roundEnd') { rounds++; if (!s.result!.loserId) empty++; s = nextBurroRound(s, rng); continue; }
      for (const p of s.players) s = selectPass(s, p.id, choosePass(p.hand, p.kind, rng));
      s = resolvePasses(s);
    }
    expect(s.matchLoser).not.toBeNull();
    expect(empty).toBeLessThanOrEqual(rounds / 3);
  });
  it('a quadra encerra sozinha e perde quem estava mais longe dela', () => {
    // p1 termina com um par; p2 e p3, com três iguais.
    const s = roda(['AS AH AC KS', 'QS QH JS KH', 'QC KC KD QD', 'JH JC JD AD'], ['KS', 'KH', 'QC', 'AD']);
    expect(s.result).toMatchObject({ reason: 'calmo', quadraIds: ['p0'], loserId: 'p1', tieBreak: null });
  });
  it('empate nas cartas: decide o assento; quem fez quadra junto está salvo', () => {
    // p0 e p3 fecham juntos; p1 e p2 ficam com três iguais.
    const s = roda(['AS AH AC KS', 'QS QH QC KH', 'JS KC KD QD', 'JH JC JD AD'], ['KS', 'KH', 'JS', 'AD']);
    expect(s.result).toMatchObject({ quadraIds: ['p0', 'p3'], loserId: 'p2', tieBreak: 'assento' });
  });
  it('não tem sinal', () => expect(() => signal(table(H4, { calm: true }), 'p0')).toThrow(/calmo/));
});

it('completa a palavra e a revanche zera', () => {
  let s = table(H4, { word: 'BURRO' });
  s = { ...s, players: s.players.map((p, i) => ({ ...p, letters: i === 1 ? 4 : 0 })) };
  s = signal(s, 'p1');
  expect(s.matchLoser).toBe('p1');
  expect(nextBurroRound(s).players.every((p) => p.letters === 0)).toBe(true);
});

it('a visão não entrega mão nem escolha alheia', () => {
  const s = selectPass(table(H4), 'p1', 'b1-S-13');
  const seen = JSON.stringify(burroViewFor(s, 'p0'));
  for (const c of s.players[1].hand) expect(seen).not.toContain(`"${c.id}"`);
});

it.each([2, 3, 4])('%i bots sempre chegam à quadra', (n) => {
  for (const deckMode of ['auto', 'estendido'] as const) {
    let longest = 0;
    for (let seed = 1; seed <= 150; seed++) {
      const rng = seededRng(seed);
      let s = createBurro(seats(n).map((p, i) => ({ ...p, kind: i % 2 ? 'casual' : 'esperto' })), burroRules({ deckMode }), rng);
      while (!quadraHolders(s).length) {
        for (const p of s.players) s = selectPass(s, p.id, choosePass(p.hand, p.kind, rng));
        s = resolvePasses(s, rng);
        if (s.passes > 500) throw new Error('travou');
      }
      longest = Math.max(longest, s.passes);
    }
    expect(longest).toBeLessThan(200);
  }
});
