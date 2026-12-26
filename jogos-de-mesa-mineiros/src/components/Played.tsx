import { useState } from 'react';
import type { Card } from '../engine/types';
import { CardFace } from './PlayingCard';
import { Sheet } from './ui';

export type Trick = { playerId: string; card: Card }[];

/** Monte do que já saiu, num canto da mesa. Tocar abre volta por volta. */
export function Played({ tricks, styles, nameOf, unit = 'Volta' }: { tricks: Trick[]; styles: string[]; nameOf(id: string): string; unit?: string }) {
  const [open, setOpen] = useState(false);
  const cards = tricks.reduce((n, t) => n + t.length, 0);
  if (!cards) return null;
  const newest = tricks.map((t, i) => ({ t, n: i + 1 })).reverse();
  return (
    <>
      <button className="played" aria-label={`Ver as ${cards} cartas que já saíram`} onClick={() => setOpen(true)}>
        <div>{newest[0].t.map((x) => <CardFace key={x.card.id} card={x.card} styleId={styles[x.card.deck]} />)}</div>
        <span>Já saíram · {cards}</span>
      </button>
      {open && (
        <Sheet title="Cartas que já saíram" onClose={() => setOpen(false)}>
          <ol className="played-list">
            {newest.map(({ t, n }) => (
              <li key={n}><b>{unit} {n}</b><ul>{t.map((x) => <li key={x.card.id}><CardFace card={x.card} styleId={styles[x.card.deck]} /><span>{nameOf(x.playerId)}</span></li>)}</ul></li>
            ))}
          </ol>
        </Sheet>
      )}
    </>
  );
}
