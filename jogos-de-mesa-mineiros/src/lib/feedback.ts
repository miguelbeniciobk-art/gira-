/** Sons feitos na hora e vibração. Nada é baixado. */
export type Cue = 'carta' | 'compra' | 'vez' | 'batida' | 'erro' | 'vitoria' | 'truco' | 'manilha' | 'escopa';

/** Chiado filtrado: papel batendo ou raspando na mesa. */
interface Noise { at: number; d: number; filter: BiquadFilterType; from: number; to: number; gain: number; attack?: number }
/** Nota: grave e caindo soa como pancada na madeira; aguda, como sino. */
interface Tone { at: number; d: number; type: OscillatorType; from: number; to?: number; gain: number }

const tune = (notes: number[], d: number, type: OscillatorType, gain: number): Tone[] => notes.map((from, i) => ({ at: i * d, d, type, from, gain }));
const slap = (at: number, gain: number): Noise[] => [
  { at, d: 0.05, filter: 'bandpass', from: 2600, to: 900, gain },
  { at, d: 0.015, filter: 'highpass', from: 4000, to: 4000, gain: gain * 0.5 },
];
const thump = (at: number, gain: number): Tone => ({ at, d: 0.13, type: 'sine', from: 260, to: 85, gain });
const slide = (at: number, d: number, gain: number): Noise => ({ at, d, filter: 'bandpass', from: 1800, to: 4200, gain, attack: d * 0.4 });

const SOUNDS: Record<Cue, { noise?: Noise[]; tones?: Tone[] }> = {
  carta: { noise: slap(0, 0.55), tones: [thump(0, 0.22)] },
  compra: { noise: [slide(0, 0.12, 0.6)] },
  vez: { tones: tune([523, 659], 0.09, 'sine', 0.16) },
  batida: { noise: slap(0, 0.6), tones: [thump(0, 0.5), thump(0.14, 0.4)] },
  erro: { tones: tune([220, 160], 0.14, 'sawtooth', 0.12) },
  vitoria: { tones: tune([523, 659, 784, 1047], 0.12, 'triangle', 0.2) },
  // Três murros na mesa, o último mais forte.
  truco: { noise: [...slap(0, 0.3), ...slap(0.13, 0.3), ...slap(0.28, 0.6)], tones: [thump(0, 0.45), thump(0.13, 0.45), thump(0.28, 0.7)] },
  // Carta batida com vontade.
  manilha: { noise: slap(0, 0.9), tones: [thump(0, 0.7), { at: 0.05, d: 0.3, type: 'triangle', from: 880, gain: 0.1 }] },
  // A mesa é varrida e o sino toca.
  escopa: { noise: [slide(0, 0.32, 0.7)], tones: tune([784, 988, 1319], 0.1, 'triangle', 0.18).map((t) => ({ ...t, at: t.at + 0.22, d: 0.22 })) },
};
const BUZZ: Record<Cue, number | number[]> = {
  carta: 8, compra: 8, vez: 25, batida: [40, 30, 80], erro: [30, 40, 30], vitoria: [40, 40, 40, 40, 120],
  truco: [40, 90, 40, 110, 120], manilha: 60, escopa: [30, 30, 30, 30, 70],
};

let audio: AudioContext | null = null;
let hiss: AudioBuffer | null = null;

function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  if (hiss?.sampleRate === ctx.sampleRate) return hiss;
  hiss = ctx.createBuffer(1, Math.ceil(ctx.sampleRate / 2), ctx.sampleRate);
  const data = hiss.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return hiss;
}

/** Marca o som no relógio do áudio. */
export function schedule(ctx: BaseAudioContext, cue: Cue, start: number) {
  const { noise = [], tones = [] } = SOUNDS[cue];
  const envelope = (at: number, d: number, gain: number, attack: number) => {
    const vol = ctx.createGain();
    vol.gain.setValueAtTime(0.0001, at);
    vol.gain.exponentialRampToValueAtTime(gain, at + attack);
    vol.gain.exponentialRampToValueAtTime(0.0001, at + d);
    vol.connect(ctx.destination);
    return vol;
  };
  for (const n of noise) {
    const at = start + n.at;
    const src = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    src.buffer = noiseBuffer(ctx);
    filter.type = n.filter;
    filter.frequency.setValueAtTime(n.from, at);
    filter.frequency.exponentialRampToValueAtTime(n.to, at + n.d);
    src.connect(filter).connect(envelope(at, n.d, n.gain, n.attack ?? 0.001));
    src.start(at);
    src.stop(at + n.d);
  }
  for (const t of tones) {
    const at = start + t.at;
    const osc = ctx.createOscillator();
    osc.type = t.type;
    osc.frequency.setValueAtTime(t.from, at);
    if (t.to) osc.frequency.exponentialRampToValueAtTime(t.to, at + t.d);
    osc.connect(envelope(at, t.d, t.gain, 0.003));
    osc.start(at);
    osc.stop(at + t.d);
  }
}

/** Toca os avisos em fila: primeiro o que aconteceu, depois "é a sua vez". */
export function feedback(cues: readonly Cue[], muted: boolean) {
  if (muted || !cues.length) return;
  try {
    navigator.vibrate?.(cues.flatMap((c, i) => [...(i ? [120] : []), ...[BUZZ[c]].flat()]));
    audio ??= new AudioContext();
    void audio.resume();
    cues.forEach((c, i) => schedule(audio!, c, audio!.currentTime + i * 0.2));
  } catch {
    // Aparelho sem áudio ou vibração: o jogo segue mudo.
  }
}
