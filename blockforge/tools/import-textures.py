#!/usr/bin/env python3 -I
"""Monta o atlas de texturas padrão e a cor média de cada textura.

uso: python3 -I tools/import-textures.py <PixelPerfectionCE> <mineclonia>
Arte: Pixel Perfection (XSSheep e colaboradores) e Mineclonia, CC BY-SA 4.0. Requer Pillow.
"""
import json, re, sys
from pathlib import Path
from PIL import Image, ImageChops

PP, MC = Path(sys.argv[1]) / 'assets/minecraft/textures', Path(sys.argv[2])
ROOT = Path(__file__).resolve().parent.parent
mc = {p.stem: p for p in sorted(MC.rglob('textures/**/*.png'))}
SKIP = re.compile(r'(_e|_n|_s|extra\d*|\d{2,}|command_block.*|structure_block.*|jigsaw.*|destroy_stage.*|_top[123]|grass[1-4]|debug.*|_old|\d+_ctm)$')
RENAME = {'grass': 'short_grass', 'grass_path_top': 'dirt_path_top', 'grass_path_side': 'dirt_path_side'}
FROM_MC = {
    'calcite': 'mcl_amethyst_calcite_block', 'amethyst_block': 'mcl_amethyst_amethyst_block', 'amethyst_cluster': 'mcl_amethyst_amethyst_cluster', 'tinted_glass': 'mcl_amethyst_tinted_glass',
    'bamboo_planks': 'mcl_bamboo_bamboo_plank', 'bamboo_door_top': 'mcl_bamboo_door_top', 'bamboo_door_bottom': 'mcl_bamboo_door_bottom', 'bamboo_trapdoor': 'mcl_bamboo_trapdoor_side', 'bamboo_block': 'mcl_bamboo_bamboo_block', 'bamboo_block_top': 'mcl_bamboo_bamboo_bottom',
    'cherry_planks': 'mcl_cherry_blossom_planks', 'cherry_log': 'mcl_cherry_blossom_log', 'cherry_log_top': 'mcl_cherry_blossom_log_top', 'stripped_cherry_log': 'mcl_cherry_blossom_log_stripped', 'stripped_cherry_log_top': 'mcl_cherry_blossom_log_top_stripped', 'cherry_leaves': 'mcl_cherry_blossom_leaves',
    'cherry_door_top': 'mcl_cherry_blossom_door_top', 'cherry_door_bottom': 'mcl_cherry_blossom_door_bottom', 'cherry_trapdoor': 'mcl_cherry_blossom_trapdoor',
    'copper_block': 'mcl_copper_block', 'exposed_copper': 'mcl_copper_exposed', 'weathered_copper': 'mcl_copper_weathered', 'oxidized_copper': 'mcl_copper_oxidized', 'raw_copper_block': 'mcl_copper_block_raw',
    'cut_copper': 'mcl_copper_block_cut', 'exposed_cut_copper': 'mcl_copper_exposed_cut', 'weathered_cut_copper': 'mcl_copper_weathered_cut', 'oxidized_cut_copper': 'mcl_copper_oxidized_cut',
    'deepslate': 'mcl_deepslate', 'deepslate_top': 'mcl_deepslate_top', 'cobbled_deepslate': 'mcl_deepslate_cobbled', 'polished_deepslate': 'mcl_deepslate_polished', 'deepslate_bricks': 'mcl_deepslate_bricks', 'cracked_deepslate_bricks': 'mcl_deepslate_bricks_cracked',
    'deepslate_tiles': 'mcl_deepslate_tiles', 'cracked_deepslate_tiles': 'mcl_deepslate_tiles_cracked', 'chiseled_deepslate': 'mcl_deepslate_chiseled', 'tuff': 'mcl_deepslate_tuff', 'tuff_bricks': 'mcl_deepslate_tuff_bricks',
    'mangrove_planks': 'mcl_mangrove_planks', 'mangrove_log': 'mcl_mangrove_log', 'mangrove_log_top': 'mcl_mangrove_log_top', 'mangrove_leaves': 'mcl_mangrove_leaves', 'mangrove_door_top': 'mcl_mangrove_door_top', 'mangrove_door_bottom': 'mcl_mangrove_door_bottom',
    'mangrove_trapdoor': 'mcl_mangrove_trapdoor', 'stripped_mangrove_log': 'mcl_stripped_mangrove_log_side', 'stripped_mangrove_log_top': 'mcl_stripped_mangrove_log_top',
    'azalea_leaves': 'mcl_lush_caves_azalea_leaves', 'flowering_azalea_leaves': 'mcl_lush_caves_azalea_leaves_flowering', 'azalea_side': 'mcl_lush_caves_azalea_side', 'azalea_top': 'mcl_lush_caves_azalea_top', 'moss_block': 'mcl_lush_caves_moss_block', 'rooted_dirt': 'mcl_lush_caves_rooted_dirt', 'hanging_roots': 'mcl_lush_caves_hanging_roots',
    'big_dripleaf_top': 'mcl_lush_caves_big_dripleaf_top', 'big_dripleaf_stem': 'mcl_lush_caves_big_dripleaf_stem', 'small_dripleaf_top': 'mcl_lush_caves_small_dripleaf_top', 'spore_blossom': 'mcl_lush_caves_spore_blossom',
    'mud': 'mcl_mud', 'mud_bricks': 'mcl_mud_bricks', 'packed_mud': 'mcl_mud_packed_mud', 'lightning_rod': 'mcl_lightning_rods_rod', 'candle_wax': 'mcl_candles_candle',
    'chiseled_bookshelf_occupied': 'mcl_books_chiseled_bookshelf_full', 'chiseled_bookshelf_side': 'mcl_books_chiseled_bookshelf_side', 'chiseled_bookshelf_top': 'mcl_books_chiseled_bookshelf_top',
    'pale_oak_planks': 'mcl_pale_oak_planks', 'pale_oak_log': 'mcl_pale_oak_log', 'pale_oak_log_top': 'mcl_pale_oak_log_top', 'stripped_pale_oak_log': 'mcl_pale_oak_log_stripped', 'stripped_pale_oak_log_top': 'mcl_pale_oak_log_top_stripped', 'pale_oak_leaves': 'mcl_pale_oak_leaves',
    'pale_oak_door_top': 'mcl_pale_oak_door_top', 'pale_oak_door_bottom': 'mcl_pale_oak_door_bottom', 'pale_oak_trapdoor': 'mcl_pale_oak_trapdoor', 'dripstone_block': 'mcl_dripstone_dripstone_block', 'pointed_dripstone_up_tip': 'mcl_dripstone_tip', 'sculk': 'mcl_sculk_sculk', 'basalt_smooth': 'mcl_blackstone_basalt_smooth',
}
TINT = [(r'^grass_block_top$|^short_grass$|^(tall_grass|large_fern)_(top|bottom)$|^fern$|^sugar_cane$', 0x7cbd4b), (r'^spruce_leaves$', 0x619961), (r'^birch_leaves$', 0x80a755), (r'^(oak|jungle|acacia|dark_oak|mangrove)_leaves$|^vine$', 0x5fae32), (r'^lily_pad$', 0x208030), (r'^water_still$', 0x3f76e4)]

