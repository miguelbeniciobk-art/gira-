import { actorOf, matchOver, type GameState } from '../engine/actions';
import { burroTurn } from '../engine/burroEngine';
import { currentPlayer } from '../engine/pifeEngine';
import { manilhaName } from '../engine/trucoEngine';
import { vinteTurn } from '../engine/vinteEngine';
import type { Cue } from '../lib/feedback';

/** O que se ouve quando a mesa anda, para quem está olhando. */
export function cuesFor(prev: GameState | null, next: GameState, viewer: string | null): Cue[] {
  if (!prev) return [];
  if (next.phase === 'roundEnd' && prev.phase !== 'roundEnd') return [matchOver(next) ? 'vitoria' : 'batida'];
  if (next.seq === prev.seq) return [];
  const turn = (mine: boolean): Cue[] => (mine ? ['vez'] : []);
  if (next.game === 'pife' && prev.game === 'pife') {
    if (next.falseKnock?.seq === next.seq) return ['erro'];
    return next.phase === 'draw' ? ['carta', ...turn(currentPlayer(next).id === viewer)] : ['compra'];
  }
  if (next.game === 'vinte' && prev.game === 'vinte') {
    const moved = next.turn !== prev.turn || prev.phase === 'roundEnd';
    return ['carta', ...turn(moved && vinteTurn(next).id === viewer)];
  }
  if (next.game === 'mineiro' && prev.game === 'mineiro') {
    const moved = next.phase === 'turn' && (next.turn !== prev.turn || prev.phase !== 'turn');
    return [next.stock.length < prev.stock.length ? 'compra' : 'carta', ...turn(moved && burroTurn(next).id === viewer)];
  }
  if (next.game === 'truco' && prev.game === 'truco') {
    const mine = (next.phase === 'turn' || next.phase === 'ten') && (actorOf(next) !== actorOf(prev) || prev.phase !== next.phase) && actorOf(next) === viewer;
    if (next.phase === 'reply') return ['truco'];
    if (next.trick.length > prev.trick.length) return [manilhaName(next.trick[next.trick.length - 1].card) ? 'manilha' : 'carta', ...turn(mine)];
    return [next.round !== prev.round || prev.phase === 'trickEnd' ? 'compra' : 'carta', ...turn(mine)];
  }
  if (next.game === 'escopa' && prev.game === 'escopa') {
    if (next.phase === 'show') return [next.last!.sweep ? 'escopa' : 'carta'];
    const mine = (actorOf(next) !== actorOf(prev) || prev.phase !== next.phase) && actorOf(next) === viewer;
    return [prev.phase === 'turn' ? 'carta' : 'compra', ...turn(mine)];
  }
  return [];
}
