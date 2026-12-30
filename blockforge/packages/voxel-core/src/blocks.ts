import { fullId } from './grid.ts';
import { textureColor, textureNames, type FaceKind } from './textures.ts';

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
  ['netherrack', 'Rocha do Nether', '612626', 'noise', { matchable: true }], ['nether_wart_block', 'Bloco de fungo do Nether', '720202', 'wool', { matchable: true }],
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

// ------------------------------------------------- blocos descritos por regra

const GENDERED = new Map(COLORS.map(([id, pt]) => [id, pt.toLowerCase()]));
const WOOD_NAMES = new Map([...WOODS.map((w): [string, string] => [w[0], w[1].toLowerCase()]), ['bamboo', 'bambu']]);
/** Nomes dos blocos que as regras de família não cobrem. */
const NAMES = new Map(`allium:Alho-ornamental|amethyst_cluster:Cristal de ametista|anvil:Bigorna|azalea:Azaleia|azalea_leaves:Folhas de azaleia|flowering_azalea_leaves:Folhas de azaleia florida|big_dripleaf_stem:Caule de folha-gota|azure_bluet:Flor azurita|bamboo:Bambu|bamboo_sapling:Broto de bambu|basalt:Basalto|beacon:Sinalizador|beehive:Colmeia|beetroots:Beterrabas|bell:Sino|big_dripleaf:Folha-gota grande|blast_furnace:Alto-forno|blue_orchid:Orquídea azul|brewing_stand:Suporte de poções|brown_mushroom:Cogumelo marrom|cactus:Cacto|cake:Bolo|campfire:Fogueira|candle:Vela|carrots:Cenouras|cartography_table:Bancada de cartografia|cauldron:Caldeirão|cave_vines:Trepadeira luminosa|cave_vines_plant:Trepadeira luminosa|chain:Corrente|chest:Baú|chiseled_bookshelf:Estante talhada|chiseled_deepslate:Ardósia talhada|chiseled_nether_bricks:Tijolos do Nether talhados|chiseled_polished_blackstone:Pedra-negra talhada|chiseled_quartz_block:Quartzo talhado|chiseled_red_sandstone:Arenito vermelho talhado|chiseled_sandstone:Arenito talhado|chorus_flower:Flor do coro|chorus_plant:Planta do coro|clay:Argila|coal_block:Bloco de carvão|cobbled_deepslate:Pedregulho de ardósia|cobweb:Teia de aranha|cocoa:Cacau|comparator:Comparador|composter:Composteira|cracked_deepslate_bricks:Tijolos de ardósia rachados|cracked_deepslate_tiles:Ladrilhos de ardósia rachados|cracked_nether_bricks:Tijolos do Nether rachados|cracked_polished_blackstone_bricks:Tijolos de pedra-negra rachados|crimson_fungus:Fungo carmesim|crimson_nylium:Nílio carmesim|crimson_roots:Raízes carmesins|cut_red_sandstone:Arenito vermelho cortado|cut_sandstone:Arenito cortado|daylight_detector:Sensor de luz solar|dead_bush:Arbusto seco|decorated_pot:Vaso decorado|detector_rail:Trilho detector|activator_rail:Trilho ativador|dispenser:Ejetor|dragon_head:Cabeça de dragão|dragon_wall_head:Cabeça de dragão|dried_kelp_block:Bloco de alga seca|dripstone_block:Bloco de espeleotema|dropper:Liberador|enchanting_table:Mesa de encantamentos|end_rod:Vara do End|ender_chest:Baú do Ender|exposed_copper:Cobre exposto|farmland:Terra arada|fern:Samambaia|fletching_table:Bancada de arco e flecha|flower_pot:Vaso de flor|flowering_azalea:Azaleia florida|gilded_blackstone:Pedra-negra com ouro|glow_lichen:Líquen luminoso|gold_ore:Minério de ouro|grindstone:Rebolo|hanging_roots:Raízes suspensas|honey_block:Bloco de mel|hopper:Funil|iron_ore:Minério de ferro|jack_o_lantern:Abóbora iluminada|jukebox:Vitrola|kelp:Alga|kelp_plant:Alga|large_fern:Samambaia grande|lava:Lava|lectern:Atril|lever:Alavanca|lightning_rod:Para-raios|lilac:Lilás|lily_of_the_valley:Lírio-do-vale|lily_pad:Vitória-régia|loom:Tear|melon:Melancia|moss_carpet:Tapete de musgo|mud_bricks:Tijolos de lama|mycelium:Micélio|nether_gold_ore:Minério de ouro do Nether|nether_sprouts:Brotos do Nether|nether_wart:Fungo do Nether|note_block:Bloco musical|observer:Observador|ochre_froglight:Sapoluz ocre|orange_tulip:Tulipa laranja|oxidized_copper:Cobre oxidado|packed_mud:Lama compactada|pearlescent_froglight:Sapoluz perolada|peony:Peônia|pink_tulip:Tulipa rosa|piston:Pistão|podzol:Podzol|pointed_dripstone:Espeleotema pontudo|polished_basalt:Basalto polido|polished_blackstone:Pedra-negra polida|polished_deepslate:Ardósia polida|polished_granite:Granito polido|potatoes:Batatas|powered_rail:Trilho elétrico|purpur_pillar:Pilar de purpur|rail:Trilho|raw_gold_block:Bloco de ouro bruto|red_mushroom:Cogumelo vermelho|red_mushroom_block:Bloco de cogumelo vermelho|brown_mushroom_block:Bloco de cogumelo marrom|mushroom_stem:Caule de cogumelo|red_sand:Areia vermelha|red_sandstone:Arenito vermelho|red_tulip:Tulipa vermelha|redstone_lamp:Lâmpada de redstone|redstone_torch:Tocha de redstone|redstone_wall_torch:Tocha de redstone na parede|redstone_wire:Fio de redstone|repeater:Repetidor|rooted_dirt:Terra enraizada|rose_bush:Roseira|scaffolding:Andaime|sea_pickle:Pepino-do-mar|seagrass:Erva-marinha|skeleton_skull:Crânio de esqueleto|small_dripleaf:Folha-gota pequena|smithing_table:Bancada de ferraria|smoker:Defumador|smooth_basalt:Basalto liso|smooth_red_sandstone:Arenito vermelho liso|snow:Neve|soul_campfire:Fogueira das almas|soul_lantern:Lampião das almas|soul_soil:Solo das almas|soul_torch:Tocha das almas|soul_wall_torch:Tocha das almas na parede|sponge:Esponja|spore_blossom:Flor de esporos|sticky_piston:Pistão grudento|stonecutter:Cortador de pedra|sugar_cane:Cana-de-açúcar|sunflower:Girassol|sweet_berry_bush:Arbusto de bagas|tall_grass:Grama alta|tall_seagrass:Erva-marinha alta|target:Alvo|tnt:TNT|tripwire_hook:Gancho de armadilha|twisting_vines:Trepadeira retorcida|twisting_vines_plant:Trepadeira retorcida|verdant_froglight:Sapoluz verde|vine:Trepadeira|wall_torch:Tocha na parede|warped_fungus:Fungo distorcido|warped_nylium:Nílio distorcido|warped_roots:Raízes distorcidas|water_cauldron:Caldeirão com água|weathered_copper:Cobre desgastado|weeping_vines:Trepadeira lamuriosa|weeping_vines_plant:Trepadeira lamuriosa|wheat:Trigo|white_tulip:Tulipa branca|wither_rose:Rosa do Wither|wither_skeleton_skull:Crânio de esqueleto Wither|wall:Muro`.split('|').map((s) => s.split(':') as [string, string]));