tiles = {}
def put(name, im, size=16):
    im = im.convert('RGBA')
    n = min(im.size)
    im = im.crop((0, 0, n, n))
    tiles[name] = im if n == size else im.resize((size, size), Image.Resampling.NEAREST if n < size else Image.Resampling.BOX)

for p in sorted((PP / 'block').glob('*.png')):
    n = RENAME.get(p.stem, p.stem)
    if SKIP.search(n) and not re.search(r'stage\d$', n): continue
    try: put(n, Image.open(p))
    except Exception as e: print('ignorada', p.name, e, file=sys.stderr)
for n, src in FROM_MC.items():
    if src in mc: put(n, Image.open(mc[src]))
    else: print('falta', n, src, [k for k in mc if n.split('_')[-1] in k and n.split('_')[0] in k][:8], file=sys.stderr)

# Camas e baús são entidades: recompõe faces de bloco 16×16.
for p in sorted((PP / 'entity/bed').glob('*.png')):
    im = Image.open(p).convert('RGBA'); k = im.width // 64
    c = lambda x, y, w, h: im.crop((x * k, y * k, (x + w) * k, (y + h) * k)).resize((w, h), Image.Resampling.BOX)
    put(f'{p.stem}_bed_head', c(6, 6, 16, 16)); put(f'{p.stem}_bed_foot', c(6, 28, 16, 16))
    side = Image.new('RGBA', (16, 16)); wood = tiles['oak_planks'].crop((0, 0, 16, 7)); side.paste(wood, (0, 9))
    strip = c(0, 28, 6, 16).rotate(90, expand=True); side.paste(strip, (0, 7)); put(f'{p.stem}_bed_side', side)
