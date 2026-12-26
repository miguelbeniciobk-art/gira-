import { useState } from 'react';
import { CardBack, CardFace } from '../components/PlayingCard';
import { IconButton, Segmented, Toggle } from '../components/ui';
import { DECK_PRESETS, presetById } from '../data/copagPresets';
import { HIGH_RANKS, planBurro } from '../engine/burroEngine';
import { MAX_DECKS, rankLabel } from '../engine/deck';
import { checkPifeSetup } from '../engine/pifeEngine';
import { BOT_LEVELS, type BotLevel, type Card } from '../engine/types';
import { useGame } from '../store/gameStore';
import { activeStyles, GAME_NAME, publicName, usualDecks, type Setup } from '../store/setup';

const SAMPLE: Card[] = [
  { id: 'a', deck: 0, rank: 1, suit: 'S' },
  { id: 'b', deck: 0, rank: 10, suit: 'H' },
  { id: 'c', deck: 0, rank: 13, suit: 'C' },
];
const nums = (...n: number[]) => n.map((value) => ({ value, label: String(value) }));

const LEVEL_HINT: Record<BotLevel, string> = {
  casual: 'Distraído: joga no palpite e demora a reagir.',
  esperto: 'Joga certinho e não deixa passar vitória.',
  craque: 'Faz as contas do que ainda pode sair e reage rápido.',
};

type Patch = (p: Partial<Setup>) => void;

function Players({ setup, patch }: { setup: Setup; patch: Patch }) {
  const profiles = useGame((s) => s.profiles);
  const rivals = setup.bots.slice(1, setup.players);
  const level = rivals.every((b) => b === rivals[0]) ? rivals[0] : '';
  const isBot = (i: number) => setup.mode === 'bots' && i > 0;
  const names = setup.mode === 'wifi' ? 1 : setup.players;
  return (
    <section>
      <h2>Quem joga</h2>
      <Segmented
        label="Tipo de mesa" value={setup.mode} onChange={(mode) => patch({ mode })}
        options={[{ value: 'bots', label: 'Contra o jogo' }, { value: 'passa', label: 'Passa e joga' }, { value: 'wifi', label: 'Wi-Fi' }]}
      />
      <div className="field"><span>Jogadores</span><Segmented label="Jogadores" value={setup.players} options={nums(2, 3, 4)} onChange={(players) => patch({ players, decks: usualDecks(setup.game, players) })} /></div>
      <DeckCount setup={setup} patch={patch} />
      {setup.mode === 'bots' && (
        <div className="field"><span>Dificuldade</span>
          <Segmented<BotLevel | ''> label="Dificuldade" value={level} options={BOT_LEVELS} onChange={(l) => l && patch({ bots: setup.bots.map(() => l) })} />
          <p className="hint">{level ? LEVEL_HINT[level] : 'Cada adversário com o seu nível.'} Joga sem internet.</p>
        </div>
      )}
      <ul className="seats">
        {Array.from({ length: names }, (_, i) => (
          <li key={i}>
            <input
              id={`nome-${i}`} list={isBot(i) ? undefined : 'nomes'} aria-label={`Nome do jogador ${i + 1}`} maxLength={14} value={isBot(i) ? setup.botNames[i] : setup.mode === 'bots' ? setup.names[i] : publicName(setup.names[i], '')}
              placeholder={setup.mode === 'wifi' ? 'Seu nome' : `Jogador ${i + 1}`}
              onChange={(e) => patch({ [isBot(i) ? 'botNames' : 'names']: (isBot(i) ? setup.botNames : setup.names).map((n, j) => (j === i ? e.target.value : n)) })}
            />
            {setup.mode === 'bots' && i > 0 && (
              <Segmented
                label={`Nível do bot ${setup.botNames[i]}`} value={setup.bots[i]}
                options={BOT_LEVELS}
                onChange={(k) => patch({ bots: setup.bots.map((b, j) => (j === i ? k : b)) })}
              />
            )}
          </li>
        ))}
      </ul>
      <datalist id="nomes">{profiles.map((n) => <option key={n} value={n} />)}</datalist>
      {setup.mode === 'wifi' && <p className="hint">Os outros entram pelos celulares deles, no mesmo Wi-Fi. Lugar que sobrar vira bot.</p>}
    </section>
  );
}

