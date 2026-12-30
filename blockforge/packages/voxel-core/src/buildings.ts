import { Builder, scaleGrid } from './builder.ts';
import type { VoxelGrid } from './grid.ts';
import type { Category } from './types.ts';

export interface BuildingInfo { id: string; name: string; category: Category; description: string }
interface BuildingDef extends BuildingInfo { build: () => VoxelGrid }

const Y = { axis: 'y' }, X = { axis: 'x' }, Z = { axis: 'z' };
const LEAF = { persistent: 'true' };
const HANG = { hanging: 'true', waterlogged: 'false' }, STANDING = { hanging: 'false', waterlogged: 'false' };
const stair = (facing: string, half = 'bottom') => ({ facing, half, shape: 'straight', waterlogged: 'false' });
const slab = (type: string) => ({ type, waterlogged: 'false' });
const shutter = (facing: string) => ({ facing, half: 'bottom', open: 'true', powered: 'false', waterlogged: 'false' });

function ravenwick(): VoxelGrid {
  const b = new Builder([11, 9, 15]);
  b.box(0, 0, 0, 10, 0, 14, 'grass_block').box(1, 0, 1, 9, 0, 13, 'cobblestone').box(2, 0, 2, 8, 0, 12, 'oak_planks');
  b.box(4, 0, 14, 6, 0, 14, 'dirt_path');
  b.walls(1, 1, 1, 9, 3, 13, 'calcite').walls(1, 1, 1, 9, 1, 13, 'stone_bricks');
  for (const x of [1, 9]) for (const z of [1, 5, 9, 13]) b.box(x, 1, z, x, 3, z, 'spruce_log', Y);
  for (const z of [1, 13]) for (const x of [4, 6]) b.box(x, 1, z, x, 3, z, 'spruce_log', Y);
  // Telhado: beiral em y=3 e cumeeira em y=8.
  b.gable(0, 3, 0, 10, 14, 'dark_oak_stairs', 'dark_oak_planks', 'dark_oak_slab', 'z', 'calcite', 1);
  for (const z of [1, 13]) {
    b.box(2, 4, z, 8, 4, z, 'stripped_spruce_log', X).box(5, 5, z, 5, 6, z, 'spruce_log', Y).set(5, 5, z, 'glass_pane');
    for (const x of [2, 8]) b.set(x, 2, z, 'glass_pane');
  }
  for (const x of [1, 9]) for (const z of [3, 7, 11]) {
    const out = x === 1 ? 0 : 10, facing = x === 1 ? 'west' : 'east';
    b.set(x, 2, z, 'glass_pane').set(out, 2, z - 1, 'spruce_trapdoor', shutter(facing)).set(out, 2, z + 1, 'spruce_trapdoor', shutter(facing));
    b.set(out, 1, z, z === 7 ? 'poppy' : 'dandelion');
  }
  b.door(5, 1, 13, 'spruce', 'north').set(5, 3, 13, 'stripped_spruce_log', X);
  b.set(5, 6, 14, 'lantern', HANG).set(3, 1, 14, 'oxeye_daisy').set(7, 1, 14, 'cornflower');
  // Chaminé atravessando o telhado.
  b.box(8, 1, 3, 8, 8, 3, 'bricks').set(8, 1, 4, 'furnace', { facing: 'west', lit: 'false' });
  // Interior
  b.box(2, 1, 2, 4, 2, 2, 'bookshelf').set(2, 1, 4, 'crafting_table').set(2, 1, 5, 'barrel', { facing: 'up', open: 'false' });
  b.box(4, 1, 5, 6, 1, 9, 'red_carpet').set(2, 1, 11, 'hay_block', Y).set(2, 1, 12, 'hay_block', Y).set(8, 1, 12, 'barrel', { facing: 'up', open: 'false' });
  b.box(1, 4, 7, 9, 4, 7, 'stripped_spruce_log', X).set(5, 3, 7, 'lantern', HANG);
  b.box(0, 3, 7, 0, 3, 7, 'dark_oak_stairs', stair('east')).box(10, 3, 7, 10, 3, 7, 'dark_oak_stairs', stair('west'));
  b.set(1, 4, 7, 'dark_oak_stairs', stair('east')).set(9, 4, 7, 'dark_oak_stairs', stair('west'));
  return b.finish();
}

