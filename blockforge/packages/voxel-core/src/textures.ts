import { ATLAS } from './textures.data.ts';
import type { PaletteEntry } from './types.ts';

export type FaceKind = 'side' | 'top' | 'bottom' | 'front';
export const ATLAS_COLUMNS = 32;

const colors = new Map<string, string>(ATLAS.split(' ').map((s) => { const i = s.lastIndexOf(':'); return [s.slice(0, i), `#${s.slice(i + 1)}`]; }));
/** Posição de cada textura no atlas padrão. */
export const ATLAS_INDEX: ReadonlyMap<string, number> = new Map([...colors.keys()].map((k, i) => [k, i]));

/** Tons de bioma aplicados às texturas em escala de cinza. */
export const BIOME: [RegExp, string][] = [
  [/^grass_block_top$|^short_grass$|^(tall_grass|large_fern)_(top|bottom)$|^fern$|^sugar_cane$/, '#7cbd4b'], [/^spruce_leaves$/, '#619961'], [/^birch_leaves$/, '#80a755'],
  [/^(oak|jungle|acacia|dark_oak|mangrove)_leaves$|^vine$/, '#5fae32'], [/^lily_pad$/, '#208030'], [/^water_still$/, '#3f76e4'], [/^redstone_dust/, '#c01000'],
];

const DOUBLE = /^(tall_grass|large_fern|lilac|peony|rose_bush|sunflower|tall_seagrass|small_dripleaf_)$/;
const CROPS: Record<string, [string, number, number]> = { wheat: ['wheat_stage', 7, 7], carrots: ['carrots_stage', 7, 3], potatoes: ['potatoes_stage', 7, 3], beetroots: ['beetroots_stage', 3, 3], nether_wart: ['nether_wart_stage', 3, 2], sweet_berry_bush: ['sweet_berry_bush_stage', 3, 3], cocoa: ['cocoa_stage', 2, 2] };

/** ID do bloco mais o que muda a textura (`#upper`, `#head`, `#lit`, `#3`). */
export function textureKey(e: PaletteEntry): string {
  const p = e.properties, id = e.blockId;
  if (!p) return id;
  if (p.half === 'upper') return `${id}#upper`;
  if (p.part === 'head') return `${id}#head`;
  if (p.age && CROPS[id.slice(10)]) return `${id}#${p.age}`;
  if (p.lit === 'true' && /furnace|smoker|redstone_lamp|campfire/.test(id)) return `${id}#lit`;
  if (p.shape && id.endsWith('rail') && /^(north|south)_(east|west)$/.test(p.shape)) return `${id}#corner`;
  if (p.berries === 'true') return `${id}#lit`;
  return id;
}

const ALIAS: Record<string, string> = {
  smooth_quartz: 'quartz_block_bottom', smooth_sandstone: 'sandstone_top', smooth_red_sandstone: 'red_sandstone_top', snow_block: 'snow', magma_block: 'magma', water: 'water_still', lava: 'lava_still',
  smooth_basalt: 'basalt_smooth', bamboo: 'bamboo_stalk', bamboo_sapling: 'bamboo_stage0', wall_torch: 'torch', soul_wall_torch: 'soul_torch', redstone_wall_torch: 'redstone_torch', big_dripleaf: 'big_dripleaf_top',
  skeleton_skull: 'bone_block_side', wither_skeleton_skull: 'coal_block', dragon_head: 'obsidian', dragon_wall_head: 'obsidian', decorated_pot: 'terracotta', glow_lichen: 'vine', cave_vines: 'vine', cave_vines_plant: 'vine',
  raw_gold_block: 'gold_block', pearlescent_froglight: 'shroomlight', verdant_froglight: 'sea_lantern', ochre_froglight: 'glowstone', dripstone_block: 'granite', pointed_dripstone: 'granite', redstone_wire: 'redstone_dust_dot',
  bell: 'gold_block', small_dripleaf: 'small_dripleaf_top', azalea_bush: 'azalea_leaves', flowering_azalea_bush: 'flowering_azalea_leaves', cherry_sapling: 'pink_tulip', mangrove_propagule: 'jungle_sapling', stripped_pale_oak_log: 'stripped_birch_log', stripped_pale_oak_log_top: 'stripped_birch_log_top', grindstone: 'grindstone_side', repeater: 'repeater', comparator: 'comparator', candle: 'candle_wax', petrified_oak_slab: 'oak_planks', moss_carpet: 'moss_block', water_cauldron: 'cauldron', sticky_piston: 'piston', dried_kelp_block: 'dried_kelp',
};

