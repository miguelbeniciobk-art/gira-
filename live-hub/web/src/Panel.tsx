import { AudioColumn } from './components/AudioColumn';
import { ConnectionBar } from './components/ConnectionBar';
import { Feed } from './components/Feed';
import { OverlayColumn } from './components/OverlayColumn';
import { RulesColumn } from './components/RulesColumn';
import { useAudioUnlock, usePanelAudio } from './audio/useAudio';
import { useLive } from './useLive';
import './panel.css';

export default function Panel() {
  const { online, data, saveSettings, error, setError } = useLive();
  const audio = useAudioUnlock();
  usePanelAudio(data?.settings, audio, data?.sounds);

  if (!data) return <p className="loading">Conectando ao servidor local…</p>;
  const { settings, sounds, gifts, feed, session, status } = data;

  return (
    <div className="panel">
      <ConnectionBar settings={settings} status={status} session={session} onError={setError} />
      {!online && <p className="notice danger" role="alert">Sem contato com o servidor local. Verifique se o terminal ainda está aberto.</p>}
      {audio === 'locked' && <p className="notice">Clique em qualquer lugar para ativar sons e voz.</p>}
      {audio === 'waiting' && <p className="notice">O áudio está tocando em outra aba do painel. Feche-a para ouvir por aqui.</p>}
      {error && (
        <p className="notice danger" role="alert">{error} <button type="button" onClick={() => setError('')}>Fechar</button></p>
      )}
      <main>
        <Feed events={feed} />
        <RulesColumn rules={settings.rules} sounds={sounds} gifts={gifts} onChange={(rules) => saveSettings({ rules })} />
        <AudioColumn settings={settings} sounds={sounds} onChange={saveSettings} onError={setError} />
        <OverlayColumn settings={settings} session={session} onChange={saveSettings} />
      </main>
    </div>
  );
}