function cabin(): VoxelGrid {
  const b = new Builder([13, 11, 14]);
  b.box(0, 0, 0, 12, 0, 13, 'grass_block').box(1, 0, 1, 11, 0, 9, 'cobblestone').box(2, 0, 2, 10, 0, 8, 'spruce_planks');
  for (let y = 1; y <= 4; y++) {
    b.box(1, y, 1, 11, y, 1, 'spruce_log', X).box(1, y, 9, 11, y, 9, 'spruce_log', X);
    b.box(1, y, 2, 1, y, 8, 'spruce_log', Z).box(11, y, 2, 11, y, 8, 'spruce_log', Z);
  }
  for (const x of [1, 11]) for (const z of [1, 9]) b.box(x, 1, z, x, 4, z, 'stripped_spruce_log', Y);
  b.gable(0, 4, 0, 12, 10, 'spruce_stairs', 'spruce_planks', 'spruce_slab', 'z', 'spruce_planks', 1);
  for (const x of [3, 9]) b.box(x, 2, 9, x, 3, 9, 'glass_pane');
  for (const x of [1, 11]) for (const z of [4, 6]) b.box(x, 2, z, x, 3, z, 'glass_pane');
  b.set(6, 6, 9, 'glass_pane').set(6, 6, 1, 'glass_pane').door(6, 1, 9, 'spruce', 'north');
  // Varanda coberta
  b.box(2, 0, 10, 10, 0, 12, 'spruce_planks');
  for (const x of [2, 10]) b.box(x, 1, 12, x, 3, 12, 'spruce_fence');
  for (const x of [3, 4, 8, 9]) b.set(x, 1, 12, 'spruce_fence');
  b.box(2, 4, 11, 10, 4, 12, 'spruce_slab', slab('bottom')).set(4, 3, 12, 'lantern', HANG).set(8, 3, 12, 'lantern', HANG);
  b.box(5, 0, 13, 7, 0, 13, 'dirt_path');
  // Lareira de pedra
  b.box(5, 1, 0, 7, 3, 0, 'cobblestone').box(6, 4, 0, 6, 10, 0, 'cobblestone').set(6, 1, 2, 'furnace', { facing: 'south', lit: 'false' });
  b.set(2, 1, 2, 'crafting_table').set(3, 1, 2, 'barrel', { facing: 'up', open: 'false' }).box(9, 1, 2, 10, 2, 2, 'bookshelf').box(5, 1, 5, 7, 1, 7, 'green_carpet');
  b.set(10, 1, 7, 'hay_block', Y).set(10, 1, 8, 'hay_block', Y).set(6, 4, 5, 'spruce_planks').set(6, 3, 5, 'lantern', HANG);
  b.set(1, 1, 11, 'poppy').set(11, 1, 11, 'dandelion').box(12, 1, 3, 12, 1, 6, 'spruce_log', Z);
  return b.finish();
}

/** Torre redonda com piso, janelas e ameias salientes. */
function tower(b: Builder, cx: number, cz: number, r: number, top: number, floors: number[]): void {
  const inside = (x: number, z: number, q: number) => (x - cx) ** 2 + (z - cz) ** 2 <= (q + 0.35) ** 2;
  for (let z = cz - r - 1; z <= cz + r + 1; z++) for (let x = cx - r - 1; x <= cx + r + 1; x++) {
    const wall = inside(x, z, r) && !inside(x, z, r - 1);
    if (inside(x, z, r)) b.set(x, 0, z, 'cobblestone');
    for (let y = 1; y <= top; y++) {
      if (wall) b.set(x, y, z, (x * 7 + y * 13 + z * 5) % 11 === 0 ? 'mossy_stone_bricks' : (x * 3 + y * 5 + z * 11) % 13 === 0 ? 'cracked_stone_bricks' : 'stone_bricks');
      else if (inside(x, z, r - 1)) b.set(x, y, z, floors.includes(y) || y === top ? 'spruce_planks' : 'air');
    }
    if (inside(x, z, r + 1) && !inside(x, z, r)) b.set(x, top, z, 'stone_brick_slab', slab('top')).set(x, top + 1, z, 'stone_bricks');
    if (inside(x, z, r + 1) && !inside(x, z, r) && (Math.round(Math.atan2(z - cz, x - cx) * (r + 1)) & 1) === 0) b.set(x, top + 2, z, 'stone_bricks');
  }
  for (const y of [5, ...floors.map((f) => f + 3)]) if (y + 1 < top) for (const [dx, dz] of [[r, 0], [-r, 0], [0, r], [0, -r]]) b.box(cx + dx, y, cz + dz, cx + dx, y + 1, cz + dz, 'iron_bars');
}

