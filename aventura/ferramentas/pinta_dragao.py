# pinta o dragão de vermelho e junta corpo, dentes e olhos em uma imagem só. uso: pinta_dragao.py saida.json
import sys, json, base64, io
import numpy as np
from PIL import Image, ImageFilter
S = sys.argv[1]; im = Image.open(S + '.Image_0.png').convert('RGB').resize((1024, 1024)); a = np.asarray(im).astype(float) / 255; l = a @ [.3, .59, .11]
base = np.asarray(Image.fromarray((l * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(26))).astype(float) / 255
d = l - base; n = np.clip((l - np.percentile(l, 2)) / (np.percentile(l, 98) - np.percentile(l, 2)), 0, 1); n = np.clip(.6 * n ** 1.15 + .16 + d * 2.2, 0, 1)
P = np.array([[0, 16, 7, 9], [.3, 66, 12, 12], [.55, 122, 22, 16], [.8, 172, 50, 24], [1, 232, 168, 104]], float); c = np.stack([np.interp(n, P[:, 0], P[:, i]) for i in (1, 2, 3)], -1)
o = Image.new('RGB', (1024, 1152), '#8c1c12'); o.paste(Image.fromarray(c.astype('uint8')), (0, 0))
for i, k in enumerate((3, 4, 5)):
    t = Image.open(f'{S}.Image_{k}.png').convert('RGB').resize((128, 128)); t = Image.eval(t, lambda v: min(255, int(v * 1.25))) if k < 5 else t; o.paste(t, (i * 128, 1024))
b = io.BytesIO(); o.save(b, 'WEBP', quality=84); j = json.load(open(S)); j['tex'] = 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode(); json.dump(j, open(S, 'w')); o.save(S + '.png'); print(len(b.getvalue()) // 1024, 'KB')
