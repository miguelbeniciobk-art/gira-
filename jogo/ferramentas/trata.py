# acabamento de cada pintura: corta moldura pintada, abre as sombras, realça cor, volume e nitidez. uso: trata.py entrada_dir saida_dir [nomes]
import sys,os,numpy as np
from PIL import Image,ImageFilter
from scipy.ndimage import gaussian_filter
def borra(a,r): return gaussian_filter(a,(r,r,0) if a.ndim==3 else r,mode="nearest")
def moldura(im): # faixa lisa nas bordas = moldura pintada
    a=np.asarray(im.convert("L"),float); h,w=a.shape; sx=np.abs(np.diff(a,axis=1)).mean(0); sy=np.abs(np.diff(a,axis=0)).mean(1); m=np.median(sx)+1; n=np.median(sy)+1
    def acha(s,med,L):
        k=[i for i in range(4,int(L*.14)) if s[i]>max(7*med,22)]; return max(k)+3 if k else 0
    return acha(sx,m,w),acha(sy,n,h),w-acha(sx[::-1],m,w),h-acha(sy[::-1],n,h)
CORTE={'Campos-02':.125,'Climas-05':.06,'Insetoides-00':.05,'Animalescos-02':.075,'Insetoides-06':.04}
def trata(im,nome=''):
    im=im.convert("RGB"); W,H=im.size; x0,y0,x1,y1=moldura(im); k=CORTE.get(nome,0)
    if k: x0,y0,x1,y1=int(W*k),int(H*k),int(W*(1-k)),int(H*(1-k))
    if (x0,y0,x1,y1)!=(0,0,W,H):
        w,h=x1-x0,y1-y0; e=min(w/W,h/H); cw,ch=W*e,H*e; cx,cy=(x0+x1)/2,(y0+y1)/2; im=im.crop((int(cx-cw/2),int(cy-ch/2),int(cx+cw/2),int(cy+ch/2))).resize((W,H),Image.LANCZOS)
    a=np.asarray(im,"f4")/255; Y=a@np.array([.3,.59,.11],"f4"); lo,hi=np.percentile(Y,[.6,99.7]); Yn=np.clip((Y-lo)/(max(hi-lo,.25)),0,1)
    med=np.median(Yn); yy,xx=np.mgrid[0:H,0:W]; foco=np.exp(-(((xx/W-.5)/.42)**2+((yy/H-.46)/.46)**2)); alvo=.34; g=np.clip(np.log(alvo)/np.log(max(med,.03)),.52,1.12); Yg=Yn**g
    Yn2=Yn*(1-foco)*.45+Yg*(1-(1-foco)*.45) # abre a figura, segura o fundo
    base=borra(Yn2,14); det=Yn2-base; fino=Yn2-borra(Yn2,1.3); Z=np.clip(base+det*1.32+fino*.75,0,1); Z=Z+.22*(Z-.5)*(1-np.abs(2*Z-1)); Z=np.clip(Z*(1-.30*(1-foco)**2),0,1)
    r=(Z+.012)/(Y+.012); r=np.minimum(r,4.2); c=a*r[...,None]; L=(c@np.array([.3,.59,.11],"f4"))[...,None]; s=(c.max(-1)-c.min(-1))/(c.max(-1)+.02); k=1+.42*(1-np.clip(s,0,1))[...,None]; c=L+(c-L)*k
    luz=np.clip(borra(np.clip(c-.72,0,1),9)*1.1,0,1); c=1-(1-np.clip(c,0,1))*(1-luz*.8) # brilho suave
    q=np.clip(L,0,1); c=c+np.array([-.012,.0,.02],"f4")*(1-q)**3+np.array([.02,.008,-.012],"f4")*q
    return Image.fromarray((np.clip(c,0,1)*255).astype("uint8"))
if __name__=="__main__":
    e,s=sys.argv[1:3]; os.makedirs(s,exist_ok=True)
    for f in sys.argv[3:] or sorted(os.listdir(e)):
        p=f"{s}/{f}"
        if f.endswith(".png") and (sys.argv[3:] or not os.path.exists(p) or os.path.getmtime(p)<os.path.getmtime(f"{e}/{f}")):
            try: trata(Image.open(f"{e}/{f}"),f[:-4]).save(p)
            except OSError as x: print(f,x)
