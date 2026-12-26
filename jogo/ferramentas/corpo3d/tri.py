# pintura de corpo inteiro -> malha 3D completa. uso: tri.py entrada.png saida.npz [res]
import sys,time,os; sys.path.insert(0,"tripo")
from furos import tampa,pronta
import numpy as np,torch,openvino as ov
from PIL import Image,ImageFilter
torch.set_num_threads(int(os.environ.get("TH","4")))
from tsr.system import TSR
N=ov.compile_model("isnet.onnx","CPU",{"INFERENCE_NUM_THREADS":3})
t=time.time(); M=TSR.from_pretrained("tripo","config.yaml","model.ckpt"); M.renderer.set_chunk_size(131072); M.eval(); print("carregou",round(time.time()-t,1),flush=True)
def um(a,b,res=224):
    im=Image.open(a).convert("RGB"); x=np.asarray(im.resize((1024,1024)),"float32")/255-.5; k=N(x.transpose(2,0,1)[None])[0][0,0]; k=pronta(a,tampa((k-k.min())/(k.max()-k.min())))
    if os.environ.get("BASE"): # apaga o pedestal: cinza e abaixo da linha
        y0=float(os.environ["BASE"]); z=np.asarray(im.resize((1024,1024)),float)/255; sat=(z.max(-1)-z.min(-1))/(z.max(-1)+.05); sat=np.asarray(Image.fromarray((sat*255).astype("uint8")).filter(ImageFilter.GaussianBlur(3)),float)/255; k=np.where((np.arange(1024)[:,None]>y0*1024)&(sat<.3),0,k)
    m=Image.fromarray((np.clip((k-.35)/.4,0,1)*255).astype("uint8")).resize(im.size,Image.LANCZOS); bb=m.point(lambda v:255*(v>100)).getbbox()
    im=im.crop(bb); m=m.crop(bb); w,h=im.size; S=int(max(w,h)/.88); q=Image.new("RGB",(S,S),(127,127,127)); q.paste(im,((S-w)//2,(S-h)//2),m); q=q.resize((512,512),Image.LANCZOS); alfa=Image.new("L",(S,S)); alfa.paste(m,((S-w)//2,(S-h)//2)); alfa=alfa.resize((512,512))
    t=time.time()
    with torch.no_grad(): c=M([q],"cpu")
    print("rede",round(time.time()-t,1),flush=True); t=time.time(); g=M.extract_mesh(c,resolution=res,threshold=25.)[0]; print("malha",round(time.time()-t,1),len(g.vertices),len(g.faces),flush=True)
    V=[np.asarray(v) for v in M.render(c,n_views=4,height=192,width=192,return_type="pil")[0]] if os.environ.get("VER") else []
    np.savez_compressed(b,v=g.vertices.astype("f4"),f=g.faces.astype("i4"),c=np.asarray(g.visual.vertex_colors)[:,:3],img=np.asarray(q),alfa=np.asarray(alfa),vis=np.array(V))
    q.save(b.replace(".npz",".png")); 
    if V: Image.fromarray(np.concatenate(V,1)).save(b.replace(".npz","-v.png"))
for i in range(1,len(sys.argv)-1,2): um(sys.argv[i],sys.argv[i+1])
