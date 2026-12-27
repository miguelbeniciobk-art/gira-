import { useState } from 'react';
import type { Session, Settings, TestKind } from '../../../server/src/types';
import { socket } from '../socket';

const TESTS: [TestKind, string][] = [
  ['gift', 'Presente'], ['combo', 'Combo 5x'], ['follow', 'Seguidor'], ['like', 'Curtidas'], ['chat', 'Chat'], ['share', 'Compart.'],
];

/** Só envia ao sair do campo ou apertar Enter, para não gravar valores pela metade. */
function CommitInput({ value, onCommit, ...rest }: { value: number; onCommit: (v: number) => void; min: number; max?: number }) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    const next = Number(draft);
    if (draft !== null && draft !== '' && next >= rest.min && next <= (rest.max ?? Infinity)) onCommit(next);
    setDraft(null);
  };
  return <input type="number" {...rest} value={draft ?? value} onChange={(e) => setDraft(e.target.value)}
    onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') commit(); }} />;
}

export function OverlayColumn({ settings: { goal }, session, onChange }: {
  settings: Settings; session: Session; onChange: (patch: Partial<Settings>) => void;
}) {
  const [copied, setCopied] = useState(false);
  const url = `${location.origin}/overlay`;
  const copy = async () => {
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <section>
      <h2>Overlay</h2>
      <p className="hint">Cole no OBS como Fonte de navegador, 1920 × 1080.</p>
      <div className="row"><code>{url}</code><button type="button" onClick={copy}>{copied ? 'Copiado' : 'Copiar'}</button></div>

      <h2>Meta</h2>
      <label>Título<input value={goal.title} maxLength={80} onChange={(e) => onChange({ goal: { ...goal, title: e.target.value } })} /></label>
      <div className="row">
        <label>Atual<CommitInput min={0} value={session.goalCurrent} onCommit={(v) => socket.emit('goal:set', v)} /></label>
        <label>Alvo<CommitInput min={1} max={1e9} value={goal.target} onCommit={(target) => onChange({ goal: { ...goal, target } })} /></label>
      </div>
      <p className="hint">A meta avança pelas regras com a ação “Somar na meta”.</p>

      <h2>Top apoiadores</h2>
      {session.top.length === 0 ? <p className="empty">Ninguém enviou presentes ainda.</p> : (
        <ol className="top">{session.top.map(({ user, diamonds }) => (
          <li key={user.id}><span>{user.nickname}</span><b>{diamonds.toLocaleString('pt-BR')}</b></li>
        ))}</ol>
      )}
      <button type="button" onClick={() => { if (confirm('Zerar contadores, apoiadores e feed desta live? A meta não muda.')) socket.emit('session:reset'); }}>Zerar sessão</button>

      <h2>Testar</h2>
      <p className="hint">Dispara as regras sem contar na meta nem nos apoiadores.</p>
      <div className="chips">{TESTS.map(([kind, label]) => (
        <button key={kind} type="button" onClick={() => socket.emit('test:event', kind)}>{label}</button>
      ))}</div>
    </section>
  );
}
