import { blockInfo, luminance, shapeOf, variant, WOOD_IDS } from './blocks.ts';
import { fullId, VoxelGrid } from './grid.ts';
import type { PaletteEntry } from './types.ts';

type Role = 'planks' | 'roof' | 'log' | 'stone' | 'stone2' | 'wall' | 'dark' | 'glass' | 'leaves';
export interface Style {
  id: string;
  name: string;
  /** Madeira de portas, cercas e alçapões. */
  wood: string;
  roles: Record<Role, string>;
  /** Escuro → claro, usada em esculturas. */
  ramp: string[];
}

const style = (id: string, name: string, wood: string, r: string[], ramp: string[]): Style => {
  const [planks, roof, log, stone, stone2, wall, dark, glass, leaves] = r;
  return { id, name, wood, roles: { planks, roof, log, stone, stone2, wall, dark, glass, leaves }, ramp };
};

export const STYLES: Style[] = [
  style('classic', 'Classic', 'oak',
    ['oak_planks', 'bricks', 'oak_log', 'stone_bricks', 'cobblestone', 'white_terracotta', 'gray_concrete', 'glass', 'oak_leaves'],
    ['oak_log', 'bricks', 'cobblestone', 'oak_planks', 'birch_planks', 'white_terracotta']),
  style('northern', 'Northern Timber', 'spruce',
    ['spruce_planks', 'deepslate_tiles', 'stripped_spruce_log', 'cobblestone', 'mossy_cobblestone', 'birch_planks', 'deepslate_bricks', 'light_gray_stained_glass', 'spruce_leaves'],
    ['deepslate_tiles', 'spruce_log', 'spruce_planks', 'mossy_cobblestone', 'cobblestone', 'birch_planks']),
  style('darkwood', 'Darkwood', 'dark_oak',
    ['dark_oak_planks', 'blackstone', 'dark_oak_log', 'deepslate_bricks', 'polished_blackstone_bricks', 'brown_terracotta', 'black_concrete', 'gray_stained_glass', 'dark_oak_leaves'],
    ['blackstone', 'dark_oak_log', 'dark_oak_planks', 'deepslate_bricks', 'spruce_planks', 'mangrove_planks']),
  style('moss', 'Pedra & Musgo', 'jungle',
    ['mossy_cobblestone', 'mossy_stone_bricks', 'oak_log', 'stone_bricks', 'mossy_stone_bricks', 'andesite', 'deepslate', 'green_stained_glass', 'moss_block'],
    ['deepslate', 'moss_block', 'mossy_cobblestone', 'mossy_stone_bricks', 'stone_bricks', 'andesite']),
  style('copper', 'Ouro & Cobre', 'acacia',
    ['cut_copper', 'oxidized_cut_copper', 'copper_block', 'smooth_sandstone', 'exposed_cut_copper', 'gold_block', 'netherite_block', 'orange_stained_glass', 'weathered_cut_copper'],
    ['netherite_block', 'oxidized_cut_copper', 'cut_copper', 'copper_block', 'gold_block', 'smooth_sandstone']),
  style('neon', 'Obsidiana & Neon', 'warped',
    ['polished_blackstone_bricks', 'dark_prismarine', 'crying_obsidian', 'blackstone', 'obsidian', 'magenta_concrete', 'obsidian', 'cyan_stained_glass', 'warped_wart_block'],
    ['obsidian', 'crying_obsidian', 'purple_concrete', 'magenta_concrete', 'light_blue_concrete', 'sea_lantern']),
  style('ice', 'Gelo & Quartzo', 'pale_oak',
    ['smooth_quartz', 'prismarine_bricks', 'quartz_pillar', 'quartz_block', 'blue_ice', 'snow_block', 'cyan_terracotta', 'light_blue_stained_glass', 'packed_ice'],
    ['prismarine', 'prismarine_bricks', 'blue_ice', 'packed_ice', 'quartz_block', 'snow_block']),
  style('sakura', 'Sakura', 'cherry',
    ['cherry_planks', 'mangrove_planks', 'cherry_log', 'polished_diorite', 'calcite', 'white_concrete', 'deepslate_tiles', 'pink_stained_glass', 'cherry_leaves'],
    ['cherry_log', 'mangrove_planks', 'pink_terracotta', 'pink_concrete', 'cherry_planks', 'white_wool']),
];

