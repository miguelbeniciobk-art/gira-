/**
 * Estilos de baralho inspirados nos baralhos brasileiros de mesa. Todo o desenho é
 * próprio, feito em SVG/CSS: nenhum logotipo, arte ou arquivo de terceiros é usado.
 */
export type BackPattern = 'trelica' | 'losango' | 'folhas' | 'listras' | 'ondas' | 'ladrilho';

export interface DeckPreset {
  id: string;
  name: string;
  note: string;
  /** Medida real em milímetros: define a proporção da carta na tela. */
  size: { w: number; h: number };
  back: { pattern: BackPattern; base: string; ink: string; edge: string };
  face: {
    paper: string;
    black: string;
    red: string;
    font: string;
    weight: number;
    /** Tamanho do índice em relação à largura da carta. */
    index: number;
    finish: 'papel' | 'plastico';
    /** Baralho inglês antigo: um naipe por ponto, do Ás ao 10, e figuras de traço preto. */
    english?: boolean;
  };
}

const SLAB = "'Rozha One', Georgia, serif";
const PLAIN = "'Barlow Condensed', 'Arial Narrow', sans-serif";
const SIGN = "'Bowlby One', 'Arial Black', sans-serif";
const BRIDGE = { w: 57, h: 88 };
const POKER = { w: 63, h: 88 };

export const DECK_PRESETS: readonly DeckPreset[] = [
  {
    id: '157-vermelho', name: '157 Clássico Vermelho', note: 'Papel, verso treliçado', size: BRIDGE,
    back: { pattern: 'trelica', base: '#b3202a', ink: '#ffffff', edge: '#ffffff' },
    face: { paper: '#ffffff', black: '#17181c', red: '#c4161f', font: SLAB, weight: 400, index: 0.4, finish: 'papel' },
  },
  {
    id: '157-azul', name: '157 Clássico Azul', note: 'Papel, verso treliçado', size: BRIDGE,
    back: { pattern: 'trelica', base: '#1d3f8f', ink: '#ffffff', edge: '#ffffff' },
    face: { paper: '#ffffff', black: '#17181c', red: '#c4161f', font: SLAB, weight: 400, index: 0.4, finish: 'papel' },
  },
  {
    id: 'bridge', name: 'Bridge Size', note: 'Estreito, bom para mão cheia', size: BRIDGE,
    back: { pattern: 'folhas', base: '#0f6a5b', ink: '#d8f3e4', edge: '#ffffff' },
    face: { paper: '#ffffff', black: '#10211d', red: '#c22a35', font: PLAIN, weight: 700, index: 0.44, finish: 'papel' },
  },
  {
    id: 'poker', name: 'Poker Size', note: 'Largo, índice gigante', size: POKER,
    back: { pattern: 'losango', base: '#22242b', ink: '#e9e4d6', edge: '#ffffff' },
    face: { paper: '#ffffff', black: '#0d0e11', red: '#d3121d', font: PLAIN, weight: 700, index: 0.52, finish: 'papel' },
  },
  {
    id: 'pvc', name: 'Plástico / PVC', note: 'Lavável, com brilho', size: POKER,
    back: { pattern: 'ondas', base: '#6a2a6e', ink: '#f7d9ee', edge: '#fdfdff' },
    face: { paper: '#fbfcff', black: '#1a1c2c', red: '#d01c4b', font: PLAIN, weight: 600, index: 0.46, finish: 'plastico' },
  },
  {
    id: 'boteco', name: 'Edição Especial Boteco', note: 'Verso de ladrilho hidráulico', size: BRIDGE,
    back: { pattern: 'ladrilho', base: '#e6a417', ink: '#7a2415', edge: '#fff3d6' },
    face: { paper: '#fff6e0', black: '#2b1c14', red: '#b32d17', font: SIGN, weight: 400, index: 0.34, finish: 'papel' },
  },
  {
    id: 'ingles', name: 'Inglês Tradicional', note: 'Todos os naipes na carta', size: POKER,
    back: { pattern: 'listras', base: '#2b78ad', ink: '#f0cd63', edge: '#ffffff' },
    face: { paper: '#ffffff', black: '#141414', red: '#b01208', font: "Georgia, 'Noto Serif', serif", weight: 700, index: 0.27, finish: 'papel', english: true },
  },
];

export const presetById = (id: string | undefined): DeckPreset =>
  DECK_PRESETS.find((p) => p.id === id) ?? DECK_PRESETS[0];
