import { useMemo, useState } from 'react';
import { Hand } from '../components/Hand';
import { Played } from '../components/Played';
import { CardBack, CardFace } from '../components/PlayingCard';
import { NextButton, Opponent, PhoneBar, TableHeader, thickness } from '../components/TableChrome';
import { Sheet } from '../components/ui';
import { SUITS, suitSymbol } from '../engine/deck';
import { leadSuit, burroTurn, burroViewFor, mustEat, mustPass, playable, strength, trickBest, type BurroState } from '../engine/burroEngine';
import type { Card, Suit } from '../engine/types';
import { isPassAndPlay, useGame, viewerOf } from '../store/gameStore';

const SUIT_NAME: Record<Suit, string> = { S: 'espadas', H: 'copas', C: 'paus', D: 'ouros' };
const count = (n: number) => `${n} ${n === 1 ? 'carta' : 'cartas'}`;
/** Pretas e vermelhas alternadas; em cada naipe, da mais fraca para a mais forte. */
const arrange = (hand: Card[]) => hand.slice().sort((a, b) => SUITS.indexOf(a.suit as Suit) - SUITS.indexOf(b.suit as Suit) || strength(a) - strength(b));

export function BurroTableScreen({ onLeave }: { onLeave(): void }) {
  const store = useGame();
  const { act, styles, takePhone } = store;
  const viewer = viewerOf(store);
  const full = store.state as BurroState;
  const s = useMemo(() => burroViewFor(full, viewer), [full, viewer]);
  const [picked, setPicked] = useState<string | null>(null);
  const me = s.players.find((p) => p.id === viewer) ?? null;
  const turn = burroTurn(s);
  const suit = leadSuit(s);
  // Entre uma volta e outra, as últimas cartas continuam na mesa até alguém puxar.
  const shown = s.trick.length ? s.trick : (s.tricks[s.tricks.length - 1] ?? []);
  const best = trickBest({ ...s, trick: shown });
  const hand = useMemo(() => arrange(me?.hand ?? []), [me?.hand]);
  const myTurn = s.phase === 'turn' && turn.id === viewer;
  const eating = myTurn && mustEat(s);
  const stuck = myTurn && mustPass(s);
  const options = myTurn ? playable(s, hand) : [];
  // Só uma serve: já vem escolhida.
  const chosen = options.find((c) => c.id === picked) ?? (options.length === 1 ? options[0] : null);
  const nameOf = (id: string) => (id === viewer ? 'Você' : s.players.find((p) => p.id === id)!.name);
  const play = (id: string) => {
    if (!myTurn) return;
    act({ t: 'play', cardId: id });
    setPicked(null);
  };

  let status: string;
  if (s.phase === 'trickEnd') status = `${nameOf(best!.playerId)} levou a volta`;
  else if (stuck) status = `Sem ${SUIT_NAME[suit!]} e sem monte: passou a vez`;
  else if (eating) status = `Você não tem ${SUIT_NAME[suit!]}: coma até achar`;
  else if (myTurn) status = suit ? `Sua vez: jogue ${SUIT_NAME[suit]}` : 'Você começa: jogue qualquer carta';
  else if (me && !me.hand.length) status = `Você se salvou! Vez de ${turn.name}`;
  else status = mustPassSeen(s) ? `${turn.name} está sem saída` : `Vez de ${turn.name}`;

  return (
    <main className={`table mineiro${me ? '' : ' no-hand'}`}>
      <TableHeader title="Burro" game="mineiro" onLeave={onLeave} note={`Rodada ${s.round}${suit ? ` · naipe ${suitSymbol(suit)}` : ''}`} />
      <div className="opponents">
        {s.players.filter((p) => p.id !== viewer).map((p) => (
          <Opponent key={p.id} name={p.name} cards={p.hand} styles={styles} active={turn.id === p.id && s.phase === 'turn'} out={!p.hand.length} detail={p.hand.length ? count(p.hand.length) : 'Salvo'} badge={store.lobby.find((l) => l.id === p.id)?.away ? 'caiu' : null} />
        ))}
      </div>

      <section className="felt" data-drop="mesa">
        <div className="piles">
          <div className="pile-slot">
            {s.stock.length ? (
              <button className="pile" data-thick={thickness(s.stock.length)} aria-label={`Monte, ${count(s.stock.length)}. Comer uma`} data-live={eating} disabled={!eating} onClick={() => act({ t: 'eat' })}><CardBack styleId={styles[s.stock[s.stock.length - 1].deck]} /></button>
            ) : <div className="pile empty">Acabou</div>}
            <span>Monte · {s.stock.length}</span>
          </div>
        </div>
        <ul className="trick" aria-label="Cartas da volta" data-old={!s.trick.length}>
          {shown.map((t) => (
            <li key={t.card.id} data-best={t === best}><CardFace card={t.card} styleId={styles[t.card.deck]} /><span>{nameOf(t.playerId)}</span></li>
          ))}
        </ul>
        <p className="status" role="status" data-mine={myTurn}>{status}</p>
        <Played tricks={s.tricks} styles={styles} nameOf={nameOf} />
      </section>

      {me ? (
        <section className="mine">
          <div className="mine-head"><strong>{me.name}</strong><span>{me.hand.length ? count(me.hand.length) : 'Salvo'}</span><Played compact tricks={s.tricks} styles={styles} nameOf={nameOf} /></div>
          <Hand
            cards={hand} styles={styles} selected={chosen?.id ?? null}
            marks={(c) => (myTurn && !options.includes(c) ? 'cannot' : '')}
            onSelect={(id) => (chosen?.id === id ? play(id) : setPicked(id))}
            onReorder={() => undefined}
            onDropOn={(id, target) => target === 'mesa' && play(id)}
          />
          <div className="actions">
            {eating
              ? <button className="btn primary" onClick={() => act({ t: 'eat' })}>Comer do monte</button>
              : <button className="btn primary" disabled={!chosen} onClick={() => chosen && play(chosen.id)}>{chosen || !myTurn || stuck ? 'Jogar' : 'Escolha uma carta'}</button>}
          </div>
        </section>
      ) : <PhoneBar name={turn.kind === 'human' && s.phase === 'turn' ? turn.name : null} onTake={() => takePhone(turn.id)} />}

      {s.phase === 'roundEnd' && s.result && <RoundEnd s={s} viewer={isPassAndPlay(store) ? null : viewer} onLeave={onLeave} />}
    </main>
  );
}

