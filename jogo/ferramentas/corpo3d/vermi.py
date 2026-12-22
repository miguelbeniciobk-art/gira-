import numpy as np
from PIL import Image,ImageFilter
from tex import tex; from trata import borra
T=tex("dr/novo.png",.865,1536); W,H=896,1072
x0,y0,w=146*3,66*3,212*3; c=Image.fromarray(T).crop((x0,y0,x0+w,int(y0+w*H/W))).resize((W,H),Image.LANCZOS)
bg=Image.open("todas/Campos-05.png").convert("RGB").resize((int(W*1.25),int(H*1.25)),Image.LANCZOS).crop((int(W*.12),0,int(W*.12)+W,H)).filter(ImageFilter.GaussianBlur(5)); B=np.asarray(bg,"f4")/255
D=np.asarray(c,"f4")/255; a=D[...,3:]; d=D[...,:3]; yy,xx=np.mgrid[0:H,0:W]/np.array([H,W])[:,None,None]
fogo=np.exp(-(((xx-.72)/.42)**2+((yy-.42)/.36)**2))[...,None]; B=np.clip(B*.85+fogo*np.array([.55,.2,.03]),0,1)
borda=np.clip(borra(a[...,0],14)-borra(a[...,0],2)*0,0,1); rim=(a[...,0]*(1-borra(a[...,0],9)))[...,None]*2.2
q=np.clip(d*np.array([1.12,.95,.88])*(.72+.55*xx[...,None]+.25*fogo)+rim*np.array([1.,.42,.1]),0,1); o=B*(1-a)+q*a
o*=np.clip(1.15-.55*np.clip(yy-.66,0,1)*3,0.25,1)[...,None]
g=np.random.default_rng(5); E=np.zeros((H,W),"f4")
for _ in range(170):
    x,y=g.integers(8,W-8),g.integers(8,H-8); r=g.integers(1,4); E[y-r:y+r,x-r:x+r]=g.uniform(.5,1)
E=(borra(E,1.2)+borra(E,7)*1.6)[...,None]; o=np.clip(o+E*np.array([1.,.5,.15]),0,1)
Image.fromarray((o*255).astype("uint8")).resize((448,536),Image.LANCZOS).save("todas/Dragões-13.png")