const FAMILY: [string, string][] = [['_pressure_plate', 'Placa de pressão'], ['_wall_hanging_sign', 'Placa suspensa'], ['_hanging_sign', 'Placa suspensa'], ['_wall_sign', 'Placa de parede'], ['_sign', 'Placa'], ['_fence_gate', 'Portão'], ['_fence', 'Cerca'], ['_stairs', 'Escada'], ['_slab', 'Laje'], ['_wall', 'Muro'], ['_button', 'Botão'], ['_trapdoor', 'Alçapão'], ['_door', 'Porta']];
const COLORED: [string, string, string?][] = [['_wall_banner', 'Estandarte de parede', '_wool'], ['_banner', 'Estandarte', '_wool'], ['_bed', 'Cama'], ['_glazed_terracotta', 'Terracota vitrificada'], ['_concrete_powder', 'Cimento em pó'], ['_candle', 'Vela', '_wool'], ['_shulker_box', 'Caixa de shulker', '_concrete']];
const CORAL: Record<string, string> = { brain: 'cérebro', bubble: 'bolha', fire: 'fogo', horn: 'chifre', tube: 'tubo' };
const PLANTS = /sapling|flower|tulip|fungus|roots|mushroom$|bush$|coral|fan$|fern|orchid|allium|bluet|lily_of|lilac|peony|kelp|seagrass|vines|sprouts|wart$|carrots|potatoes|wheat|beetroots|cobweb|bamboo$|sugar_cane|sunflower|dripleaf|blossom|rose/;
const GLOWS = /lantern|torch|campfire|froglight|end_rod|beacon|jack_o|sea_pickle/;

