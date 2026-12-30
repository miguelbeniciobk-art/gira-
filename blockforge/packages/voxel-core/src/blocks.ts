import { fullId } from './grid.ts';
import type { PaletteEntry } from './types.ts';

export type Pattern =
  | 'noise' | 'planks' | 'bark' | 'log' | 'stone' | 'cobble' | 'bricks' | 'tiles' | 'smooth' | 'wool' | 'glass'
  | 'leaves' | 'metal' | 'water' | 'glow' | 'grass' | 'books' | 'door' | 'trapdoor' | 'flower' | 'crystal'
  | 'lantern' | 'crafting' | 'furnace' | 'hay' | 'barrel' | 'pumpkin';

export interface BlockInfo {
  id: string;
  name: string;
  color: string;
  /** Segunda cor: topo de troncos, detalhes, miolo de flores. */
  color2?: string;
  pattern: Pattern;
  /** Família (bloco cheio) de escadas, lajes, cercas etc. */
  base?: string;
  transparent?: boolean;
  emissive?: boolean;
  /** Entra na busca por cor (relevos e importação). */
  matchable?: boolean;
}

const catalog = new Map<string, BlockInfo>();
const add = (id: string, name: string, color: string, pattern: Pattern, extra: Partial<BlockInfo> = {}) =>
  catalog.set(fullId(id), { id: fullId(id), name, color: `#${color}`, pattern, ...extra });

const COLORS: [string, string, string, string, string][] = [
  // id, nome, lã, concreto, terracota
  ['white', 'Branco', 'e9ecec', 'cfd5d6', 'd1b1a1'], ['orange', 'Laranja', 'f07613', 'e06100', 'a15325'],
  ['magenta', 'Magenta', 'bd44b3', 'a9309f', '95586c'], ['light_blue', 'Azul-claro', '3aafd9', '2389c6', '716c89'],
  ['yellow', 'Amarelo', 'f8c527', 'f0af15', 'ba8523'], ['lime', 'Verde-limão', '70b919', '5ea818', '677534'],
  ['pink', 'Rosa', 'ed8dac', 'd5658e', 'a14e4e'], ['gray', 'Cinza', '3e4447', '36393d', '392a23'],
  ['light_gray', 'Cinza-claro', '8e8e86', '7d7d73', '876a61'], ['cyan', 'Ciano', '158991', '157788', '565b5b'],
  ['purple', 'Roxo', '792aac', '641f9c', '764656'], ['blue', 'Azul', '35399d', '2c2e8f', '4a3b5b'],
  ['brown', 'Marrom', '724728', '603b1f', '4d3323'], ['green', 'Verde', '546d1b', '495b24', '4c532a'],
  ['red', 'Vermelho', 'a12722', '8e2020', '8f3d2e'], ['black', 'Preto', '141519', '080a0f', '251610'],
];
for (const [id, pt, wool, concrete, terracotta] of COLORS) {
  const n = pt.toLowerCase();
  add(`${id}_wool`, `Lã (${n})`, wool, 'wool', { matchable: true });
  add(`${id}_concrete`, `Concreto (${n})`, concrete, 'smooth', { matchable: true });
  add(`${id}_terracotta`, `Terracota (${n})`, terracotta, 'noise', { matchable: true });
  add(`${id}_carpet`, `Tapete (${n})`, wool, 'wool', { base: `minecraft:${id}_wool` });
  add(`${id}_stained_glass`, `Vidro (${n})`, wool, 'glass', { transparent: true });
  add(`${id}_stained_glass_pane`, `Painel de vidro (${n})`, wool, 'glass', { transparent: true, base: `minecraft:${id}_stained_glass` });
}

