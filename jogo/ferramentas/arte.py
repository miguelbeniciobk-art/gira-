#!/usr/bin/env python3
"""Converte as pinturas em arte do jogo (jogo/arte/). Pode rodar de novo sempre que chegarem mais.

Uso: python arte.py PASTA [--recorta N]
  PASTA/todas/<Classe>-NN.png   pinturas das cartas        PASTA/corpo/<Classe>-NN.png  corpo inteiro, para o personagem em pé
  PASTA/costas/<Classe>-NN.png  a mesma criatura de costas, para o seu lado da mesa
  PASTA/paisagens/{Campos,Terras}-NN.png  paisagens na horizontal: viram cenarios/fundoNN e terraNN, e o miolo vira a carta do local
  --cru                         não passa pelo acabamento do trata.py: a pintura já vem pronta
  --fundura N                   faz só a profundidade do que faltar, com N núcleos
  --sombra                      figura pequena, só para a silhueta do verso (as lutas usam os corpos 3D)
  --recorta N                   antes, faz a profundidade e o recorte do que faltar, com N núcleos. Precisa de torch, transformers,
                                openvino e dos modelos PASTA/d (profundidade) e PASTA/isnet.onnx (recorte). Guarda em PASTA/pronto/.
Saídas: arte/mini-<classe>.webp (folha com todas as cartas pequenas), arte/mini-retratos.webp, arte/pac-<classe>.bin (imagens
grandes, profundidade, figuras e volumes, uma atrás da outra) e arte/indice.js (o que existe e onde está). Depois rode gerar.js.
Imagem que não existe, não abre ou está em arte-refazer.txt fica de fora, e o jogo mostra um verso neutro no lugar."""
import hashlib, io, json, os, subprocess, sys, unicodedata
from PIL import Image, ImageFilter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from trata import trata

AQUI = os.path.dirname(os.path.abspath(__file__)); JOGO = os.path.dirname(AQUI); SAI = os.path.join(JOGO, "arte")
GRANDE, Q_GRANDE, MINI, Q_MINI, COLS, FIG, Q_FIG, PROF, COSTAS = (704, 843), 66, (256, 306), 66, 5, 150, 30, (112, 134), 320
SOMBRA = "--sombra" in sys.argv  # a figura recortada serve só de silhueta no verso da carta: pequena, sem volume e sem costas

def slug(s): return "".join(c for c in unicodedata.normalize("NFD", s.lower()) if c.isalnum() and ord(c) < 128)
def webp(im, q, **k):
    b = io.BytesIO(); im.save(b, "WEBP", quality=q, method=6, **k); return b.getvalue()
def recusadas():
    r = {}
    for l in open(os.path.join(AQUI, "arte-refazer.txt"), encoding="utf-8"):
        if l.strip() and l[0] != "#": n, h = l.split()[:2]; r.setdefault(n, set()).add(h)
    return r
def abre(f, modo="RGB"):
    try: im = Image.open(f); im.load(); return im.convert(modo)
    except Exception: return None  # ainda não existe ou está sendo gravada

