#!/usr/bin/env python3 -I
"""Converte plantas do MineColonies (GPL-3.0) para a biblioteca do BlockForge, só com blocos do Minecraft puro.

uso: python3 -I tools/import-minecolonies.py <pasta blueprints/minecolonies> [filtro]
Requer nbtlib e numpy. Grava apps/web/src/assets/library.zip.
"""
import collections, json, re, sys, zipfile
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import nbtlib
import numpy as np

STYLES = {  # pasta: (nome, autores)
    'medievaloak': 'Medieval Carvalho', 'medievalspruce': 'Medieval Pinheiro', 'medievaldarkoak': 'Medieval Sombrio', 'medievalbirch': 'Medieval Bétula',
    'fortress': 'Fortaleza Real', 'original': 'Clássico', 'colonial': 'Colonial', 'caledonia': 'Caledônia', 'nordic': 'Nórdico', 'shire': 'Condado Hobbit',
    'pagoda': 'Pagode Oriental', 'ancientathens': 'Atenas Antiga', 'sandstone': 'Oásis do Deserto', 'incan': 'Império Inca', 'lostcity': 'Cidade Perdida',
    'acacia': 'Savana Urbana', 'birch': 'Bétula Urbana', 'darkoak': 'Floresta Sombria', 'jungle': 'Casa na Árvore', 'warped': 'Nether Distorcido', 'spacewars': 'Futurista',
}
MEDIEVAL = ('medieval', 'fortress')
KINDS = [  # regex do arquivo, categoria, nome
    (r'(alt)?townhall5', 'castle', 'Castelo'), (r'townhall3', 'castle', 'Castelo menor'),
    (r'residence1', 'house', 'Casa pequena'), (r'residence(2|3)', 'house', 'Casa'), (r'residence5', 'house', 'Casa grande'), (r'(alt|alternative)residence5|residencealt5', 'house', 'Casa alternativa'),
    (r'residence(large|luxuryblue|luxuryred|tower)5', 'house', 'Casa de luxo'), (r'rural_residence5', 'house', 'Casa de campo'), (r'citytower5', 'house', 'Torre residencial'),
    (r'tavern3|tavernalt3', 'town', 'Taverna'), (r'library5|libraryalt5|altlibrary5', 'town', 'Biblioteca'), (r'(alt)?university5', 'town', 'Universidade'), (r'stable5', 'town', 'Estábulo'), (r'lighthouse5', 'town', 'Farol'),
    (r'(alt)?guardtower5|guardtoweralt5|guardalt5|guard_post5', 'military', 'Torre de guarda'), (r'(alt)?barracks5|barracks_alt5', 'military', 'Quartel'), (r'(alt|lostcity)?barrackstower5', 'military', 'Torre do quartel'),
    (r'gatehouse3', 'military', 'Portão da muralha'), (r'(alt)?combatacademy5', 'military', 'Academia de combate'), (r'(alt)?archery5', 'military', 'Campo de arqueiros'),
    (r'(alt)?mysticalsite5', 'mystic', 'Santuário místico'), (r'enchanter5|enchanterstower5', 'mystic', 'Torre do encantador'), (r'graveyard5', 'mystic', 'Cemitério'), (r'mountdoom5', 'mystic', 'Montanha da Perdição'),
]
DECO = {
    'original/decorations/housing/fancykeep3': ('castle', 'Fortaleza nobre'), 'original/decorations/housing/fancykeep2': ('castle', 'Fortaleza nobre menor'), 'original/decorations/housing/blackstonekeep3': ('castle', 'Fortaleza negra'),
    'original/decorations/housing/playermansion': ('house', 'Mansão'), 'original/decorations/housing/bayou3': ('house', 'Casa do pântano'), 'original/decorations/housing/wooden3': ('house', 'Casa de madeira'), 'original/decorations/housing/windyhill3': ('house', 'Casa da colina'),
    'original/decorations/ships/big_pirate_ship': ('ship', 'Navio pirata'), 'original/decorations/ships/big_norsemen_ship': ('ship', 'Navio viking'), 'original/decorations/ships/big_sunk_ship': ('ship', 'Navio naufragado'),
    'colonial/decorations/supplies/supplyship': ('ship', 'Navio colonial'), 'colonial/decorations/housing/playerhouse': ('house', 'Casa do jogador'), 'colonial/decorations/parks/fountain': ('ship', 'Fonte'),
    'caledonia/decorations/housing/guild_hall': ('castle', 'Salão da guilda'), 'caledonia/decorations/decorative/windmill2': ('town', 'Moinho de vento grande'), 'caledonia/decorations/decorative/windmill1': ('town', 'Moinho de vento'),
    'caledonia/decorations/plaza/market_plaza': ('town', 'Praça do mercado'), 'caledonia/decorations/plaza/garden_tower': ('town', 'Torre do jardim'), 'caledonia/decorations/plaza/waystone2': ('ship', 'Marco de viagem'), 'caledonia/decorations/supplies/supplyship': ('ship', 'Navio caledônio'),
    'ancientathens/decorations/structures/bathhouse': ('town', 'Casa de banhos'), 'ancientathens/decorations/structures/playerhouse': ('house', 'Casa ateniense'), 'ancientathens/decorations/structures/temple_of_zeus': ('mystic', 'Templo de Zeus'),
    'ancientathens/decorations/harbor/ships/spartan/trireme': ('ship', 'Trirreme espartana'), 'ancientathens/decorations/harbor/ships/athenian/trireme': ('ship', 'Trirreme ateniense'), 'ancientathens/decorations/harbor/structures/shipwright': ('town', 'Estaleiro'),
    'ancientathens/decorations/parks/garden_of_poseidon': ('mystic', 'Jardim de Poseidon'), 'pagoda/decorations/playerhome/pagoda3': ('castle', 'Grande pagode'), 'pagoda/decorations/playerhome/pagoda2': ('house', 'Pagode'),
    'pagoda/decorations/decorative/bathhouse3': ('town', 'Casa de banhos'), 'pagoda/decorations/decorative/ship': ('ship', 'Junco'), 'pagoda/decorations/pagodas/fountain3': ('ship', 'Fonte'), 'pagoda/decorations/villager/home_lrg3': ('house', 'Casa oriental'),
    'shire/decorations/playerhouse/bag_end': ('house', 'Bolsão'), 'shire/decorations/misc/statue': ('ship', 'Estátua'), 'jungle/decorations/housing/jungle': ('house', 'Casarão da selva'), 'jungle/decorations/housing/starterjunglehome': ('house', 'Casa da selva'),
    'jungle/decorations/misc/market': ('town', 'Mercado'), 'jungle/decorations/misc/centertower': ('town', 'Torre central'), 'fortress/decorations/misc/cornermarket': ('town', 'Mercado de esquina'), 'fortress/decorations/misc/cornerfountain': ('ship', 'Fonte de esquina'),
    'medievaloak/decorations/misc/war_encampment': ('military', 'Acampamento de guerra'), 'medievaloak/decorations/misc/citysquare': ('town', 'Praça da cidade'), 'medievaloak/decorations/misc/bigwell3': ('ship', 'Poço grande'), 'medievaloak/decorations/supplies/supplyship': ('ship', 'Navio medieval'),
    'sandstone/decorations/parks/shrine': ('mystic', 'Santuário'), 'sandstone/decorations/parks/oasis': ('ship', 'Oásis'), 'sandstone/decorations/misc/pharao': ('ship', 'Estátua do faraó'), 'sandstone/decorations/supplies/supplyship': ('ship', 'Navio do deserto'),
    'birch/decorations/parks/hedgemaze': ('ship', 'Labirinto de sebes'), 'birch/decorations/misc/townlibrary': ('town', 'Biblioteca municipal'), 'nordic/decorations/supplies/supplyship': ('ship', 'Navio nórdico'), 'lostcity/decorations/misc/fountain': ('ship', 'Fonte'),
    'spacewars/decorations/supplies/supplycamp': ('ship', 'Nave de suprimentos'), 'spacewars/decorations/supplies/supplyship': ('ship', 'Cargueiro espacial'), 'warped/decorations/supplies/nethership': ('ship', 'Navio do Nether'),
}