function ladder(b: Builder, x: number, z: number, y0: number, y1: number): void {
  b.box(x, y0, z, x, y1, z, 'ladder', { facing: 'south', waterlogged: 'false' });
}

function castle(): VoxelGrid {
  const b = new Builder([43, 27, 37]);
  b.box(0, 0, 0, 42, 0, 36, 'grass_block').box(5, 0, 5, 37, 0, 31, 'cobblestone');
  // Muralha com passarela
  b.walls(5, 1, 5, 37, 9, 31, 'stone_bricks').walls(5, 1, 5, 37, 2, 31, 'cobblestone').walls(6, 9, 6, 36, 9, 30, 'stone_bricks').walls(7, 9, 7, 35, 9, 29, 'stone_brick_slab', slab('top'));
  b.battlements(5, 10, 5, 37, 31, 'stone_bricks');
  for (let x = 9; x <= 33; x += 6) for (const z of [5, 31]) if (Math.abs(x - 21) > 4) b.box(x, 5, z, x, 6, z, 'iron_bars');
  for (let z = 11; z <= 25; z += 7) for (const x of [5, 37]) b.box(x, 5, z, x, 6, z, 'iron_bars');
  // Duas torres na fachada
  for (const x of [6, 36]) {
    tower(b, x, 30, 5, 20, [7, 14]);
    b.box(x - 1, 1, 25, x + 1, 3, 25, 'air');
    ladder(b, x, 26, 1, 20);
    b.box(x, 21, 30, x, 24, 30, 'spruce_fence').box(x + 1, 23, 30, x + 3, 24, 30, 'red_wool').set(x, 25, 30, 'gold_block');
  }
  // Portão
  b.box(17, 1, 30, 25, 12, 33, 'stone_bricks').box(19, 1, 30, 23, 5, 33, 'air').box(20, 6, 30, 22, 6, 33, 'air');
  b.box(19, 6, 33, 19, 6, 33, 'stone_brick_stairs', stair('west', 'top')).box(23, 6, 33, 23, 6, 33, 'stone_brick_stairs', stair('east', 'top'));
  b.box(19, 4, 32, 23, 5, 32, 'iron_bars').box(20, 6, 32, 22, 6, 32, 'iron_bars').battlements(17, 13, 30, 25, 33, 'stone_bricks').box(18, 12, 31, 24, 12, 32, 'spruce_planks');
  b.box(20, 8, 34, 22, 11, 34, 'red_wool').box(21, 9, 34, 21, 10, 34, 'gold_block');
  b.set(18, 5, 34, 'stone_bricks').set(24, 5, 34, 'stone_bricks').set(18, 4, 34, 'lantern', HANG).set(24, 4, 34, 'lantern', HANG);
  b.box(19, 0, 18, 23, 0, 36, 'dirt_path').box(19, 0, 30, 23, 0, 33, 'spruce_planks');
  // Torre de menagem
  b.box(13, 0, 8, 29, 0, 18, 'polished_andesite').walls(13, 1, 8, 29, 16, 18, 'stone_bricks').walls(13, 1, 8, 29, 1, 18, 'cobblestone');
  for (const x of [13, 29]) for (const z of [8, 18]) b.box(x, 1, z, x, 17, z, 'polished_andesite');
  b.box(14, 7, 9, 28, 7, 17, 'spruce_planks').box(14, 16, 9, 28, 16, 17, 'spruce_planks').battlements(13, 17, 8, 29, 18, 'stone_bricks');
  b.gable(16, 17, 9, 26, 17, 'dark_oak_stairs', 'dark_oak_planks', 'dark_oak_slab', 'z', 'stone_bricks');
  for (const x of [16, 26]) for (const y of [3, 10]) b.box(x, y, 18, x, y + 2, 18, 'glass_pane').box(x, y, 8, x, y + 2, 8, 'glass_pane');
  for (const z of [11, 15]) for (const x of [13, 29]) b.box(x, 10, z, x, 12, z, 'glass_pane');
  b.box(20, 10, 18, 22, 12, 18, 'red_stained_glass').door(21, 1, 18, 'dark_oak', 'north').box(20, 3, 18, 22, 3, 18, 'chiseled_stone_bricks');
  // Salão do trono
  b.box(20, 1, 10, 22, 1, 17, 'red_carpet').box(19, 1, 9, 23, 1, 9, 'polished_andesite').set(21, 2, 9, 'dark_oak_stairs', stair('north'));
  for (const x of [16, 26]) for (const z of [11, 15]) b.box(x, 1, z, x, 6, z, 'stone_bricks').set(x > 21 ? x - 1 : x + 1, 6, z, 'lantern', HANG);
  ladder(b, 27, 9, 1, 7); b.box(15, 8, 9, 20, 9, 9, 'bookshelf').set(21, 15, 13, 'lantern', HANG);
  // Pátio
  b.box(9, 1, 20, 11, 1, 22, 'hay_block', Y).set(10, 2, 21, 'hay_block', Y).set(32, 1, 12, 'crafting_table').set(33, 1, 12, 'barrel', { facing: 'up', open: 'false' });
  b.walls(31, 1, 19, 33, 1, 21, 'cobblestone').set(32, 1, 20, 'water', { level: '0' });
  for (const [x, z] of [[2, 3], [40, 3], [2, 20], [40, 20]]) b.box(x, 1, z, x, 4, z, 'oak_log', Y).box(x - 1, 4, z - 1, x + 1, 5, z + 1, 'oak_leaves', LEAF).set(x, 4, z, 'oak_log', Y).set(x, 6, z, 'oak_leaves', LEAF);
  return b.finish();
}

