import { useEffect, useMemo, useState } from 'react';
import { Hand } from '../components/Hand';
import { CardBack, CardFace } from '../components/PlayingCard';
import { NextButton, Opponent, PhoneBar, TableHeader, thickness } from '../components/TableChrome';
import { Sheet } from '../components/ui';
import { useDrag } from '../components/useDrag';
import { cardLabel, rankLabel, suitSymbol } from '../engine/deck';
import { analyzeHand, isWild } from '../engine/melds';
import { arrangeHand, autoWin, canTryCut, currentPlayer, meldContext, pifeViewFor, topDiscard, type PifePlayer, type PifeState } from '../engine/pifeEngine';
import { levelLabel, type Card } from '../engine/types';
import { humansOf, isPassAndPlay, useGame, viewerOf } from '../store/gameStore';

/** Carta jogada na mesa nunca cai reta: o giro vem da própria carta, para não mudar a cada quadro. */
const tilt = (id: string) => {
  let h = 7;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) % 997;
  return `rotate(${(h % 13) - 6}deg) translate(${(h % 5) - 2}%, ${(h % 7) - 3}%)`;
};

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function scoreText(s: PifeState, p: PifePlayer) {
  if (p.eliminated) return 'Eliminado';
  if (p.out) return 'Fora da rodada';
  if (s.rules.mode === 'avulsa') return p.kind === 'human' ? 'Na mesa' : `Nível ${levelLabel(p.kind).toLowerCase()}`;
  return s.rules.mode === 'vidas' ? plural(p.score, 'vida', 'vidas') : plural(p.score, 'ponto', 'pontos');
}

