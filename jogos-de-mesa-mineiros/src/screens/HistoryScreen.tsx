import { useMemo, useState } from 'react';
import { IconButton, Sheet } from '../components/ui';
import { useGame } from '../store/gameStore';
import { standings } from '../store/history';

const when = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const join = (names: string[]) => new Intl.ListFormat('pt-BR').format(names);

export function HistoryScreen() {
  const { history, go, clearHistory } = useGame();
  const [ask, setAsk] = useState(false);
  const rows = useMemo(() => standings(history), [history]);
  return (
    <main className="history">
      <header><IconButton icon="back" label="Voltar" onClick={() => go('hub')} /><h1>Histórico</h1></header>
      {history.length === 0 ? <p className="wait">Nenhuma partida terminada ainda. Jogue uma e ela aparece aqui.</p> : (
        <>
          <section>
            <h2>Quem ganhou mais</h2>
            <table>
              <thead><tr><th>Jogador</th><th>Pife ganhou</th><th>Pife perdeu</th><th>Burro escapou</th><th>Foi o Burro</th></tr></thead>
              <tbody>{rows.map((r) => <tr key={r.name}><td>{r.name}</td><td>{r.pifeWins}</td><td>{r.pifeLosses}</td><td>{r.burroSafe}</td><td>{r.burroLosses}</td></tr>)}</tbody>
            </table>
          </section>
          <section>
            <h2>Partidas</h2>
            <ol className="matches">
              {history.map((m, i) => {
                const rest = m.players.filter((p) => p.name !== m.decided).map((p) => p.name);
                return <li key={`${m.at}-${i}`}><b>{m.game === 'pife' ? `${m.decided} ganhou no Pife` : `${m.decided} foi o Burro`}</b><span>{when.format(m.at)} · {rest.length === 1 ? (m.game === 'pife' ? 'perdeu' : 'escapou') : m.game === 'pife' ? 'perderam' : 'escaparam'}: {join(rest)}</span></li>;
              })}
            </ol>
            <button className="text-btn" onClick={() => setAsk(true)}>Apagar histórico</button>
          </section>
        </>
      )}
      {ask && (
        <Sheet title="Apagar o histórico?" onClose={() => setAsk(false)}>
          <p>As {history.length} partidas guardadas neste aparelho somem de vez.</p>
          <div className="row"><button className="btn quiet" onClick={() => setAsk(false)}>Manter</button><button className="btn danger" onClick={() => { clearHistory(); setAsk(false); }}>Apagar</button></div>
        </Sheet>
      )}
    </main>
  );
}
