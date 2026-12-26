import { useMemo, useState } from 'react';
import { Hand } from '../components/Hand';
import { CardFace } from '../components/PlayingCard';
import { NextButton, Opponent, PhoneBar, TableHeader } from '../components/TableChrome';
import { Sheet } from '../components/ui';
import { bestCapture } from '../engine/aiEscopa';
import { escopaSum, escopaTurn, escopaValue, escopaViewFor, FIFTEEN, type EscopaState } from '../engine/escopaEngine';
import type { Card } from '../engine/types';
import { isPassAndPlay, useGame, viewerOf } from '../store/gameStore';
import { teamName } from '../store/history';

const points = (n: number) => `${n} ${n === 1 ? 'ponto' : 'pontos'}`;

export function EscopaTableScreen({ onLeave }: { onLeave(): void }) {
  const store = useGame();
  const { act, styles, takePhone } = store;
  const viewer = viewerOf(store);
  const full = store.state as EscopaState;
  const s = useMemo(() => escopaViewFor(full, viewer), [full, viewer]);
  /** Carta da mão e, se a pessoa mexeu na sugestão, o que ela marcou na mesa. */
  const [pick, setPick] = useState<{ card: string; take: string[] | null } | null>(null);
  const at = s.players.findIndex((p) => p.id === viewer);
  const me = s.players[at] ?? null;
  const others = me ? s.players.slice(at + 1).concat(s.players.slice(0, at)) : s.players;
  const pairs = s.scores.length < s.players.length;
  const hand = useMemo(() => (me?.hand ?? []).slice().sort((a, b) => escopaValue(a) - escopaValue(b)), [me?.hand]);
  const turn = escopaTurn(s);
  const myTurn = s.phase === 'turn' && turn.id === viewer;
  const chosen = myTurn ? (hand.find((c) => c.id === pick?.card) ?? null) : null;
  const best = useMemo(() => (chosen ? bestCapture(s.table, chosen) : null), [chosen, s.table]);
  const take = chosen ? s.table.filter((c) => (pick!.take ? pick!.take.includes(c.id) : best?.includes(c))) : [];
  const sum = chosen ? escopaSum([chosen, ...take]) : 0;
  const nameOf = (id: string) => (id === viewer ? 'Você' : s.players.find((p) => p.id === id)!.name);
  const play = (cardId: string, cards: readonly Card[]) => {
    if (!myTurn) return;
    act({ t: 'play', cardId, take: cards.map((c) => c.id) });
    setPick(null);
  };
  const toggle = (id: string) => chosen && setPick({ card: chosen.id, take: take.some((c) => c.id === id) ? take.filter((c) => c.id !== id).map((c) => c.id) : [...take.map((c) => c.id), id] });
  const last = s.last;
  const showing = s.phase === 'show' && last ? [last.card, ...last.taken] : [];

  let status: string;
  if (s.phase === 'show' && last) status = last.sweep ? `Escopa! ${nameOf(last.playerId)} limpou a mesa` : `${nameOf(last.playerId)} pegou ${last.taken.length === 1 ? '1 carta' : `${last.taken.length} cartas`}`;
  else if (chosen) status = best ? `Soma ${sum}${sum === FIFTEEN ? '' : ': tem que dar 15'}` : 'Essa não pega nada';
  else if (myTurn) status = 'Sua vez: escolha uma carta';
  else status = last && !last.taken.length ? `${nameOf(last.playerId)} largou uma carta. Vez de ${turn.name}` : `Vez de ${turn.name}`;

  return (
    <main className={`table escopa${me ? '' : ' no-hand'}`}>
      <TableHeader title="Escopa" game="escopa" onLeave={onLeave} note={`Rodada ${s.round} · monte ${s.stock.length} · até ${s.rules.target}`} />
      <div className="opponents">
        {others.map((p) => (
          <Opponent
            key={p.id} name={p.name} cards={p.hand} styles={styles} active={s.phase === 'turn' && turn.id === p.id}
            detail={pairs && me && p.team === me.team ? 'Sua dupla' : points(s.scores[p.team])} badge={store.lobby.find((l) => l.id === p.id)?.away ? 'caiu' : null}
          />
        ))}
      </div>

      <section className="felt" data-drop="mesa">
        <div className="open-table" aria-label="Cartas da mesa">
          {showing.map((c) => <span key={c.id} className="shown"><CardFace card={c} styleId={styles[c.deck]} /></span>)}
          {s.table.map((c) => (
            <button key={c.id} aria-pressed={take.includes(c)} disabled={!chosen || !best} data-new={s.phase === 'turn' && last?.card.id === c.id} onClick={() => toggle(c.id)}><CardFace card={c} styleId={styles[c.deck]} /></button>
          ))}
          {!s.table.length && !showing.length && <p className="wait">Mesa limpa</p>}
        </div>
        <p className="status" role="status" data-mine={myTurn}>{status}</p>
      </section>

      {me ? (
        <section className="mine">
          <div className="mine-head"><strong>{me.name}</strong><span>{points(s.scores[me.team])} · {s.piles[me.team].length} pegas · {s.sweeps[me.team]} {s.sweeps[me.team] === 1 ? 'escopa' : 'escopas'}</span></div>
          <Hand
            cards={hand} styles={styles} selected={chosen?.id ?? null} onReorder={() => undefined}
            onSelect={(id) => myTurn && setPick(chosen?.id === id ? null : { card: id, take: null })}
            onDropOn={(id, target) => target === 'mesa' && play(id, chosen?.id === id && sum === FIFTEEN ? take : (bestCapture(s.table, hand.find((c) => c.id === id)!) ?? []))}
          />
          <div className="actions">
            <button className="btn primary" disabled={!chosen || (!!best && sum !== FIFTEEN)} onClick={() => chosen && play(chosen.id, best ? take : [])}>
              {!chosen ? (myTurn ? 'Escolha uma carta' : 'Jogar') : !best ? 'Largar na mesa' : take.length === s.table.length && sum === FIFTEEN ? 'Escopa!' : 'Pegar'}
            </button>
          </div>
        </section>
      ) : <PhoneBar name={turn.kind === 'human' && s.phase === 'turn' ? turn.name : null} onTake={() => takePhone(turn.id)} />}

      {s.phase === 'roundEnd' && s.result && <RoundEnd s={s} viewer={isPassAndPlay(store) ? null : viewer} onLeave={onLeave} />}
    </main>
  );
}