/** Quantos baralhos vão para a mesa: acompanha o número de jogadores, mas quem manda é a pessoa. */
function DeckCount({ setup, patch }: { setup: Setup; patch: Patch }) {
  const pife = checkPifeSetup(setup.players, setup.decks, setup.pife.wildMode);
  const burro = planBurro(setup.players, { ...setup.burro, decks: setup.decks });
  const status = setup.game === 'pife' ? pife : setup.game === 'vinte' ? { level: 'ok', message: `${setup.decks * 52} cartas, embaralhadas de novo a cada rodada.` } : { level: burro.ok ? 'ok' : 'erro', message: burro.message };
  return (
    <>
      <div className="field"><span>Baralhos</span><Segmented label="Quantidade de baralhos" value={setup.decks} options={nums(1, 2, 3, 4)} onChange={(decks) => patch({ decks })} /></div>
      <div className={`check ${status.level}`} role="status">
        <p>{status.message}</p>
        {setup.game === 'pife' && pife.level !== 'ok' && (
          <button className="btn small" onClick={() => patch({ decks: Math.min(MAX_DECKS, pife.suggested) })}>Auto-ajustar baralhos</button>
        )}
      </div>
    </>
  );
}

function Decks({ setup, patch }: { setup: Setup; patch: Patch }) {
  const [slot, setSlot] = useState(0);
  const current = setup.uniform ? 0 : Math.min(slot, setup.decks - 1);
  const preset = presetById(setup.styles[current]);
  const choose = (id: string) => patch({ styles: setup.styles.map((s, i) => (setup.uniform || i === current ? id : s)) });
  return (
    <section>
      <h2>Verso das cartas</h2>
      {setup.decks > 1 && <Toggle label="Mesmo verso em todos" hint="Desligado, cada baralho tem o seu" checked={setup.uniform} onChange={(uniform) => patch({ uniform })} />}
      <div className="deck-preview">
        <div className="stack">
          {activeStyles(setup).map((id, i) => (
            <button key={i} aria-label={`Baralho ${i + 1}: ${presetById(id).name}`} aria-pressed={i === current && !setup.uniform} onClick={() => setSlot(i)}><CardBack styleId={id} /></button>
          ))}
        </div>
        <div className="faces">{SAMPLE.map((s) => <CardFace key={s.id} card={s} styleId={preset.id} />)}</div>
        <p><b>{preset.name}</b>{preset.note} · {preset.size.w} × {preset.size.h} mm</p>
      </div>
      <div className="presets" role="radiogroup" aria-label={setup.uniform || setup.decks === 1 ? 'Verso' : `Verso do baralho ${current + 1}`}>
        {DECK_PRESETS.map((p) => (
          <button key={p.id} role="radio" aria-checked={p.id === preset.id} onClick={() => choose(p.id)}><CardBack styleId={p.id} /><span>{p.name}</span></button>
        ))}
      </div>
    </section>
  );
}

function PifeRulesForm({ setup, patch }: { setup: Setup; patch: Patch }) {
  const r = setup.pife;
  const set = (p: Partial<Setup['pife']>) => patch({ pife: { ...r, ...p } });
  return (
    <section>
      <h2>Regras da casa</h2>
      <div className="field"><span>Curinga</span><Segmented label="Curinga" value={r.wildMode} onChange={(wildMode) => set({ wildMode })} options={[{ value: 'sem', label: 'Sem' }, { value: 'coringa', label: 'Coringa' }, { value: 'vira', label: 'Vira' }]} /></div>
      <div className="field"><span>Partida</span><Segmented label="Partida" value={r.mode} onChange={(mode) => set({ mode })} options={[{ value: 'avulsa', label: 'Avulsa' }, { value: 'vidas', label: 'Vidas' }, { value: 'pontos', label: 'Pontos' }]} /></div>
      {r.mode !== 'avulsa' && <div className="field"><span>{r.mode === 'vidas' ? 'Vidas de cada um' : 'Pontos para vencer'}</span><Segmented label="Meta" value={r.target} options={nums(3, 5, 7)} onChange={(target) => set({ target })} /></div>}
      <Toggle label="Trinca com naipes diferentes" hint="Desligado, vale naipe repetido de outro baralho" checked={r.distinctSuits} onChange={(distinctSuits) => set({ distinctSuits })} />
      <Toggle label="Ás também depois do K" hint="Q-K-A fecha sequência" checked={r.aceHigh} onChange={(aceHigh) => set({ aceHigh })} />
      <Toggle label="Vitória automática" hint="Fechou o jogo, a mesa já mostra que ganhou" checked={r.autoKnock} onChange={(autoKnock) => set({ autoKnock })} />
      <Toggle label="Cortar no descarte" hint="Bater fora da vez com a carta do lixo" checked={r.cutOnDiscard} onChange={(cutOnDiscard) => set({ cutOnDiscard })} />
    </section>
  );
}

