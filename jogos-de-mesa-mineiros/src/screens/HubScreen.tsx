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
        <button className="game" onClick={() => pickGame('burro')}><b>Burro</b><span>Junte a quadra e não seja o último</span></button>
        <button className="game" onClick={() => pickGame('vinte')}><b>21</b><span>Chegue perto sem estourar</span></button>
        <button className="btn quiet" onClick={() => go('join')}><Icon name="wifi" /> Entrar numa mesa por Wi-Fi</button>
        <button className="btn quiet" onClick={() => go('history')}>Histórico{history.length ? ` · ${history.length} ${history.length === 1 ? 'partida' : 'partidas'}` : ''}</button>
      </nav>
      {scores.length > 0 && (
        <section className="session">
          <h2>Placar da sessão</h2>
          <table>
            <thead><tr><th>Jogador</th><th>Pifes ganhos</th><th>21 ganhos</th><th>Vezes burro</th></tr></thead>
            <tbody>{scores.map(([name, s]) => <tr key={name}><td>{name}</td><td>{s.pife ?? 0}</td><td>{s.vinte ?? 0}</td><td>{s.burro ?? 0}</td></tr>)}</tbody>
          </table>
          <button className="text-btn" onClick={resetSession}>Zerar placar</button>
        </section>
      )}
    </main>
  );
}