/** Quem olha não vê a mão alheia, mas sem monte e com o naipe já negado dá para saber. */
const mustPassSeen = (s: BurroState) => !s.stock.length && !!s.trick.length && !!s.voids[burroTurn(s).id]?.includes(leadSuit(s)!);

function RoundEnd({ s, viewer, onLeave }: { s: BurroState; viewer: string | null; onLeave(): void }) {
  const styles = useGame((x) => x.styles);
  const loser = s.players.find((p) => p.id === s.result!.loserId);
  const left = count(s.result!.left);
  return (
    <Sheet title={!loser ? 'Ninguém ficou burro!' : loser.id === viewer ? `Você é o burro, com ${left}!` : `${loser.name} é o burro, com ${left}!`}>
      {loser ? <div className="leftover">{arrange(loser.hand).map((c) => <CardFace key={c.id} card={c} styleId={styles[c.deck]} />)}</div> : <p>As últimas cartas saíram na mesma volta.</p>}
      <dl className="tally">
        {[...s.players].sort((a, b) => a.score - b.score).map((p) => <div key={p.id}><dt>{p.name}</dt><dd>{p.score}</dd></div>)}
      </dl>
      <p className="hint">Total de cartas que sobraram para cada um. Quanto menos, melhor.</p>
      <NextButton over={false} onLeave={onLeave} />
    </Sheet>
  );
}
