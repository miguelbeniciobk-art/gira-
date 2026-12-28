# Chão da arena: pedra entalhada com 3 setores (reinos), estrela de 7 pontas e 21 runas (classes). Uso: python arena.py -> cenarios/arena.webp
import numpy as np, math, random, os
from PIL import Image, ImageDraw, ImageFilter
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'cenarios'); N = 2048; C = N / 2; random.seed(7)
ped = lambda n, t: np.asarray(Image.open(f'{D}/chao{n:02d}.webp').convert('RGB').resize((t, t), Image.LANCZOS)).astype(np.float32)
def piso(n, t, claro):
    p = ped(n, t); p = np.tile(p, (N // t + 1, N // t + 1, 1))[:N, :N]; l = p.mean(-1, keepdims=True); l = l / l.mean(); return l * np.array(claro, np.float32)
yy, xx = np.mgrid[0:N, 0:N].astype(np.float32); dx, dy = xx - C, yy - C; r = np.hypot(dx, dy) / C; a = np.arctan2(dy, dx)
def camada(f):
    m = Image.new('L', (N, N)); f(ImageDraw.Draw(m)); return m
pt = (lambda g, q: (C + math.cos(g) * q * C, C + math.sin(g) * q * C))
anel = lambda d, q, w: d.ellipse([C - q * C, C - q * C, C + q * C, C + q * C], outline=255, width=w)
S = -math.pi / 2
def ouro(d):
    for q, w in [(.97, 20), (.80, 14), (.665, 22), (.40, 12), (.30, 20), (.09, 12)]: anel(d, q, w)
    P = [pt(S + i * 2 * math.pi / 7, .655) for i in range(7)]
    for i in range(7): d.line([P[i], P[(i + 3) % 7]], fill=255, width=13)
    for i in range(7): x, y = P[i]; d.ellipse([x - 30, y - 30, x + 30, y + 30], fill=255)
    for i in range(3): g = S + math.pi + i * 2 * math.pi / 3; d.line([pt(g, .80), pt(g, .97)], fill=255, width=30)
    for i in range(3): d.polygon([pt(S + i * 2 * math.pi / 3 + k, q) for k, q in [(0, .27), (.42, .13), (0, .10), (-.42, .13)]], fill=255)
def runas(d): # 21 sinais: haste e traços sorteados
    for i in range(21):
        g = S + i * 2 * math.pi / 21; H = [(.0, -1), (.0, 1)]; T = [H]; k = random.sample([(0, -1, 1, -.4), (0, -1, -1, -.4), (0, -.1, 1, .5), (0, -.1, -1, .5), (0, 1, 1, .4), (0, 1, -1, .4), (-1, 0, 1, 0), (0, -.4, 1, -1), (0, .3, -1, -.3)], 3)
        for x1, y1, x2, y2 in k: T.append([(x1, y1), (x2, y2)])
        for (x1, y1), (x2, y2) in T:
            q = [pt(g + x * .055, .885 - y * .048) for x, y in ((x1, y1), (x2, y2))]; d.line(q, fill=255, width=13)
            for x, y in q: d.ellipse([x - 6, y - 6, x + 6, y + 6], fill=255)
def juntas(d): # frestas entre os blocos
    for q in (.545, 1.12, 1.27): anel(d, q, 7)
    for n, a0, a1, f in [(21, .665, .80, 0), (14, .40, .545, .5), (28, .97, 1.12, .3), (28, 1.12, 1.27, .8), (28, 1.27, 1.5, .3), (12, .09, .30, 0)]:
        for i in range(n): g = S + (i + f) * 2 * math.pi / n; d.line([pt(g, a0), pt(g, a1)], fill=255, width=7)
F = lambda m, b=0: np.asarray(m.filter(ImageFilter.GaussianBlur(b)) if b else m).astype(np.float32) / 255
o, ru, ju = camada(ouro), camada(runas), camada(juntas)
faixa = lambda q0, q1: np.clip((r - q0) * 400, 0, 1) * np.clip((q1 - r) * 400, 0, 1)
im = piso(12, 512, (92, 84, 76)); im = im * (1 - faixa(0, .97)[..., None]) + piso(13, 683, (122, 112, 101)) * faixa(0, .97)[..., None]
esc = faixa(.80, .97) + faixa(0, .30); im = im * (1 - esc[..., None]) + piso(11, 512, (58, 50, 46)) * esc[..., None]
# setores dos reinos: Aurora (ouro), Abismo (roxo) e Bravio (verde)
g = (a - S + math.pi) % (2 * math.pi); s = np.floor(g / (2 * math.pi / 3)).astype(int) % 3; cor = np.array([[176, 132, 62], [112, 62, 138], [58, 124, 78]], np.float32)[s]
b = faixa(.665, .80)[..., None]; im = im * (1 - b * .62) + cor * (im.mean(-1, keepdims=True) / 100) * b * .62
# relevo: ouro saliente, runas e frestas fundas
alt = F(o, 3) * 9 - F(ru, 3) * 9 - F(ju, 2.5) * 8 + (np.asarray(Image.fromarray(im.mean(-1).clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32)) * .05
gy, gx = np.gradient(alt); luz = 1 + (-gx * .55 - gy * .85) * .55; O = F(o, 1)[..., None]; metal = np.array([206, 156, 74], np.float32) * (.62 + .38 * im.mean(-1, keepdims=True) / 100)
im = im * (1 - O) + metal * O; RU = F(ru, 1.5)[..., None]; im = im * (1 - RU * .75) + cor * 1.5 * RU * .75; im *= 1 - F(ju, 1.5)[..., None] * .55
im *= np.clip(luz, .35, 1.9)[..., None]; im *= (1 - .5 * F(o, 14) * (1 - F(o)))[..., None]; im *= (1.12 - .42 * np.clip(r - .2, 0, 1))[..., None]
z = Image.fromarray(im.clip(0, 255).astype(np.uint8)).resize((1100, 1100), Image.LANCZOS); z.save(f'{D}/arena.webp', quality=80, method=6); print(os.path.getsize(f'{D}/arena.webp') // 1024, 'KB')
