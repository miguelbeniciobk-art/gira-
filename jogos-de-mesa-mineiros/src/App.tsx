import { useEffect, useState } from 'react';
import { Toast } from './components/ui';
import { tableHere } from './net/lan';
import { BurroTableScreen } from './screens/BurroTableScreen';
import { HistoryScreen } from './screens/HistoryScreen';
import { LoginScreen } from './screens/LoginScreen';
import { HubScreen } from './screens/HubScreen';
import { JoinScreen } from './screens/JoinScreen';
import { LobbyScreen } from './screens/LobbyScreen';
import { PifeTableScreen } from './screens/PifeTableScreen';
import { SetupScreen } from './screens/SetupScreen';
import { EscopaTableScreen } from './screens/EscopaTableScreen';
import { TrucoTableScreen } from './screens/TrucoTableScreen';
import { VinteTableScreen } from './screens/VinteTableScreen';
import { useGame } from './store/gameStore';

export function App() {
  const screen = useGame((s) => s.screen);
  const game = useGame((s) => s.state?.game);
  const [askLeave, setAskLeave] = useState(false);

  // A pergunta de sair não sobrevive à mesa que acabou.
  useEffect(() => setAskLeave(false), [screen]);

  // Quem chegou pelo QR code cai direto na tela de entrar.
  useEffect(() => {
    void tableHere().then((host) => {
      const s = useGame.getState();
      if (!host) return;
      useGame.setState({ lastTable: host, invited: true });
      if (s.screen === 'hub') {
        s.go('join');
      }
    });
  }, []);

  // Botão voltar do Android: volta uma tela, e no meio do jogo pergunta antes.
  useEffect(() => {
    if (screen === 'hub' || screen === 'login') return;
    history.pushState({ screen }, '');
    const onBack = () => {
      if (screen === 'table' || screen === 'lobby') {
        history.pushState({ screen }, '');
        setAskLeave(true);
      } else useGame.getState().go('hub');
    };
    window.addEventListener('popstate', onBack);
    return () => window.removeEventListener('popstate', onBack);
  }, [screen]);

  return (
    <>
      {screen === 'login' && <LoginScreen />}
      {screen === 'history' && <HistoryScreen />}
      {screen === 'hub' && <HubScreen />}
      {screen === 'setup' && <SetupScreen />}
      {screen === 'join' && <JoinScreen />}
      {screen === 'lobby' && <LobbyScreen onLeave={() => setAskLeave(true)} />}
      {screen === 'table' && game === 'pife' && <PifeTableScreen onLeave={() => setAskLeave(true)} />}
      {screen === 'table' && game === 'mineiro' && <BurroTableScreen onLeave={() => setAskLeave(true)} />}
      {screen === 'table' && game === 'vinte' && <VinteTableScreen onLeave={() => setAskLeave(true)} />}
      {screen === 'table' && game === 'escopa' && <EscopaTableScreen onLeave={() => setAskLeave(true)} />}
      {screen === 'table' && game === 'truco' && <TrucoTableScreen onLeave={() => setAskLeave(true)} />}
      {askLeave && (screen === 'table' || screen === 'lobby') && (
        <div className="veil" role="dialog" aria-modal="true" aria-labelledby="sair-t">
          <div className="sheet">
            <h2 id="sair-t">Sair da mesa?</h2>
            <p>A partida em andamento se perde. O placar da sessão fica.</p>
            <div className="row">
              <button className="btn quiet" onClick={() => setAskLeave(false)}>Continuar jogando</button>
              <button className="btn danger" onClick={() => { setAskLeave(false); useGame.getState().leave(); }}>Sair</button>
            </div>
          </div>
        </div>
      )}
      <Toast />
    </>
  );
}