WOODS = 'dark_oak|oak|spruce|birch|jungle|acacia|mangrove|cherry|crimson|warped|bamboo'
# bloco cheio -> prefixo da família
STONE = {'stone': 'stone', 'smooth_stone': 'stone', 'cobblestone': 'cobblestone', 'mossy_cobblestone': 'mossy_cobblestone', 'stone_bricks': 'stone_brick', 'cracked_stone_bricks': 'stone_brick', 'chiseled_stone_bricks': 'stone_brick', 'mossy_stone_bricks': 'mossy_stone_brick',
         'granite': 'granite', 'polished_granite': 'polished_granite', 'diorite': 'diorite', 'polished_diorite': 'polished_diorite', 'andesite': 'andesite', 'polished_andesite': 'polished_andesite', 'bricks': 'brick', 'mud_bricks': 'mud_brick', 'packed_mud': 'mud_brick',
         'sandstone': 'sandstone', 'cut_sandstone': 'sandstone', 'chiseled_sandstone': 'sandstone', 'smooth_sandstone': 'smooth_sandstone', 'red_sandstone': 'red_sandstone', 'cut_red_sandstone': 'red_sandstone', 'smooth_red_sandstone': 'smooth_red_sandstone',
         'prismarine': 'prismarine', 'prismarine_bricks': 'prismarine_brick', 'dark_prismarine': 'dark_prismarine', 'nether_bricks': 'nether_brick', 'red_nether_bricks': 'red_nether_brick', 'blackstone': 'blackstone', 'polished_blackstone': 'polished_blackstone',
         'polished_blackstone_bricks': 'polished_blackstone_brick', 'end_stone_bricks': 'end_stone_brick', 'end_stone': 'end_stone_brick', 'purpur_block': 'purpur', 'purpur_pillar': 'purpur', 'quartz_block': 'quartz', 'quartz_pillar': 'quartz', 'quartz_bricks': 'quartz', 'chiseled_quartz_block': 'quartz',
         'smooth_quartz': 'smooth_quartz', 'cobbled_deepslate': 'cobbled_deepslate', 'deepslate': 'cobbled_deepslate', 'polished_deepslate': 'polished_deepslate', 'deepslate_bricks': 'deepslate_brick', 'deepslate_tiles': 'deepslate_tile', 'cut_copper': 'cut_copper', 'waxed_cut_copper': 'cut_copper', 'copper_block': 'cut_copper',
         'basalt': 'deepslate_tile', 'polished_basalt': 'polished_deepslate', 'smooth_basalt': 'deepslate_tile', 'obsidian': 'polished_blackstone', 'terracotta': 'granite', 'clay': 'andesite', 'gold_block': 'bamboo', 'iron_block': 'polished_diorite', 'hay_block': 'bamboo', 'bone_block': 'smooth_sandstone', 'calcite': 'smooth_quartz', 'snow_block': 'smooth_quartz'}
