import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { Hand } from '../components/Hand';
import { CardFace } from '../components/PlayingCard';
import { NextButton, Opponent, PhoneBar, TableHeader } from '../components/TableChrome';
import { Icon, Sheet } from '../components/ui';
import { burroViewFor, hasQuadra, type BurroPlayer, type BurroState } from '../engine/burroEngine';
import { byRank, rankLabel } from '../engine/deck';
import { humansOf, isPassAndPlay, useGame, viewerOf } from '../store/gameStore';

function Letters({ s, p }: { s: BurroState; p: BurroPlayer }) {
  return <span className="letters" aria-label={`${p.letters} de ${s.rules.word.length} letras`}>{[...s.rules.word].map((l, i) => <i key={i} data-on={i < p.letters}>{l}</i>)}</span>;
}

const HOLD_MS = 350;
const LIFT_PX = 60;

/** Botão do centro: tocar, segurar ou levantar, conforme o sinal da mesa. */
function CenterButton({ s, reacted, holder, onSignal }: { s: BurroState; reacted: boolean; holder: boolean; onSignal(): void }) {
  const start = useRef<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const how = s.rules.signal;
  const alarm = s.phase === 'reaction' && how !== 'discreto' && !reacted;
  useEffect(() => () => clearTimeout(timer.current), []);
  const down = (e: PointerEvent<HTMLButtonElement>) => {
    if (how === 'centro') return onSignal();
    e.currentTarget.setPointerCapture(e.pointerId);
    start.current = e.clientY;
    if (how === 'discreto') timer.current = setTimeout(onSignal, HOLD_MS);
  };
  const move = (e: PointerEvent<HTMLButtonElement>) => {
    if (how !== 'em-pe' || start.current === null) return;
    const up = start.current - e.clientY;
    e.currentTarget.style.transform = `translateY(${-Math.max(0, Math.min(LIFT_PX, up))}px)`;
    if (up >= LIFT_PX) { start.current = null; e.currentTarget.style.transform = ''; onSignal(); }
  };
  const end = (e: PointerEvent<HTMLButtonElement>) => { start.current = null; clearTimeout(timer.current); e.currentTarget.style.transform = ''; };
  const text = reacted ? 'Boa!' : how === 'centro' ? 'Bater' : how === 'discreto' ? 'Segure' : 'Levantar';
  return (
    <button
      className="center-btn" data-alarm={alarm} data-ready={holder && s.phase === 'passing'} disabled={reacted || s.phase === 'roundEnd'}
      onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end}
      onClick={(e) => e.detail === 0 && onSignal()} onContextMenu={(e) => e.preventDefault()}
    >
      {alarm && <svg viewBox="0 0 100 100" className="ring" aria-hidden="true"><circle cx="50" cy="50" r="47" pathLength="1" style={{ animationDuration: `${s.rules.windowMs}ms` }} /></svg>}
      <b>{alarm && how === 'centro' ? 'Bate!' : alarm ? 'Levanta!' : text}</b>
      {!alarm && !reacted && <small>{how === 'em-pe' ? 'arraste para cima' : how === 'discreto' ? 'o centro' : 'no centro'}</small>}
    </button>
  );
}

/** Um celular no meio da mesa, um pedaço da tela para cada pessoa. */
function ReactionPads({ s, onReact }: { s: BurroState; onReact(id: string): void }) {
  const opensAt = useGame((x) => x.reactOpensAt);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    setOpen(false);
    const t = setTimeout(() => setOpen(true), Math.max(0, opensAt - performance.now()));
    return () => clearTimeout(t);
  }, [opensAt]);
  const racers = humansOf(s).filter((p) => p.id !== s.signalBy);
  return (
    <div className="pads" data-open={open}>
      <p>{open ? 'Já!' : `${s.players.find((p) => p.id === s.signalBy)?.name} fechou a quadra. Celular no meio da mesa, espere ficar vermelho`}</p>
      <div>{racers.map((p) => {
        const ms = s.reactions[p.id];
        const burned = s.burned.includes(p.id);
        return <button key={p.id} disabled={ms !== undefined || burned} onPointerDown={() => onReact(p.id)}><strong>{p.name}</strong><span>{burned ? 'Queimou a largada' : ms !== undefined ? `${(ms / 1000).toFixed(2)} s` : open ? 'Bate!' : 'Espere'}</span></button>;
      })}</div>
    </div>
  );
}

