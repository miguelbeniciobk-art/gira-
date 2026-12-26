import { useMemo } from 'react';
import type { CSSProperties } from 'react';
import { CardBack, CardFace } from '../components/PlayingCard';
import { NextButton, Opponent, PhoneBar, TableHeader, thickness } from '../components/TableChrome';
import { Sheet } from '../components/ui';
import type { Card } from '../engine/types';
import { GOAL, handTotal, naturals, vinteTurn, vinteViewFor, type VintePlayer, type VinteState } from '../engine/vinteEngine';
import { isPassAndPlay, useGame, viewerOf } from '../store/gameStore';

const wins = (n: number) => `${n} ${n === 1 ? 'vitória' : 'vitórias'}`;

function detail(p: VintePlayer) {
  if (p.status === 'estourou') return `Estourou: ${handTotal(p.hand).total}`;
  return p.status === 'parou' ? `Parou · ${p.hand.length} cartas` : `${p.hand.length} cartas`;
}

const Row = ({ cards, styles }: { cards: Card[]; styles: string[] }) => (
  <div className="meld">{cards.map((c) => <CardFace key={c.id} card={c} styleId={styles[c.deck]} />)}</div>
);

export function VinteTableScreen({ onLeave }: { onLeave(): void }) {
  const store = useGame();
  const { act, styles, takePhone } = store;
  const viewer = viewerOf(store);
  const full = store.state as VinteState;
  const s = useMemo(() => vinteViewFor(full, viewer), [full, viewer]);
  const me = s.players.find((p) => p.id === viewer) ?? null;
  const turn = vinteTurn(s);
  const passPlay = isPassAndPlay(store);
  const total = me ? handTotal(me.hand).total : 0;
  // O 21 de mão de outra pessoa só aparece quando a mesa mostra o resultado.
  const natural = !!me && naturals(s).includes(me);
  const myTurn = s.phase === 'turn' && turn.id === viewer;
  const canAsk = myTurn && total < GOAL;
  const [burst] = s.players.filter((p) => p.status === 'estourou' && p.id !== viewer).slice(-1);

  let status: string;
  if (natural) status = '21 de mão!';
  else if (me && total > GOAL) status = `Estourou com ${total}`;
  else if (myTurn) status = total === GOAL ? '21! Fechou.' : 'Sua vez: mais uma ou parar?';
  else status = `Vez de ${turn.name}`;

  return (
    <main className={`table vinte${me ? '' : ' no-hand'}`}>
      <TableHeader title="21" game="vinte" onLeave={onLeave} note={`Rodada ${s.round} · ${s.rules.target === 1 ? 'vale a partida' : `vence quem levar ${s.rules.target}`}`} />
      <div className="opponents">
        {s.players.filter((p) => p.id !== viewer).map((p) => (
          <Opponent key={p.id} name={p.name} cards={p.hand} styles={styles} active={turn.id === p.id && s.phase === 'turn'} out={p.status === 'estourou'} detail={detail(p)} badge={store.lobby.find((l) => l.id === p.id)?.away ? 'caiu' : s.rules.target > 1 && p.score > 0 ? `${p.score}/${s.rules.target}` : null} />
        ))}
      </div>

      <section className="felt">
        <div className="piles">
          <div className="pile-slot">
            <button className="pile" data-thick={thickness(s.stock.length)} aria-label={`Monte, ${s.stock.length} cartas. Pedir carta`} data-live={canAsk} disabled={!canAsk} onClick={() => act({ t: 'hit' })}><CardBack styleId={styles[s.stock[s.stock.length - 1].deck]} /></button>
            <span>Monte · {s.stock.length}</span>
          </div>
        </div>
        <p className="status" role="status" data-mine={myTurn || natural}>{status}</p>
        {burst && <div className="burst"><span>{burst.name}</span><Row cards={burst.hand} styles={styles} /></div>}
      </section>

      {me ? (
        <section className="mine">
          <div className="mine-head"><strong>{me.name}</strong>{s.rules.target > 1 && <span>{wins(me.score)}</span>}
            <b className="total" aria-label={`Sua soma: ${total}`} data-state={total === GOAL ? '21' : total > GOAL ? 'estourou' : ''}>{total}</b>
          </div>
          <div className={`hand n${me.hand.length > 4 ? 10 : 4}`} style={{ '--n': me.hand.length } as CSSProperties} role="group" aria-label="Sua mão">
            {me.hand.map((c, i) => <div key={c.id} className={`hand-card${i > 1 && i === me.hand.length - 1 ? ' fresh' : ''}`}><CardFace card={c} styleId={styles[c.deck]} /></div>)}
          </div>
          <div className="actions">
            <button className="btn quiet" disabled={!canAsk} onClick={() => act({ t: 'stand' })}>Parar</button>
            <button className="btn primary" disabled={!canAsk} onClick={() => act({ t: 'hit' })}>Mais uma</button>
          </div>
        </section>
      ) : <PhoneBar name={turn.kind === 'human' ? turn.name : null} onTake={() => takePhone(turn.id)} />}

      {s.phase === 'roundEnd' && s.result && <RoundEnd s={s} viewer={passPlay ? null : viewer} onLeave={onLeave} />}
    </main>
  );
}

function RoundEnd({ s, viewer, onLeave }: { s: VinteState; viewer: string | null; onLeave(): void }) {
  const styles = useGame((x) => x.styles);
  const r = s.result!;
  const w = s.players.find((p) => p.id === r.winnerId);
  const who = w?.id === viewer ? 'Você' : w?.name;
  const title = !w ? 'Empate' : s.matchWinner && s.rules.target > 1 ? `${who} ganhou a partida!` : r.kind === 'natural' ? `${who} ganhou com 21 de mão!` : `${who} ganhou!`;
  const rank = (p: VintePlayer) => (p.id === r.winnerId ? 100 : p.status === 'estourou' ? 0 : handTotal(p.hand).total);
  return (
    <Sheet title={title}>
      {!w && <p>{r.kind === 'natural' ? 'Mais de uma pessoa fez 21 de mão.' : 'A melhor mão saiu repetida.'} Ninguém marca.</p>}
      <ul className="showdown">
        {[...s.players].sort((a, b) => rank(b) - rank(a)).map((p) => (
          <li key={p.id} data-win={p.id === r.winnerId}>
            <strong>{p.name}</strong><b>{handTotal(p.hand).total}</b>
            <Row cards={p.hand} styles={styles} />
            <span>{p.status === 'estourou' ? 'Estourou' : s.rules.target > 1 ? wins(p.score) : ''}</span>
          </li>
        ))}
      </ul>
      <NextButton over={!!s.matchWinner} onLeave={onLeave} />
    </Sheet>
  );
}