COLOR = {'white': 'smooth_quartz', 'light_gray': 'andesite', 'gray': 'deepslate_tile', 'black': 'polished_blackstone', 'brown': 'dark_oak', 'red': 'mangrove', 'orange': 'acacia', 'yellow': 'bamboo', 'lime': 'oxidized_cut_copper', 'green': 'oxidized_cut_copper',
         'cyan': 'dark_prismarine', 'light_blue': 'prismarine_brick', 'blue': 'warped', 'purple': 'purpur', 'magenta': 'purpur', 'pink': 'cherry'}
TERRACOTTA = {**COLOR, 'white': 'birch', 'light_gray': 'mud_brick', 'cyan': 'polished_deepslate', 'yellow': 'oak', 'black': 'dark_oak', 'gray': 'dark_oak', 'light_blue': 'polished_deepslate', 'blue': 'polished_deepslate', 'purple': 'mangrove', 'pink': 'brick', 'magenta': 'brick', 'green': 'mossy_cobblestone', 'lime': 'mossy_cobblestone'}
NO_WALL = {'stone': 'cobblestone', 'polished_granite': 'granite', 'polished_diorite': 'diorite', 'polished_andesite': 'andesite', 'smooth_sandstone': 'sandstone', 'smooth_red_sandstone': 'red_sandstone', 'quartz': 'diorite', 'smooth_quartz': 'diorite', 'prismarine_brick': 'prismarine', 'dark_prismarine': 'prismarine', 'purpur': 'granite', 'cut_copper': 'granite', 'oxidized_cut_copper': 'prismarine'}
AS_WOOD = {'smooth_quartz': 'birch', 'quartz': 'birch', 'diorite': 'birch', 'polished_diorite': 'birch', 'sandstone': 'birch', 'smooth_sandstone': 'birch', 'end_stone_brick': 'birch', 'red_sandstone': 'acacia', 'smooth_red_sandstone': 'acacia', 'brick': 'mangrove', 'granite': 'mangrove', 'polished_granite': 'mangrove', 'mud_brick': 'jungle',
           'prismarine': 'warped', 'prismarine_brick': 'warped', 'dark_prismarine': 'warped', 'oxidized_cut_copper': 'warped', 'purpur': 'crimson', 'red_nether_brick': 'crimson', 'cut_copper': 'acacia', 'stone': 'spruce', 'cobblestone': 'spruce', 'stone_brick': 'spruce', 'andesite': 'spruce', 'polished_andesite': 'spruce'}
