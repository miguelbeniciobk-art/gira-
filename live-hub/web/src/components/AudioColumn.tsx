import { useEffect, useState, useSyncExternalStore } from 'react';
import type { Settings } from '../../../server/src/types';
import { ttsQueue } from '../audio/ttsQueue';
import { socket } from '../socket';

type Props = { settings: Settings; sounds: string[]; onChange: (patch: Partial<Settings>) => void; onError: (message: string) => void };

export function AudioColumn(props: Props) {
  return <section><Soundboard {...props} /><Tts {...props} /></section>;
}

function Slider({ label, value, min = 0, max = 1, onChange }: { label: string; value: number; min?: number; max?: number; onChange: (v: number) => void }) {
  return (
    <label className="slider">{label}
      <input type="range" min={min} max={max} step={0.05} value={value} onChange={(e) => onChange(+e.target.value)} />
      <output>{max === 1 ? `${Math.round(value * 100)}%` : `${value.toFixed(2)}x`}</output>
    </label>
  );
}

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && target.matches('input:not([type=range]):not([type=checkbox]), textarea, select');

function Soundboard({ settings: { soundboard, audio }, sounds, onChange, onError }: Props) {
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      // Letras e números não disparam enquanto a pessoa digita; teclas F sempre disparam.
      if (isTyping(e.target) && !/^F\d+$/.test(e.key)) return;
      const pad = soundboard.find((p) => p.key && p.key.toLowerCase() === e.key.toLowerCase());
      if (!pad && e.key !== 'F8' && e.key !== 'F9') return;
      e.preventDefault(); // senão F5 recarregaria a página
      if (e.repeat) return;
      if (pad) { if (pad.file) socket.emit('sound:play', { file: pad.file, volume: pad.volume }); }
      else if (e.key === 'F9') ttsQueue.skip();
      else if (ttsQueue.getState().paused) ttsQueue.resume();
      else ttsQueue.pause();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [soundboard]);

  const upload = async (files: FileList | null) => {
    for (const file of files ?? []) {
      const response = await fetch(`/api/sounds/${encodeURIComponent(file.name)}`, { method: 'PUT', body: file }).catch(() => null);
      if (!response?.ok) {
        const body = await response?.json().catch(() => null);
        return onError(`${file.name}: ${body?.error ?? 'não foi possível enviar.'}`);
      }
    }
  };
  const setPad = (index: number, patch: Partial<Settings['soundboard'][number]>) =>
    onChange({ soundboard: soundboard.map((p, i) => (i === index ? { ...p, ...patch } : p)) });

  return <>
    <h2>Soundboard <button type="button" aria-pressed={editing} onClick={() => setEditing(!editing)}>{editing ? 'Concluir' : 'Editar'}</button></h2>
    {editing ? (
      <div className="pad-editor">
        {soundboard.map((pad, i) => (
          <div key={i}>
            <input aria-label="Tecla" title="Clique e pressione a tecla" readOnly value={pad.key} placeholder="tecla" onKeyDown={(e) => {
              if (e.key === 'Tab') return;
              e.preventDefault();
              e.stopPropagation();
              const clear = e.key === 'Backspace' || e.key === 'Delete';
              if (clear || /^(F\d+|.)$/.test(e.key)) setPad(i, { key: clear ? '' : e.key.toUpperCase() });
            }} />
            <input aria-label="Nome" value={pad.label} maxLength={40} onChange={(e) => setPad(i, { label: e.target.value })} />
            <select aria-label="Som" value={pad.file} onChange={(e) => setPad(i, { file: e.target.value })}>
              <option value="">sem som</option>
              {pad.file && !sounds.includes(pad.file) && <option value={pad.file}>{pad.file} (não encontrado)</option>}
              {sounds.map((s) => <option key={s}>{s}</option>)}
            </select>
            <input aria-label="Volume" type="range" min={0} max={1} step={0.05} value={pad.volume} onChange={(e) => setPad(i, { volume: +e.target.value })} />
            <button type="button" aria-label={`Remover ${pad.label || 'botão'}`} onClick={() => onChange({ soundboard: soundboard.filter((_, j) => j !== i) })}>×</button>
          </div>
        ))}
        <button type="button" disabled={soundboard.length >= 24}
          onClick={() => onChange({ soundboard: [...soundboard, { key: '', file: sounds[0] ?? '', label: 'Novo', volume: 1 }] })}>Adicionar botão</button>
      </div>
    ) : (
      <div className="pads">
        {soundboard.map((pad, i) => (
          <button key={i} type="button" disabled={!pad.file} onClick={() => socket.emit('sound:play', { file: pad.file, volume: pad.volume })}>
            <kbd>{pad.key || '–'}</kbd>{pad.label || pad.file}
          </button>
        ))}
      </div>
    )}
    <div className="row">
      <button type="button" onClick={() => socket.emit('sound:stopAll')}>Parar sons</button>
      <label className="button">Enviar MP3/WAV
        <input type="file" accept=".mp3,.wav,.ogg" multiple onChange={(e) => { const el = e.target; void upload(el.files).finally(() => { el.value = ''; }); }} />
      </label>
    </div>
    <Slider label="Volume geral" value={audio.volume} onChange={(volume) => onChange({ audio: { ...audio, volume } })} />
    <label>Sons saem por
      <select value={audio.output} onChange={(e) => onChange({ audio: { ...audio, output: e.target.value as 'panel' | 'overlay' } })}>
        <option value="panel">este painel (áudio do PC)</option>
        <option value="overlay">overlay no OBS</option>
      </select>
    </label>
  </>;
}

