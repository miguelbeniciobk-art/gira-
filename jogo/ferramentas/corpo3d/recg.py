import numpy as np
from PIL import Image,ImageDraw
from scipy.ndimage import gaussian_filter,label,binary_closing,binary_opening
J=dict(nariz=(.5,.125),pesc=(.5,.205),oR=(.405,.21),oL=(.595,.21),cR=(.31,.325),cL=(.69,.325),mR=(.215,.43),mL=(.785,.43),jR=(.415,.68),jL=(.585,.68),tR=(.385,.885),tL=(.615,.885))
def caps(H,W,L,f=1):
    im=Image.new("L",(W,H)); d=ImageDraw.Draw(im)
    for a,b,r in L:
        p=[(J[q] if isinstance(q,str) else q) for q in(a,b)]; p=[(x*W,y*H) for x,y in p]; R=r*f*W; d.line(p,fill=255,width=int(2*R))
        for x,y in p: d.ellipse([x-R,y-R,x+R,y+R],fill=255)
    return np.asarray(im)>0
a=np.asarray(Image.open("ap1/fada_orig.png").convert("RGB"),float)/255; H,W=a.shape[:2]; Y=a@np.array([.3,.59,.11])
m=caps(H,W,[((.448,.5),(.425,.70),.05),((.552,.5),(.578,.70),.05)])&(Y>.2)&(a[...,0]-a[...,2]<.16); m=gaussian_filter(m.astype(float),1.6)[...,None]
c=np.clip(Y[...,None]*np.array([.52,.34,.72]),0,1); Image.fromarray(((a*(1-m)+c*m)*255).astype("uint8")).save("apose/fada0.png")
a=np.asarray(Image.open("ap1/v1/crono0.png").convert("RGB"),float)/255; H,W=a.shape[:2]
L=[("nariz","pesc",.075),("pesc",(.5,.5),.12),("oR","cR",.06),("cR","mR",.045),("oL","cL",.06),("cL","mL",.045),("mR",(.17,.475),.03),("mL",(.83,.475),.03),((.45,.5),(.435,.74),.09),((.55,.5),(.565,.74),.09),("jR","tR",.05),("jL","tL",.05),("tR",(.385,.96),.045),("tL",(.615,.96),.045),((.5,.07),(.5,.12),.05)]
fora=~caps(H,W,L,1.5); cert=caps(H,W,L,.55); f=np.concatenate([a*3,gaussian_filter(a,(2,2,0))*3,np.stack(np.mgrid[0:H,0:W]/np.array([H,W])[:,None,None],-1)*3.5],-1).reshape(-1,8)
from scipy.spatial import cKDTree
k=cert.astype(float); r=np.random.default_rng(1)
for it in range(3):
    fi=np.flatnonzero(k>.5) if it else np.flatnonzero(cert); bi=np.flatnonzero(fora|((k<.5)&~cert&caps(H,W,L,1.5)&(it>0))); fi=r.choice(fi,min(9000,len(fi)),0); bi=r.choice(bi,min(9000,len(bi)),0)
    q=np.flatnonzero(~fora&~cert.ravel().reshape(H,W)); df=cKDTree(f[fi]).query(f[q],k=5)[0].mean(1); db=cKDTree(f[bi]).query(f[q],k=5)[0].mean(1); k=cert.astype(float).ravel(); k[q]=df<db*(1.12 if it==0 else 1); k=gaussian_filter(k.reshape(H,W),1.5)
k=binary_opening(binary_closing(k>.5,iterations=3),iterations=3); l,n=label(k); s=np.bincount(l.ravel()); s[0]=0; k=gaussian_filter((l==s.argmax()).astype(float),1.1)[...,None]
import openvino as ov
im=Image.fromarray((np.clip(a*1.3*k+.86*(1-k),0,1)*255).astype("uint8")); x=np.asarray(im.resize((1024,1024)),"float32")/255-.5; q=ov.compile_model("isnet.onnx","CPU")(x.transpose(2,0,1)[None])[0][0,0]; q=(q-q.min())/(q.max()-q.min()); q=np.asarray(Image.fromarray((q*255).astype("uint8")).resize((W,H)),float)/255
Yc=a@np.array([.3,.59,.11]); vivo=gaussian_filter(((a.max(-1)-a.min(-1))/(a.max(-1)+.05)>.3).astype(float)*(Yc>.13),2)>.5
z=(k[...,0]>.5)&(((q>.5)&(vivo|(gaussian_filter(Yc,3)>.16)))|caps(H,W,L,.8)); z&=np.mgrid[0:H,0:W][0]>.052*H; z=binary_opening(binary_closing(z,iterations=5),iterations=4); l,n=label(z); s=np.bincount(l.ravel()); s[0]=0; z=l==s.argmax(); z=np.asarray(__import__("scipy.ndimage",fromlist=["x"]).binary_fill_holes(z)) if 0 else z
z=np.clip((gaussian_filter(z.astype(float),2.2)-.35)/.3,0,1); Image.fromarray((z*255).astype("uint8")).save("apose/crono0_m.png"); z=z[...,None]
Image.fromarray(((np.clip(a*1.3,0,1)*z+.86*(1-z))*255).astype("uint8")).save("apose/crono0.png")