function RoundEnd({ s, viewer, onLeave }: { s: EscopaState; viewer: string | null; onLeave(): void }) {
  const r = s.result!;
  const pairs = s.scores.length < s.players.length;
  const mine = s.players.find((p) => p.id === viewer)?.team;
  const over = s.matchWinner !== null;
  const rows: [string, (i: number) => string][] = [
    ['Escopas', (i) => String(r[i].sweeps)],
    ['Mais cartas', (i) => `${r[i].cards}${r[i].most.cards ? ' ✓' : ''}`],
    ['Mais ouros', (i) => `${r[i].golds}${r[i].most.golds ? ' ✓' : ''}`],
    ['Mais setes', (i) => `${r[i].sevens}${r[i].most.sevens ? ' ✓' : ''}`],
    ['Sete de ouros', (i) => (r[i].sevenGold ? `${r[i].sevenGold} ✓` : '–')],
    ['Na rodada', (i) => `+${r[i].points}`],
    ['Total', (i) => String(s.scores[i])],
  ];
  const title = !over ? 'Fim da rodada' : `${s.matchWinner === mine ? (pairs ? 'Vocês' : 'Você') : teamName(s, s.matchWinner!)} ${pairs ? 'ganharam' : 'ganhou'} a partida!`;
  return (
    <Sheet title={title}>
      <table className="score-table">
        <thead><tr><th />{r.map((_, i) => <th key={i}>{teamName(s, i)}</th>)}</tr></thead>
        <tbody>{rows.map(([name, cell]) => <tr key={name}><th>{name}</th>{r.map((_, i) => <td key={i}>{cell(i)}</td>)}</tr>)}</tbody>
      </table>
      <NextButton over={over} onLeave={onLeave} />
    </Sheet>
  );
}