# Tijolos do Domum Ornamentum -> (bloco cheio, família)
DOMUM = {'': ('bricks', 'brick'), 'cyan': ('dark_prismarine', 'dark_prismarine'), 'red': ('red_nether_bricks', 'red_nether_brick'), 'green': ('oxidized_cut_copper', 'oxidized_cut_copper'), 'blue': ('warped_planks', 'warped'), 'light_blue': ('prismarine_bricks', 'prismarine_brick'), 'black': ('polished_blackstone_bricks', 'polished_blackstone_brick'),
         'gray': ('deepslate_tiles', 'deepslate_tile'), 'light_gray': ('stone_bricks', 'stone_brick'), 'brown': ('dark_oak_planks', 'dark_oak'), 'purple': ('purpur_block', 'purpur'), 'magenta': ('purpur_block', 'purpur'), 'pink': ('cherry_planks', 'cherry'), 'orange': ('acacia_planks', 'acacia'), 'yellow': ('bamboo_planks', 'bamboo'), 'lime': ('oxidized_cut_copper', 'oxidized_cut_copper'),
         'white': ('smooth_quartz', 'smooth_quartz'), 'cream': ('smooth_sandstone', 'smooth_sandstone'), 'beige': ('sandstone', 'sandstone'), 'sand': ('sandstone', 'sandstone'), 'dark': ('deepslate_bricks', 'deepslate_brick'), 'roan': ('granite', 'granite'), 'cactus': ('bamboo_planks', 'bamboo')}


def material(name):
    """ID do material -> (bloco cheio puro, prefixo da família de escadas/lajes)."""
    ns, _, n = name.partition(':')
    if ns != 'minecraft':
        if 'cactus' in n: return ('warped_planks', 'warped') if 'green' in n else DOMUM['cactus']
        if 'cobblestone' in n and n.startswith('cobblestone'): return 'cobblestone', 'cobblestone'
        if 'paper' in n:
            c = re.match('(white|black|brown|red|green|blue|yellow|orange|gray|light_gray|cyan|light_blue|purple|magenta|pink|lime)_', n)
            return (f'{c[1]}_terracotta', TERRACOTTA[c[1]]) if c and c[1] != 'white' else ('calcite', 'smooth_quartz')
        for key in sorted(DOMUM, key=len, reverse=True):
            if key and n.startswith(key): return DOMUM[key]
        return DOMUM['']
    n = {'waxed_cut_copper': 'cut_copper', 'waxed_copper_block': 'copper_block'}.get(n, n)
    m = re.match(rf'(?:stripped_)?({WOODS})_(?:log|wood|stem|hyphae|planks|leaves|block)$', n)
    if m: return n, m[1]
    if n in STONE: return n, STONE[n]
    m = re.match(r'(.+?)_(concrete_powder|concrete|wool|terracotta|glazed_terracotta|stained_glass)$', n)
    if m and m[1] in COLOR: return n, (TERRACOTTA if m[2] == 'terracotta' else COLOR)[m[1]]
    if n == 'glass': return n, 'smooth_quartz'
    return n, 'spruce' if re.search('leaves|barrel|bookshelf', n) else 'stone_brick'


