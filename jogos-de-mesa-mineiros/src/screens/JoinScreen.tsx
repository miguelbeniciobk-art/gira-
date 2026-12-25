import { useState } from 'react';
import { IconButton } from '../components/ui';
import { useGame } from '../store/gameStore';

export function JoinScreen() {
  const s = useGame();
  const [name, setName] = useState(s.profile ?? '');
  const [where, setWhere] = useState(s.lastTable);
  const busy = s.link === 'conectando';
  return (
    <main className="join">
      <header><IconButton icon="back" label="Voltar" onClick={() => (busy ? s.leave() : s.go('hub'))} /><h1>Entrar numa mesa</h1></header>
      <form onSubmit={(e) => { e.preventDefault(); s.joinTable(where, name.trim() || 'Visitante').catch((err: Error) => s.notify(err.message)); }}>
        <label htmlFor="meu-nome">Seu nome</label>
        <input id="meu-nome" value={name} maxLength={14} autoComplete="nickname" onChange={(e) => setName(e.target.value)} />
        <label htmlFor="mesa">Número da mesa</label>
        <input id="mesa" value={where} inputMode="decimal" required onChange={(e) => setWhere(e.target.value)} />
        <p className="hint">É o número grande no celular de quem abriu a mesa. O endereço completo também serve. Os dois precisam estar no mesmo Wi-Fi.</p>
        <button className="btn primary" disabled={busy}>{busy ? 'Procurando a mesa…' : 'Entrar'}</button>
      </form>
    </main>
  );
}