const WOODS: [string, string, string, string, string, string][] = [
  // id, nome, tábuas, casca, descascado, folhas
  ['oak', 'Carvalho', 'a2824e', '6d5532', 'b19056', '4a7a2a'], ['spruce', 'Pinheiro', '725430', '3a2510', '745a34', '3f5f3f'],
  ['birch', 'Bétula', 'c0af79', 'd8d7d2', 'c4b076', '5f7f45'], ['jungle', 'Selva', 'a07350', '554419', 'ab8454', '3f8a1f'],
  ['acacia', 'Acácia', 'a85a32', '676157', 'ae5c3b', '4f7a20'], ['dark_oak', 'Carvalho escuro', '422b14', '3c2e1a', '483822', '3c6a1c'],
  ['mangrove', 'Mangue', '753630', '534229', '773630', '4b7a26'], ['cherry', 'Cerejeira', 'e2b2ac', '36212c', 'd79195', 'e5acc2'],
  ['pale_oak', 'Carvalho pálido', 'e3d9d8', '584d4b', 'f5eeed', '747b73'],
  ['crimson', 'Carmesim', '653046', '5c191d', '893a5a', ''], ['warped', 'Distorcido', '2b6863', '3a3a4e', '399694', ''],
];
export const WOOD_IDS = WOODS.map((w) => w[0]);
for (const [id, pt, planks, bark, stripped, leaves] of WOODS) {
  const n = pt.toLowerCase(), base = `minecraft:${id}_planks`, stem = leaves ? 'log' : 'stem';
  add(`${id}_planks`, `Tábuas de ${n}`, planks, 'planks', { matchable: true });
  add(`${id}_${stem}`, `Tronco de ${n}`, bark, 'log', { color2: `#${stripped}` });
  add(`stripped_${id}_${stem}`, `Tronco descascado de ${n}`, stripped, 'log', { color2: `#${stripped}` });
  add(`${id}_stairs`, `Escada de ${n}`, planks, 'planks', { base });
  add(`${id}_slab`, `Laje de ${n}`, planks, 'planks', { base });
  add(`${id}_fence`, `Cerca de ${n}`, planks, 'planks', { base });
  add(`${id}_door`, `Porta de ${n}`, planks, 'door', { base });
  add(`${id}_trapdoor`, `Alçapão de ${n}`, planks, 'trapdoor', { base });
  if (leaves) add(`${id}_leaves`, `Folhas de ${n}`, leaves, 'leaves');
}