export function BurroTableScreen({ onLeave }: { onLeave(): void }) {
  const store = useGame();
  const { act, styles, takePhone, reactOpensAt } = store;
  const viewer = viewerOf(store);
  const full = store.state as BurroState;
  const s = useMemo(() => burroViewFor(full, viewer), [full, viewer]);
  const [picked, setPicked] = useState<string | null>(null);
  const me = s.players.find((p) => p.id === viewer) ?? null;
  const passPlay = isPassAndPlay(store);
  const sent = me ? s.selections[me.id] : undefined;
  const reacted = !!me && (s.reactions[me.id] !== undefined || s.burned.includes(me.id));
  // Quem pega o celular primeiro muda a cada roda, para ninguém ter sempre a chance de ver a quadra antes.
  const humans = humansOf(s);
  const first = (s.round + s.passes) % Math.max(1, humans.length);
  const nextHuman = [...humans.slice(first), ...humans.slice(0, first)].find((p) => !s.selections[p.id]) ?? null;

  useEffect(() => setPicked(null), [s.passes, s.round, viewer]);

  const signal = () => {
    // Lê a mesa de agora: o sinal de outro pode ter saído enquanto o dedo segurava o botão.
    const now = useGame.getState();
    if (now.state?.game !== 'burro') return;
    if (now.state.phase === 'reaction') act({ t: 'react', ms: Math.max(0, performance.now() - now.reactOpensAt) });
    else if (now.state.phase === 'passing') act({ t: 'signal' });
  };
  const pass = (id: string) => { if (s.phase === 'passing') act({ t: 'pass', cardId: id }); setPicked(null); };
  const select = (id: string) => {
    if (s.phase !== 'passing' && !quiet) return;
    if (sent) return act({ t: 'pass', cardId: null });
    if (picked === id) pass(id); else setPicked(id);
  };

  // Na roda, a carta vai para a esquerda: o próximo da lista.
  const at = s.players.findIndex((p) => p.id === viewer);
  const left = me ? s.players[(at + 1) % s.players.length] : null;
  const others = me ? s.players.map((_, i) => s.players[(at + 1 + i) % s.players.length]).filter((p) => p !== me) : s.players;
  const holder = !!me && hasQuadra(me.hand);
  const quiet = s.rules.signal === 'discreto';

  let status: string;
  if (s.phase === 'reaction') status = quiet && !reacted ? (sent ? 'Esperando a roda girar…' : 'Escolha a carta que vai embora') : reacted ? 'Reagiu! Vendo quem ficou por último…' : 'Deram o sinal!';
  else if (holder && !s.rules.calm) status = 'Quadra! Dê o sinal';
  else if (sent) status = 'Esperando a roda girar…';
  else status = picked ? `Toque de novo ou em Passar para ${left?.name}` : 'Escolha a carta que vai embora';

  return (
    <main className={`table burro${me ? '' : ' no-hand'}`}>
      <TableHeader title="Burro" game="burro" onLeave={onLeave} note={`Rodada ${s.round} · valores ${[...s.ranks].sort((a, b) => a - b).map(rankLabel).join(' ')}`} />
      <div className="opponents">
        {others.map((p) => (
          <Opponent
            key={p.id} name={p.name} cards={p.hand} styles={styles} active={false} detail={<Letters s={s} p={p} />}
            badge={store.lobby.find((l) => l.id === p.id)?.away ? 'caiu' : s.phase === 'reaction' && s.reactions[p.id] !== undefined ? <><Icon name="hand" /><span className="sr">deu o sinal</span></> : s.phase === 'passing' && s.selections[p.id] ? 'pronto' : null}
          />
        ))}
      </div>

      <section className="felt" data-drop="pass">
        {me && !s.rules.calm && <CenterButton s={s} reacted={reacted} holder={holder} onSignal={signal} />}
        {(!me || s.rules.calm) && <p className="calm-note">{s.rules.calm ? 'Modo calmo: a quadra fecha a rodada sozinha' : 'As cartas estão na mesa'}</p>}
        {me && <p className="status" role="status" data-mine={holder}>{status}</p>}
        {s.stock.length > 0 && <p className="stock-note">{s.stock.length} cartas girando no monte</p>}
      </section>

      {me ? (
        <section className="mine" data-drop="hand">
          <div className="mine-head"><strong>{me.name}</strong><Letters s={s} p={me} /></div>
          <Hand
            cards={me.hand} styles={styles} selected={sent ?? picked} onSelect={select} onReorder={() => undefined}
            onDropOn={(id, target) => target === 'pass' && s.phase === 'passing' && pass(id)}
          />
          <div className="actions">
            {sent ? <button className="btn quiet" disabled={s.phase !== 'passing'} onClick={() => act({ t: 'pass', cardId: null })}>Trocar de ideia</button>
              : <button className="btn primary" disabled={!picked || (s.phase !== 'passing' && !quiet)} onClick={() => picked && pass(picked)}>Passar para {left?.name}</button>}
          </div>
        </section>
      ) : (
        <PhoneBar name={nextHuman?.name ?? null} onTake={() => nextHuman && takePhone(nextHuman.id)} />
      )}

      {passPlay && s.phase === 'reaction' && <ReactionPads s={s} onReact={(id) => act({ t: 'react', ms: performance.now() - reactOpensAt }, id)} />}
      {s.phase === 'roundEnd' && <RoundEnd s={s} viewer={passPlay ? null : viewer} onLeave={onLeave} />}
    </main>
  );
}

