import { useMemo, useState } from 'react';
import { Hand } from '../components/Hand';
import { Played } from '../components/Played';
import { CardFace } from '../components/PlayingCard';
import { NextButton, Opponent, PhoneBar, TableHeader } from '../components/TableChrome';
import { Sheet } from '../components/ui';
import { actorOf } from '../engine/actions';
import { CALL, MANILHA_NAME, raiseTo, trickLeader, trucoPower, trucoTurn, trucoViewFor, type TrucoState } from '../engine/trucoEngine';
import { isPassAndPlay, useGame, viewerOf } from '../store/gameStore';
import { teamName } from '../store/history';

export function TrucoTableScreen({ onLeave }: { onLeave(): void }) {
  const store = useGame();
  const { act, styles, takePhone } = store;
  const viewer = viewerOf(store);
  const full = store.state as TrucoState;
  const s = useMemo(() => trucoViewFor(full, viewer), [full, viewer]);
  const [picked, setPicked] = useState<string | null>(null);
  const at = s.players.findIndex((p) => p.id === viewer);
  const me = s.players[at] ?? null;
  const pairs = s.players.length === 4;
  const hand = useMemo(() => (me?.hand ?? []).slice().sort((a, b) => trucoPower(b) - trucoPower(a)), [me?.hand]);
  // A partir de quem está à esquerda: numa mesa de quatro, o parceiro fica no meio.
  const others = me ? s.players.slice(at + 1).concat(s.players.slice(0, at)) : s.players;
  const actor = s.players.find((p) => p.id === actorOf(s))!;
  const asked = s.asked !== null;
  const myTurn = s.phase === 'turn' && trucoTurn(s).id === viewer;
  const answering = asked && s.asked === viewer;
  const chosen = hand.find((c) => c.id === picked) ?? null;
  const up = viewer ? raiseTo(s, viewer) : null;
  const nameOf = (id: string) => (id === viewer ? 'Você' : s.players.find((p) => p.id === id)!.name);
  const play = (id: string) => {
    if (!myTurn) return;
    act({ t: 'play', cardId: id });
    setPicked(null);
  };
  const shown = s.trick.length ? s.trick : (s.tricks[s.tricks.length - 1] ?? []);
  const lead = trickLeader(s, shown);
  const partner = s.phase === 'ten' && me && pairs && s.scores[me.team] >= 10 ? s.players[(at + 2) % 4] : null;
  const mine = me?.team ?? 0;
  const label = (team: number) => (me ? (team === me.team ? (pairs ? 'Nós' : 'Você') : pairs ? 'Eles' : others[0].name) : teamName(s, team));

  let status: string;
  if (s.phase === 'trickEnd') status = lead!.team === null ? 'Cangou! Ninguém fez a vaza' : `${nameOf(lead!.playerId)} fez a vaza`;
  else if (s.phase === 'ten') status = answering ? 'Mão de dez: vai jogar valendo 4?' : `Mão de dez: ${actor.name} decide`;
  else if (s.raise) status = answering ? `${nameOf(s.raise.playerId)} pediu ${CALL[s.raise.to]}! Vale ${s.raise.to}` : `${CALL[s.raise.to]}! Esperando ${actor.name}`;
  else status = myTurn ? 'Sua vez' : `Vez de ${actor.name}`;

  return (
    <main className={`table mineiro truco${me ? '' : ' no-hand'}`}>
      <TableHeader title="Truco Mineiro" game="truco" onLeave={onLeave} note={`Mão ${s.round} · valendo ${s.value}`} />
      <div className="opponents">
        {others.map((p) => (
          <Opponent
            key={p.id} name={p.name} cards={p.hand} styles={styles} active={p.id === actor.id && s.phase !== 'trickEnd' && s.phase !== 'roundEnd'}
            detail={!pairs ? `${p.hand.length} cartas` : me ? (p.team === me.team ? 'Sua dupla' : 'Contra você') : `Dupla ${p.team + 1}`} badge={store.lobby.find((l) => l.id === p.id)?.away ? 'caiu' : null}
          />
        ))}
      </div>

      <section className="felt" data-drop="mesa">
        <div className="board" aria-label="Placar">
          {[mine, 1 - mine].map((t) => (
            <p key={t}><span>{label(t)}</span><b>{s.scores[t]}</b><i aria-label={`${s.wins.filter((w) => w === t).length} vazas`}>{[0, 1, 2].map((i) => (i < s.wins.length ? <em key={i} data-won={s.wins[i] === t} data-tie={s.wins[i] === null} /> : <em key={i} />))}</i></p>
          ))}
        </div>
        {partner ? (
          <ul className="trick" aria-label={`Cartas de ${partner.name}`}>{partner.hand.map((c) => <li key={c.id}><CardFace card={c} styleId={styles[c.deck]} /><span>{partner.name}</span></li>)}</ul>
        ) : (
          <ul className="trick" aria-label="Cartas da vaza" data-old={!s.trick.length}>
            {shown.map((t) => (
              <li key={t.card.id} data-best={lead!.team !== null && t.playerId === lead!.playerId}><CardFace card={t.card} styleId={styles[t.card.deck]} /><span>{MANILHA_NAME[`${t.card.suit}${t.card.rank}`] && s.trick.length === 1 ? MANILHA_NAME[`${t.card.suit}${t.card.rank}`] : nameOf(t.playerId)}</span></li>
            ))}
          </ul>
        )}
        <p className="status" role="status" data-mine={myTurn || answering}>{status}</p>
        <Played tricks={s.tricks} styles={styles} nameOf={nameOf} unit="Vaza" />
      </section>

      {me ? (
        <section className="mine">
          <div className="mine-head"><strong>{me.name}</strong><Played compact tricks={s.tricks} styles={styles} nameOf={nameOf} unit="Vaza" /></div>
          <Hand
            cards={hand} styles={styles} selected={chosen?.id ?? null} onSelect={(id) => (chosen?.id === id ? play(id) : setPicked(id))}
            onReorder={() => undefined} onDropOn={(id, target) => target === 'mesa' && play(id)}
          />
          <div className="actions">
            {answering ? (
              <>
                <button className="btn quiet" onClick={() => act({ t: 'run' })}>Correr</button>
                <button className="btn primary" onClick={() => act({ t: 'accept' })}>{s.phase === 'ten' ? 'Jogar' : 'Aceitar'}</button>
                {up !== null && <button className="btn danger" onClick={() => act({ t: 'raise' })}>{CALL[up]}!</button>}
              </>
            ) : (
              <>
                <button className="btn danger" disabled={up === null} onClick={() => act({ t: 'raise' })}>{CALL[up ?? 4]}!</button>
                <button className="btn primary" disabled={!myTurn || !chosen} onClick={() => chosen && play(chosen.id)}>{myTurn && !chosen ? 'Escolha a carta' : 'Jogar'}</button>
              </>
            )}
          </div>
        </section>
      ) : <PhoneBar name={actor.kind === 'human' && (s.phase === 'turn' || asked) ? actor.name : null} onTake={() => takePhone(actor.id)} />}

      {s.phase === 'roundEnd' && s.result && <RoundEnd s={s} viewer={isPassAndPlay(store) ? null : viewer} onLeave={onLeave} />}
    </main>
  );
}