function family(stem: string): string | undefined {
  return [`${stem}_planks`, stem, `${stem}s`, `${stem}_block`].map(fullId).find((b) => catalog.has(b) || (textureColor(b) !== undefined && NAMES.has(b.slice(10))));
}

/** Descreve blocos fora do catálogo manual a partir do nome e da textura. */
function derive(id: string): BlockInfo | undefined {
  if (!id.startsWith('minecraft:')) return undefined;
  const n = id.slice(10);
  const done = (name: string, base?: string, extra: Partial<BlockInfo> = {}): BlockInfo | undefined => {
    const color = textureColor(id, base) ?? (base && blockInfo(base).color);
    return color ? { id, name, color, pattern: PLANTS.test(n) ? 'flower' : 'noise', color2: PLANTS.test(n) ? '#3c7a24' : undefined, ...(base ? { base } : {}), ...(GLOWS.test(n) ? { emissive: true } : {}), ...extra } : undefined;
  };
  if (NAMES.has(n)) return done(NAMES.get(n)!, undefined, n.endsWith('leaves') ? { pattern: 'leaves' } : {});
  if (n.startsWith('potted_')) return done(`Vaso com ${blockInfo(`minecraft:${n.slice(7)}`).name.toLowerCase()}`);
  if (n.startsWith('waxed_')) { const b = blockInfo(`minecraft:${n.slice(6)}`); return { ...b, id, name: `${b.name} (encerado)`, base: b.base ?? b.id }; }
  for (const [suffix, name, tex] of COLORED) {
    const c = n.endsWith(suffix) && GENDERED.get(n.slice(0, -suffix.length));
    if (c) return done(`${name} (${c})`, tex && `minecraft:${n.slice(0, -suffix.length)}${tex}`);
  }
  const coral = /^(dead_)?(brain|bubble|fire|horn|tube)_coral(_block|_fan|_wall_fan)?$/.exec(n);
  if (coral) return done(`${coral[3] === '_block' ? 'Bloco de coral' : coral[3] ? 'Gorgônia' : 'Coral'}-${CORAL[coral[2]]}${coral[1] ? ' morto' : ''}`);
  const wood = /^(stripped_)?(\w+?)_(wood|hyphae|sapling|planks|door|trapdoor|leaves|log|stem)$/.exec(n), w = wood && WOOD_NAMES.get(wood[2]);
  if (wood && w) return done(`${{ wood: 'Madeira', hyphae: 'Hifas', sapling: 'Muda', planks: 'Tábuas', door: 'Porta', trapdoor: 'Alçapão', leaves: 'Folhas' }[wood[3]] ?? 'Tronco'}${wood[1] ? ' descascada' : ''} de ${w}`, /door$/.test(n) ? `minecraft:${wood[2]}_planks` : undefined);
  for (const [suffix, name] of FAMILY) {
    if (!n.endsWith(suffix)) continue;
    const stem = n.slice(0, -suffix.length), base = stem === 'iron' || stem === 'heavy_weighted' ? 'minecraft:iron_block' : stem === 'light_weighted' ? 'minecraft:gold_block' : family(stem);
    if (!base) continue;
    const material = WOOD_NAMES.get(stem);
    return done(material ? `${name} de ${material}` : `${name}: ${blockInfo(base).name.toLowerCase()}`, base);
  }
  return undefined;
}