function BurroRulesForm({ setup, patch }: { setup: Setup; patch: Patch }) {
  const r = setup.burro;
  const set = (p: Partial<Setup['burro']>) => patch({ burro: { ...r, ...p } });
  return (
    <section>
      <h2>Regras da casa</h2>
      <div className="field"><span>Valores na mesa</span>
        <Segmented label="Valores" value={r.deckMode} onChange={(deckMode) => set({ deckMode })} options={[{ value: 'sorteio', label: 'Sorteio' }, { value: 'auto', label: 'A K Q J' }, { value: 'escolha', label: 'Escolher' }, { value: 'estendido', label: 'Estendido' }]} />
      </div>
      {r.deckMode === 'escolha' && (
        <div className="ranks" role="group" aria-label="Valores escolhidos">
          {HIGH_RANKS.map((k) => (
            <button key={k} aria-pressed={r.ranks.includes(k)} onClick={() => set({ ranks: r.ranks.includes(k) ? r.ranks.filter((x) => x !== k) : [...r.ranks, k] })}>{rankLabel(k)}</button>
          ))}
        </div>
      )}
      <div className="field"><span>Palavra</span><Segmented label="Palavra" value={r.word} onChange={(word) => set({ word })} options={[{ value: 'BURRO', label: 'BURRO' }, { value: 'BURRINHO', label: 'BURRINHO' }]} /></div>
      <Toggle label="Modo calmo" hint="Sem gesto final: a quadra encerra a rodada" checked={r.calm} onChange={(calm) => set({ calm })} />
      {!r.calm && (
        <>
          <div className="field"><span>Sinal</span><Segmented label="Sinal" value={r.signal} onChange={(signal) => set({ signal })} options={[{ value: 'centro', label: 'Bater na mesa' }, { value: 'discreto', label: 'Discreto' }, { value: 'em-pe', label: 'Em pé' }]} /></div>
          <p className="hint">{r.signal === 'centro' ? 'Toque no centro da mesa.' : r.signal === 'discreto' ? 'Sem barulho nem aviso: repare nos outros e segure o centro.' : 'Arraste o centro para cima para levantar antes de o tempo acabar.'}</p>
          <div className="field"><span>Tempo para reagir</span><Segmented label="Tempo" value={r.windowMs} onChange={(windowMs) => set({ windowMs })} options={[{ value: 2000, label: '2 s' }, { value: 3000, label: '3 s' }, { value: 5000, label: '5 s' }]} /></div>
          <div className="field"><span>Tolerância no empate</span><Segmented label="Tolerância" value={r.toleranceMs} onChange={(toleranceMs) => set({ toleranceMs })} options={[{ value: 0, label: 'Zero' }, { value: 80, label: 'Normal' }, { value: 200, label: 'Folgada' }]} /></div>
        </>
      )}
    </section>
  );
}

function VinteRulesForm({ setup, patch }: { setup: Setup; patch: Patch }) {
  return (
    <section>
      <h2>Regras da casa</h2>
      <div className="field"><span>Rodadas para vencer</span><Segmented label="Rodadas para vencer" value={setup.vinte.target} options={nums(1, 3, 5, 10)} onChange={(target) => patch({ vinte: { target } })} /></div>
      <p className="hint">Quem chega mais perto de 21, sem passar, leva a rodada. Sem banca e sem aposta.</p>
    </section>
  );
}

export function SetupScreen() {
  const { setup, patchSetup, go, startLocal, hostTable, notify } = useGame();
  const [busy, setBusy] = useState(false);
  const blocked =
    setup.game === 'vinte' ? false : setup.game === 'pife'
      ? checkPifeSetup(setup.players, setup.decks, setup.pife.wildMode).level === 'erro'
      : !planBurro(setup.players, { ...setup.burro, decks: setup.decks }).ok;
  const start = async () => {
    if (setup.mode !== 'wifi') return startLocal();
    setBusy(true);
    await hostTable().catch((e: Error) => notify(e.message));
    setBusy(false);
  };
  return (
    <main className="setup">
      <header><IconButton icon="back" label="Voltar" onClick={() => go('hub')} /><h1>{setup.game === 'pife' ? 'Pife Mineiro' : GAME_NAME[setup.game]}</h1></header>
      <Players setup={setup} patch={patchSetup} />
      <Decks setup={setup} patch={patchSetup} />
      {setup.game === 'pife' ? <PifeRulesForm setup={setup} patch={patchSetup} /> : setup.game === 'vinte' ? <VinteRulesForm setup={setup} patch={patchSetup} /> : <BurroRulesForm setup={setup} patch={patchSetup} />}
      <footer><button className="btn primary" disabled={blocked || busy} onClick={start}>{setup.mode === 'wifi' ? (busy ? 'Abrindo a mesa…' : 'Abrir mesa no Wi-Fi') : 'Distribuir as cartas'}</button></footer>
    </main>
  );
}