function watchtower(): VoxelGrid {
  const b = new Builder([11, 24, 11]);
  b.box(0, 0, 0, 10, 0, 10, 'grass_block').box(2, 0, 2, 8, 0, 8, 'cobblestone');
  b.walls(2, 1, 2, 8, 12, 8, 'stone_bricks').walls(2, 1, 2, 8, 2, 8, 'cobblestone');
  for (const x of [2, 8]) for (const z of [2, 8]) b.box(x, 1, z, x, 13, z, 'spruce_log', Y);
  for (const [x, y, z] of [[4, 3, 2], [2, 7, 5], [8, 9, 6], [6, 5, 8], [3, 2, 8]]) b.set(x, y, z, 'mossy_stone_bricks');
  b.box(3, 6, 3, 7, 6, 7, 'spruce_planks');
  for (const [x, z] of [[5, 2], [2, 5], [8, 5], [5, 8]]) b.box(x, 8, z, x, 9, z, 'glass_pane');
  // Mirante saliente
  for (let i = 2; i <= 8; i++) {
    b.set(i, 12, 1, 'stone_brick_stairs', stair('south', 'top')).set(i, 12, 9, 'stone_brick_stairs', stair('north', 'top'));
    b.set(1, 12, i, 'stone_brick_stairs', stair('east', 'top')).set(9, 12, i, 'stone_brick_stairs', stair('west', 'top'));
  }
  b.box(1, 13, 1, 9, 13, 9, 'spruce_planks').walls(1, 14, 1, 9, 14, 9, 'spruce_fence');
  for (const x of [1, 9]) for (const z of [1, 9]) b.box(x, 14, z, x, 17, z, 'spruce_log', Y);
  // Telhado em quatro águas
  for (let i = 0; i < 5; i++) {
    const a = i, c = 10 - i, y = 18 + i;
    for (let k = a; k <= c; k++) b.set(k, y, a, 'dark_oak_stairs', stair('south')).set(k, y, c, 'dark_oak_stairs', stair('north'));
    for (let k = a + 1; k < c; k++) b.set(a, y, k, 'dark_oak_stairs', stair('east')).set(c, y, k, 'dark_oak_stairs', stair('west'));
    for (const p of [a, c]) for (const q of [a, c]) b.set(p, y, q, 'dark_oak_planks');
  }
  b.set(5, 22, 5, 'dark_oak_planks').set(5, 23, 5, 'gold_block').box(5, 17, 5, 5, 22, 5, 'dark_oak_planks').set(5, 16, 5, 'lantern', HANG);
  b.door(5, 1, 8, 'spruce', 'north').set(4, 3, 9, 'stone_bricks').set(4, 2, 9, 'lantern', HANG);
  ladder(b, 5, 3, 1, 13); b.set(5, 8, 2, 'stone_bricks').set(5, 9, 2, 'stone_bricks');
  b.set(3, 7, 7, 'barrel', { facing: 'up', open: 'false' }).set(7, 1, 7, 'crafting_table').set(7, 7, 7, 'hay_block', Y).box(5, 0, 9, 5, 0, 10, 'dirt_path');
  return b.finish();
}