export function PifeTableScreen({ onLeave }: { onLeave(): void }) {
  const store = useGame();
  const { act, styles, takePhone } = store;
  const viewer = viewerOf(store);
  const full = store.state as PifeState;
  const s = useMemo(() => pifeViewFor(full, viewer), [full, viewer]);
  const [picked, setPicked] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<'bater' | 'cortar' | null>(null);
  const [cutter, setCutter] = useState<string | null>(null);
  const [seenKnock, setSeenKnock] = useState<number | null>(null);
  const closeKnock = () => setSeenKnock(s.falseKnock?.seq ?? null);
  const [showPile, setShowPile] = useState(false);

  const me = s.players.find((p) => p.id === viewer) ?? null;
  const turn = currentPlayer(s);
  const myTurn = turn.id === viewer && s.phase !== 'roundEnd';
  const top = topDiscard(s);
  const selected = me?.hand.find((c) => c.id === picked) ?? null;
  const ctx = meldContext(s);
  const passPlay = isPassAndPlay(store);
  const hand = me?.hand;

  useEffect(() => { setPicked(null); setConfirm(null); }, [s.round, viewer, s.turn]);

  const inMeld = useMemo(() => {
    if (!hand?.length) return new Set<string>();
    const a = analyzeHand(hand, ctx);
    return new Set(a.arrange(a.full).melds.flatMap((m) => m.cards.map((c) => c.id)));
  }, [hand, s.wild, s.rules]);

  const discardCard = (id: string) => { act({ t: 'discard', cardId: id }); setPicked(null); };
  const stockDrag = useDrag({
    disabled: !myTurn || s.phase !== 'draw',
    onTap: () => act({ t: 'draw', from: 'stock' }),
    onDrop: (t) => (t === 'hand' || t.startsWith('card:')) && act({ t: 'draw', from: 'stock' }),
  });
  const pileDrag = useDrag({
    disabled: !myTurn || !(s.phase === 'draw' ? top : selected),
    onTap: () => (s.phase === 'draw' ? act({ t: 'draw', from: 'discard' }) : selected && discardCard(selected.id)),
    onDrop: (t) => s.phase === 'draw' && (t === 'hand' || t.startsWith('card:')) && act({ t: 'draw', from: 'discard' }),
  });
  // Modo inteligente é de cada aparelho: só muda a ordem em que a mão aparece aqui.
  const { smart, setSmart } = store;
  const shown = useMemo(() => {
    if (!smart || !hand) return hand ?? [];
    const by = new Map(hand.map((c) => [c.id, c]));
    return arrangeHand(s, hand, 'jogos').map((id) => by.get(id)!);
  }, [hand, smart, s.wild, s.rules]);
  const sort = (how: 'naipe' | 'valor') => {
    if (!me) return;
    setSmart(false);
    act({ t: 'order', ids: arrangeHand(s, me.hand, how) });
  };
  const toggleSmart = () => {
    // Ao desligar, a mão fica como está na tela.
    if (smart) act({ t: 'order', ids: shown.map((c) => c.id) });
    setSmart(!smart);
  };
  const reorder = (ids: string[]) => {
    if (smart) {
      setSmart(false);
      store.notify('Modo inteligente desligado: agora você arruma a mão.');
    }
    act({ t: 'order', ids });
  };

  const others = s.players.filter((p) => p.id !== viewer);
  const cutters = passPlay && !me ? humansOf(s).filter((p) => canTryCut(s, p.id)) : [];
  const mayCut = !!viewer && canTryCut(s, viewer);
  const nameOf = (id: string | null) => (id === viewer ? 'Você' : s.players.find((p) => p.id === id)?.name ?? '');

  let status: string;
  if (me?.out) status = me.eliminated ? 'Você foi eliminado. Acompanhe a mesa.' : 'Falsa batida: você está fora desta rodada.';
  else if (!myTurn) status = `Vez de ${turn.name}`;
  else if (s.phase === 'draw') status = top ? 'Sua vez: compre do monte ou pegue o lixo' : 'Sua vez: compre do monte';
  else if (autoWin(s, turn.id)) status = 'Fechou o jogo!';
  else status = selected ? `${cardLabel(selected)} escolhida` : 'Escolha a carta que vai sair';

  const drawnId = s.drawn?.cardId;
  const marks = (c: Card) => [inMeld.has(c.id) ? 'in-meld' : '', isWild(c, ctx) ? 'wild' : '', c.id === drawnId ? 'fresh' : ''].join(' ');

  return (
    <main className={`table pife${me ? '' : ' no-hand'}`}>
      <TableHeader
        title="Pife Mineiro" game="pife" onLeave={onLeave}
        note={`Rodada ${s.round}${s.rules.mode === 'avulsa' ? '' : ` · ${s.rules.mode === 'vidas' ? 'último de pé vence' : `até ${s.rules.target} pontos`}`}`}
      />
      <div className="opponents">
        {others.map((p) => (
          <Opponent key={p.id} name={p.name} cards={p.hand} styles={styles} active={turn.id === p.id && s.phase !== 'roundEnd'} out={p.out} detail={scoreText(s, p)} badge={store.lobby.find((l) => l.id === p.id)?.away ? 'caiu' : null} />
        ))}
      </div>

      <section className="felt">
        <div className="piles">
          <div className="pile-slot">
            <button className="pile" data-thick={thickness(s.stock.length)} aria-label={`Monte, ${s.stock.length} cartas`} data-live={myTurn && s.phase === 'draw'} {...stockDrag}>
              {s.stock.length > 0 ? <CardBack styleId={styles[s.stock[s.stock.length - 1].deck]} /> : <span className="empty">Vazio</span>}
            </button>
            <span>Monte · {s.stock.length}</span>
          </div>
          <div className="pile-slot">
            <button className="pile" data-drop="discard" aria-label={top ? `Lixo: ${cardLabel(top)}` : 'Lixo vazio'} data-live={myTurn && (s.phase === 'draw' ? !!top : !!selected)} {...pileDrag}>
              {top ? <>
                {s.discard.slice(-3, -1).map((c) => <span key={c.id} className="under" style={{ transform: tilt(c.id) }}><CardFace card={c} styleId={styles[c.deck]} /></span>)}
                <span key={top.id} className="over" style={{ transform: tilt(top.id) }}><CardFace card={top} styleId={styles[top.deck]} /></span>
              </> : <span className="empty">Lixo</span>}
            </button>
            <button className="text-btn" onClick={() => setShowPile(true)} disabled={!s.history.length}>Lixo · {s.discard.length}</button>
          </div>
          {s.vira && s.wild && (
            <div className="pile-slot vira">
              <div className="pile"><CardFace card={s.vira} styleId={styles[s.vira.deck]} /></div>
              <span>Curinga {rankLabel(s.wild.rank)}{suitSymbol(s.wild.suit)}</span>
            </div>
          )}
        </div>
        <p className="status" role="status" data-mine={myTurn}>{status}</p>
      </section>

      {me ? (
        <section className="mine" data-drop="hand">
          <div className="mine-head"><strong>{me.name}</strong><span>{scoreText(s, me)}</span>
            {!me.out && <div className="sorts">
              <button onClick={() => sort('naipe')} aria-label="Ordenar por naipe">Naipe</button>
              <button onClick={() => sort('valor')} aria-label="Ordenar por valor">Valor</button>
              <button onClick={toggleSmart} aria-pressed={smart} aria-label="Modo inteligente: agrupar sozinho">Inteligente</button>
            </div>}
          </div>
          <Hand
            cards={shown} styles={styles} selected={picked} marks={marks}
            onSelect={(id) => setPicked(picked === id ? null : id)}
            onReorder={reorder}
            onDropOn={(id, target) => target === 'discard' && (myTurn && s.phase === 'discard' ? discardCard(id) : store.notify(myTurn ? 'Compre uma carta antes.' : `Agora é a vez de ${turn.name}.`))}
          />
          <div className="actions">
            {!me.out && (myTurn ? (s.phase === 'draw' ? (
              <>
                <button className="btn quiet" disabled={!top} onClick={() => act({ t: 'draw', from: 'discard' })}>Pegar do lixo</button>
                <button className="btn primary" onClick={() => act({ t: 'draw', from: 'stock' })}>Comprar</button>
              </>
            ) : (
              <>
                {!s.rules.autoKnock && <button className="btn danger" onClick={() => setConfirm('bater')}>Bater</button>}
                <button className="btn primary" disabled={!selected} onClick={() => selected && discardCard(selected.id)}>Descartar</button>
              </>
            )) : s.rules.cutOnDiscard && (
              <button className="btn danger" disabled={!mayCut} onClick={() => { setCutter(viewer); setConfirm('cortar'); }}>{top ? `Cortar com ${cardLabel(top)}` : 'Cortar'}</button>
            ))}
          </div>
        </section>
      ) : (
        <PhoneBar name={turn.kind === 'human' ? turn.name : null} onTake={() => takePhone(turn.id)}>
          {cutters.length > 0 && <div className="cutters"><span>Vai cortar?</span>{cutters.map((p) => <button key={p.id} className="btn danger small" onClick={() => { setCutter(p.id); setConfirm('cortar'); }}>{p.name}</button>)}</div>}
        </PhoneBar>
      )}

      {confirm === 'bater' && (
        <Sheet title="Bater agora?" onClose={() => setConfirm(null)}>
          <p>{selected ? <>Você descarta <b>{cardLabel(selected)}</b> e mostra as outras nove.</> : 'Nenhuma carta escolhida para sair: as dez têm que encaixar.'} Se não fechar, é falsa batida.</p>
          <div className="row"><button className="btn quiet" onClick={() => setConfirm(null)}>Ainda não</button><button className="btn danger" onClick={() => { setConfirm(null); act({ t: 'knock', discardId: picked }); }}>Bater</button></div>
        </Sheet>
      )}
      {confirm === 'cortar' && top && cutter && canTryCut(s, cutter) && (
        <Sheet title={`Cortar com ${cardLabel(top)}?`} onClose={() => setConfirm(null)}>
          <p>{passPlay ? `${nameOf(cutter)} pega` : 'Você pega'} a carta do lixo e bate na hora. Se não fechar, é falsa batida.</p>
          <div className="row"><button className="btn quiet" onClick={() => setConfirm(null)}>Deixar passar</button><button className="btn danger" onClick={() => { setConfirm(null); act({ t: 'cut' }, cutter); }}>Cortar</button></div>
        </Sheet>
      )}
      {showPile && (
        <Sheet title="Últimos descartes" onClose={() => setShowPile(false)}>
          <ol className="pile-history">{[...s.history].reverse().map((h, i) => <li key={`${h.card.id}-${i}`}><CardFace card={h.card} styleId={styles[h.card.deck]} /><span>{nameOf(h.playerId)}</span></li>)}</ol>
        </Sheet>
      )}
      {s.falseKnock && s.falseKnock.seq !== seenKnock && s.phase !== 'roundEnd' && (
        <Sheet title={s.falseKnock.playerId === viewer ? 'Sua batida foi falsa' : `Falsa batida de ${nameOf(s.falseKnock.playerId)}`} onClose={closeKnock}>
          <FalseHand s={s} />
          <button className="btn primary" onClick={closeKnock}>Seguir o jogo</button>
        </Sheet>
      )}
      {s.phase === 'roundEnd' && s.result && <RoundEnd s={s} viewer={passPlay ? null : viewer} onLeave={onLeave} />}
    </main>
  );
}