def recorta(P, nucleos, voam, criaturas, so_fundo=False):
    import numpy as np, torch
    from transformers import DepthAnythingForDepthEstimation as D
    torch.set_num_threads(nucleos); prof = D.from_pretrained(os.path.join(P, "d")).eval()
    if not so_fundo: import openvino as ov; corta = ov.compile_model(os.path.join(P, "isnet.onnx"), "CPU", {"INFERENCE_NUM_THREADS": nucleos})
    M, S = (torch.tensor(v).view(3, 1, 1) for v in ([.485, .456, .406], [.229, .224, .225])); pronto = os.path.join(P, "pronto"); os.makedirs(pronto, exist_ok=True)
    def fundura(im, t):
        x = torch.tensor(np.array(im.resize(t))).permute(2, 0, 1) / 255.
        with torch.no_grad(): return prof(((x - M) / S)[None]).predicted_depth[0].numpy()
    def novo(f, s): return not os.path.exists(s) or os.path.getmtime(s) < os.path.getmtime(f)
    for n in sorted(os.listdir(os.path.join(P, "todas"))):
        f, s = os.path.join(P, "todas", n), os.path.join(pronto, n[:-4] + ".prof.png")
        if not n.endswith(".png") or not novo(f, s): continue
        im = abre(f)
        if im is None: continue
        d = fundura(im, (420, 504)); lo, hi = np.percentile(d, [1, 99]); d = np.clip((d - lo) / (hi - lo + 1e-6), 0, 1)
        Image.fromarray((d * 255).astype("uint8")).resize((224, 268)).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(2.5)).save(s)
    if so_fundo: return
    # Corpo inteiro primeiro. Criatura que ainda não tem o seu usa, por enquanto, a figura recortada da própria pintura (.prov).
    corpos = [n for n in sorted(os.listdir(os.path.join(P, "corpo"))) if n.endswith(".png")]; soltas = [n for n in sorted(os.listdir(os.path.join(P, "todas"))) if n[:-4] in criaturas and n not in corpos]
    for pasta, suf, n in [("corpo", "", n) for n in corpos] + [("todas", ".prov", n) for n in soltas] + [("costas", ".cos", n) for n in (sorted(os.listdir(os.path.join(P, "costas"))) if os.path.isdir(os.path.join(P, "costas")) else [])]:
        f, s = os.path.join(P, pasta, n), os.path.join(pronto, n[:-4] + suf + ".fig.png")
        if not n.endswith(".png") or not novo(f, s): continue
        im = abre(f)
        if im is None: continue
        a = np.asarray(im, "float32") / 255; k = corta((np.asarray(im.resize((1024, 1024)), "float32") / 255 - .5).transpose(2, 0, 1)[None])[0][0, 0]; k = (k - k.min()) / (k.max() - k.min() + 1e-6)
        borda = np.concatenate([a[:, :10].reshape(-1, 3), a[:, -10:].reshape(-1, 3), a[:10].reshape(-1, 3)]); sat = np.ptp(borda, axis=1) / (borda.max(1) + .04)
        if n[:-4] in voam and np.percentile(sat, 60) < .1:  # fundo cinza: a cor ajuda a achar as asas
            y = np.asarray(im.resize((1024, 1024)), float) / 255; k = np.maximum(k, .35 + .4 * np.clip(((y.max(-1) - y.min(-1)) / (y.max(-1) + .04) - .20) / .14, 0, 1))
        A = Image.fromarray((np.clip((k - .35) / .4, 0, 1) * 255).astype("uint8")).resize(im.size, Image.LANCZOS).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(.8))
        # só o maior pedaço e o que tiver ao menos 4% dele: tira sujeira solta do fundo
        mk = np.asarray(A).copy(); p = np.asarray(A.resize((im.width // 4, im.height // 4), Image.BOX)) > 40; rot = np.zeros(p.shape, int); tam = [0]
        for y0, x0 in zip(*np.where(p)):
            if rot[y0, x0]: continue
            tam.append(0); rot[y0, x0] = len(tam) - 1; pilha = [(y0, x0)]
            while pilha:
                y, x = pilha.pop(); tam[-1] += 1
                for yy, xx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                    if 0 <= yy < p.shape[0] and 0 <= xx < p.shape[1] and p[yy, xx] and not rot[yy, xx]: rot[yy, xx] = len(tam) - 1; pilha.append((yy, xx))
        if len(tam) < 2: print("sem figura:", n); continue
        bons = np.isin(rot, [i for i in range(1, len(tam)) if tam[i] >= .04 * max(tam)]); fica = np.asarray(Image.fromarray((bons * 255).astype("uint8")).filter(ImageFilter.MaxFilter(3)).resize(im.size, Image.NEAREST)) > 0; mk[~fica] = 0; A = Image.fromarray(mk)
        m = mk / 255.; d = np.asarray(Image.fromarray(fundura(im, (420, round(420 * im.height / im.width / 14) * 14))).resize(im.size)); lo, hi = np.percentile(d[m > .5], [3, 99]); d = np.clip((d - lo) / (hi - lo + 1e-6), 0, 1)
        v = np.clip((np.asarray(A.filter(ImageFilter.GaussianBlur(9)), float) / 255 - .5) * 2, 0, 1) ** .5
        V = Image.fromarray((v * (.35 + .65 * d) * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(1.5)); ys, xs = np.where(m > .5)
        c = (max(int(xs.min()) - 4, 0), max(int(ys.min()) - 4, 0), min(int(xs.max()) + 4, im.width), min(int(ys.max()) + 2, im.height)); o = im.convert("RGBA"); o.putalpha(A)
        V.crop(c).save(os.path.join(pronto, n[:-4] + suf + ".vol.png")); o.crop(c).save(s); print("recorte", n[:-4] + suf, c, "área", round(float((m > .5).mean()), 2), flush=True)

CRU = "--cru" in sys.argv
def paisagens(P):
    pasta = os.path.join(P, "paisagens"); feitas = 0
    for n in sorted(os.listdir(pasta)) if os.path.isdir(pasta) else []:
        im = abre(os.path.join(pasta, n)) if n.endswith(".png") else None
        if im is None: continue
        g, i = n[:-4].rsplit("-", 1); feitas += 1; w = im.height * GRANDE[0] / GRANDE[1]; x = (im.width - w) / 2
        open(os.path.join(JOGO, "cenarios", {"Campos": "fundo", "Terras": "terra"}[g] + i + ".webp"), "wb").write(webp(im.resize((1280, 688), Image.LANCZOS), 70))
        if g == "Campos": im.crop((round(x), 0, round(x + w), im.height)).resize((704, 848), Image.LANCZOS).save(os.path.join(P, "todas", n))
    if feitas: print(feitas, "paisagens")

def monta(P, dados):
    os.makedirs(SAI, exist_ok=True); ruim = recusadas(); ind = {}; ret = Image.new("RGB", (7 * MINI[0], 3 * MINI[1])); temret = []; falta = 0; cont = [0, 0, 0]
    aceita = lambda n, f, tipo: os.path.exists(f) and hashlib.sha1(open(f, "rb").read()).hexdigest()[:8] not in ruim.get(tipo + "/" + n, ())
    for g, total in dados["grupos"]:
        s = slug(g); folha = Image.new("RGB", (COLS * MINI[0], -(-total // COLS) * MINI[1])); pac = bytearray(); tem = {}
        for i in range(total):
            n = f"{g}-{i:02d}"; f = os.path.join(P, "todas", n + ".png"); f = f if os.path.exists(f) else os.path.join(P, "previa-cartas", n + ".png"); im = abre(f) if aceita(n, f, "todas") else None; im = im and (im if CRU else trata(im, n)); c = os.path.join(P, "corpo", n + ".png"); r = lambda t: os.path.join(P, "pronto", f"{n}.{t}.png"); partes = [b"", b"", b"", b""]; t = [0, 0]
            if im is not None:
                m = im.resize(MINI, Image.LANCZOS); folha.paste(m, (i % COLS * MINI[0], i // COLS * MINI[1])); partes[0] = webp(im.resize(GRANDE, Image.LANCZOS), Q_GRANDE); cont[0] += 1
                d = abre(r("prof"), "L"); partes[1] = webp(d.resize(PROF, Image.LANCZOS), 45) if d else b""
                if i == 13 and g in dados["classes"]: k = dados["classes"].index(g); ret.paste(m, (k % 7 * MINI[0], k // 7 * MINI[1])); temret.append(k)
            else: falta += 1
            fig, suf = (abre(r("fig"), "RGBA"), "") if aceita(n, c, "corpo") else (None, "")
            if fig is None and im is not None and os.path.exists(r("prov.fig")): fig, suf = abre(r("prov.fig"), "RGBA"), "prov."
            if fig is not None:
                e = min(1, FIG / max(fig.size)); t = [max(1, round(fig.width * e)), max(1, round(fig.height * e))]; partes[2] = webp(fig.resize(t, Image.LANCZOS), Q_FIG, alpha_quality=70); cont[1] += 1
                v = abre(r(suf + "vol"), "L"); partes[3] = webp(v.resize((max(1, t[0] // 4), max(1, t[1] // 4)), Image.LANCZOS), 50) if v and not SOMBRA else b""
            f = os.path.join(P, "costas", n + ".png"); cos = abre(r("cos.fig"), "RGBA") if not SOMBRA and aceita(n, f, "costas") and os.path.exists(r("cos.fig")) else None
            if cos is not None: e = min(1, COSTAS / max(cos.size)); partes.append(webp(cos.resize((max(1, round(cos.width * e)), max(1, round(cos.height * e))), Image.LANCZOS), Q_FIG, alpha_quality=70)); cont[2] += 1
            if not any(partes): continue
            tem[i] = [len(pac), *map(len, partes[:4]), *t, *map(len, partes[4:])]
            for b in partes: pac += b + b"\0" * (-len(b) % 3)  # múltiplo de 3: cada pedaço pode ser lido direto do texto em base64
        ind[g] = {"s": s, "l": -(-total // COLS), "i": tem}
        open(os.path.join(SAI, f"mini-{s}.webp"), "wb").write(webp(folha, Q_MINI)); open(os.path.join(SAI, f"pac-{s}.bin"), "wb").write(pac)
    open(os.path.join(SAI, "mini-retratos.webp"), "wb").write(webp(ret, 68))
    open(os.path.join(SAI, "indice.js"), "w", encoding="utf-8").write("// Gerado por ferramentas/arte.py. Por carta: início no pacote, tamanhos (grande, profundidade, figura, volume), largura e altura da figura e tamanho da figura de costas.\nconst ARTE_INDICE = " + json.dumps({"g": ind, "r": sorted(temret)}, ensure_ascii=False, separators=(",", ":")) + ";\n")
    print(f"{cont[0]} pinturas, {cont[1]} personagens, {cont[2]} de costas, faltam {falta} pinturas; {sum(os.path.getsize(os.path.join(SAI, f)) for f in os.listdir(SAI)) / 1048576:.1f} MB em arte/")

if __name__ == "__main__":
    P = os.path.abspath(sys.argv[1])
    dados = json.loads(subprocess.check_output(["node", "-e", """const R=require(process.argv[1]),C=Object.keys(R.CLASSE),REI=R.REI,DR=[...Array(14).keys(),19].map(i=>[REI+'-'+String(i).padStart(2,'0'),i<14?R.CLASSE[REI].deck[i]:R.CLASSE[REI].ficha]),fs=require('fs');
      console.log(JSON.stringify({criaturas:[...C.flatMap(c=>[...Array(14).keys(),19,20,21,22,23].map(i=>c+'-'+String(i).padStart(2,'0'))),...C.map((c,i)=>'Fichas-'+String(i).padStart(2,'0')),...DR.map(x=>x[0])],classes:C,grupos:[...C.map(c=>[c,27]),['Fichas',C.length],[REI,20],['Climas',Object.keys(R.CLIMAS).length],['Campos',Object.keys(R.CAMPOS).length]],voam:[...C.flatMap(c=>[...R.CLASSE[c].deck.slice(0,14),...R.CLASSE[c].novas.slice(0,5)].map((x,i)=>[c+'-'+String(i<14?i:i+5).padStart(2,'0'),R.fisicoDe(x).voa])),...C.map((c,i)=>['Fichas-'+String(i).padStart(2,'0'),R.fisicoDe(R.CLASSE[c].ficha).voa]),...DR.map(([k,n])=>[k,R.fisicoDe(n).voa])].filter(x=>x[1]).map(x=>x[0])}))""", os.path.join(AQUI, "carrega.js")]))
    if "--recorta" in sys.argv: recorta(P, int(sys.argv[sys.argv.index("--recorta") + 1]), set(dados["voam"]), set(dados["criaturas"]))
    paisagens(P)
    if "--fundura" in sys.argv: recorta(P, int(sys.argv[sys.argv.index("--fundura") + 1]), set(), set(), True)
    monta(P, dados)