def wood(p): return p if re.fullmatch(WOODS, p) else AS_WOOD.get(p, 'dark_oak')


KEEP = {'facing', 'half', 'shape', 'type', 'axis', 'north', 'south', 'east', 'west', 'up', 'down', 'open', 'hinge', 'part', 'face', 'hanging', 'attachment', 'layers', 'lit', 'level', 'rotation', 'candles', 'pickles', 'age', 'attached', 'berries', 'leaves', 'orientation', 'extended'}
DEFAULT = {('open', 'false'), ('hanging', 'false'), ('attached', 'false'), ('extended', 'false'), ('level', '0'), ('axis', 'y'), ('age', '0'), ('berries', 'false')}
DROP = re.compile(r'structure_void|structure_block|jigsaw|bubble_column|barrier|light$|tripwire$|moving_piston|piston_head|player_head|command_block|spawner|lava|^fire$|infested')


def clean(props, keep=KEEP):
    return {k: v for k, v in sorted(props.items()) if k in keep and (k, v) not in DEFAULT}


def convert(name, props, tex):
    """Estado de bloco (com mods) -> 'id[props]' puro, None = ar, '#' = terreno."""
    ns, _, n = name.partition(':')
    if ns == 'structurize': return '#' if n == 'blocksolidsubstitution' else 'water' if 'fluid' in n else None
    if ns == 'minecraft':
        if n in ('air', 'cave_air', 'void_air') or DROP.search(n): return None
        n = {'grass': 'short_grass', 'waxed_cut_copper': 'cut_copper', 'waxed_copper_block': 'copper_block', 'trapped_chest': 'chest', 'damaged_anvil': 'anvil', 'chipped_anvil': 'anvil'}.get(re.sub('^waxed_', '', n), re.sub('^waxed_', '', n))
        if n.endswith('_leaves'): return f'{n}[persistent=true]'
        if n in ('grass_block', 'podzol', 'mycelium', 'redstone_wire', 'cake', 'farmland', 'scaffolding', 'composter', 'decorated_pot') or re.search('sapling|button$|pressure_plate$|note_block', n): keep = {'face', 'facing'}
        elif re.search('kelp|cactus|sugar_cane|vines', n): keep = {'berries'}
        else: keep = KEEP
        p = clean(props, keep)
        if n == 'chest': p.pop('type', None)
        return fmt(n, p)
    val = lambda k, d='oak_planks': str(tex.get(f'minecraft:block/{k}', tex.get('minecraft:block/oak_planks', 'minecraft:' + d)))
    if ns == 'minecolonies':
        f = {'facing': props.get('facing', 'north')}
        if 'rack' in n and 'air' not in props.get('variant', ''): return fmt('barrel', f)
        if n == 'gate_iron': return 'iron_bars'
        if n == 'gate_wood': return 'spruce_fence'
        if n == 'colony_wall_banner': return fmt('red_wall_banner', f)
        if n == 'barrel_block': return fmt('barrel', {'facing': 'up'})
        return None
    if ns != 'domum_ornamentum': return None
    base, frame = val('dark_oak_planks'), val('oak_planks')
    full, fam = material(frame)
    if n in ('shingle', 'shingle_flat', 'shingle_flat_lower'):
        fam = material(val('clay'))[1]
        if n == 'shingle_flat_lower': return fmt(f'{fam}_slab', {'type': 'bottom'})
        return fmt(f'{fam}_stairs', clean(props, {'facing', 'half', 'shape'}))
    if n == 'shingle_slab': return fmt(f'{fam}_slab', {'type': 'bottom'})
    if n == 'vanilla_stairs_compat': return fmt(f'{fam}_stairs', clean(props, {'facing', 'half', 'shape'}))
    if n == 'vanilla_slab_compat': return fmt(f'{fam}_slab', {'type': props.get('type', 'bottom')})
    if n in ('panel', 'vanilla_trapdoors_compat', 'fancy_trapdoors'): return fmt(f'{wood(fam)}_trapdoor', clean(props, {'facing', 'half', 'open'}))
    if n in ('fancy_door', 'vanilla_doors_compat'): return fmt(f'{wood(fam)}_door', clean(props, {'facing', 'half', 'open', 'hinge'}))
    if n == 'vanilla_fence_gate_compat': return fmt(f'{wood(fam)}_fence_gate', clean(props, {'facing', 'open'}))
    if n in ('vanilla_fence_compat', 'vanilla_wall_compat'):
        on = {k: props.get(k, 'false') not in ('false', 'none') for k in ('north', 'south', 'east', 'west')}
        if re.fullmatch(WOODS, fam): return fmt(f'{fam}_fence', {k: 'true' for k, v in on.items() if v})
        return fmt(f'{NO_WALL.get(fam, fam)}_wall', {**{k: ('tall' if props.get(k) == 'tall' else 'low') for k, v in on.items() if v}, 'up': props.get('up', 'true')})
    if n == 'post':
        if props.get('facing', 'up') in ('up', 'down'): return f'{wood(fam)}_fence'
        return fmt(f'{wood(fam)}_fence', {k: 'true' for k in (('east', 'west') if props['facing'] in ('east', 'west') else ('north', 'south'))})
    if n == 'blockpaperwall':
        c = re.match(r'minecraft:(.+)_stained_glass$', base)
        pane = f'{c[1]}_stained_glass_pane' if c else 'glass_pane' if base == 'minecraft:glass' else 'white_stained_glass_pane'
        return fmt(pane, {k: 'true' for k in ('north', 'south', 'east', 'west') if props.get(k) == 'true'})
    if n.endswith('_light'): return re.sub('^minecraft:', '', str(tex.get('minecraft:block/glowstone', 'glowstone')))
    if 'barreldeco' in n: return fmt('barrel', {'facing': 'up' if n.endswith('standing') else props.get('facing', 'north')})
    if n == 'architectscutter': return fmt('stonecutter', {'facing': props.get('facing', 'north')})
    if n.endswith('floating_carpet'): return n.replace('floating_', '').removeprefix('block')
    if 'pillar' in n: return full
    if n in ('double_crossed', 'one_crossed_lr', 'one_crossed_rl', 'up_gated', 'down_gated', 'framed', 'plain', 'side_framed', 'side_framed_horizontal', 'horizontal_plain'):
        # Enxaimel: painéis cruzados viram viga aparente; os demais mostram o reboco.
        return material(frame if 'cross' in n or 'gated' in n else base)[0]
    return material(name)[0] if tex == {} else full