function mansion(): VoxelGrid {
  const b = new Builder([39, 14, 31]);
  b.box(0, 0, 0, 38, 0, 30, 'grass_block').box(3, 0, 3, 35, 0, 16, 'smooth_stone').box(4, 0, 4, 34, 0, 15, 'birch_planks');
  // Térreo
  b.walls(4, 1, 4, 34, 4, 15, 'white_concrete').box(3, 5, 3, 35, 5, 17, 'white_concrete').box(5, 5, 5, 33, 5, 14, 'birch_planks');
  b.box(12, 1, 15, 30, 4, 15, 'glass').box(12, 1, 15, 12, 4, 15, 'gray_concrete').box(21, 1, 15, 21, 4, 15, 'gray_concrete').box(30, 1, 15, 30, 4, 15, 'gray_concrete');
  b.box(34, 2, 7, 34, 3, 12, 'glass').box(8, 2, 4, 14, 3, 4, 'glass').box(5, 1, 15, 8, 4, 15, 'dark_oak_planks').box(9, 3, 15, 10, 4, 15, 'dark_oak_planks');
  b.door(9, 1, 15, 'dark_oak', 'north', 'left').door(10, 1, 15, 'dark_oak', 'north', 'right');
  // Andar superior deslocado, com varanda de vidro
  b.walls(12, 6, 4, 34, 9, 14, 'white_concrete').box(11, 10, 3, 35, 10, 16, 'white_concrete').box(13, 10, 5, 33, 10, 13, 'smooth_stone');
  b.box(14, 6, 14, 32, 9, 14, 'glass').box(23, 6, 14, 23, 9, 14, 'gray_concrete').box(12, 7, 7, 12, 8, 11, 'glass').box(34, 7, 7, 34, 8, 11, 'glass').box(16, 7, 4, 22, 8, 4, 'glass');
  b.box(11, 6, 17, 35, 6, 17, 'light_blue_stained_glass_pane').box(35, 6, 15, 35, 6, 16, 'light_blue_stained_glass_pane').box(11, 6, 15, 11, 6, 16, 'light_blue_stained_glass_pane').box(26, 6, 14, 26, 7, 14, 'air');
  b.walls(11, 11, 3, 35, 11, 16, 'smooth_stone_slab', slab('bottom')).box(28, 11, 5, 31, 13, 8, 'gray_concrete');
  for (const x of [3, 35]) b.box(x, 1, 17, x, 4, 17, 'gray_concrete');
  // Terraço verde sobre a garagem
  b.box(4, 6, 4, 10, 6, 14, 'moss_block'); for (const [x, z] of [[5, 6], [8, 9], [6, 12]]) b.box(x, 7, z, x + 1, 7, z, 'oak_leaves', LEAF);
  // Escada interna
  for (let i = 0; i < 5; i++) { b.set(15 + i, 1 + i, 5, 'quartz_stairs', stair('east')).set(15 + i, 1 + i, 6, 'quartz_stairs', stair('east')); if (i) b.box(15 + i, 1, 5, 15 + i, i, 6, 'smooth_quartz'); }
  b.box(15, 5, 5, 18, 5, 6, 'air');
  // Móveis
  b.box(24, 1, 8, 28, 1, 8, 'gray_wool').box(24, 1, 9, 24, 1, 11, 'gray_wool').box(26, 1, 10, 28, 1, 12, 'light_gray_carpet').box(27, 1, 11, 27, 1, 11, 'smooth_quartz');
  b.box(24, 2, 5, 28, 3, 5, 'black_concrete').box(24, 1, 5, 28, 1, 5, 'dark_oak_planks').box(5, 1, 5, 9, 1, 5, 'smooth_quartz').set(7, 1, 5, 'furnace', { facing: 'south', lit: 'false' }).box(6, 1, 9, 8, 1, 10, 'quartz_slab', slab('top'));
  b.box(28, 6, 6, 30, 6, 8, 'cyan_wool').box(28, 6, 5, 30, 7, 5, 'dark_oak_planks').box(32, 6, 6, 33, 8, 6, 'bookshelf');
  for (const [x, y, z] of [[8, 5, 9], [18, 5, 11], [27, 5, 10], [19, 10, 10], [28, 10, 9], [8, 5, 17], [25, 5, 17]]) b.set(x, y, z, 'sea_lantern');
  // Deck e piscina
  b.box(11, 0, 17, 36, 0, 28, 'smooth_stone').box(14, 0, 20, 32, 0, 26, 'light_blue_concrete').walls(13, 1, 19, 33, 1, 27, 'quartz_block').box(14, 1, 20, 32, 1, 26, 'water', { level: '0' });
  for (const [x, z] of [[14, 20], [32, 20], [14, 26], [32, 26], [23, 23]]) b.set(x, 0, z, 'sea_lantern');
  b.box(16, 1, 18, 17, 1, 18, 'white_wool').box(20, 1, 18, 21, 1, 18, 'white_wool').box(33, 2, 23, 35, 2, 23, 'smooth_quartz_slab', slab('bottom')).box(35, 1, 23, 35, 1, 23, 'quartz_block');
  b.box(8, 0, 16, 10, 0, 30, 'light_gray_concrete');
  for (const [x, z] of [[2, 22], [5, 27], [37, 8]]) b.box(x, 1, z, x, 4, z, 'birch_log', Y).box(x - 1, 4, z - 1, x + 1, 5, z + 1, 'birch_leaves', LEAF).set(x, 4, z, 'birch_log', Y).set(x, 6, z, 'birch_leaves', LEAF);
  b.box(1, 1, 2, 1, 1, 18, 'oak_leaves', LEAF).box(12, 1, 29, 36, 1, 29, 'oak_leaves', LEAF);
  return b.finish();
}

