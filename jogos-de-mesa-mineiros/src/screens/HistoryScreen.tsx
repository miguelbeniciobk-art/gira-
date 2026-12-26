import { useMemo, useState } from 'react';
import { IconButton, Segmented, Sheet } from '../components/ui';
import { useGame } from '../store/gameStore';
import { decidedBy, namesLoser, standings } from '../store/history';
import { GAME_NAME, inGame, type GameId } from '../store/setup';

const GAMES: GameId[] = ['pife', 'mineiro', 'vinte', 'escopa', 'truco'];

const when = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const join = (names: string[]) => new Intl.ListFormat('pt-BR').format(names);

export function HistoryScreen() {
  const { history, go, clearHistory } = useGame();
  const [ask, setAsk] = useState(false);
  const [game, setGame] = useState<GameId | 'todos'>('todos');
  const rows = useMemo(() => standings(history, game === 'todos' ? undefined : game), [history, game]);
  const shown = history.filter((m) => game === 'todos' || m.game === game);
  return (
    <main className="history">
      <header><IconButton icon="back" label="Voltar" onClick={() => go('hub')} /><h1>Histórico</h1></header>
      {history.length === 0 ? <p className="wait">Nenhuma partida terminada ainda. Jogue uma e ela aparece aqui.</p> : (
        <>
          <section>
            <h2>Quem ganhou mais</h2>
            <Segmented<GameId | 'todos'> wrap label="Jogo" value={game} onChange={setGame} options={[{ value: 'todos', label: 'Todos' }, ...GAMES.map((g) => ({ value: g, label: GAME_NAME[g] }))]} />
            {rows.length === 0 && <p className="wait">Nenhuma partida de {game === 'todos' ? 'ninguém' : GAME_NAME[game]} com gente ainda.</p>}
            {rows.length > 0 && <table>
              <thead><tr><th>Jogador</th><th>Ganhou</th><th>Perdeu</th></tr></thead>
              <tbody>{rows.map((r) => <tr key={r.name}><td>{r.name}</td><td>{r.wins}</td><td>{r.losses}</td></tr>)}</tbody>
            </table>}
            {(game === 'todos' || namesLoser(game)) && <p className="hint">No Burro, ganha quem escapa e perde quem sobra com cartas.</p>}
          </section>
          <section>
            <h2>Partidas</h2>
            <ol className="matches">
              {shown.map((m, i) => {
                const rest = m.players.filter((p) => !decidedBy(m, p.name)).map((p) => p.name);
                return <li key={`${m.at}-${i}`}><b>{namesLoser(m.game) ? `${m.decided} foi o burro` : `${m.decided} ${m.winners ? 'ganharam' : 'ganhou'} ${inGame(m.game)}`}</b><span>{when.format(m.at)} · {rest.length === 1 ? (namesLoser(m.game) ? 'escapou' : 'perdeu') : namesLoser(m.game) ? 'escaparam' : 'perderam'}: {join(rest)}</span></li>;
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
