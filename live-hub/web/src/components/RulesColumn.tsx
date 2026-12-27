import { useState } from 'react';
import type { Action, GiftInfo, Rule, Trigger } from '../../../server/src/types';

const TRIGGERS: Record<Trigger['type'], string> = {
  gift: 'Presente', follow: 'Novo seguidor', like: 'Curtidas', chat: 'Mensagem no chat', share: 'Compartilhamento', join: 'Entrada na live',
};
const ACTIONS: Record<Action['type'], string> = { sound: 'Tocar som', alert: 'Alerta no overlay', tts: 'Falar (TTS)', goal: 'Somar na meta' };

const newTrigger = (type: Trigger['type']): Trigger => {
  if (type === 'gift') return { type, gift: '', minDiamonds: 0 };
  if (type === 'like') return { type, every: 100 };
  if (type === 'chat') return { type, keyword: '' };
  return { type };
};
const newAction = (type: Action['type'], sounds: string[]): Action => {
  if (type === 'sound') return { type, file: sounds[0] ?? '', volume: 1 };
  if (type === 'alert') return { type, text: 'Valeu, {user}!', durationMs: 5000 };
  if (type === 'tts') return { type, text: 'Obrigado, {user}!' };
  return { type, amount: 1, per: 'event' };
};

function summarize(trigger: Trigger): string {
  switch (trigger.type) {
    case 'gift': return `${trigger.gift || 'Qualquer presente'}${trigger.minDiamonds ? `, ${trigger.minDiamonds}+ moedas` : ''}`;
    case 'like': return `A cada ${trigger.every} curtidas`;
    case 'chat': return trigger.keyword ? `Chat contém "${trigger.keyword}"` : 'Qualquer mensagem';
    default: return TRIGGERS[trigger.type];
  }
}

