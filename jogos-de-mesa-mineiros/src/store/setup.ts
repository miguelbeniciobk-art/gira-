import { DECK_PRESETS } from '../data/copagPresets';
import type { BurroRules } from '../engine/burroEngine';
import type { PifeRules } from '../engine/pifeEngine';
import type { VinteRules } from '../engine/vinteEngine';
import type { BotLevel, Seat } from '../engine/types';

export type GameId = 'pife' | 'burro' | 'vinte';
export const GAME_NAME: Record<GameId, string> = { pife: 'Pife', burro: 'Burro', vinte: '21' };
export type TableMode = 'bots' | 'passa' | 'wifi';

export interface Setup {
  game: GameId;
  mode: TableMode;
  players: number;
  /** Pessoas (o primeiro é quem está com o aparelho). */
  names: string[];
  /** Adversários do próprio jogo: separados, para um bot nunca usar o nome de um amigo. */
  botNames: string[];
  bots: BotLevel[];
  decks: number;
  /** Um verso por baralho físico. */
  styles: string[];
  /** Mesmo verso em todos os baralhos. */
  uniform: boolean;
  pife: Omit<PifeRules, 'decks'>;
  burro: Omit<BurroRules, 'decks'>;
  vinte: Omit<VinteRules, 'decks'>;
}

export const DEFAULT_SETUP: Setup = {
  game: 'pife',
  mode: 'bots',
  players: 4,
  names: ['Você', 'Tião', 'Dona Zefa', 'Juninho'],
  botNames: ['', 'Tião', 'Dona Zefa', 'Juninho'],
  bots: ['esperto', 'esperto', 'esperto', 'esperto'],
  decks: 3,
  styles: [DECK_PRESETS[0].id, DECK_PRESETS[1].id, DECK_PRESETS[0].id, DECK_PRESETS[1].id],
  uniform: false,
  pife: { wildMode: 'sem', distinctSuits: true, aceHigh: true, cutOnDiscard: true, autoKnock: true, mode: 'avulsa', target: 3 },
  burro: {
    deckMode: 'sorteio', ranks: [1, 13, 12, 11], signal: 'centro', windowMs: 3000, toleranceMs: 80, word: 'BURRO', calm: false,
  },
  vinte: { target: 3 },
};

/** Costume da casa no Pife: 2 pessoas, 1 baralho; 3 pessoas, 2; 4 pessoas, 3. O Burro e o 21 usam poucas cartas e saem de um só. */
export const usualDecks = (game: GameId, players: number) => (game === 'pife' ? players - 1 : 1);

export const activeStyles = (s: Setup) =>
  Array.from({ length: s.decks }, (_, i) => (s.uniform ? s.styles[0] : s.styles[i]));

/** "Você" só faz sentido na tela da própria pessoa; numa mesa com mais gente, vira um nome. */
export const publicName = (name: string | undefined, fallback: string) => {
  const clean = name?.trim();
  return !clean || clean.toLowerCase() === 'você' ? fallback : clean;
};

export function buildSeats(s: Setup): Seat[] {
  const used = new Set<string>();
  return Array.from({ length: s.players }, (_, i) => {
    const name = uniqueName(s.mode === 'passa' ? publicName(s.names[i], `Jogador ${i + 1}`) : (i ? s.botNames : s.names)[i]?.trim() || `Jogador ${i + 1}`, used);
    return { id: `p${i}`, name, kind: i === 0 || s.mode === 'passa' ? 'human' : s.bots[i] };
  });
}

/** Quem entra assume o primeiro lugar; se já estava em outro, os dois trocam. */
export const seatFirst = (names: string[], name: string) =>
  names.map((n, i) => (i === 0 ? name : n.trim().toLowerCase() === name.toLowerCase() ? names[0] : n));

/** O placar da sessão é por nome, então dois xarás viram "Ana" e "Ana 2". */
export function uniqueName(name: string, used: Set<string>): string {
  const base = name.slice(0, 14);
  const taken = new Set([...used].map((u) => u.toLowerCase()));
  let out = base;
  for (let n = 2; taken.has(out.toLowerCase()); n++) out = `${base} ${n}`;
  used.add(out);
  return out;
}
