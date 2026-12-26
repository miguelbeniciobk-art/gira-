import type { GameState, PlayerAction } from '../engine/actions';
import type { GameId } from '../store/setup';
import type { SeatKind } from '../engine/types';

export interface LobbySeat {
  id: string;
  name: string;
  kind: SeatKind | 'aberto';
  /** Caiu da rede: um bot joga no lugar até a pessoa voltar. */
  away: boolean;
}

/** Convidado → dono da mesa. */
export type GuestMessage =
  | { t: 'hello'; token: string; name: string }
  | { t: 'action'; action: PlayerAction }
  /** Resposta ao sinal de vida do dono. */
  | { t: 'pong' }
  | { t: 'bye' };

/** Dono da mesa → convidado. A visão já vem sem as cartas dos outros. */
export type HostMessage =
  | { t: 'lobby'; you: string; seats: LobbySeat[]; game: GameId }
  | { t: 'view'; you: string; seats: LobbySeat[]; state: GameState; styles: string[] }
  | { t: 'toast'; message: string }
  | { t: 'ping' }
  /** O dono não reconhece esta conexão: apresente-se de novo. */
  | { t: 'who' }
  | { t: 'full' }
  | { t: 'bye' };

export type RelayToHost =
  | { from: string; event: 'join' | 'leave' }
  | { from: string; event: 'msg'; data: GuestMessage };