function lHouse(): VoxelGrid {
  const b = new Builder([25, 8, 23]);
  b.box(0, 0, 0, 24, 0, 22, 'grass_block');
  // Duas alas formando o L
  const wings: [number, number, number, number][] = [[2, 2, 22, 9], [2, 2, 9, 20]];
  for (const [x0, z0, x1, z1] of wings) b.walls(x0, 1, z0, x1, 4, z1, 'white_concrete');
  for (const [x0, z0, x1, z1] of wings) b.box(x0 + 1, 1, z0 + 1, x1 - 1, 4, z1 - 1, 'air').box(x0, 0, z0, x1, 0, z1, 'light_gray_concrete').box(x0 + 1, 0, z0 + 1, x1 - 1, 0, z1 - 1, 'oak_planks');
  for (const [x0, z0, x1, z1] of wings) b.box(x0 - 1, 5, z0 - 1, x1 + 1, 5, z1 + 1, 'smooth_quartz');
  for (const [x0, z0, x1, z1] of wings) b.box(x0, 6, z0, x1, 6, z1, 'gray_concrete');
  // Pátio interno envidraçado
  b.box(11, 1, 9, 21, 4, 9, 'glass').box(9, 1, 11, 9, 4, 18, 'glass').box(16, 1, 9, 16, 4, 9, 'oak_planks').box(9, 1, 15, 9, 4, 15, 'oak_planks').box(9, 1, 9, 9, 4, 9, 'oak_planks');
  b.box(2, 2, 5, 2, 3, 8, 'glass').box(2, 2, 13, 2, 3, 17, 'glass').box(22, 2, 4, 22, 3, 7, 'glass').box(12, 3, 2, 19, 3, 2, 'glass').box(4, 2, 20, 7, 3, 20, 'glass');
  b.door(10, 1, 9, 'oak', 'north').box(10, 3, 9, 10, 4, 9, 'white_concrete');
  b.box(10, 0, 10, 22, 0, 20, 'smooth_stone').box(13, 0, 13, 19, 0, 17, 'light_blue_concrete').walls(12, 1, 12, 20, 1, 18, 'smooth_quartz').box(13, 1, 13, 19, 1, 17, 'water', { level: '0' });
  b.box(12, 1, 3, 15, 1, 3, 'smooth_quartz').set(13, 1, 3, 'furnace', { facing: 'south', lit: 'false' }).box(17, 1, 5, 19, 1, 6, 'oak_slab', slab('top')).box(4, 1, 5, 4, 1, 8, 'light_gray_wool').box(5, 1, 5, 6, 1, 5, 'light_gray_wool').box(6, 1, 7, 7, 1, 8, 'white_carpet');
  b.box(4, 1, 15, 5, 1, 17, 'light_blue_wool').box(3, 1, 11, 3, 3, 12, 'bookshelf');
  for (const [x, z] of [[6, 6], [14, 6], [19, 6], [6, 12], [6, 17]]) b.set(x, 5, z, 'sea_lantern');
  for (const [x, z] of [[22, 21], [23, 12]]) b.box(x - 1, 1, z - 1, x + 1, 2, z + 1, 'oak_leaves', LEAF).set(x, 1, z, 'oak_log', Y);
  b.set(11, 1, 21, 'lantern', STANDING).box(10, 0, 21, 10, 0, 22, 'smooth_stone').box(15, 7, 4, 17, 7, 6, 'black_concrete');
  return b.finish();
}

