import type { GameState } from '../engine/actions';
import type { LobbySeat } from '../net/protocol';
import type { GameId } from './setup';

export interface MatchRecord {
  at: number;
  game: GameId;
  players: { name: string; bot: boolean }[];
  /** Pife: quem venceu. Burro: quem completou a palavra. */
  decided: string;
}

export interface Standing {
  name: string;
  pifeWins: number;
  pifeLosses: number;
  burroSafe: number;
  burroLosses: number;
}

const LIMIT = 500;

export function matchRecord(s: GameState, lobby: LobbySeat[], at: number): MatchRecord {
  const id = s.game === 'pife' ? s.matchWinner : s.matchLoser;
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

/** Classificação das pessoas (bots ficam de fora), de quem mais ganhou para quem mais perdeu. */
export function standings(list: MatchRecord[]): Standing[] {
  const by = new Map<string, Standing>();
  // Da mais nova para a mais velha: vale a grafia mais recente do nome.
  for (const m of list) {
    for (const p of m.players) {
      if (p.bot) continue;
      const row = by.get(p.name.toLowerCase()) ?? { name: p.name, pifeWins: 0, pifeLosses: 0, burroSafe: 0, burroLosses: 0 };
      const isDecided = p.name === m.decided;
      if (m.game === 'pife') row[isDecided ? 'pifeWins' : 'pifeLosses']++;
      else row[isDecided ? 'burroLosses' : 'burroSafe']++;
      by.set(p.name.toLowerCase(), row);
    }
  }
  const wins = (r: Standing) => r.pifeWins + r.burroSafe;
  const losses = (r: Standing) => r.pifeLosses + r.burroLosses;
  return [...by.values()].sort((a, b) => wins(b) - wins(a) || losses(a) - losses(b) || a.name.localeCompare(b.name, 'pt-BR'));
}
