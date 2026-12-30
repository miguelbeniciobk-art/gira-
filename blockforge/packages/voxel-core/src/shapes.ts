import { blockInfo } from './blocks.ts';
import type { PaletteEntry } from './types.ts';

export type Box = [number, number, number, number, number, number];
/** Recorte da textura em pixels: esquerda, topo, direita, base. */
export type Rect = [number, number, number, number];
export interface BlockShape {
  boxes: Box[];
  /** Recortes próprios por caixa: lados e topo. Sem isso a textura segue a posição no bloco. */
  uvs?: ({ side: Rect; top: Rect } | undefined)[];
  /** Dois planos cruzados. Com caixas, usa a textura `front`. */
  cross?: boolean;
  /** Giros de 90° da textura do topo (camas, trilhos). */
  turns?: number;
  /** Colide no Player Mode. */
  solid: boolean;
  small?: boolean;
  /** Ocupa o cubo inteiro. */
  full?: boolean;
}

const FULL: BlockShape = { boxes: [[0, 0, 0, 1, 1, 1]], solid: true, full: true };
const P = 1 / 16;
const px = (...b: Box): Box => b.map((v) => v * P) as Box;
const TURNS: Record<string, number> = { north: 0, east: 1, south: 2, west: 3 };
const SIDES = ['north', 'east', 'south', 'west'];
/** Gira caixas desenhadas olhando para o norte, no sentido horário visto de cima. */
function turn(boxes: Box[], k: number): Box[] {
  for (; k > 0; k--) boxes = boxes.map(([x0, y0, z0, x1, y1, z1]) => [1 - z1, y0, x0, 1 - z0, y1, x1]);
  return boxes;
}
/** Leva o eixo +Y das caixas para a direção pedida. */
function aim(boxes: Box[], dir: string): Box[] {
  if (dir === 'up') return boxes;
  if (dir === 'down') return boxes.map(([x0, y0, z0, x1, y1, z1]) => [x0, 1 - y1, z0, x1, 1 - y0, z1]);
  return turn(boxes.map(([x0, y0, z0, x1, y1, z1]) => [x0, z0, 1 - y1, x1, z1, 1 - y0]), TURNS[dir] ?? 0);
}
const block = (boxes: Box[], extra: Partial<BlockShape> = {}): BlockShape => ({ boxes, solid: true, ...extra });
const detail = (boxes: Box[], extra: Partial<BlockShape> = {}): BlockShape => ({ boxes, solid: false, small: true, ...extra });
const CROSS: BlockShape = { boxes: [], cross: true, solid: false, small: true };

const PLANT = /sapling|tulip|fungus|_roots$|mushroom$|_bush$|coral$|_fan$|fern$|orchid|allium|bluet|lily_of|lilac|peony|kelp|seagrass|vines|sprouts|_wart$|^(carrots|potatoes|wheat|beetroots|cobweb|sugar_cane|sunflower|poppy|dandelion|cornflower|oxeye_daisy|short_grass|tall_grass|torchflower|spore_blossom|amethyst_cluster|pointed_dripstone|chorus_flower|wither_rose|small_dripleaf|azalea|flowering_azalea|brewing_stand)$/;

function stairs(p: Record<string, string>): BlockShape {
  const top = p.half === 'top', y0 = top ? 0 : 0.5, y1 = top ? 0.5 : 1, shape = p.shape ?? 'straight', boxes: Box[] = [[0, 0.5 - y0, 0, 1, 1.5 - y1, 1]];
  const west = shape.endsWith('left');
  if (shape.startsWith('outer')) boxes.push(west ? [0, y0, 0, 0.5, y1, 0.5] : [0.5, y0, 0, 1, y1, 0.5]);
  else {
    boxes.push([0, y0, 0, 1, y1, 0.5]);
    if (shape.startsWith('inner')) boxes.push(west ? [0, y0, 0.5, 0.5, y1, 1] : [0.5, y0, 0.5, 1, y1, 1]);
  }
  return block(turn(boxes, TURNS[p.facing ?? 'north'] ?? 0));
}

/** Peças que saem do centro para cada lado ligado. */
function links(p: Record<string, string>, core: Box[], arm: (side: string) => Box[]): Box[] {
  return [...core, ...SIDES.flatMap((s) => (p[s] && !/^(false|none)$/.test(p[s]) ? turn(arm(s), TURNS[s]) : []))];
}