const STONES: [string, string, string, Pattern, string?][] = [
  // id, nome, cor, padrão, prefixo de escada/laje
  ['stone', 'Pedra', '7d7d7d', 'stone', 'stone'], ['cobblestone', 'Pedregulho', '7f7f7f', 'cobble', 'cobblestone'],
  ['mossy_cobblestone', 'Pedregulho musgoso', '6e765e', 'cobble', 'mossy_cobblestone'],
  ['stone_bricks', 'Tijolos de pedra', '7a7979', 'bricks', 'stone_brick'],
  ['mossy_stone_bricks', 'Tijolos de pedra musgosos', '737969', 'bricks', 'mossy_stone_brick'],
  ['cracked_stone_bricks', 'Tijolos de pedra rachados', '767575', 'bricks'], ['chiseled_stone_bricks', 'Tijolos de pedra talhados', '777676', 'tiles'],
  ['smooth_stone', 'Pedra lisa', '9e9e9e', 'smooth', 'smooth_stone'], ['bricks', 'Tijolos', '966153', 'bricks', 'brick'],
  ['andesite', 'Andesito', '888888', 'stone', 'andesite'], ['polished_andesite', 'Andesito polido', '848685', 'tiles', 'polished_andesite'],
  ['diorite', 'Diorito', 'bcbcbc', 'stone', 'diorite'], ['polished_diorite', 'Diorito polido', 'c0c1c2', 'tiles', 'polished_diorite'],
  ['granite', 'Granito', '956755', 'stone', 'granite'], ['calcite', 'Calcita', 'dfe0dc', 'stone'], ['tuff', 'Tufo', '6c6d66', 'stone', 'tuff'],
  ['deepslate', 'Ardósia profunda', '505052', 'stone'], ['deepslate_bricks', 'Tijolos de ardósia', '464647', 'bricks', 'deepslate_brick'],
  ['deepslate_tiles', 'Ladrilhos de ardósia', '363637', 'tiles', 'deepslate_tile'],
  ['blackstone', 'Pedra-negra', '2a2329', 'stone', 'blackstone'],
  ['polished_blackstone_bricks', 'Tijolos de pedra-negra', '302a31', 'bricks', 'polished_blackstone_brick'],
  ['sandstone', 'Arenito', 'd8cb9b', 'tiles', 'sandstone'], ['smooth_sandstone', 'Arenito liso', 'dfd6aa', 'smooth', 'smooth_sandstone'],
  ['quartz_block', 'Bloco de quartzo', 'ece6df', 'smooth', 'quartz'], ['smooth_quartz', 'Quartzo liso', 'ede7e1', 'smooth', 'smooth_quartz'],
  ['quartz_bricks', 'Tijolos de quartzo', 'eae5dd', 'bricks'],
  ['prismarine', 'Prismarinho', '639c97', 'cobble', 'prismarine'], ['prismarine_bricks', 'Tijolos de prismarinho', '63ab9e', 'bricks', 'prismarine_brick'],
  ['dark_prismarine', 'Prismarinho escuro', '335b4b', 'tiles', 'dark_prismarine'],
  ['nether_bricks', 'Tijolos do Nether', '2c151a', 'bricks', 'nether_brick'], ['red_nether_bricks', 'Tijolos vermelhos do Nether', '450709', 'bricks', 'red_nether_brick'],
  ['purpur_block', 'Purpur', 'a97da9', 'tiles', 'purpur'], ['end_stone', 'Pedra do End', 'dbde9e', 'cobble'],
  ['end_stone_bricks', 'Tijolos do End', 'dae0a2', 'bricks', 'end_stone_brick'],
  ['cut_copper', 'Cobre cortado', 'bf6a50', 'tiles', 'cut_copper'], ['exposed_cut_copper', 'Cobre cortado exposto', '9a7965', 'tiles', 'exposed_cut_copper'],
  ['weathered_cut_copper', 'Cobre cortado desgastado', '6d916b', 'tiles', 'weathered_cut_copper'],
  ['oxidized_cut_copper', 'Cobre cortado oxidado', '4f997e', 'tiles', 'oxidized_cut_copper'],
];
const SHAPED = new Map<string, string>();
for (const [id, name, color, pattern, prefix] of STONES) {
  add(id, name, color, pattern, { matchable: true });
  if (!prefix) continue;
  SHAPED.set(fullId(id), prefix);
  if (id !== 'smooth_stone') add(`${prefix}_stairs`, `Escada: ${name.toLowerCase()}`, color, pattern, { base: fullId(id) });
  add(`${prefix}_slab`, `Laje: ${name.toLowerCase()}`, color, pattern, { base: fullId(id) });
}