export function RulesColumn({ rules, sounds, gifts, onChange }: {
  rules: Rule[]; sounds: string[]; gifts: GiftInfo[]; onChange: (rules: Rule[]) => void;
}) {
  const [draft, setDraft] = useState<Rule | null>(null);

  if (draft) {
    return <RuleEditor key={draft.id} initial={draft} sounds={sounds} gifts={gifts} onCancel={() => setDraft(null)}
      onDelete={rules.some((r) => r.id === draft.id)
        ? () => { onChange(rules.filter((r) => r.id !== draft.id)); setDraft(null); } : undefined}
      onSave={(rule) => {
        onChange(rules.some((r) => r.id === rule.id) ? rules.map((r) => (r.id === rule.id ? rule : r)) : [...rules, rule]);
        setDraft(null);
      }} />;
  }
  return (
    <section>
      <h2>Regras
        <button type="button" onClick={() => setDraft({
          id: crypto.randomUUID(), name: '', enabled: true, cooldownMs: 0, trigger: newTrigger('gift'), actions: [newAction('alert', sounds)],
        })}>Nova regra</button>
      </h2>
      {rules.length === 0 && <p className="empty">Crie uma regra para reagir a presentes, seguidores ou curtidas.</p>}
      <ul className="rules">
        {rules.map((rule) => (
          <li key={rule.id} className={rule.enabled ? '' : 'off'}>
            <input type="checkbox" checked={rule.enabled} aria-label={`Ativar ${rule.name}`}
              onChange={() => onChange(rules.map((r) => (r.id === rule.id ? { ...r, enabled: !r.enabled } : r)))} />
            <button type="button" onClick={() => setDraft(rule)}>
              <b>{rule.name}</b>
              <span>{summarize(rule.trigger)}</span>
              <span>{rule.actions.map((a) => ACTIONS[a.type]).join(' + ')}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function RuleEditor({ initial, sounds, gifts, onSave, onCancel, onDelete }: {
  initial: Rule; sounds: string[]; gifts: GiftInfo[]; onSave: (rule: Rule) => void; onCancel: () => void; onDelete?: () => void;
}) {
  const [rule, setRule] = useState(initial);
  const { trigger } = rule;
  const setTrigger = (next: Trigger) => setRule({ ...rule, trigger: next });
  const setAction = (index: number, next: Action | null) =>
    setRule({ ...rule, actions: rule.actions.flatMap((a, i) => (i === index ? (next ? [next] : []) : [a])) });

  return (
    <section>
      <h2>{onDelete ? 'Editar regra' : 'Nova regra'}</h2>
      <form className="editor" onSubmit={(e) => { e.preventDefault(); onSave({ ...rule, name: rule.name.trim() || summarize(trigger) }); }}>
        <label>Nome<input value={rule.name} maxLength={80} placeholder={summarize(trigger)} onChange={(e) => setRule({ ...rule, name: e.target.value })} /></label>

        <fieldset>
          <legend>Quando</legend>
          <select aria-label="Gatilho" value={trigger.type} onChange={(e) => setTrigger(newTrigger(e.target.value as Trigger['type']))}>
            {Object.entries(TRIGGERS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          {trigger.type === 'gift' && <>
            <label>Presente
              <input list="gifts" value={trigger.gift} placeholder="qualquer um" onChange={(e) => setTrigger({ ...trigger, gift: e.target.value })} />
            </label>
            <datalist id="gifts">{gifts.map((g) => <option key={g.id} value={g.name}>{g.diamonds} moedas</option>)}</datalist>
            <label>Mínimo de moedas
              <input type="number" min={0} value={trigger.minDiamonds} onChange={(e) => setTrigger({ ...trigger, minDiamonds: Math.floor(+e.target.value) })} />
            </label>
          </>}
          {trigger.type === 'like' && <label>A cada quantas curtidas
            <input type="number" min={1} required value={trigger.every} onChange={(e) => setTrigger({ ...trigger, every: Math.floor(+e.target.value) })} />
          </label>}
          {trigger.type === 'chat' && <label>Contém o texto
            <input value={trigger.keyword} placeholder="qualquer mensagem" onChange={(e) => setTrigger({ ...trigger, keyword: e.target.value })} />
          </label>}
        </fieldset>

        {rule.actions.map((action, index) => (
          <fieldset key={index}>
            <legend>{ACTIONS[action.type]}</legend>
            {action.type === 'sound' && <>
              <select aria-label="Arquivo de som" required value={action.file} onChange={(e) => setAction(index, { ...action, file: e.target.value })}>
                {!sounds.includes(action.file) && <option value={action.file}>{action.file ? `${action.file} (não encontrado)` : 'Escolha um som'}</option>}
                {sounds.map((s) => <option key={s}>{s}</option>)}
              </select>
              <label>Volume <input type="range" min={0} max={1} step={0.05} value={action.volume} onChange={(e) => setAction(index, { ...action, volume: +e.target.value })} /></label>
            </>}
            {(action.type === 'alert' || action.type === 'tts') &&
              <input aria-label="Texto" required maxLength={200} value={action.text} onChange={(e) => setAction(index, { ...action, text: e.target.value })} />}
            {action.type === 'alert' && <label>Duração (segundos)
              <input type="number" min={1} max={30} required value={action.durationMs / 1000} onChange={(e) => setAction(index, { ...action, durationMs: Math.round(+e.target.value * 1000) })} />
            </label>}
            {action.type === 'goal' && <>
              <label>Quanto somar <input type="number" step="any" required value={action.amount} onChange={(e) => setAction(index, { ...action, amount: +e.target.value })} /></label>
              <select aria-label="Forma de somar" value={action.per} onChange={(e) => setAction(index, { ...action, per: e.target.value as 'event' | 'unit' })}>
                <option value="event">por evento</option>
                <option value="unit">por moeda ou curtida</option>
              </select>
            </>}
            {rule.actions.length > 1 && <button type="button" onClick={() => setAction(index, null)}>Remover ação</button>}
          </fieldset>
        ))}

        <select aria-label="Adicionar ação" value="" disabled={rule.actions.length >= 8}
          onChange={(e) => setRule({ ...rule, actions: [...rule.actions, newAction(e.target.value as Action['type'], sounds)] })}>
          <option value="" disabled>Adicionar ação…</option>
          {Object.entries(ACTIONS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <label>Intervalo mínimo entre disparos (segundos)
          <input type="number" min={0} max={3600} step="any" value={rule.cooldownMs / 1000} onChange={(e) => setRule({ ...rule, cooldownMs: Math.round(+e.target.value * 1000) })} />
        </label>
        <p className="hint">Nos textos: {'{user} {gift} {count} {diamonds} {comment}'}</p>
        <div className="row">
          <button type="submit" className="primary">Salvar regra</button>
          <button type="button" onClick={onCancel}>Cancelar</button>
          {onDelete && <button type="button" className="danger" onClick={onDelete}>Excluir</button>}
        </div>
      </form>
    </section>
  );
}
