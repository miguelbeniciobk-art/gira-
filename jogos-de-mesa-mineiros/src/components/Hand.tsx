import type { CSSProperties } from 'react';
import type { Card } from '../engine/types';
import { CardFace } from './PlayingCard';
import { useDrag } from './useDrag';

function HandCard({ card, styleId, selected, marks, onTap, onDrop }: {
  card: Card; styleId: string; selected: boolean; marks: string; onTap(): void; onDrop(target: string): void;
}) {
  const drag = useDrag({ onTap, onDrop });
  return (
    <button className={`hand-card ${marks}`} data-drop={`card:${card.id}`} data-card={card.id} aria-pressed={selected} {...drag}>
      <CardFace card={card} styleId={styleId} />
    </button>
  );
}

export function Hand({ cards, styles, selected, marks, onSelect, onReorder, onDropOn }: {
  cards: Card[];
  styles: string[];
  selected: string | null;
  /** Classes extras por carta: jogo fechado, curinga, recém-comprada. */
  marks?(card: Card): string;
  onSelect(id: string): void;
  onReorder(ids: string[]): void;
  onDropOn(cardId: string, target: string): void;
}) {
  const drop = (id: string, target: string) => {
    if (!target.startsWith('card:')) return onDropOn(id, target);
    const over = target.slice(5);
    if (over === id) return;
    const ids = cards.map((c) => c.id);
    const to = ids.indexOf(over);
    ids.splice(ids.indexOf(id), 1);
    ids.splice(to, 0, id);
    onReorder(ids);
  };
  return (
    <div className={`hand n${cards.length > 4 ? 10 : 4}${cards.length > 10 ? ' many' : ''}`} style={{ '--n': Math.max(2, cards.length) } as CSSProperties} role="group" aria-label="Sua mão">
      {cards.map((c) => (
        <HandCard
          key={c.id} card={c} styleId={styles[c.deck]} selected={selected === c.id} marks={marks?.(c) ?? ''}
          onTap={() => onSelect(c.id)} onDrop={(t) => drop(c.id, t)}
        />
      ))}
    </div>
  );
}
