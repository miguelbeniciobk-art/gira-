import sys,os,numpy as np,openvino as ov
from PIL import Image,ImageFilter
from trata import borra
from furos import tampa,pronta
def tex(png,base=None,N=1024):
    im=Image.open(png).convert("RGB"); x=np.asarray(im.resize((1024,1024)),"float32")/255-.5; k=ov.compile_model("isnet.onnx","CPU")(x.transpose(2,0,1)[None])[0][0,0]; k=pronta(png,tampa((k-k.min())/(k.max()-k.min())))
    if base: z=x+.5; sat=(z.max(-1)-z.min(-1))/(z.max(-1)+.05); sat=borra(sat,3); k=np.where((np.arange(1024)[:,None]>base*1024)&(sat<.3),0,k)
    m=Image.fromarray((np.clip((k-.35)/.4,0,1)*255).astype("uint8")).resize(im.size,Image.LANCZOS); bb=m.point(lambda v:255*(v>100)).getbbox(); im=im.crop(bb); m=m.crop(bb); w,h=im.size; S=int(max(w,h)/.88)
    q=Image.new("RGB",(S,S),(60,30,28)); q.paste(im,((S-w)//2,(S-h)//2)); A=Image.new("L",(S,S)); A.paste(m,((S-w)//2,(S-h)//2)); q=q.resize((N,N),Image.LANCZOS); A=A.resize((N,N),Image.LANCZOS)
    a=np.asarray(q,"f4")/255; al=np.asarray(A,"f4")/255; Y=a@np.array([.3,.59,.11],"f4"); Z=np.clip(Y+(Y-borra(Y,1.6))*1.3+(Y-borra(Y,12))*.45,0,1); a=a*((Z+.01)/(Y+.01))[...,None]
    d=borra((al>.8).astype("f4"),4)[...,None]+1e-4; dentro=borra(a*(al>.8)[...,None],4)/d; a=np.where(al[...,None]>.8,a,dentro) # cor da borda vem de dentro
    # guarda só o maior pedaço
    from scipy.ndimage import label
    L,n=label(al>.3); t=np.bincount(L.ravel()); t[0]=0; al=al*(L==t.argmax()); return np.dstack([np.clip(a,0,1)*255,al*255]).astype("uint8")