function FalseHand({ s }: { s: PifeState }) {
  const styles = useGame((x) => x.styles);
  return (
    <>
      <p>As cartas não fecham{s.rules.mode === 'vidas' ? ': perde 1 vida' : s.rules.mode === 'pontos' ? ': perde 1 ponto' : ''} e fica fora da rodada.</p>
      <div className="false-hand">{s.falseKnock!.hand.map((c) => <CardFace key={c.id} card={c} styleId={styles[c.deck]} />)}</div>
    </>
  );
}

function RoundEnd({ s, viewer, onLeave }: { s: PifeState; viewer: string | null; onLeave(): void }) {
  const styles = useGame((x) => x.styles);
  const r = s.result!;
  const w = s.players.find((p) => p.id === r.winnerId);
  const you = w?.id === viewer;
  const who = you ? 'Você' : w?.name;
  const title = !w ? 'Rodada morta' : s.matchWinner && s.rules.mode !== 'avulsa' ? `${who} ganhou a partida!` : r.kind === 'corte' ? `${who} cortou e ganhou!` : r.kind === 'sobrou' ? `${who} levou a rodada` : `${who} ganhou!`;
  return (
    <Sheet title={title}>
      {!w && <p>O monte acabou vezes demais e ninguém bateu. Ninguém perde nada.</p>}
      {r.kind === 'sobrou' && <><p>Só sobrou um jogador na rodada. Última falsa batida: {s.players.find((p) => p.id === s.falseKnock?.playerId)?.name}.</p>{s.falseKnock && <FalseHand s={s} />}</>}
      <div className="melds">{r.melds.map((m, i) => <div key={i} className="meld">{m.cards.map((c) => <CardFace key={c.id} card={c} styleId={styles[c.deck]} />)}</div>)}</div>
      {s.rules.mode !== 'avulsa' && <ul className="scores">{s.players.map((p) => <li key={p.id}><span>{p.name}</span><b>{p.eliminated ? 'eliminado' : s.rules.mode === 'vidas' ? plural(p.score, 'vida', 'vidas') : plural(p.score, 'ponto', 'pontos')}</b></li>)}</ul>}
      <NextButton over={!!s.matchWinner} onLeave={onLeave} />
    </Sheet>
  );
}
