/**
 * Página para a Fonte de navegador do OBS. `?show=alerts,goal,top` escolhe os elementos, o que permite
 * criar uma fonte para cada um e posicioná-las separadamente.
 */
import { useEffect, useState } from 'react';
import type { AlertCommand, Session, Settings, Snapshot, SoundCommand } from '../../../server/src/types';
import { soundPlayer } from '../audio/soundPlayer';
import { socket } from '../socket';
import './overlay.css';

const show = new Set((new URLSearchParams(location.search).get('show') ?? 'alerts,goal,top').split(','));
/** Em um pico, alertas velhos demais atrapalham mais do que ajudam. */
const MAX_ALERTS = 15;

export default function Overlay() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [alerts, setAlerts] = useState<AlertCommand[]>([]);
  const current = alerts[0];

  useEffect(() => {
    const onSnapshot = (s: Snapshot) => { setSettings(s.settings); setSession(s.session); };
    const onAlert = (alert: AlertCommand) => setAlerts((list) => (list.length < MAX_ALERTS ? [...list, alert] : list));
    const onSounds = () => soundPlayer.refresh();
    socket.on('snapshot', onSnapshot);
    socket.on('settings', setSettings);
    socket.on('session', setSession);
    socket.on('sounds', onSounds);
    if (show.has('alerts')) socket.on('alert', onAlert);
    if (socket.connected) socket.disconnect().connect();
    return () => {
      socket.off('snapshot', onSnapshot);
      socket.off('settings', setSettings);
      socket.off('session', setSession);
      socket.off('sounds', onSounds);
      socket.off('alert', onAlert);
    };
  }, []);

  // Um alerta por vez.
  useEffect(() => {
    if (!current) return;
    const timer = setTimeout(() => setAlerts((list) => list.slice(1)), current.durationMs);
    return () => clearTimeout(timer);
  }, [current]);

  // Só a fonte que mostra os alertas toca som; senão várias fontes tocariam em dobro.
  const playsAudio = settings?.audio.output === 'overlay' && show.has('alerts');
  const volume = settings?.audio.volume ?? 1;
  useEffect(() => soundPlayer.setVolume(volume), [volume]);
  useEffect(() => {
    if (!playsAudio) return;
    void soundPlayer.context.resume();
    const onSound = ({ file, volume }: SoundCommand) => { soundPlayer.play(file, volume).catch(console.warn); };
    const onStop = () => soundPlayer.stopAll();
    socket.on('sound', onSound);
    socket.on('stopSounds', onStop);
    return () => { socket.off('sound', onSound); socket.off('stopSounds', onStop); };
  }, [playsAudio]);

  if (!settings || !session) return null;
  const progress = Math.min(100, (session.goalCurrent / settings.goal.target) * 100);

  return (
    <div className="overlay">
      {current && (
        <div key={current.id} className="alert" style={{ animationDuration: `${current.durationMs}ms` }}>
          {current.image && <img src={current.image} alt="" referrerPolicy="no-referrer" onError={(e) => { e.currentTarget.hidden = true; }} />}
          <p>{current.text}</p>
        </div>
      )}
      {show.has('top') && session.top.length > 0 && (
        <div className="supporters">
          <h2>Top apoiadores</h2>
          <ol>{session.top.map(({ user, diamonds }) => (
            <li key={user.id}><span>{user.nickname}</span><b>{diamonds.toLocaleString('pt-BR')}</b></li>
          ))}</ol>
        </div>
      )}
      {show.has('goal') && (
        <div className="goal">
          <p><span>{settings.goal.title}</span><b>{session.goalCurrent.toLocaleString('pt-BR')} / {settings.goal.target.toLocaleString('pt-BR')}</b></p>
          <div className="track"><div style={{ width: `${progress}%` }} /></div>
        </div>
      )}
    </div>
  );
}
