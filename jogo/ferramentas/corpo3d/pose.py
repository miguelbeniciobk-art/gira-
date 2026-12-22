# Pose em A com as juntas onde eu mando. J: coordenadas (0..1) na imagem 512x640, vista de frente (R = direita do personagem = esquerda da imagem)
import sys,torch,time,os,numpy as np
from PIL import Image,ImageDraw
from diffusers import StableDiffusionControlNetPipeline,ControlNetModel,LCMScheduler
torch.set_num_threads(int(os.environ.get("TH","6")))
def juntas(tipo):
    if tipo=="anjo": tipo="humano"
    if tipo=="anao": return dict(nariz=(.5,.22),pesc=(.5,.34),oR=(.37,.345),oL=(.63,.345),cR=(.255,.45),cL=(.745,.45),mR=(.155,.555),mL=(.845,.555),qR=(.43,.615),qL=(.57,.615),jR=(.39,.76),jL=(.61,.76),tR=(.37,.9),tL=(.63,.9))
    return dict(nariz=(.5,.125),pesc=(.5,.205),oR=(.405,.21),oL=(.595,.21),cR=(.31,.325),cL=(.69,.325),mR=(.215,.43),mL=(.785,.43),qR=(.45,.475),qL=(.55,.475),jR=(.415,.68),jL=(.585,.68),tR=(.385,.885),tL=(.615,.885))
def desenha(J,W=512,H=640):
    im=Image.new("RGB",(W,H));d=ImageDraw.Draw(im);P={k:(x*W,y*H) for k,(x,y) in J.items()};n=P["nariz"];dx=(P["oL"][0]-P["oR"][0])*.07
    P.update(eR=(n[0]-dx,n[1]-dx*.9),eL=(n[0]+dx,n[1]-dx*.9),aR=(n[0]-dx*2.4,n[1]-dx*.2),aL=(n[0]+dx*2.4,n[1]-dx*.2))
    B=[("pesc","oR"),("pesc","oL"),("oR","cR"),("cR","mR"),("oL","cL"),("cL","mL"),("pesc","qR"),("qR","jR"),("jR","tR"),("pesc","qL"),("qL","jL"),("jL","tL"),("pesc","nariz"),("nariz","eR"),("eR","aR"),("nariz","eL"),("eL","aL")]
    C=[(255,0,0),(255,85,0),(255,170,0),(255,255,0),(170,255,0),(85,255,0),(0,255,0),(0,255,85),(0,255,170),(0,255,255),(0,170,255),(0,85,255),(0,0,255),(85,0,255),(170,0,255),(255,0,255),(255,0,170),(255,0,85)]
    for i,(a,b) in enumerate(B): d.line([P[a],P[b]],fill=tuple(int(v*.6) for v in C[i]),width=8)
    for i,k in enumerate(["nariz","pesc","oR","cR","mR","oL","cL","mL","qR","jR","tR","qL","jL","tL","eR","eL","aR","aL"]): x,y=P[k]; d.ellipse([x-4,y-4,x+4,y+4],fill=C[i])
    return im
E=", full body front view, symmetrical, plain light grey studio background, realistic, highly detailed, sharp focus"
L=[("rainha","humano","knight wearing complete closed steel plate armor, steel breastplate and gorget covering whole torso, chainmail, red surcoat, gold crown, face of a stern woman, empty hands"),("cavaleiro","humano","demon knight, full dark iron plate armor, horned closed helmet, glowing red eyes, empty hands"),
("anao","anao","stout dwarf king, long grey beard, heavy bronze plate armor, big gauntlets"),("rei","humano","undead skeleton king in dark iron plate armor, spiked iron crown, skull face"),("anjo","humano","archangel man in full golden plate armor, golden helmet, no wings"),("lobo","humano","werewolf warrior, grey fur, wolf head, leather armor, clawed hands")]
if __name__=="__main__":
    out=sys.argv[1]; so=sys.argv[2:]; os.makedirs(out,exist_ok=True); dt=torch.bfloat16
    p=StableDiffusionControlNetPipeline.from_pretrained("m",controlnet=ControlNetModel.from_pretrained("cn",torch_dtype=dt),torch_dtype=dt,safety_checker=None,feature_extractor=None,image_encoder=None,requires_safety_checker=False); p.scheduler=LCMScheduler.from_config(p.scheduler.config); p.set_progress_bar_config(disable=True)
    for s in range(2):
        for n,t,x in L:
            if so and n not in so or os.path.exists(f"{out}/{n}{s}.png"): continue
            a=time.time(); p(x+E,image=desenha(juntas(t)),width=512,height=640,num_inference_steps=7,guidance_scale=1.6,controlnet_conditioning_scale=1.0,generator=torch.Generator().manual_seed(11+s*7)).images[0].save(f"{out}/{n}{s}.png"); print(n,s,round(time.time()-a,1),flush=True)