def fmt(n, p):
    p = {k: v for k, v in p.items() if (k, v) not in DEFAULT}
    return n + ('[' + ','.join(f'{k}={v}' for k, v in sorted(p.items())) + ']' if p else '')


TURN = {'north': 'east', 'east': 'south', 'south': 'west', 'west': 'north'}
def turn(state):
    """Gira o estado 90° no sentido horário (visto de cima)."""
    if '[' not in state: return state
    n, _, body = state[:-1].partition('[')
    p = dict(kv.split('=') for kv in body.split(','))
    out = {}
    for k, v in p.items():
        if k in TURN: k = TURN[k]
        elif k == 'facing' or k == 'hopper': v = TURN.get(v, v)
        elif k == 'axis': v = {'x': 'z', 'z': 'x'}.get(v, v)
        elif k == 'rotation': v = str((int(v) + 4) % 16)
        elif k == 'orientation': v = '_'.join(TURN.get(q, q) for q in v.split('_'))
        elif k == 'shape' and 'rail' in n: v = {'north_south': 'east_west', 'east_west': 'north_south', 'north_east': 'south_east', 'south_east': 'south_west', 'south_west': 'north_west', 'north_west': 'north_east'}.get(v, v if not v.startswith('ascending_') else 'ascending_' + TURN[v[10:]])
        out[k] = v
    return fmt(n, out)


THIN = re.compile(r'short_grass|tall_grass|fern|flower|poppy|dandelion|tulip|daisy|bluet|orchid|allium|lily|peony|lilac|rose|torch|carpet|snow$|rail|button|fence|leaves|vine|sapling|bush')


