import { useState, type ReactNode } from 'react';
import { rotateScreen } from '../lib/orientation';
import type { Card } from '../engine/types';
import { useGame } from '../store/gameStore';
import type { GameId } from '../store/setup';
import { CardBack } from './PlayingCard';
import { RulesSheet } from './RulesSheet';
import { IconButton, MuteButton } from './ui';

export function TableHeader({ title, note, game, onLeave }: { title: string; note: ReactNode; game: GameId; onLeave(): void }) {
  const [rules, setRules] = useState(false);
  const link = useGame((s) => s.link);
  return (
    <header className="table-head">
      <IconButton icon="back" label="Sair da mesa" onClick={onLeave} />
      <div><h1>{title}</h1><p>{link === 'caiu' ? 'Sem conexão. Tentando voltar…' : note}</p></div>
      <IconButton icon="book" label="Regras da mesa" onClick={() => setRules(true)} />
      <IconButton icon="rotate" label="Virar a tela" onClick={() => void rotateScreen().then((ok) => ok || useGame.getState().notify('Vire o celular de lado para jogar na horizontal.'))} />
      <MuteButton />
      {rules && <RulesSheet game={game} onClose={() => setRules(false)} />}
    </header>
  );
}

/** Altura do monte na mesa, em camadas (1 a 4). */
export const thickness = (cards: number) => Math.min(4, Math.ceil(cards / 20));

export function Opponent({ name, cards, styles, active, out, detail, badge }: {
  name: string; cards: Card[]; styles: string[]; active: boolean; out?: boolean; detail: ReactNode; badge?: ReactNode;
}) {
  return (
    <div className="opponent" data-active={active} data-out={out}>
      <div className="fan" aria-hidden="true">
        {cards.slice(0, 5).map((c, i) => <CardBack key={i} styleId={styles[c.deck]} />)}
        {cards.length > 0 && <b>{cards.length}</b>}
      </div>
      <strong>{name}</strong>
      <span className="detail">{detail}</span>
      {badge && <span className="badge">{badge}</span>}
    </div>
  );
}

/** Barra inferior quando o celular está entre duas pessoas. */
export function PhoneBar({ name, onTake, children }: { name: string | null; onTake(): void; children?: ReactNode }) {
  return (
    <div className="phone-bar">
      {name ? (
        <>
          <p>Passe o celular para <strong>{name}</strong></p>
          <button className="btn primary" onClick={onTake}>Sou {name}, ver minhas cartas</button>
        </>
      ) : <p>Os bots estão jogando…</p>}
      {children}
    </div>
  );
}

export function NextButton({ over, onLeave, label = 'Próxima rodada' }: { over: boolean; onLeave(): void; label?: string }) {
  const role = useGame((s) => s.role);
  const next = useGame((s) => s.next);
  return (
    <div className="sheet-foot">
      {role === 'guest' ? <p className="wait">Esperando o dono da mesa dar as cartas…</p> : <button className="btn primary" onClick={next}>{over ? 'Revanche' : label}</button>}
      <button className="text-btn" onClick={onLeave}>Sair da mesa</button>
    </div>
  );
}
