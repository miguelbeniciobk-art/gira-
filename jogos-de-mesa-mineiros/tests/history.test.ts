import { expect, it } from 'vitest';
import { applyAction } from '../src/engine/actions';
import { autoWin, createPife, draw } from '../src/engine/pifeEngine';
import { addMatch, standings, type MatchRecord } from '../src/store/history';
import { cards, pifeRules, seats } from './helpers';

const m = (game: 'pife' | 'burro', decided: string, ...names: string[]): MatchRecord => ({
  at: 0, game, decided, players: names.map((n) => ({ name: n, bot: n.startsWith('Bot') })),
});

it('classificação conta vitórias e derrotas por pessoa e ignora bots', () => {
  const list = [
    m('pife', 'Corel', 'Corel', 'Paulinho', 'Ana Paula'),
    m('pife', 'Bot 1', 'Corel', 'Paulinho', 'Bot 1'),
    m('burro', 'Paulinho', 'Corel', 'Paulinho', 'Ana Paula'),
  ];
  expect(standings(list)).toEqual([
    { name: 'Corel', pifeWins: 1, pifeLosses: 1, burroSafe: 1, burroLosses: 0 },
    { name: 'Ana Paula', pifeWins: 0, pifeLosses: 1, burroSafe: 1, burroLosses: 0 },
    { name: 'Paulinho', pifeWins: 0, pifeLosses: 2, burroSafe: 0, burroLosses: 1 },
  ]);
  expect(addMatch(list, m('burro', 'Corel', 'Corel', 'Paulinho'))[0].decided).toBe('Corel');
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
