import * as burro from './burroEngine';
import * as escopa from './escopaEngine';
import * as pife from './pifeEngine';
import * as truco from './trucoEngine';
import * as vinte from './vinteEngine';
import { secureRng, type Rng } from './rng';
import { RuleError } from './types';

export type GameState = pife.PifeState | burro.BurroState | vinte.VinteState | escopa.EscopaState | truco.TrucoState;

/** Tudo o que um jogador pode pedir, no mesmo aparelho ou pelo Wi-Fi. */
export type PlayerAction =
  | { t: 'draw'; from: 'stock' | 'discard' }
  | { t: 'discard'; cardId: string }
  | { t: 'knock'; discardId: string | null }
  | { t: 'cut' }
  | { t: 'order'; ids: string[] }
  | { t: 'hit' }
  | { t: 'stand' }
  /** `take`: na Escopa, as cartas da mesa que ela pega. */
  | { t: 'play'; cardId: string; take?: string[] }
  | { t: 'raise' }
  | { t: 'accept' }
  | { t: 'run' }
  | { t: 'eat' }
  | { t: 'skip' };

/** Quem decidiu a partida: os vencedores (a dupla inteira) ou, no Burro, quem ficou com cartas. Vazio = ainda não acabou. */
export function deciders(s: GameState): string[] {
  if (s.game === 'escopa' || s.game === 'truco') return s.players.filter((p) => p.team === s.matchWinner).map((p) => p.id);
  const id = s.game === 'mineiro' ? (s.result?.loserId ?? null) : s.matchWinner;
  return id ? [id] : [];
}
export const matchOver = (s: GameState) => deciders(s)[0] ?? null;

/** De quem a mesa espera uma ação agora. */
export const actorOf = (s: GameState) => (s.game === 'truco' && s.asked) || s.players[s.turn].id;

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
  } else if (s.game === 'escopa') {
    if (a.t === 'play') return escopa.playEscopa(s, playerId, a.cardId, Array.isArray(a.take) ? a.take : []);
  } else if (s.game === 'truco') {
    switch (a.t) {
      case 'play':
        return truco.playTruco(s, playerId, a.cardId);
      case 'raise':
        return truco.raiseTruco(s, playerId);
      case 'accept':
        return truco.acceptTruco(s, playerId);
      case 'run':
        return truco.runTruco(s, playerId);
    }
  } else {
    switch (a.t) {
      case 'play':
        return burro.playCard(s, playerId, a.cardId);
      case 'eat':
        return burro.eat(s, playerId);
      case 'skip':
        return burro.passTurn(s, playerId);
    }
  }
  throw new RuleError('Jogada desconhecida.');
}

export function viewFor(s: GameState, viewerId: string | null): GameState {
  switch (s.game) {
    case 'pife': return pife.pifeViewFor(s, viewerId);
    case 'vinte': return vinte.vinteViewFor(s, viewerId);
    case 'escopa': return escopa.escopaViewFor(s, viewerId);
    case 'truco': return truco.trucoViewFor(s, viewerId);
    case 'mineiro': return burro.burroViewFor(s, viewerId);
  }
}

export function nextRound(s: GameState, rng: Rng = secureRng): GameState {
  switch (s.game) {
    case 'pife': return pife.nextPifeRound(s, rng);
    case 'vinte': return vinte.nextVinteRound(s, rng);
    case 'escopa': return escopa.nextEscopaRound(s, rng);
    case 'truco': return truco.nextTrucoRound(s, rng);
    case 'mineiro': return burro.nextBurroRound(s, rng);
  }
}
