import type { CSSProperties, ReactNode } from 'react';
import type { Card } from '../engine/types';
import { useGame } from '../store/gameStore';
import { manilhaName } from '../engine/trucoEngine';
import { CardBack, CardFace } from './PlayingCard';

/** Lugar na mesa visto por quem está com o aparelho, que fica sempre embaixo. */
export type Pos = 'bottom' | 'right' | 'top' | 'left';
const PLACES: Record<number, Pos[]> = { 2: ['bottom', 'top'], 3: ['bottom', 'right', 'left'], 4: ['bottom', 'right', 'top', 'left'] };

/** Onde cada um senta: a vez corre para a direita e, a quatro, o parceiro fica de frente. */
export function placesFor(players: readonly { id: string }[], bottomId: string): Record<string, Pos> {
  const from = Math.max(0, players.findIndex((p) => p.id === bottomId));
  const n = players.length;
  return Object.fromEntries(PLACES[n].map((pos, i) => [players[(from + i) % n].id, pos]));
}

export function Seat({ id, pos, name, cards, styles, active, out, detail, side, say }: {
  id: string; pos: Pos; name: string; cards: Card[]; styles: string[]; active: boolean; out?: boolean; detail: ReactNode;
  /** Em dupla: do meu lado ou do outro. */
  side?: 'ours' | 'theirs';
  /** Balão de fala. */
  say?: string | null;
}) {
  const away = useGame((s) => s.lobby.find((l) => l.id === id)?.away);
  return (
    <div className="seat" data-pos={pos} data-active={active} data-out={out} data-side={side}>
      <div className="seat-top">
        <span className="avatar" aria-hidden="true">{name.trim().charAt(0).toUpperCase()}</span>
        <span className="mini" aria-hidden="true">{cards.slice(0, 4).map((c, i) => <CardBack key={i} styleId={styles[c.deck]} />)}</span>
      </div>
      <strong>{name}</strong>
      <span className="detail">{away ? 'Caiu da rede' : detail}</span>
      {say && <b className="bubble">{say}</b>}
    </div>
  );
}

/** A mesa: cada carta jogada cai na frente de quem jogou; no Truco, manilha cai batida. */
export function Spots({ cards, styles, places, best, label, slam }: {
  cards: { playerId: string; card: Card }[]; styles: string[]; places: Record<string, Pos>; best: string | null; label: string; slam?: boolean;
}) {
  return (
    <ul className="spots" aria-label={label}>
      {cards.map((t, i) => (
        <li key={t.card.id} data-pos={places[t.playerId]} data-best={t.playerId === best} data-slam={slam && !!manilhaName(t.card)} style={{ zIndex: i + 1 } as CSSProperties}><CardFace card={t.card} styleId={styles[t.card.deck]} /></li>
      ))}
    </ul>
  );
}