function RoundEnd({ s, viewer, onLeave }: { s: TrucoState; viewer: string | null; onLeave(): void }) {
  const styles = useGame((x) => x.styles);
  const { team, points, how } = s.result!;
  const mine = s.players.find((p) => p.id === viewer)?.team;
  const over = s.matchWinner !== null;
  const plural = s.players.length === 4;
  const who = team === null ? '' : team === mine ? (plural ? 'Vocês' : 'Você') : teamName(s, team);
  const won = plural ? 'ganharam' : 'ganhou';
  return (
    <Sheet title={team === null ? 'Cangaram as três!' : over ? `${who} ${won} a partida!` : `${who} ${won} ${points} tentos`}>
      <p>{team === null ? 'Ninguém marca nesta mão.' : how === 'correu' ? 'O outro lado correu.' : 'Na melhor de três vazas.'}</p>
      {s.tricks.length > 0 && <div className="leftover">{s.tricks.map((t, i) => <div key={i} className="meld">{t.map((x) => <CardFace key={x.card.id} card={x.card} styleId={styles[x.card.deck]} />)}</div>)}</div>}
      <dl className="tally">{s.scores.map((n, i) => <div key={i}><dt>{teamName(s, i)}</dt><dd>{n}</dd></div>)}</dl>
      <NextButton over={over} onLeave={onLeave} label="Próxima mão" />
    </Sheet>
  );
}