SOIL = re.compile(r'(#|grass_block|dirt|coarse_dirt|rooted_dirt|dirt_path|podzol|mycelium|(red_)?sand|gravel|water|mud|\w+_nylium|soul_(sand|soil)|netherrack)(\[|$)')


def ground(g, solid, soil, anchor):
    """
    Camada do terreno: a mais alta cuja borda é quase toda de terra e tem espaço livre acima.
    Sem terra na borda, aceita outro piso, mas só até a altura do bloco principal: acima disso é beiral.
    """
    ring = np.ones(g.shape[1:], bool)
    ring[1:-1, 1:-1] = False
    floor = earth = -1
    for y in range(min(g.shape[0] - 1, g.shape[0] * 2 // 3 + 1)):
        here, above = solid[y][ring].mean(), solid[y + 1][ring].mean()
        if here > 0.55 and above < here - 0.25:
            if soil[y][ring].mean() > 0.35: earth = y
            elif y <= anchor: floor = y
    return max(earth, floor)


def build(job):
    path, ident, cat, name, style = job
    r = nbtlib.load(path)
    sx, sy, sz = int(r['size_x']), int(r['size_y']), int(r['size_z'])
    raw = np.asarray(r['blocks']).astype(np.int64)
    a = np.stack([(raw >> 16) & 0xffff, raw & 0xffff], 1).reshape(-1)[:sx * sy * sz].reshape(sy, sz, sx)
    pal = [(str(b['Name']), {str(k): str(v) for k, v in b.get('Properties', {}).items()}) for b in r['palette']]
    states, out = {}, []
    def idx(s):
        if s not in states: states[s] = len(states) + 1
        return states[s]
    g = np.zeros(a.shape, np.int32)
    plain = [convert(n, p, {}) for n, p in pal]
    lut = np.array([0 if s is None else idx(s) for s in plain], np.int32)
    g = lut[a]
    for te in r.get('tile_entities', []):
        t = te.get('textureData')
        if not t: continue
        x, y, z = int(te['x']), int(te['y']), int(te['z'])
        if not (0 <= x < sx and 0 <= y < sy and 0 <= z < sz): continue
        n, p = pal[a[y, z, x]]
        if not n.startswith('domum'): continue
        s = convert(n, p, {str(k): str(v) for k, v in t.items()})
        g[y, z, x] = 0 if s is None else idx(s)
    names = [''] + list(states)
    solid_lut = np.array([False] + [not THIN.search(s.split('[')[0]) for s in names[1:]])
    soil_lut = np.array([False] + [bool(SOIL.match(s)) for s in names[1:]])
    anchor = int(r['optional_data']['structurize']['primary_offset']['y']) if 'optional_data' in r else 1
    y0 = ground(g, solid_lut[g], soil_lut[g], anchor)
    if y0 > 0: g = g[y0:]
    # Terreno exposto vira grama; o escondido sai para não gastar blocos.
    soil = [i for i, s in enumerate(names) if s == '#']
    if soil:
        grass, (mask,) = idx('grass_block'), (g == soil[0],)
        dirt = idx('dirt')
        up = np.zeros_like(mask)
        lit = np.array([True] + [bool(THIN.search(s)) for s in names[1:]] + [False, False])
        up[:-1] = ~lit[g[1:]]
        below = np.zeros_like(mask)
        g = np.where(mask & ~up, grass, g)
        g = np.where(mask & up, dirt if y0 >= 0 else 0, g)
        if y0 < 0: g = np.where(mask, 0, g)
    names = [''] + list(states)
    # Frente para +Z: o lado para onde mais portas externas dão.
    votes = collections.Counter()
    for i, s in enumerate(names):
        if '_door[' not in s or 'half=lower' not in s: continue
        for y, z, x in np.argwhere(g == i):
            if y > 8: continue
            d = {'north': z, 'south': g.shape[1] - 1 - z, 'west': x, 'east': g.shape[2] - 1 - x}
            side = min(d, key=d.get)
            votes[side] += 3 if d[side] < 6 else 1
    front = votes.most_common(1)[0][0] if votes else 'south'
    for _ in range({'south': 0, 'east': 1, 'north': 2, 'west': 3}[front]):
        g = np.rot90(g, -1, (1, 2))
        names = [turn(s) if s else s for s in names]
    ys, zs, xs = np.nonzero(g)
    g = g[ys.min():ys.max() + 1, zs.min():zs.max() + 1, xs.min():xs.max() + 1]
    used, inv = np.unique(g, return_inverse=True)
    if used[0] != 0: used, inv = np.r_[0, used], inv + 1
    flat, uniq, final = inv.reshape(-1), [], []
    remap = {}
    for s in used[1:]:
        remap.setdefault(names[s], len(remap) + 1)
    flat = np.array([0] + [remap[names[s]] for s in used[1:]])[flat]
    # RLE com inteiros de tamanho variável: (repetições, índice)
    cut = np.r_[0, np.flatnonzero(np.diff(flat)) + 1, len(flat)]
    data = bytearray()
    for i in range(len(cut) - 1):
        for v in (int(cut[i + 1] - cut[i]), int(flat[cut[i]])):
            while v > 127: data.append(v & 127 | 128); v >>= 7
            data.append(v)
    size = [g.shape[2], g.shape[0], g.shape[1]]
    head = json.dumps({'size': size, 'palette': list(remap)}, separators=(',', ':')).encode()
    return {'id': ident, 'name': name, 'style': style, 'cat': cat, 'size': size, 'count': int((flat > 0).sum())}, head + b'\n' + bytes(data)


def jobs(root):
    for style, label in STYLES.items():
        seen = set()
        for f in sorted((root / style).rglob('*.blueprint')):
            rel = str(f.relative_to(root))[:-10]
            hit = DECO.get(rel)
            if not hit and 'decorations' not in rel:
                hit = next(((c, n) for rx, c, n in KINDS if re.fullmatch(rx, f.stem)), None)
            if not hit: continue
            cat, name = hit
            if name.startswith('Castelo') and not style.startswith(MEDIEVAL): name = name.replace('Castelo', 'Palácio')
            if name in seen:
                k = 2
                while f'{name} {k}' in seen: k += 1
                name = f'{name} {k}'
            seen.add(name)
            ident = re.sub(r'[^a-z0-9]+', '-', f'{style}-{f.stem}'.lower())
            if 'spartan' in rel: ident += '-spartan'
            yield f, ident, cat, name, label


if __name__ == '__main__':
    root = Path(sys.argv[1])
    todo = [j for j in jobs(root) if len(sys.argv) < 3 or re.search(sys.argv[2], j[1])]
    with ProcessPoolExecutor(4) as ex: done = list(ex.map(build, todo, chunksize=4))
    # Restos pequenos demais ficam de fora (torres que só completam outra peça, por exemplo).
    done = [d for d in done if d[0]['count'] >= 150 and min(d[0]['size']) >= 5]
    authors = {STYLES[p.parent.name]: json.loads(p.read_text())['authors'] for p in root.glob('*/pack.json') if p.parent.name in STYLES}
    out = Path(__file__).resolve().parent.parent / 'apps/web/src/assets/library.zip'
    out.parent.mkdir(exist_ok=True)
    used = collections.Counter()
    with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        def put(name, data): z.writestr(zipfile.ZipInfo(name, (2026, 1, 1, 0, 0, 0)), data, zipfile.ZIP_DEFLATED, 9)
        put('index.json', json.dumps({'source': 'https://github.com/ldtteam/minecolonies', 'license': 'GPL-3.0', 'authors': authors, 'items': [m for m, _ in done]}, ensure_ascii=False, separators=(',', ':')))
        for m, data in done:
            put(m['id'] + '.bin', data)
            for s in json.loads(data[:data.index(b'\n')])['palette']: used[s.split('[')[0]] += 1
    print(len(done), 'construções', out.stat().st_size // 1024, 'KB', len(used), 'blocos', file=sys.stderr)
    big = [m for m, _ in done if max(m['size']) > 192]
    print('grandes demais:', big, file=sys.stderr)
    print(' '.join(sorted(used)))