/** Nomes de arquivo candidatos (sem .png) de uma face, no atlas padrão ou em um resource pack. */
export function textureNames(key: string, face: FaceKind, base?: string): string[] {
  const [full, tag] = key.split('#'), self = full.replace(/^.*:/, '');
  const top = face === 'top' || face === 'bottom', cap = (n: string) => (top ? `${n}_top` : n);
  if (self.endsWith('_door')) return [`${self}_${tag === 'upper' ? 'top' : 'bottom'}`];
  if (self.endsWith('_trapdoor') || self === 'iron_bars') return [self];
  const bed = /^(\w+)_bed$/.exec(self);
  if (bed) return [face === 'top' ? `${self}_${tag === 'head' ? 'head' : 'foot'}` : face === 'bottom' ? 'oak_planks' : `${self}_side`];
  // `front` leva a planta dos vasos e o fogo das fogueiras.
  if (self.startsWith('potted_')) return face === 'front' ? textureNames(self.slice(7), 'side') : [top ? 'dirt' : 'flower_pot'];
  if (self.endsWith('campfire')) return [face === 'front' ? (self === 'soul_campfire' ? 'soul_campfire_fire' : 'campfire_fire') : 'campfire_log'];
  if (/(_wood|_hyphae)$/.test(self)) return [self.replace('_wood', '_log').replace('_hyphae', '_stem')];
  if (CROPS[self]) { const [n, max, last] = CROPS[self]; return [n + Math.round((Number(tag ?? max) / max) * last)]; }
  if (DOUBLE.test(self)) return [`${self}_${tag === 'upper' ? 'top' : 'bottom'}`];
  let id = (base ?? full).replace(/^.*:/, '').replace(/^waxed_/, '');
  if (id === 'mushroom_stem' || id === 'big_dripleaf_stem') return [id];
  if (/_(log|stem)$|(^|_)basalt$|_pillar$/.test(id) && id !== 'smooth_basalt') return id.endsWith('basalt') ? [`${id}_${top ? 'top' : 'side'}`] : [ALIAS[cap(id)] ?? cap(id)];
  if (id.endsWith('rail')) return tag === 'corner' ? ['rail_corner'] : [id];
  switch (id) {
    case 'grass_block': case 'podzol': case 'mycelium': case 'dirt_path': return face === 'bottom' ? ['dirt'] : [top ? `${id}_top` : `${id}_side`];
    case 'crimson_nylium': case 'warped_nylium': return face === 'bottom' ? ['netherrack'] : [top ? id : `${id}_side`];
    case 'farmland': return [face === 'top' ? 'farmland_moist' : 'dirt'];
    case 'quartz_block': return [face === 'top' ? 'quartz_block_top' : face === 'bottom' ? 'quartz_block_bottom' : 'quartz_block_side'];
    case 'sandstone': case 'red_sandstone': return [top ? `${id}_${face}` : id];
    case 'cut_sandstone': case 'chiseled_sandstone': return [top ? 'sandstone_top' : id];
    case 'cut_red_sandstone': case 'chiseled_red_sandstone': return [top ? 'red_sandstone_top' : id];
    case 'bookshelf': return [top ? 'oak_planks' : id];
    case 'crafting_table': return face === 'bottom' ? ['oak_planks'] : [top ? 'crafting_table_top' : 'crafting_table_side'];
    case 'furnace': case 'blast_furnace': case 'smoker': return [top ? `${id}_top` : face === 'front' ? `${id}_front${tag === 'lit' ? '_on' : ''}` : `${id}_side`];
    case 'barrel': return [face === 'front' ? 'barrel_top' : face === 'bottom' ? 'barrel_bottom' : 'barrel_side'];
    case 'carved_pumpkin': case 'jack_o_lantern': return [top ? 'pumpkin_top' : face === 'front' ? id : 'pumpkin_side'];
    case 'pumpkin': case 'melon': case 'jukebox': case 'cartography_table': case 'loom': case 'smithing_table': case 'fletching_table': case 'beehive': case 'hopper': case 'composter': case 'scaffolding': case 'enchanting_table': case 'stonecutter': case 'lectern': case 'cake': case 'tnt': case 'target': case 'cactus': case 'daylight_detector': case 'end_portal_frame': case 'azalea': case 'flowering_azalea': case 'lodestone': case 'hay_block': case 'bone_block': case 'honey_block': {
      const n = id === 'flowering_azalea' ? 'azalea' : id;
      if (id === 'hopper') return [top ? 'hopper_top' : 'hopper_outside'];
      if (id === 'beehive') return [top ? 'beehive_end' : face === 'front' ? 'beehive_front' : 'beehive_side'];
      if (id === 'cartography_table') return [top ? 'cartography_table_top' : 'cartography_table_side1'];
      if (id === 'lectern') return [top ? 'lectern_top' : face === 'front' ? 'lectern_front' : 'lectern_sides'];
      return [`${n}_${face}`, `${n}_${top ? 'top' : 'side'}`, `${n}_side`];
    }
    case 'chest': case 'ender_chest': case 'trapped_chest': { const n = id === 'trapped_chest' ? 'chest' : id; return [top ? `${n}_top` : face === 'front' ? `${n}_front` : `${n}_side`]; }
    case 'observer': return [face === 'front' ? 'observer_front' : top ? 'observer_top' : 'observer_side'];
    case 'dispenser': case 'dropper': return [face === 'front' ? `${id}_front` : top ? 'furnace_top' : 'furnace_side'];
    case 'piston': case 'sticky_piston': return [face === 'front' ? (id === 'piston' ? 'piston_top' : 'piston_top_sticky') : face === 'bottom' ? 'piston_bottom' : 'piston_side'];
    case 'cauldron': case 'water_cauldron': return [face === 'front' ? 'water_still' : top ? 'cauldron_top' : 'cauldron_side'];
    case 'anvil': return [face === 'top' ? 'anvil_top' : 'anvil'];
    case 'respawn_anchor': return [face === 'top' ? 'respawn_anchor_top_off' : 'respawn_anchor_side0'];
    case 'redstone_lamp': return [tag === 'lit' ? 'redstone_lamp_on' : id];
    case 'chiseled_bookshelf': return [top ? 'chiseled_bookshelf_top' : face === 'front' ? 'chiseled_bookshelf_occupied' : 'chiseled_bookshelf_side'];
    case 'deepslate': case 'blackstone': case 'netherite_block': case 'ancient_debris': case 'bamboo_block': case 'chiseled_quartz_block': return top ? [`${id}_top`, id] : [id, `${id}_side`];
    case 'dried_kelp_block': return [`dried_kelp_${top ? face : 'side'}`];
    case 'glass_pane': id = 'glass'; break;
  }
  id = id.replace(/_wall_fan$/, '_fan');
  return ALIAS[id] ? [ALIAS[id]] : [id];
}

/** Cor média da textura padrão do bloco, se houver. */
export function textureColor(key: string, base?: string): string | undefined {
  const side = textureNames(key, key.endsWith('_bed') ? 'top' : 'side', base).find((n) => colors.has(n));
  return side && colors.get(side);
}