function useVoices() {
  const [voices, setVoices] = useState(() => speechSynthesis.getVoices());
  useEffect(() => {
    const update = () => setVoices(speechSynthesis.getVoices());
    update();
    speechSynthesis.addEventListener('voiceschanged', update);
    return () => speechSynthesis.removeEventListener('voiceschanged', update);
  }, []);
  // Vozes em português primeiro.
  return [...voices].sort((a, b) => Number(b.lang.startsWith('pt')) - Number(a.lang.startsWith('pt')));
}

function Tts({ settings: { tts }, onChange }: Props) {
  const queue = useSyncExternalStore(ttsQueue.subscribe, ttsQueue.getState);
  const voices = useVoices();
  const [words, setWords] = useState(tts.blockedWords.join(', '));
  const set = (patch: Partial<Settings['tts']>) => onChange({ tts: { ...tts, ...patch } });

  return <>
    <h2>Voz (TTS)
      <label className="inline"><input type="checkbox" checked={tts.enabled} onChange={(e) => set({ enabled: e.target.checked })} />Ligada</label>
    </h2>
    <div className="now-speaking">
      <p>{queue.current?.text ?? (queue.paused ? 'Fila pausada.' : 'Nada na fila.')}</p>
      <small>{queue.pending.length} na fila</small>
    </div>
    <div className="row">
      <button type="button" onClick={() => ttsQueue.skip()} disabled={!queue.current}><kbd>F9</kbd>Pular atual</button>
      <button type="button" aria-pressed={queue.paused} onClick={() => (queue.paused ? ttsQueue.resume() : ttsQueue.pause())}>
        <kbd>F8</kbd>{queue.paused ? 'Continuar' : 'Pausar'}
      </button>
      <button type="button" onClick={() => ttsQueue.clear()} disabled={!queue.current && queue.pending.length === 0}>Limpar fila</button>
    </div>
    <label className="inline"><input type="checkbox" checked={tts.readChat} onChange={(e) => set({ readChat: e.target.checked })} />Ler o chat</label>
    <label>Voz
      <select value={tts.voice} onChange={(e) => set({ voice: e.target.value })}>
        <option value="">Automática (português)</option>
        {voices.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name} ({v.lang})</option>)}
      </select>
    </label>
    {voices.length === 0 && <p className="hint">Este navegador não oferece vozes. Use Chrome ou Edge.</p>}
    <Slider label="Volume" value={tts.volume} onChange={(volume) => set({ volume })} />
    <Slider label="Velocidade" min={0.5} max={2} value={tts.rate} onChange={(rate) => set({ rate })} />
    <details>
      <summary>Filtros</summary>
      <label>Palavrões
        <select value={tts.profanity} onChange={(e) => set({ profanity: e.target.value as Settings['tts']['profanity'] })}>
          <option value="skip">não ler a mensagem</option>
          <option value="censor">censurar a palavra</option>
          <option value="off">sem filtro</option>
        </select>
      </label>
      <label>Palavras bloqueadas (separadas por vírgula)
        <textarea rows={4} value={words} onChange={(e) => setWords(e.target.value)}
          onBlur={() => set({ blockedWords: [...new Set(words.split(/[,\n]/).map((w) => w.trim()).filter(Boolean))] })} />
      </label>
      <label>Espera por pessoa (segundos)
        <input type="number" min={0} max={600} value={tts.userCooldownMs / 1000}
          onChange={(e) => set({ userCooldownMs: Math.min(600, Math.max(0, +e.target.value)) * 1000 })} />
      </label>
    </details>
  </>;
}
