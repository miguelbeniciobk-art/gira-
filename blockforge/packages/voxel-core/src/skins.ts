import { blockInfo, hexToRgb } from './blocks.ts';
import { CHARS, SKIN_DATA } from './skins.data.ts';
import type { Vec3 } from './types.ts';

export interface SkinRef {
  /** Nome da textura e canto (u, v) da caixa desdobrada, no formato do Minecraft. */
  t: string;
  u: number;
  v: number;
  /** Medidas da caixa na textura; padrão: as do cubo. */
  box?: Vec3;
  /** Trecho vertical da caixa coberto por este cubo (membros divididos em dois). */
  part?: [number, number];
  /** Membro espelhado (reaproveita a textura do outro lado). */
  mirror?: boolean;
  /** Corpo de quadrúpede: caixa desenhada em pé e deitada 90° no modelo. */
  lying?: boolean;
  /** Pixels transparentes viram vazio em vez de usar o material do cubo. */
  cut?: boolean;
  /** Pixels transparentes são escavados um pixel, revelando o material do cubo. */
  carve?: boolean;
}

export interface Skin { w: number; h: number; k: number; px: Int32Array }
const NOMINAL: Record<string, number> = { slime: 64, magma_cube: 64 };
const cache = new Map<string, Skin>();

/** Pixels como 0xRRGGBB, ou −1 quando transparentes. */
export function skin(name: string): Skin {
  let s = cache.get(name);
  if (s) return s;
  const d = SKIN_DATA[name];
  if (!d) throw new Error(`Skin desconhecida: ${name}.`);
  const [w, h, colors, runs] = d, pal = [-1, ...(colors.match(/.{6}/g) ?? []).map((c) => parseInt(c, 16))], px = new Int32Array(w * h);
  let at = 0;
  for (let i = 0; i < runs.length; i += 2) {
    const n = CHARS.indexOf(runs[i]) + 1;
    px.fill(pal[CHARS.indexOf(runs[i + 1])], at, at + n);
    at += n;
  }
  s = { w, h, px, k: w / (NOMINAL[name] ?? w) };
  cache.set(name, s);
  return s;
}

/** Blocos cheios, de cor uniforme e que não caem: bons "pixels" para esculturas. */
const PIXELS = [
  ...['white', 'orange', 'magenta', 'light_blue', 'yellow', 'lime', 'pink', 'gray', 'light_gray', 'cyan', 'purple', 'blue', 'brown', 'green', 'red', 'black']
    .flatMap((c) => [`${c}_concrete`, `${c}_wool`, `${c}_terracotta`]),
  'terracotta', 'smooth_quartz', 'snow_block', 'iron_block', 'smooth_stone', 'polished_andesite', 'polished_diorite', 'calcite', 'bone_block', 'smooth_sandstone',
  'oak_planks', 'spruce_planks', 'birch_planks', 'jungle_planks', 'acacia_planks', 'dark_oak_planks', 'mangrove_planks', 'cherry_planks', 'pale_oak_planks', 'crimson_planks', 'warped_planks',
  'mud', 'coarse_dirt', 'granite', 'moss_block', 'obsidian', 'netherite_block', 'deepslate', 'tuff', 'dark_prismarine', 'prismarine', 'purpur_block', 'end_stone', 'honeycomb_block', 'gold_block',
  'packed_ice', 'nether_wart_block', 'warped_wart_block', 'soul_sand', 'netherrack', 'copper_block', 'redstone_block',
];

function oklab(r: number, g: number, b: number): Vec3 {
  const f = (c: number) => { const x = c / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
  const lr = f(r), lg = f(g), lb = f(b);
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb), m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb), s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
const candidates = PIXELS.map((id) => ({ id, lab: oklab(...hexToRgb(blockInfo(`minecraft:${id}`).color)) }));
const matched = new Map<string, Map<number, string>>();

/** Bloco mais parecido (distância perceptual), sem os que casam com `avoid`. */
export function pixelBlock(rgb: number, avoid?: RegExp): string {
  const key = avoid?.source ?? '';
  let m = matched.get(key);
  if (!m) matched.set(key, (m = new Map()));
  const hit = m.get(rgb);
  if (hit) return hit;
  const lab = oklab(rgb >> 16, (rgb >> 8) & 255, rgb & 255);
  let best = Infinity, id = 'stone';
  for (const c of candidates) {
    if (avoid?.test(c.id)) continue;
    // Matiz pesa mais que claridade: evita manchas de outra cor.
    const d = (lab[0] - c.lab[0]) ** 2 + 2.2 * ((lab[1] - c.lab[1]) ** 2 + (lab[2] - c.lab[2]) ** 2);
    if (d < best) { best = d; id = c.id; }
  }
  if (m.size > 20000) m.clear();
  m.set(rgb, id);
  return id;
}

export type Side = 'front' | 'back' | 'left' | 'right' | 'top' | 'bottom';

/**
 * Cor da skin na face `side` para o ponto (x, y, z) da caixa, com média de `f` pixels por eixo
 * quando a escultura é menor que a textura. −1 = transparente.
 */
export function sampleSkin(ref: SkinRef, box: Vec3, side: Side, x: number, y: number, z: number, f: number): number {
  const s = skin(ref.t), [w, h, d] = box;
  let q = side;
  if (ref.mirror) { x = w - x; if (q === 'left') q = 'right'; else if (q === 'right') q = 'left'; }
  let u0: number, v0: number, uw: number, vh: number, a: number, b: number;
  switch (q) {
    case 'top': u0 = d; v0 = 0; uw = w; vh = d; a = x; b = z; break;
    case 'bottom': u0 = d + w; v0 = 0; uw = w; vh = d; a = x; b = z; break;
    case 'left': u0 = 0; v0 = d; uw = d; vh = h; a = z; b = h - y; break;
    case 'front': u0 = d; v0 = d; uw = w; vh = h; a = x; b = h - y; break;
    case 'right': u0 = d + w; v0 = d; uw = d; vh = h; a = d - z; b = h - y; break;
    default: u0 = 2 * d + w; v0 = d; uw = w; vh = h; a = w - x; b = h - y;
  }
  const at = (p: number, r: number) => {
    const c = Math.min(uw - 1e-3, Math.max(0, p)), e = Math.min(vh - 1e-3, Math.max(0, r));
    const px = Math.floor((ref.u + u0 + c) * s.k + 1e-6), py = Math.floor((ref.v + v0 + e) * s.k + 1e-6);
    return px < 0 || py < 0 || px >= s.w || py >= s.h ? -1 : s.px[py * s.w + px];
  };
  const n = Math.min(6, Math.ceil(f * s.k - 0.15));
  if (n <= 1) return at(a, b);
  let r = 0, g = 0, bl = 0, c = 0;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const p = at(a + ((i + 0.5) / n - 0.5) * f, b + ((j + 0.5) / n - 0.5) * f);
    if (p < 0) continue;
    r += p >> 16; g += (p >> 8) & 255; bl += p & 255; c++;
  }
  // Agrupa cores muito próximas para a média não espalhar blocos quase iguais.
  const t = (m: number) => Math.min(255, Math.round(m / c / 6) * 6);
  return c * 2 < n * n ? -1 : (t(r) << 16) | (t(g) << 8) | t(bl);
}
