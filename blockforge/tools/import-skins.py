#!/usr/bin/env python3
"""Converte skins livres (CC BY-SA 4.0) em packages/voxel-core/src/skins.data.ts.

Uso: python3 -I tools/import-skins.py <PixelPerfectionCE> <mineclonia>
Fontes: github.com/Athemis/PixelPerfectionCE e github.com/mineclonia-mirror/mineclonia.
"""
import sys
from pathlib import Path

from PIL import Image

PP, MC = (Path(p) for p in sys.argv[1:3])
E = PP / 'assets/minecraft/textures/entity'
M = MC / 'mods/ENTITIES/mobs_mc/textures'
CHARS = ''.join(chr(c) for c in range(35, 127) if chr(c) not in '\\`$')

SKINS = {
    'pig': E / 'pig/pig.png', 'cow': E / 'cow/cow.png', 'sheep': E / 'sheep/sheep.png', 'sheep_fur': E / 'sheep/sheep_fur.png',
    'chicken': M / 'mobs_mc_chicken.png', 'cat': E / 'cat/red.png', 'horse': E / 'horse/horse_brown.png', 'fox': E / 'fox/fox.png',
    'turtle': E / 'turtle/big_sea_turtle.png', 'bee': E / 'bee/bee.png', 'panda': E / 'panda/panda.png', 'rabbit': E / 'rabbit/brown.png',
    'llama': E / 'llama/creamy.png', 'llama_decor': E / 'llama/decor/trader_llama.png', 'wolf': E / 'wolf/wolf.png',
    'piglin': E / 'piglin/piglin.png', 'piglin_brute': E / 'piglin/piglin_brute.png', 'polar_bear': E / 'bear/polarbear.png',
    'dolphin': E / 'dolphin.png', 'snow_golem': E / 'snow_golem.png', 'phantom': E / 'phantom.png', 'dragon': E / 'enderdragon/dragon.png',
    'skeleton': M / 'mobs_mc_skeleton.png', 'creeper': E / 'creeper/creeper.png',
    'iron_golem': M / 'mobs_mc_iron_golem.png', 'enderman': M / 'mobs_mc_enderman.png', 'zombie': M / 'mobs_mc_zombie.png',
    'witch': M / 'mobs_mc_witch.png', 'blaze': M / 'mobs_mc_blaze.png', 'ghast': M / 'mobs_mc_ghast.png', 'slime': M / 'mobs_mc_slime.png',
    'magma_cube': M / 'mobs_mc_magmacube.png', 'spider': M / 'mobs_mc_spider.png', 'pillager': M / 'mobs_mc_pillager.png',
    'ravager': M / 'mobs_mc_ravager.png', 'wither': M / 'mobs_mc_wither.png',
    'villager': (M / 'mobs_mc_villager_base.png', M / 'mobs_mc_villager_plains.png'),
}
# Recolorações: (retângulo, cor-alvo). O sombreado original é mantido e só a matiz muda.
RECOLOR = {
    'witch': [((0, 0, 32, 18), (205, 160, 125)), ((0, 18, 64, 64), (122, 62, 150)), ((0, 64, 64, 128), (52, 46, 60))],
    'blaze': [((0, 0, 32, 16), (246, 178, 40)), ((0, 16, 8, 26), (250, 190, 50))],
}


def recolor(im, rects):
    px = im.load()
    for (x0, y0, x1, y1), target in rects:
        cells = [(x, y) for y in range(y0, min(y1, im.height)) for x in range(x0, min(x1, im.width)) if px[x, y][3] > 127]
        lum = lambda c: .3 * c[0] + .59 * c[1] + .11 * c[2]
        mean = sum(lum(px[c]) for c in cells) / max(1, len(cells))
        for c in cells:
            k = .35 + .65 * lum(px[c]) / mean
            px[c] = (*(min(255, round(t * k)) for t in target), 255)


def encode(im):
    w, h = im.size
    mask = [a > 127 for a in im.getchannel('A').get_flattened_data()] if hasattr(im, 'get_flattened_data') else [a > 127 for a in im.getchannel('A').getdata()]
    rgb = Image.new('RGB', im.size)
    first = next(im.getpixel((i % w, i // w))[:3] for i, m in enumerate(mask) if m)
    rgb.putdata([im.getpixel((i % w, i // w))[:3] if m else first for i, m in enumerate(mask)])
    q = rgb.quantize(84, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    pal, idx = q.getpalette(), list(q.tobytes())
    used = sorted({i for i, m in zip(idx, mask) if m})
    colors = ''.join('%02x%02x%02x' % tuple(pal[i * 3:i * 3 + 3]) for i in used)
    cells = [used.index(i) + 1 if m else 0 for i, m in zip(idx, mask)]
    out, i = [], 0
    while i < len(cells):
        n = 1
        while i + n < len(cells) and n < len(CHARS) and cells[i + n] == cells[i]:
            n += 1
        out.append(CHARS[n - 1] + CHARS[cells[i]])
        i += n
    return w, h, colors, ''.join(out)


lines = ['// Gerado por tools/import-skins.py. Arte: Pixel Perfection (XSSheep e colaboradores) e Mineclonia, CC BY-SA 4.0; ver CREDITS.md.',
         f"export const CHARS = '{CHARS.replace(chr(39), chr(92) + chr(39))}';",
         '/** [largura, altura, cores hex, pares (repetições, índice da cor; 0 = transparente)] */',
         'export const SKIN_DATA: Record<string, [number, number, string, string]> = {']
for name, src in SKINS.items():
    layers = src if isinstance(src, tuple) else (src,)
    im = Image.open(layers[0]).convert('RGBA')
    for extra in layers[1:]:
        im.alpha_composite(Image.open(extra).convert('RGBA').resize(im.size, Image.Resampling.NEAREST))
    recolor(im, RECOLOR.get(name, []))
    if name == 'skeleton':  # osso claro, para ler bem em blocos
        px = im.load()
        for y in range(im.height):
            for x in range(im.width):
                a = px[x, y]
                if sum(a[:3]) > 270: px[x, y] = tuple(min(255, round(c * 1.3)) for c in a[:3]) + a[3:]
    w, h, colors, runs = encode(im)
    print(f'{name}: {w}x{h}, {len(colors) // 6} cores, {len(runs)} bytes', file=sys.stderr)
    lines.append("  %s: [%d, %d, '%s', '%s']," % (name, w, h, colors, runs.replace("'", "\\'")))
lines.append('};')
out = Path(__file__).resolve().parent.parent / 'packages/voxel-core/src/skins.data.ts'
out.write_text('\n'.join(lines) + '\n', encoding='utf-8')
print(out, out.stat().st_size, file=sys.stderr)