const SINGLES: [string, string, string, Pattern, Partial<BlockInfo>?][] = [
  ['terracotta', 'Terracota', '985e43', 'noise', { matchable: true }], ['dirt', 'Terra', '866043', 'noise', { matchable: true }],
  ['coarse_dirt', 'Terra grossa', '77553b', 'noise', { matchable: true }], ['mud', 'Lama', '3c3a3d', 'noise', { matchable: true }],
  ['grass_block', 'Bloco de grama', '866043', 'grass', { color2: '#6fa03c' }], ['dirt_path', 'Caminho de terra', '947a41', 'noise'],
  ['moss_block', 'Bloco de musgo', '596e2d', 'noise', { matchable: true }], ['gravel', 'Cascalho', '837f7e', 'cobble'],
  ['sand', 'Areia', 'dbcfa3', 'noise'], ['snow_block', 'Bloco de neve', 'f9fefe', 'smooth', { matchable: true }],
  ['ice', 'Gelo', '91b7fd', 'crystal', { transparent: true }], ['packed_ice', 'Gelo compactado', '8db4fa', 'crystal', { matchable: true }],
  ['blue_ice', 'Gelo azul', '74a7fd', 'crystal', { matchable: true }],
  ['gold_block', 'Bloco de ouro', 'f6d03d', 'metal', { matchable: true }], ['iron_block', 'Bloco de ferro', 'dcdcdc', 'metal', { matchable: true }],
  ['diamond_block', 'Bloco de diamante', '62ede4', 'metal'], ['emerald_block', 'Bloco de esmeralda', '2acb57', 'metal'],
  ['redstone_block', 'Bloco de redstone', 'af1805', 'metal'], ['lapis_block', 'Bloco de lápis-lazúli', '1e438c', 'metal'],
  ['copper_block', 'Bloco de cobre', 'c06b4f', 'metal', { matchable: true }], ['netherite_block', 'Bloco de netherita', '423d3f', 'metal', { matchable: true }],
  ['amethyst_block', 'Bloco de ametista', '8561bf', 'crystal', { matchable: true }],
  ['obsidian', 'Obsidiana', '0f0a18', 'crystal', { matchable: true }], ['crying_obsidian', 'Obsidiana chorona', '200a3c', 'crystal', { color2: '#8a2be8' }],
  ['netherrack', 'Netherrack', '612626', 'noise', { matchable: true }], ['nether_wart_block', 'Bloco de fungo do Nether', '720202', 'wool', { matchable: true }],
  ['warped_wart_block', 'Bloco de fungo distorcido', '167779', 'wool', { matchable: true }], ['soul_sand', 'Areia das almas', '513e32', 'noise', { matchable: true }],
  ['bone_block', 'Bloco de osso', 'd1ceb3', 'noise', { matchable: true }], ['honeycomb_block', 'Bloco de favo', 'e5941d', 'tiles', { matchable: true }],
  ['slime_block', 'Bloco de slime', '6fc05b', 'glass', { transparent: true }], ['sculk', 'Sculk', '0c1d24', 'crystal', { matchable: true, color2: '#1fa3a8' }],
  ['magma_block', 'Bloco de magma', '8e3f1f', 'crystal', { color2: '#f7a02c', emissive: true }],
  ['glowstone', 'Pedra luminosa', 'ab8354', 'glow', { color2: '#ffe08a', emissive: true }],
  ['sea_lantern', 'Lanterna do mar', 'acc8be', 'glow', { color2: '#e6f7ef', emissive: true }],
  ['shroomlight', 'Cogulumelo', 'f0933f', 'glow', { color2: '#ffc46b', emissive: true }],
  ['quartz_pillar', 'Pilar de quartzo', 'ebe6e0', 'log', { color2: '#ece6df' }],
  ['bookshelf', 'Estante de livros', 'a2824e', 'books'], ['crafting_table', 'Bancada de trabalho', '816a47', 'crafting', { color2: '#6e4425' }],
  ['furnace', 'Fornalha', '6e6d6d', 'furnace'], ['barrel', 'Barril', '866239', 'barrel'], ['hay_block', 'Fardo de feno', 'a68b0c', 'hay'],
  ['carved_pumpkin', 'Abóbora esculpida', 'c57318', 'pumpkin', { color2: '#2a1503' }], ['pumpkin', 'Abóbora', 'c57318', 'hay'],
  ['glass', 'Vidro', 'd6eef2', 'glass', { transparent: true }], ['glass_pane', 'Painel de vidro', 'd6eef2', 'glass', { transparent: true, base: 'minecraft:glass' }],
  ['tinted_glass', 'Vidro fosco', '2c262e', 'glass', { transparent: true }], ['iron_bars', 'Barras de ferro', '88898a', 'metal', { base: 'minecraft:iron_block' }],
  ['water', 'Água', '3f76e4', 'water', { transparent: true }], ['lantern', 'Lampião', '4a4f5c', 'lantern', { color2: '#ffc95e', emissive: true }],
  ['torch', 'Tocha', 'ffd34d', 'glow', { color2: '#fff0a0', emissive: true }], ['ladder', 'Escada de mão', '7c613a', 'planks'],
  ['poppy', 'Papoula', 'ed302c', 'flower', { color2: '#3c7a24' }], ['dandelion', 'Dente-de-leão', 'ffec4f', 'flower', { color2: '#3c7a24' }],
  ['oxeye_daisy', 'Margarida', 'f4f4f4', 'flower', { color2: '#3c7a24' }], ['cornflower', 'Centáurea', '466aeb', 'flower', { color2: '#3c7a24' }],
  ['short_grass', 'Grama', '6fa03c', 'flower', { color2: '#6fa03c' }],
];
for (const [id, name, color, pattern, extra] of SINGLES) add(id, name.replace('Cogulumelo', 'Cogumelo luminoso'), color, pattern, extra);

