import { matchOver, type GameState } from '../engine/actions';
import type { LobbySeat } from '../net/protocol';
import type { GameId } from './setup';

export interface MatchRecord {
  at: number;
  game: GameId;
  players: { name: string; bot: boolean }[];
  /** Pife e 21: quem venceu. Burro: quem perdeu. */
  decided: string;
}

export interface Standing {
  name: string;
  wins: number;
  losses: number;
}

const LIMIT = 500;

/** O Burro aponta quem perdeu, e não quem ganhou. */
export const namesLoser = (game: GameId) => game === 'mineiro';

export function matchRecord(s: GameState, lobby: LobbySeat[], at: number): MatchRecord {
  const id = matchOver(s);
  const away = (seat: string) => lobby.some((l) => l.id === seat && l.away);
  return {
    at,
    game: s.game,
    // Quem caiu da rede continua contando como pessoa: o bot só segurou o lugar.
    players: s.players.map((p) => ({ name: p.name, bot: p.kind !== 'human' && !away(p.id) })),
    decided: s.players.find((p) => p.id === id)!.name,
  };
}

export const addMatch = (list: MatchRecord[], m: MatchRecord) => [m, ...list].slice(0, LIMIT);

/** Classificação das pessoas (bots ficam de fora), num jogo ou em todos. No Burro, escapar conta como vitória. Vai de quem mais ganhou para quem mais perdeu. */
export function standings(list: MatchRecord[], game?: GameId): Standing[] {
  const by = new Map<string, Standing>();
  // Da mais nova para a mais velha: vale a grafia mais recente do nome.
  for (const m of list) {
    if (game && m.game !== game) continue;
    for (const p of m.players) {
      if (p.bot) continue;
      const row = by.get(p.name.toLowerCase()) ?? { name: p.name, wins: 0, losses: 0 };
      row[(p.name === m.decided) === !namesLoser(m.game) ? 'wins' : 'losses']++;
      by.set(p.name.toLowerCase(), row);
    }
  }
  return [...by.values()].sort((a, b) => b.wins - a.wins || a.losses - b.losses || a.name.localeCompare(b.name, 'pt-BR'));
}
