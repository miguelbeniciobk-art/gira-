/** Fila de fala usando as vozes do navegador/sistema. Uma fala por vez. */
import type { Settings, TtsCommand } from '../../../server/src/types';

export interface TtsState { current: TtsCommand | null; pending: TtsCommand[]; paused: boolean }

class TtsQueue {
  private state: TtsState = { current: null, pending: [], paused: false };
  private settings: Settings['tts'] | null = null;
  private listeners = new Set<() => void>();
  private watchdog?: ReturnType<typeof setTimeout>;
  /** Guardar a referência evita que o Chrome a colete e nunca dispare `onend`. */
  private utterance: SpeechSynthesisUtterance | null = null;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };
  getState = () => this.state;

  configure(settings: Settings['tts']): void {
    this.settings = settings;
    if (!settings.enabled) this.clear();
  }

  enqueue(command: TtsCommand): void {
    if (!this.settings?.enabled) return;
    let pending = [...this.state.pending];
    // Falas de regras (presentes, seguidores) passam na frente do chat.
    const firstChat = command.priority === 'rule' ? pending.findIndex((c) => c.priority === 'chat') : -1;
    pending.splice(firstChat >= 0 ? firstChat : pending.length, 0, command);
    // Fila cheia: sai o chat mais antigo, que já perdeu o contexto.
    while (pending.length > this.settings.maxQueue) {
      const oldestChat = pending.findIndex((c) => c.priority === 'chat');
      pending = pending.filter((_, i) => i !== Math.max(0, oldestChat));
    }
    this.update({ pending });
    this.next();
  }

  pause(): void {
    this.update({ paused: true });
    clearTimeout(this.watchdog);
    speechSynthesis.pause();
  }

  resume(): void {
    this.update({ paused: false });
    speechSynthesis.resume();
    if (this.state.current) this.armWatchdog(this.state.current.text);
    else this.next();
  }

  skip(): void {
    this.stopCurrent();
    this.next();
  }

  clear(): void {
    this.update({ pending: [] });
    this.stopCurrent();
  }

  private next(): void {
    const { current, pending: [command, ...rest], paused } = this.state;
    const { settings } = this;
    if (current || paused || !command || !settings) return;
    this.update({ current: command, pending: rest });

    const utterance = new SpeechSynthesisUtterance(command.text);
    const voices = speechSynthesis.getVoices();
    const voice = voices.find((v) => v.voiceURI === settings.voice)
      ?? voices.find((v) => v.lang === 'pt-BR') ?? voices.find((v) => v.lang.startsWith('pt'));
    if (voice) utterance.voice = voice;
    utterance.lang = voice?.lang ?? 'pt-BR';
    utterance.volume = settings.volume;
    utterance.rate = settings.rate;
    utterance.onend = utterance.onerror = () => { if (this.utterance === utterance) this.skip(); };
    this.utterance = utterance;
    speechSynthesis.speak(utterance);
    this.armWatchdog(command.text);
  }

  /** Algumas vozes on-line param sem avisar; sem isto a fila travaria para sempre. */
  private armWatchdog(text: string): void {
    clearTimeout(this.watchdog);
    this.watchdog = setTimeout(() => this.skip(), 6000 + (text.length * 150) / (this.settings?.rate ?? 1));
  }

  private stopCurrent(): void {
    clearTimeout(this.watchdog);
    this.utterance = null;
    speechSynthesis.cancel();
    // `pause` é global no navegador e sobrevive ao `cancel`; a pausa da fila fica em `state.paused`.
    speechSynthesis.resume();
    this.update({ current: null });
  }

  private update(patch: Partial<TtsState>): void {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener();
  }
}

export const ttsQueue = new TtsQueue();
