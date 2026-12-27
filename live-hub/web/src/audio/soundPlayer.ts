/** Toca arquivos de `sounds/` pelo Web Audio: sem atraso e com vários sons ao mesmo tempo. */
const MAX_SIMULTANEOUS = 12;

class SoundPlayer {
  readonly context = new AudioContext();
  private readonly master = this.context.createGain();
  private readonly cache = new Map<string, Promise<AudioBuffer>>();
  private readonly playing = new Set<AudioBufferSourceNode>();

  constructor() {
    this.master.connect(this.context.destination);
  }

  setVolume(volume: number): void {
    this.master.gain.value = volume;
  }

  /** Rejeita se o arquivo não existir ou não puder ser decodificado. */
  async play(file: string, volume: number): Promise<void> {
    const buffer = await this.load(file);
    // Sem isto, sons pedidos com o áudio bloqueado tocariam todos juntos ao liberar.
    if (this.context.state !== 'running') return;
    if (this.playing.size >= MAX_SIMULTANEOUS) this.playing.values().next().value?.stop();
    const source = this.context.createBufferSource();
    const gain = this.context.createGain();
    source.buffer = buffer;
    gain.gain.value = volume;
    source.connect(gain).connect(this.master);
    source.onended = () => { this.playing.delete(source); gain.disconnect(); };
    this.playing.add(source);
    source.start();
  }

  stopAll(): void {
    for (const source of this.playing) source.stop();
  }

  /** Esquece os arquivos decodificados (a pasta mudou). */
  refresh(): void {
    this.cache.clear();
  }

  private load(file: string): Promise<AudioBuffer> {
    let buffer = this.cache.get(file);
    if (!buffer) {
      buffer = fetch(`/sounds/${encodeURIComponent(file)}`).then(async (response) => {
        if (!response.ok) throw new Error(`Som não encontrado: ${file}`);
        return this.context.decodeAudioData(await response.arrayBuffer());
      });
      this.cache.set(file, buffer);
      buffer.catch(() => this.cache.delete(file));
    }
    return buffer;
  }
}

export const soundPlayer = new SoundPlayer();
