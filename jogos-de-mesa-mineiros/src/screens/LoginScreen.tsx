import { useState } from 'react';
import { IconButton } from '../components/ui';
import { useGame } from '../store/gameStore';

export function LoginScreen() {
  const { profiles, login, forgetProfile } = useGame();
  const [name, setName] = useState('');
  return (
    <main className="login">
      <h1>Quem vai jogar?</h1>
      {profiles.length > 0 && (
        <ul className="names">
          {profiles.map((p) => (
            <li key={p}><button className="btn quiet" onClick={() => login(p)}>{p}</button><IconButton icon="close" label={`Tirar ${p} da lista`} onClick={() => forgetProfile(p)} /></li>
          ))}
        </ul>
      )}
      <form onSubmit={(e) => { e.preventDefault(); login(name); }}>
        <label htmlFor="login-nome">{profiles.length ? 'Outro nome' : 'Seu nome'}</label>
        <input id="login-nome" value={name} maxLength={14} autoComplete="nickname" onChange={(e) => setName(e.target.value)} />
        <button className="btn primary" disabled={!name.trim()}>Entrar</button>
        <p className="hint">Use sempre o mesmo nome: é por ele que o histórico conta suas vitórias e derrotas.</p>
      </form>
    </main>
  );
}