const DEFS: BuildingDef[] = [
  { id: 'ravenwick', name: 'Casa Medieval Ravenwick', category: 'medieval', description: '11×9×15 · duas águas, vigas e chaminé', build: ravenwick },
  { id: 'cabin', name: 'Cabana Rústica', category: 'medieval', description: 'Troncos, varanda coberta e lareira', build: cabin },
  { id: 'castle', name: 'Castelo de Duas Torres', category: 'castle', description: 'Muralha com ameias, portão e salão', build: castle },
  { id: 'watchtower', name: 'Torre de Vigia Compacta', category: 'castle', description: 'Mirante de madeira sobre base de pedra', build: watchtower },
  { id: 'mansion', name: 'Mansão Moderna', category: 'modern', description: 'Piscina, varanda e fachada de vidro', build: mansion },
  { id: 'l_house', name: 'Casa Minimalista em L', category: 'modern', description: 'Pátio com espelho d’água', build: lHouse },
];
export const BUILDINGS: BuildingInfo[] = DEFS.map(({ build: _, ...info }) => info);

export function buildBuilding(id: string, scale = 1): VoxelGrid {
  const d = DEFS.find((x) => x.id === id);
  if (!d) throw new Error(`Construção desconhecida: ${id}.`);
  return scaleGrid(d.build(), scale);
}