function RoundEnd({ s, viewer, onLeave }: { s: BurroState; viewer: string | null; onLeave(): void }) {
  const styles = useGame((x) => x.styles);
  const r = s.result!;
  const get = (id: string | null) => s.players.find((p) => p.id === id);
  const loser = get(r.loserId);
  const you = loser?.id === viewer;
  const name = you ? 'Você' : loser?.name;
  const letter = loser && s.rules.word[loser.letters - 1];
  const title = !loser ? 'Todo mundo fechou junto' : s.matchLoser ? `${name} é o Burro da mesa!` : `${name} levou a letra ${letter}`;
  const why = r.reason === 'sinal-falso' ? 'Deu o sinal sem ter quadra.'
    : r.reason === 'calmo' ? 'Era quem estava mais longe de fechar.'
    : r.tieBreak === 'tolerancia' ? 'Empate na reação: entre pessoa e bot, perde o bot.'
    : r.tieBreak === 'assento' ? 'Empate na reação: perdeu quem estava mais longe do sinal.' : loser && s.burned.includes(loser.id) ? 'Queimou a largada.' : s.players.length === 2 ? `${get(s.signalBy)?.name} fechou a quadra e deu o sinal primeiro.` : 'Foi o último a reagir.';
  return (
    <Sheet title={title}>
      {loser && <p>{why}</p>}
      {r.quadraIds.map((id) => <div key={id} className="quadra"><span>{id === viewer ? 'Sua quadra' : `Quadra de ${get(id)?.name}`}</span><div className="meld">{[...get(id)!.hand].sort(byRank).map((c) => <CardFace key={c.id} card={c} styleId={styles[c.deck]} />)}</div></div>)}
      <ul className="scores">
        {(r.order.length ? r.order.map((o) => get(o.playerId)!) : s.players).map((p) => {
          const ms = r.order.find((o) => o.playerId === p.id)?.ms;
          return <li key={p.id} data-loser={p.id === r.loserId}><span>{p.name}</span>{r.order.length > 0 && <em>{ms === 0 ? 'deu o sinal' : ms == null ? 'não deu tempo' : `${(ms / 1000).toFixed(2)} s`}</em>}<Letters s={s} p={p} /></li>;
        })}
      </ul>
      <NextButton over={!!s.matchLoser} onLeave={onLeave} />
    </Sheet>
  );
}