/** Informações do bloco (aceita chaves `id#variação`); desconhecidos ganham nome e cor derivados do ID. */
export function blockInfo(key: string): BlockInfo {
  const cut = key.indexOf('#'), id = cut < 0 ? key : key.slice(0, cut), known = catalog.get(id) ?? derived.get(id);
  if (known) return known;
  const made = derive(id) ?? unknownBlock(id);
  derived.set(id, made);
  return made;
}
const derived = new Map<string, BlockInfo>();
function unknownBlock(id: string): BlockInfo {
  let h = 7;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const hex = [0, 8, 16].map((s) => (70 + ((h >>> s) & 127)).toString(16).padStart(2, '0')).join('');
  const words = id.replace(/^.*:/, '').replace(/_/g, ' ');
  return { id, name: words[0].toUpperCase() + words.slice(1), color: `#${hex}`, pattern: 'noise' };
}

/** Candidatos de textura de uma face, resolvendo a família (escadas usam a textura do bloco cheio). */
export function faceTextures(key: string, face: FaceKind): string[] {
  return textureNames(key, face, blockInfo(key).base);
}

// Entram no catálogo (autocompletar e troca de blocos) todos os blocos que as regras descrevem.
for (const n of NAMES.keys()) if (n !== 'wall') register(n);
for (const [w] of [...WOODS, ['bamboo']]) for (const s of ['planks', 'stairs', 'slab', 'fence', 'fence_gate', 'door', 'trapdoor', 'button', 'pressure_plate', 'sign', 'wall_sign', 'sapling', 'leaves', w === 'crimson' || w === 'warped' ? 'hyphae' : 'wood']) register(`${w}_${s}`);
for (const [c] of COLORS) for (const s of ['bed', 'banner', 'wall_banner', 'glazed_terracotta', 'concrete_powder', 'candle']) register(`${c}_${s}`);
for (const [id] of STONES) for (const s of ['wall']) register(`${SHAPED.get(fullId(id)) ?? id}_${s}`);
for (const s of ['mud_brick', 'cobbled_deepslate', 'polished_deepslate', 'polished_blackstone', 'polished_granite', 'red_sandstone', 'smooth_red_sandstone']) for (const k of ['stairs', 'slab', 'wall']) register(`${s}_${k}`);
function register(n: string): void {
  const id = `minecraft:${n}`, info = catalog.has(id) ? undefined : derive(id);
  if (info) catalog.set(id, info);
}

export const BLOCKS: ReadonlyMap<string, BlockInfo> = catalog;

export type Shape = 'stairs' | 'slab' | 'wall' | 'fence' | 'fence_gate' | 'door' | 'trapdoor' | 'pane' | 'carpet' | 'full';
export function shapeOf(id: string): Shape {
  const m = /_(stairs|slab|wall|fence|fence_gate|door|trapdoor|carpet)$/.exec(id);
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