const DARK_WOOD = /^(spruce|dark_oak|mangrove|crimson)_planks$/;
function roleOf(base: string): Role | undefined {
  const id = base.slice(10);
  if (DARK_WOOD.test(id) || /^(bricks|deepslate_tiles)$/.test(id)) return 'roof';
  if (id.endsWith('_planks')) return 'planks';
  if (/_(log|stem)$/.test(id)) return 'log';
  if (/^(stone|stone_bricks|cobblestone|andesite|polished_andesite|smooth_stone|chiseled_stone_bricks|deepslate_bricks)$/.test(id)) return 'stone';
  if (/^(mossy_|cracked_)/.test(id)) return 'stone2';
  if (/^(white|light_gray)_(terracotta|concrete|wool)$|^(quartz_block|smooth_quartz|calcite)$/.test(id)) return 'wall';
  if (/^(gray|black)_concrete$/.test(id)) return 'dark';
  if (/glass$/.test(id)) return 'glass';
  if (id.endsWith('_leaves')) return 'leaves';
  return undefined;
}

const PILLAR = /_(log|stem|pillar)$/;

function restyleArchitectural(e: PaletteEntry, s: Style): PaletteEntry {
  const info = blockInfo(e.blockId), shape = shapeOf(e.blockId);
  if (shape === 'fence' || shape === 'door' || shape === 'trapdoor') {
    return WOOD_IDS.some((w) => e.blockId === `minecraft:${w}_${shape}`) ? { ...e, blockId: `minecraft:${s.wood}_${shape}` } : e;
  }
  const role = roleOf(info.base ?? e.blockId);
  if (!role) return e;
  const target = variant(s.roles[role], shape) ?? variant(s.roles.roof, shape);
  if (!target) return e;
  const out: PaletteEntry = { blockId: target };
  let props = e.properties;
  if (shape === 'full') props = PILLAR.test(target) ? { axis: props?.axis ?? 'y' } : target.endsWith('_leaves') ? { persistent: 'true' } : undefined;
  if (props) out.properties = props;
  return out;
}

/**
 * Troca a paleta sem tocar nos índices das células, por isso é instantânea.
 * Em esculturas a troca segue a luminosidade; detalhes com menos de 1,2% dos blocos
 * (olhos, flor) mantêm a cor original.
 */
export function restyle(grid: VoxelGrid, styleId: string, sculpture: boolean): VoxelGrid {
  const s = STYLES.find((x) => x.id === styleId);
  if (!s) return grid;
  let palette: PaletteEntry[];
  if (!sculpture) palette = grid.palette.map((e, i) => (i ? restyleArchitectural(e, s) : e));
  else {
    const n = new Float64Array(grid.palette.length);
    let total = 0;
    for (const v of grid.data) if (v) { n[v]++; total++; }
    const lum = grid.palette.map((e) => luminance(blockInfo(e.blockId).color));
    const main = lum.filter((_, i) => i && n[i] >= total * 0.012);
    const lo = Math.min(...main), hi = Math.max(...main);
    palette = grid.palette.map((e, i) => {
      if (!i || n[i] < total * 0.012) return e;
      const t = hi - lo < 0.02 ? 0.5 : (lum[i] - lo) / (hi - lo);
      const id = fullId(s.ramp[Math.min(s.ramp.length - 1, Math.floor(t * s.ramp.length))]);
      return PILLAR.test(id) ? { blockId: id, properties: { axis: 'y' } } : { blockId: id };
    });
  }
  return new VoxelGrid([...grid.size], palette, grid.data);
}
