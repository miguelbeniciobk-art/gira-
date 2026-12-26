import * as burro from './burroEngine';
import * as pife from './pifeEngine';
import * as vinte from './vinteEngine';
import { secureRng, type Rng } from './rng';
import { RuleError } from './types';

export type GameState = pife.PifeState | burro.BurroState | vinte.VinteState;

/** Tudo o que um jogador pode pedir, no mesmo aparelho ou pelo Wi-Fi. */
export type PlayerAction =
  | { t: 'draw'; from: 'stock' | 'discard' }
  | { t: 'discard'; cardId: string }
  | { t: 'knock'; discardId: string | null }
  | { t: 'cut' }
  | { t: 'order'; ids: string[] }
  | { t: 'pass'; cardId: string | null }
  | { t: 'signal' }
  | { t: 'react'; ms: number }
  | { t: 'hit' }
  | { t: 'stand' };

/** Quem decidiu a partida: o vencedor ou, no Burro, quem completou a palavra. */
export const matchOver = (s: GameState) => (s.game === 'burro' ? s.matchLoser : s.matchWinner);

/** Ponto único de entrada: as regras valem igual para gente, bot e convidado da rede. */
export function applyAction(s: GameState, playerId: string, a: PlayerAction, rng: Rng = secureRng): GameState {
  if (s.game === 'pife') {
    switch (a.t) {
      case 'draw':
        return pife.draw(s, playerId, a.from === 'discard' ? 'discard' : 'stock', rng);
      case 'discard': {
        // Descartou antes de a mesa mostrar a vitória: quem já fechou não perde a batida.
        const win = pife.autoWin(s, playerId);
        return win ? pife.knock(s, playerId, win.discardId) : pife.discard(s, playerId, a.cardId);
      }
      case 'knock':
        return pife.knock(s, playerId, a.discardId);
      case 'cut':
        return pife.cut(s, playerId);
      case 'order':
        return pife.reorderHand(s, playerId, Array.isArray(a.ids) ? a.ids : []);
    }
  } else if (s.game === 'vinte') {
    switch (a.t) {
      case 'hit':
        return vinte.hit(s, playerId);
      case 'stand':
        return vinte.stand(s, playerId);
    }
  } else {
    switch (a.t) {
      case 'pass':
        return burro.selectPass(s, playerId, a.cardId);
      case 'signal':
        // Duas quadras quase juntas: o segundo sinal, ainda a caminho pela rede, vale como reação imediata.
        if (s.phase === 'reaction' && burro.quadraHolders(s).some((p) => p.id === playerId)) return burro.react(s, playerId, 0);
        return burro.signal(s, playerId);
      case 'react':
        return burro.react(s, playerId, a.ms);
    }
  }
  throw new RuleError('Jogada desconhecida.');
}

export const viewFor = (s: GameState, viewerId: string | null): GameState =>
  s.game === 'pife' ? pife.pifeViewFor(s, viewerId) : s.game === 'vinte' ? vinte.vinteViewFor(s, viewerId) : burro.burroViewFor(s, viewerId);

export const nextRound = (s: GameState, rng: Rng = secureRng): GameState =>
  s.game === 'pife' ? pife.nextPifeRound(s, rng) : s.game === 'vinte' ? vinte.nextVinteRound(s, rng) : burro.nextBurroRound(s, rng);