for kind in ('normal', 'ender'):
    im = Image.open(PP / f'entity/chest/{kind}.png').convert('RGBA'); k = im.width // 64
    c = lambda x, y, w, h: im.crop((x * k, y * k, (x + w) * k, (y + h) * k)).resize((w, h), Image.Resampling.BOX)
    name = 'chest' if kind == 'normal' else 'ender_chest'
    def face(x):
        t = Image.new('RGBA', (16, 16)); lid, low = c(x, 14, 14, 5), c(x, 33, 14, 10)
        t.paste(low.transpose(Image.Transpose.FLIP_TOP_BOTTOM), (1, 6)); t.paste(lid.transpose(Image.Transpose.FLIP_TOP_BOTTOM), (1, 2)); return t
    top = Image.new('RGBA', (16, 16)); top.paste(c(14, 0, 14, 14), (1, 1)); put(f'{name}_top', top)
    front = face(42); knob = c(1, 1, 2, 4); front.paste(knob, (7, 5)); put(f'{name}_front', front); put(f'{name}_side', face(0))

# Aproxima a cor média de cada textura à do jogo, mantendo o desenho: o que se vê aqui é o que se constrói lá.
def mean(t):
    px = t.convert('RGBA').tobytes(); a = sum(px[3::4]) or 1
    return [sum(px[k + ch] * px[k + 3] for k in range(0, len(px), 4)) / a for ch in range(3)]
def shift(t, d):
    px = bytearray(t.convert('RGBA').tobytes())
    for k in range(len(px)):
        if k % 4 < 3: px[k] = max(0, min(255, round(px[k] + d[k % 4])))
    return Image.frombytes('RGBA', t.size, bytes(px))
def delta(name, target): return [int(target[2 * ch:2 * ch + 2], 16) - m for ch, m in enumerate(mean(tiles[name]))]
wanted = json.loads(Path(__file__).with_name('vanilla-colors.json').read_text())
for wood in ('oak', 'spruce', 'birch', 'jungle', 'acacia', 'dark_oak', 'crimson', 'warped', 'cherry', 'mangrove', 'bamboo'):
    d = delta(f'{wood}_planks', wanted[f'{wood}_planks'])
    for n in (f'{wood}_door_top', f'{wood}_door_bottom', f'{wood}_trapdoor', f'{wood}_log_top', f'{wood}_stem_top'):
        if n in tiles: tiles[n] = shift(tiles[n], d)
    for n in (f'stripped_{wood}_log', f'stripped_{wood}_stem'):
        if n in tiles and f'{n}_top' in tiles: tiles[f'{n}_top'] = shift(tiles[f'{n}_top'], delta(f'{n}_top', wanted[n]))
for n, c in wanted.items():
    if n in tiles: tiles[n] = shift(tiles[n], delta(n, c))
    else: print('cor sem textura', n, file=sys.stderr)

names = sorted(tiles)
cols = 32
atlas = Image.new('RGBA', (cols * 16, -(-len(names) // cols) * 16))
colors = {}
for i, n in enumerate(names):
    t = tiles[n]
    atlas.paste(t, (i % cols * 16, i // cols * 16))
    tint = next((c for rx, c in TINT if re.search(rx, n)), 0xffffff)
    px = [p for p in t.convert('RGBA').tobytes()]
    a = sum(px[3::4]) or 1
    colors[n] = '%02x%02x%02x' % tuple(round(sum(px[k + ch] * px[k + 3] for k in range(0, 1024, 4)) / a * ((tint >> (16 - 8 * ch)) & 255) / 255) for ch in range(3))
out = ROOT / 'apps/web/src/assets'
atlas.save(out / 'textures.png', optimize=True)
(ROOT / 'packages/voxel-core/src/textures.data.ts').write_text('// Gerado por tools/import-textures.py. Arte: Pixel Perfection e Mineclonia, CC BY-SA 4.0; ver CREDITS.md.\n/** "nome:cor média" na ordem do atlas (32 colunas de 16×16 px). */\nexport const ATLAS = `' + ' '.join(f'{n}:{colors[n]}' for n in names) + '`;\n', encoding='utf-8')
print(len(names), 'texturas', (out / 'textures.png').stat().st_size // 1024, 'KB', file=sys.stderr)
