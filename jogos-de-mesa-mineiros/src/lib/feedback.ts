/** Sons sintetizados na hora e vibração. Nada é baixado. */
export type Cue = 'carta' | 'compra' | 'vez' | 'sinal' | 'batida' | 'erro' | 'vitoria';

const TONES: Record<Cue, { f: number[]; d: number; type: OscillatorType; gain: number }> = {
  carta: { f: [320, 180], d: 0.05, type: 'triangle', gain: 0.18 },
  compra: { f: [240, 360], d: 0.05, type: 'triangle', gain: 0.16 },
  vez: { f: [523, 659], d: 0.09, type: 'sine', gain: 0.16 },
  sinal: { f: [140, 90], d: 0.12, type: 'square', gain: 0.3 },
  batida: { f: [130, 90, 130], d: 0.09, type: 'square', gain: 0.28 },
  erro: { f: [220, 160], d: 0.14, type: 'sawtooth', gain: 0.12 },
  vitoria: { f: [523, 659, 784, 1047], d: 0.12, type: 'triangle', gain: 0.2 },
};
const BUZZ: Record<Cue, number | number[]> = {
  carta: 8, compra: 8, vez: 25, sinal: [60, 30, 60], batida: [40, 30, 80], erro: [30, 40, 30], vitoria: [40, 40, 40, 40, 120],
};

let audio: AudioContext | null = null;

export function feedback(cue: Cue, muted: boolean) {
  if (muted) return;
  try {
    navigator.vibrate?.(BUZZ[cue]);
    audio ??= new AudioContext();
    void audio.resume();
    const { f, d, type, gain } = TONES[cue];
    f.forEach((freq, i) => {
      const at = audio!.currentTime + i * d;
      const osc = audio!.createOscillator();
      const vol = audio!.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      vol.gain.setValueAtTime(gain, at);
      vol.gain.exponentialRampToValueAtTime(0.001, at + d);
      osc.connect(vol).connect(audio!.destination);
      osc.start(at);
      osc.stop(at + d);
    });
  } catch {
    // Aparelho sem áudio ou vibração: o jogo segue mudo.
  }
}
