import { CardBack, CardFace } from '../components/PlayingCard';
import { Icon, IconButton, MuteButton } from '../components/ui';
import type { Card } from '../engine/types';
import { rotateScreen } from '../lib/orientation';
import { useGame } from '../store/gameStore';
import { GAME_NAME } from '../store/setup';

const c = (rank: Card['rank'], suit: Card['suit']): Card => ({ id: `${rank}${suit}`, deck: 0, rank, suit });

export function HubScreen() {
  const { pickGame, go, session, resetSession, saved, resume, profile, history } = useGame();
  const scores = Object.entries(session);
  return (
    <main className="hub">
      <header>
        <button className="who" onClick={() => go('login')} aria-label={`Você entrou como ${profile}. Trocar de jogador`}><Icon name="user" /><b>{profile}</b><span>Trocar</span></button>
        <IconButton icon="rotate" label="Virar a tela" onClick={() => void rotateScreen()} />
        <MuteButton />
      </header>
      <div className="poster" aria-hidden="true">
        <CardBack styleId="boteco" />
        <CardBack styleId="157-azul" />
        <CardFace card={c(12, 'H')} styleId="157-vermelho" />
        <CardFace card={c(13, 'H')} styleId="157-vermelho" />
        <CardFace card={c(1, 'H')} styleId="157-vermelho" />
      </div>
      <h1>Jogos de Mesa Mineiros</h1>
      <nav>
        {saved && <button className="btn danger" onClick={resume}>Continuar a partida de {GAME_NAME[saved.state.game]}</button>}
        <button className="game" onClick={() => pickGame('pife')}><b>Pife Mineiro</b><span>Trincas e sequências, 9 cartas</span></button>
        <button className="game" onClick={() => pickGame('truco')}><b>Truco Mineiro</b><span>Zap, copas, espadilha e ouros</span></button>
        <button className="game" onClick={() => pickGame('escopa')}><b>Escopa</b><span>Some 15 e limpe a mesa</span></button>
        <button className="game" onClick={() => pickGame('mineiro')}><b>Burro</b><span>Siga o naipe e acabe com a mão</span></button>
        <button className="game" onClick={() => pickGame('vinte')}><b>21</b><span>Chegue perto sem estourar</span></button>
        <button className="btn quiet" onClick={() => go('join')}><Icon name="wifi" /> Entrar numa mesa por Wi-Fi</button>
        <button className="btn quiet" onClick={() => go('history')}>Histórico{history.length ? ` · ${history.length} ${history.length === 1 ? 'partida' : 'partidas'}` : ''}</button>
      </nav>
      {scores.length > 0 && (
        <section className="session">
          <h2>Placar da sessão</h2>
          <table>
            <thead><tr><th>Jogador</th><th>Pife</th><th>Truco</th><th>Escopa</th><th>21</th><th>Burro</th></tr></thead>
            <tbody>{scores.map(([name, s]) => <tr key={name}><td>{name}</td><td>{s.pife ?? 0}</td><td>{s.truco ?? 0}</td><td>{s.escopa ?? 0}</td><td>{s.vinte ?? 0}</td><td>{s.mineiro ?? 0}</td></tr>)}</tbody>
          </table>
          <p className="hint">Partidas ganhas. No Burro, as vezes em que ficou burro.</p>
          <button className="text-btn" onClick={resetSession}>Zerar placar</button>
        </section>
      )}
    </main>
  );
}
