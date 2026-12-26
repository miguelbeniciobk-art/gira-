import { expect, it } from 'vitest';
import { applyAction } from '../src/engine/actions';
import { autoWin, createPife, draw } from '../src/engine/pifeEngine';
import { addMatch, standings, type MatchRecord } from '../src/store/history';
import { buildSeats, DEFAULT_SETUP, randomTrucoSeats, seatFirst, uniqueName } from '../src/store/setup';
import { cards, pifeRules, seats } from './helpers';

const m = (game: 'pife' | 'mineiro', decided: string, ...names: string[]): MatchRecord => ({
  at: 0, game, decided, players: names.map((n) => ({ name: n, bot: n.startsWith('Bot') })),
});

it('classificação conta vitórias e derrotas por pessoa e ignora bots', () => {
  const list = [
    m('pife', 'Corel', 'Corel', 'Paulinho', 'Ana Paula'),
    m('pife', 'Bot 1', 'Corel', 'Paulinho', 'Bot 1'),
    m('mineiro', 'Paulinho', 'Corel', 'Paulinho', 'Ana Paula'),
  ];
  expect(standings(list)).toEqual([
    { name: 'Corel', wins: 2, losses: 1 },
    { name: 'Ana Paula', wins: 1, losses: 1 },
    { name: 'Paulinho', wins: 0, losses: 3 },
  ]);
  expect(standings(list, 'pife')[0]).toEqual({ name: 'Corel', wins: 1, losses: 1 });
  expect(standings(list, 'mineiro').at(-1)).toEqual({ name: 'Paulinho', wins: 0, losses: 1 });
  expect(addMatch(list, m('mineiro', 'Corel', 'Corel', 'Paulinho'))[0].decided).toBe('Corel');
});

const table = (autoKnock: boolean, hand: string) => {
  const s = createPife(seats(2), pifeRules({ autoKnock }));
  const set = { ...s, turn: 0, stock: cards('5S3'), players: s.players.map((p, i) => ({ ...p, hand: cards(i ? '2H 4S 6D 8C 10H QS AD 3C 5S' : hand) })) };
  return draw(set, 'p0', 'stock');
};
it('vitória automática: reconhece a mão fechada e não deixa jogar a vitória fora', () => {
  const s = table(true, '4H 5H 6H 9S 9D 9C JC QC KC');
  expect(autoWin(s, 'p0')).toMatchObject({ discardId: 'b3-S-5' });
  expect(autoWin(s, 'p1')).toBeNull();
  expect(applyAction(s, 'p0', { t: 'discard', cardId: 'b1-H-4' })).toMatchObject({ phase: 'roundEnd', matchWinner: 'p0' });
});
it('sem mão fechada, ou com a regra desligada, nada acontece sozinho', () => {
  expect(autoWin(table(true, '4H 5H 6H 9S 9D 9C JC QC 2D'), 'p0')).toBeNull();
  expect(autoWin(table(false, '4H 5H 6H 9S 9D 9C JC QC KC'), 'p0')).toBeNull();
});

it('a mesma pessoa não vira duas: caixa do nome e troca de jogador', () => {
  expect(standings([m('pife', 'Paulinho', 'Corel', 'Paulinho'), m('pife', 'paulinho', 'Corel', 'paulinho')]).map((r) => [r.name, r.wins])).toEqual([['Paulinho', 2], ['Corel', 0]]);
  expect(seatFirst(['Corel', 'paulinho', 'Ana Paula'], 'Paulinho')).toEqual(['Paulinho', 'Corel', 'Ana Paula']);
  expect(uniqueName('paulinho', new Set(['Paulinho']))).toBe('paulinho 2');
});

it('bot nunca usa o nome de um amigo', () => {
  const names = seatFirst(['Corel', 'Paulinho', 'Ana Paula', 'Bento'], 'Paulinho');
  expect(buildSeats({ ...DEFAULT_SETUP, mode: 'bots', players: 4, names }).map((s) => s.name)).toEqual(['Paulinho', 'Tião', 'Dona Zefa', 'Juninho']);
});

it('vitória em dupla conta para os dois', () => {
  const duo: MatchRecord = { ...m('pife', 'Corel e Ana Paula', 'Corel', 'Paulinho', 'Ana Paula', 'Bot 1'), game: 'truco', winners: ['Corel', 'Ana Paula'] };
  expect(standings([duo], 'truco').map((r) => [r.name, r.wins, r.losses])).toEqual([['Ana Paula', 1, 0], ['Corel', 1, 0], ['Paulinho', 0, 1]]);
});

it('mesa aleatória do Truco: 2 ou 4, sempre com a pessoa, e as duplas mudam', () => {
  const four = buildSeats({ ...DEFAULT_SETUP, players: 4 });
  const sizes = new Set<number>();
  const partners = new Set<string>();
  for (let i = 0; i < 80; i++) {
    const t = randomTrucoSeats(four, 'bots');
    sizes.add(t.length);
    expect(t.filter((p) => p.kind === 'human').map((p) => p.id)).toEqual(['p0']);
    if (t.length === 4) partners.add(t[(t.findIndex((p) => p.id === 'p0') + 2) % 4].id);
  }
  expect([...sizes].sort()).toEqual([2, 4]);
  expect(partners.size).toBe(3);
  expect(randomTrucoSeats(four, 'wifi')).toHaveLength(4);
});