function compute(e: PaletteEntry): BlockShape {
  const id = e.blockId.replace(/^.*:/, ''), p = e.properties ?? {}, k = TURNS[p.facing ?? 'north'] ?? 0;
  const facing = (...b: Box[]) => turn(b, k);
  if (id.endsWith('_stairs')) return stairs(p);
  if (id.endsWith('_slab')) return p.type === 'double' ? FULL : block([p.type === 'top' ? [0, 0.5, 0, 1, 1, 1] : [0, 0, 0, 1, 0.5, 1]]);
  if (id.endsWith('_fence')) return block(links(p, [px(6, 0, 6, 10, 16, 10)], () => [px(7, 6, 0, 9, 9, 6), px(7, 12, 0, 9, 15, 6)]));
  if (id.endsWith('_wall')) return block(links(p, p.up === 'false' ? [] : [px(4, 0, 4, 12, 16, 12)], (s) => [px(5, 0, 0, 11, p[s] === 'tall' ? 16 : 14, 8)]));
  if (id.endsWith('_fence_gate')) {
    const posts = [px(0, 5, 7, 2, 16, 9), px(14, 5, 7, 16, 16, 9)];
    return block(facing(...posts, ...(p.open === 'true' ? [px(0, 6, 1, 2, 9, 7), px(0, 12, 1, 2, 15, 7), px(14, 6, 1, 16, 9, 7), px(14, 12, 1, 16, 15, 7)] : [px(2, 6, 7, 14, 9, 9), px(2, 12, 7, 14, 15, 9), px(6, 9, 7, 10, 12, 9)])), { solid: p.open !== 'true' });
  }
  if (/(glass_pane|iron_bars)$/.test(id)) return block(links(p, [px(7, 0, 7, 9, 16, 9)], () => [px(7, 0, 0, 9, 16, 7)]));
  if (id.endsWith('_trapdoor')) return p.open === 'true' ? { boxes: facing(px(0, 0, 13, 16, 16, 16)), solid: false } : { boxes: [p.half === 'top' ? px(0, 13, 0, 16, 16, 16) : px(0, 0, 0, 16, 3, 16)], solid: false };
  if (id.endsWith('_door')) return { boxes: facing(p.open !== 'true' ? px(0, 0, 13, 16, 16, 16) : p.hinge === 'right' ? px(13, 0, 0, 16, 16, 16) : px(0, 0, 0, 3, 16, 16)), solid: false };
  if (id === 'ladder') return { boxes: facing(px(0, 0, 15.2, 16, 16, 16)), solid: false };
  if (id.endsWith('_carpet')) return { boxes: [px(0, 0, 0, 16, 1, 16)], solid: false };
  if (id === 'snow') return block([px(0, 0, 0, 16, 2 * Number(p.layers ?? 1), 16)], { solid: Number(p.layers ?? 1) > 3 });
  if (id.endsWith('_button') || id === 'lever') {
    const b = id === 'lever' ? [px(5, 0, 4, 11, 3, 12), px(7, 3, 9, 9, 10, 11)] : [px(5, 0, 6, 11, 2, 10)];
    return detail(p.face === 'wall' || (!p.face && p.facing) ? aim(b, p.facing ?? 'north') : p.face === 'ceiling' ? aim(turn(b, k), 'down') : turn(b, k));
  }
  if (id.endsWith('_pressure_plate')) return detail([px(1, 0, 1, 15, 1, 15)]);
  if (id.endsWith('_bed')) return block([px(0, 0, 0, 16, 9, 16)], { turns: k });
  if (/chest$/.test(id)) return block([px(1, 0, 1, 15, 14, 15), ...facing(px(7, 7, 0, 9, 11, 1))]);
  if (id.endsWith('campfire')) return { boxes: [px(1, 0, 0, 5, 4, 16), px(11, 0, 0, 15, 4, 16), px(0, 3, 1, 16, 7, 5), px(0, 3, 11, 16, 7, 15)], cross: p.lit !== 'false', solid: true };
  if (id === 'flower_pot' || id.startsWith('potted_')) return detail([px(5, 0, 5, 11, 6, 11)], { cross: id !== 'flower_pot' });
  if (/candle$/.test(id)) return detail([px(7, 0, 7, 9, 6, 9), px(10, 0, 9, 12, 5, 11), px(4, 0, 9, 6, 4, 11), px(8, 0, 3, 10, 3, 5)].slice(0, Number(p.candles ?? 1)));
  if (id === 'chain') return CROSS;
  if (/^(soul_)?lantern$/.test(id)) {
    const y = p.hanging === 'true' ? 1 : 0;
    return detail([px(5, y, 5, 11, 7 + y, 11), px(6, 7 + y, 6, 10, 9 + y, 10), ...(y ? [px(7.5, 10, 7.5, 8.5, 16, 8.5)] : [])], { uvs: [{ side: [0, 2, 6, 9], top: [0, 9, 6, 15] }, { side: [1, 0, 5, 2], top: [1, 10, 5, 14] }, { side: [11, 1, 14, 5], top: [11, 1, 12, 2] }] });
  }
  if (/torch$/.test(id)) {
    const uv = { side: [7, 6, 9, 16] as Rect, top: [7, 6, 9, 8] as Rect };
    return detail(/wall_/.test(id) ? facing(px(7, 3, 12.5, 9, 13, 14.5)) : [px(7, 0, 7, 9, 10, 9)], { uvs: [uv] });
  }
  if (id === 'vine' || id === 'glow_lichen') {
    const b = links({ ...p }, [], () => [px(0, 0, 0.2, 16, 16, 0.4)]);
    if (p.up === 'true') b.push(px(0, 15.6, 0, 16, 15.8, 16));
    if (p.down === 'true') b.push(px(0, 0.2, 0, 16, 0.4, 16));
    return detail(b.length ? b : [px(0, 0, 0.2, 16, 16, 0.4)]);
  }
  if (/hanging_sign$/.test(id)) return detail(facing(px(1, 0, 7, 15, 10, 9), px(3, 10, 7.5, 4, 16, 8.5), px(12, 10, 7.5, 13, 16, 8.5)));
  if (id.endsWith('_wall_sign')) return detail(facing(px(0, 4.5, 14, 16, 12.5, 16)));
  if (id.endsWith('_sign')) return detail(turn([px(0, 9, 7, 16, 17, 9), px(7, 0, 7, 9, 9, 9)], Math.round(Number(p.rotation ?? 0) / 4) % 4));
  if (id.endsWith('_wall_banner')) return detail(facing(px(1, -12, 14.6, 15, 14, 15.2), px(0, 13, 14, 16, 15, 16)));
  if (id.endsWith('_banner')) return detail(turn([px(1, 2, 6, 15, 28, 6.6), px(7, 0, 7, 9, 28, 9), px(0, 28, 7, 16, 30, 9)], (Math.round(Number(p.rotation ?? 0) / 4) + 2) % 4));
  if (/cauldron$/.test(id)) return block([px(0, 3, 0, 16, 16, 2), px(0, 3, 14, 16, 16, 16), px(0, 3, 2, 2, 16, 14), px(14, 3, 2, 16, 16, 14), px(2, 3, 2, 14, id === 'cauldron' ? 4 : 13, 14), px(0, 0, 0, 4, 3, 4), px(12, 0, 0, 16, 3, 4), px(0, 0, 12, 4, 3, 16), px(12, 0, 12, 16, 3, 16)]);
  if (id === 'anvil') return block(facing(px(2, 0, 2, 14, 4, 14), px(4, 4, 3, 12, 5, 13), px(6, 5, 4, 10, 10, 12), px(3, 10, 0, 13, 16, 16)));
  if (id === 'lectern') return block(facing(px(0, 0, 0, 16, 2, 16), px(4, 2, 4, 12, 14, 12), px(0, 13, 1, 16, 15, 14)));
  if (id === 'hopper') return block([px(0, 10, 0, 16, 16, 16), px(4, 4, 4, 12, 10, 12), ...(p.facing && p.facing !== 'down' ? facing(px(6, 4, 0, 10, 8, 4)) : [px(6, 0, 6, 10, 4, 10)])]);
  if (id.endsWith('rail')) { const s = p.shape ?? ''; return detail([px(0, 0.3, 0, 16, 0.6, 16)], { turns: { south_east: 0, south_west: 1, north_west: 2, north_east: 3 }[s] ?? (/east|west/.test(s) ? 1 : 0) }); }
  if (/^(end_rod|lightning_rod)$/.test(id)) return detail(aim([px(6, 0, 6, 10, 1, 10), px(7, 1, 7, 9, 16, 9)], p.facing ?? 'up'));
  if (id === 'lily_pad' || id === 'redstone_wire' || id === 'big_dripleaf') { const y = id === 'big_dripleaf' ? 15 : 0.3; return detail([px(0, y, 0, 16, y + 0.3, 16)]); }
  if (id === 'daylight_detector') return block([px(0, 0, 0, 16, 6, 16)]);
  if (id === 'stonecutter') return block([px(0, 0, 0, 16, 9, 16)]);
  if (id === 'enchanting_table') return block([px(0, 0, 0, 16, 12, 16)]);
  if (id === 'repeater' || id === 'comparator') return detail([px(0, 0, 0, 16, 2, 16)], { turns: k });
  if (id === 'dirt_path' || id === 'farmland') return block([px(0, 0, 0, 16, 15, 16)]);
  if (id === 'cake') return block([px(1, 0, 1, 15, 8, 15)]);
  if (id === 'cactus' || id === 'decorated_pot') return block([px(1, 0, 1, 15, 16, 15)]);
  if (id === 'bamboo') return block([px(6.5, 0, 6.5, 9.5, 16, 9.5)]);
  if (id === 'chorus_plant') return block([px(4, 0, 4, 12, 16, 12)]);
  if (/_(skull|head)$/.test(id)) return block(id.includes('wall') ? facing(px(4, 4, 8, 12, 12, 16)) : [px(4, 0, 4, 12, 8, 12)]);
  if (id === 'bell') return block([px(4, 4, 4, 12, 6, 12), px(5, 6, 5, 11, 13, 11), px(0, 13, 7, 16, 15, 9)]);
  if (id === 'grindstone') return block(facing(px(4, 4, 2, 12, 16, 14), px(2, 0, 6, 4, 10, 10), px(12, 0, 6, 14, 10, 10)));
  if (id === 'sea_pickle') return detail([px(6, 0, 6, 10, 6, 10), px(2, 0, 9, 6, 4, 13), px(9, 0, 2, 13, 5, 6)].slice(0, Number(p.pickles ?? 1)));
  if (id === 'cocoa') return detail(facing(px(5, 5, 1, 11, 12, 7)));
  if (id === 'tripwire_hook') return detail(facing(px(6, 1, 14, 10, 9, 16), px(7, 5, 9, 9, 7, 14)));
  if (id === 'scaffolding') return block([px(0, 14, 0, 16, 16, 16), px(0, 0, 0, 2, 14, 2), px(14, 0, 0, 16, 14, 2), px(0, 0, 14, 2, 14, 16), px(14, 0, 14, 16, 14, 16)]);
  if (id === 'composter') return block([px(0, 0, 0, 16, 2, 16), px(0, 2, 0, 16, 16, 2), px(0, 2, 14, 16, 16, 16), px(0, 2, 2, 2, 16, 14), px(14, 2, 2, 16, 16, 14)]);
  if (id === 'end_portal_frame') return block([px(0, 0, 0, 16, 13, 16)]);
  if (id === 'water') return { boxes: [[0, 0, 0, 1, Number(p.level ?? 0) ? Math.max(0.1, 0.9 - Number(p.level) * 0.1) : 0.9, 1]], solid: false };
  if (PLANT.test(id)) return CROSS;
  return FULL;
}

const cache = new WeakMap<PaletteEntry, BlockShape>();
/** Geometria do bloco em caixas dentro do cubo unitário (estandartes passam dele). */
export function blockShape(e: PaletteEntry): BlockShape {
  let s = cache.get(e);
  if (!s) cache.set(e, (s = compute(e)));
  return s;
}
/** Cubo opaco: esconde vizinhos e recebe oclusão ambiente. */
export const isOpaqueCube = (e: PaletteEntry): boolean => !!blockShape(e).full && !blockInfo(e.blockId).transparent;