export const BLOCKS: ReadonlyMap<string, BlockInfo> = catalog;

/** Informações do bloco; blocos desconhecidos ganham nome e cor derivados do ID. */
export function blockInfo(id: string): BlockInfo {
  const known = catalog.get(id);
  if (known) return known;
  let h = 7;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const hex = [0, 8, 16].map((s) => (70 + ((h >>> s) & 127)).toString(16).padStart(2, '0')).join('');
  const words = id.replace(/^.*:/, '').replace(/_/g, ' ');
  return { id, name: words[0].toUpperCase() + words.slice(1), color: `#${hex}`, pattern: 'noise' };
}

export type Shape = 'stairs' | 'slab' | 'fence' | 'door' | 'trapdoor' | 'pane' | 'carpet' | 'full';
export function shapeOf(id: string): Shape {
  const m = /_(stairs|slab|fence|door|trapdoor|carpet)$/.exec(id);
  if (m) return m[1] as Shape;
  return /(glass_pane|iron_bars)$/.test(id) ? 'pane' : 'full';
}

/** Variante de forma de uma família, ex.: (stone_bricks, stairs) → stone_brick_stairs. */
export function variant(base: string, shape: Shape): string | undefined {
  const id = fullId(base);
  if (shape === 'full') return id;
  const prefix = id.endsWith('_planks') ? id.slice(10, -7) : SHAPED.get(id)
    ?? (shape === 'carpet' && id.endsWith('_wool') ? id.slice(10, -5) : undefined);
  if (shape === 'pane') return catalog.has(`${id}_pane`) ? `${id}_pane` : undefined;
  const out = `minecraft:${prefix}_${shape}`;
  return prefix && catalog.has(out) ? out : undefined;
}

export function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}

export function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

const matchable = [...catalog.values()].filter((b) => b.matchable).map((b) => ({ id: b.id, rgb: hexToRgb(b.color) }));
const nearestCache = new Map<number, string>();

/** Bloco cheio e opaco com a cor média mais próxima (distância "redmean"). */
export function nearestBlock(r: number, g: number, b: number): string {
  const key = ((r >> 2) << 12) | ((g >> 2) << 6) | (b >> 2);
  const hit = nearestCache.get(key);
  if (hit) return hit;
  let best = Infinity, id = matchable[0].id;
  for (const m of matchable) {
    const mr = (r + m.rgb[0]) / 2, dr = r - m.rgb[0], dg = g - m.rgb[1], db = b - m.rgb[2];
    const d = (2 + mr / 256) * dr * dr + 4 * dg * dg + (2 + (255 - mr) / 256) * db * db;
    if (d < best) { best = d; id = m.id; }
  }
  nearestCache.set(key, id);
  return id;
}

// ------------------------------------------------------------------- formas

export type Box = [number, number, number, number, number, number];
export interface BlockShape { boxes: Box[]; cross?: boolean; solid: boolean; small?: boolean }
const FULL: BlockShape = { boxes: [[0, 0, 0, 1, 1, 1]], solid: true };
const P = 1 / 16;

/** Metade/fatia encostada em um lado (`t` = espessura). */
function side(dir: string, t: number, y0 = 0, y1 = 1): Box {
  switch (dir) {
    case 'east': return [1 - t, y0, 0, 1, y1, 1];
    case 'west': return [0, y0, 0, t, y1, 1];
    case 'south': return [0, y0, 1 - t, 1, y1, 1];
    default: return [0, y0, 0, 1, y1, t];
  }
}
const OPP: Record<string, string> = { north: 'south', south: 'north', east: 'west', west: 'east' };

