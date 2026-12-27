import { useEffect, useState, type FormEvent } from 'react';
import type { ConnectionState, ConnectionStatus, ProviderName, Session, Settings } from '../../../server/src/types';
import { socket } from '../socket';

const LABELS: Record<ConnectionState, string> = {
  idle: 'Desconectado', connecting: 'Conectando', connected: 'Conectado', reconnecting: 'Reconectando',
  offline: 'Offline', rate_limited: 'Limite atingido', blocked: 'Bloqueado', error: 'Erro',
};

function Countdown({ until }: { until: number }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const seconds = Math.max(0, Math.ceil((until - now) / 1000));
  return <> Nova tentativa em {seconds >= 60 ? `${Math.floor(seconds / 60)}min ${seconds % 60}s` : `${seconds}s`}.</>;
}

export function ConnectionBar({ settings, status, session, onError }: {
  settings: Settings; status: ConnectionStatus; session: Session; onError: (message: string) => void;
}) {
  const [username, setUsername] = useState(settings.username);
  const [provider, setProvider] = useState<ProviderName>(settings.provider);
  const active = status.state !== 'idle' && status.state !== 'error';

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (active) return void socket.emit('live:disconnect');
    socket.emit('live:connect', { username: username || (provider === 'simulator' ? 'simulador' : ''), provider },
      (result) => onError(result.ok ? '' : result.error));
  };

  return (
    <header>
      <form onSubmit={submit}>
        <h1>Live Hub</h1>
        <input aria-label="Usuário do TikTok" placeholder="@username" value={username} disabled={active}
          spellCheck={false} onChange={(e) => setUsername(e.target.value)} />
        <select aria-label="Origem dos eventos" value={provider} disabled={active}
          onChange={(e) => setProvider(e.target.value as ProviderName)}>
          <option value="tiktok">TikTok Live</option>
          <option value="simulator">Simulador</option>
        </select>
        <button type="submit" className={active ? '' : 'primary'}>{active ? 'Desconectar' : 'Conectar'}</button>
      </form>
      <p className={`status ${status.state}`} role="status">
        <strong>{LABELS[status.state]}</strong>
        <span>{status.message}{status.nextRetryAt && <Countdown key={status.nextRetryAt} until={status.nextRetryAt} />}</span>
      </p>
      <dl>
        {([['Assistindo', session.viewers], ['Curtidas', session.likes], ['Seguidores', session.followers],
          ['Compart.', session.shares], ['Moedas', session.diamonds]] as const).map(([label, value]) => (
          <div key={label}><dt>{label}</dt><dd>{value.toLocaleString('pt-BR')}</dd></div>
        ))}
      </dl>
    </header>
  );
}
