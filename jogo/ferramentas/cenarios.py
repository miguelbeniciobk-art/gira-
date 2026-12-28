# Pinturas de campo de batalha -> jogo/cenarios/. Uso: python cenarios.py <pasta com fundoNN.png e chaoNN.png>, NN na ordem de CAMPOS em dados.js
import sys,os,glob
from PIL import Image,ImageFilter,ImageEnhance
D=os.path.join(os.path.dirname(os.path.abspath(__file__)),"..","cenarios"); os.makedirs(D,exist_ok=True); t=0
FOCO={"fundo05":.19} # empurra a pintura para o assunto ficar no meio
for f in sorted(glob.glob(sys.argv[1]+"/*.png")):
    n=os.path.basename(f)[:-4]; im=Image.open(f).convert("RGB")
    if n.startswith(("fundo","terra")): im=im.crop((0,0,im.width,int(im.height*.92))).resize((1280,687),Image.LANCZOS).filter(ImageFilter.UnsharpMask(2,70,2)); q=74
    else: q=70
    if n in FOCO: k=int(FOCO[n]*im.width); o=Image.new("RGB",im.size); o.paste(im,(k,0)); o.paste(im.crop((0,0,k,im.height)).transpose(Image.FLIP_LEFT_RIGHT),(0,0)); im=o
    im.save(f"{D}/{n}.webp",quality=q,method=6); t+=os.path.getsize(f"{D}/{n}.webp")
print(len(os.listdir(D)),"arquivos",t//1024,"KB")