/** Geometria do bloco em caixas dentro do cubo unitário. */
export function blockShape(e: PaletteEntry): BlockShape {
  const id = e.blockId.replace(/^.*:/, ''), p = e.properties ?? {};
  if (id.endsWith('_stairs')) {
    const top = p.half === 'top';
    return { solid: true, boxes: [[0, top ? 0.5 : 0, 0, 1, top ? 1 : 0.5, 1], side(p.facing ?? 'north', 0.5, top ? 0 : 0.5, top ? 0.5 : 1)] };
  }
  if (id.endsWith('_slab')) {
    if (p.type === 'double') return FULL;
    return { solid: true, boxes: [p.type === 'top' ? [0, 0.5, 0, 1, 1, 1] : [0, 0, 0, 1, 0.5, 1]] };
  }
  if (id.endsWith('_fence')) {
    const boxes: Box[] = [[6 * P, 0, 6 * P, 10 * P, 1, 10 * P]];
    for (const [y0, y1] of [[6 * P, 9 * P], [12 * P, 15 * P]]) {
      if (p.west === 'true') boxes.push([0, y0, 7 * P, 6 * P, y1, 9 * P]);
      if (p.east === 'true') boxes.push([10 * P, y0, 7 * P, 1, y1, 9 * P]);
      if (p.north === 'true') boxes.push([7 * P, y0, 0, 9 * P, y1, 6 * P]);
      if (p.south === 'true') boxes.push([7 * P, y0, 10 * P, 9 * P, y1, 1]);
    }
    return { boxes, solid: true };
  }
  if (/(glass_pane|iron_bars)$/.test(id)) {
    const boxes: Box[] = [[7 * P, 0, 7 * P, 9 * P, 1, 9 * P]];
    if (p.west === 'true') boxes.push([0, 0, 7 * P, 7 * P, 1, 9 * P]);
    if (p.east === 'true') boxes.push([9 * P, 0, 7 * P, 1, 1, 9 * P]);
    if (p.north === 'true') boxes.push([7 * P, 0, 0, 9 * P, 1, 7 * P]);
    if (p.south === 'true') boxes.push([7 * P, 0, 9 * P, 9 * P, 1, 1]);
    return { boxes, solid: true };
  }
  if (id.endsWith('_trapdoor')) {
    if (p.open === 'true') return { boxes: [side(OPP[p.facing ?? 'north'], 3 * P)], solid: false };
    return { boxes: [p.half === 'top' ? [0, 13 * P, 0, 1, 1, 1] : [0, 0, 0, 1, 3 * P, 1]], solid: false };
  }
  if (id.endsWith('_door')) return { boxes: [side(OPP[p.facing ?? 'north'], 3 * P)], solid: false };
  if (id === 'ladder') return { boxes: [side(OPP[p.facing ?? 'north'], P)], solid: false };
  if (id.endsWith('_carpet')) return { boxes: [[0, 0, 0, 1, P, 1]], solid: false };
  if (id === 'lantern' || id === 'soul_lantern') {
    const y = p.hanging === 'true' ? 1 : 0;
    const boxes: Box[] = [[5 * P, y * P, 5 * P, 11 * P, (7 + y) * P, 11 * P], [6 * P, (7 + y) * P, 6 * P, 10 * P, (9 + y) * P, 10 * P]];
    if (y) boxes.push([7.5 * P, 10 * P, 7.5 * P, 8.5 * P, 1, 8.5 * P]);
    return { boxes, solid: false, small: true };
  }
  if (id === 'torch') return { boxes: [[7 * P, 0, 7 * P, 9 * P, 10 * P, 9 * P]], solid: false, small: true };
  if (blockInfo(e.blockId).pattern === 'flower') return { boxes: [], cross: true, solid: false, small: true };
  if (id === 'water') return { boxes: [[0, 0, 0, 1, 1, 1]], solid: false };
  return FULL;
}
