# Pose em A com as juntas onde eu mando. J: coordenadas (0..1) na imagem 512x640, vista de frente (R = direita do personagem = esquerda da imagem)
import sys,torch,time,os,numpy as np
from PIL import Image,ImageDraw
from diffusers import StableDiffusionControlNetPipeline,ControlNetModel,LCMScheduler
torch.set_num_threads(int(os.environ.get("TH","6")))
def juntas(tipo):
    if tipo in("anjo","naga"): tipo="humano"
    if tipo=="anao": return dict(nariz=(.5,.22),pesc=(.5,.34),oR=(.37,.345),oL=(.63,.345),cR=(.255,.45),cL=(.745,.45),mR=(.155,.555),mL=(.845,.555),qR=(.43,.615),qL=(.57,.615),jR=(.39,.76),jL=(.61,.76),tR=(.37,.9),tL=(.63,.9))
    return dict(nariz=(.5,.125),pesc=(.5,.205),oR=(.405,.21),oL=(.595,.21),cR=(.31,.325),cL=(.69,.325),mR=(.215,.43),mL=(.785,.43),qR=(.45,.475),qL=(.55,.475),jR=(.415,.68),jL=(.585,.68),tR=(.385,.885),tL=(.615,.885))
def desenha(J,W=512,H=640,pernas=True):
    im=Image.new("RGB",(W,H));d=ImageDraw.Draw(im);P={k:(x*W,y*H) for k,(x,y) in J.items()};n=P["nariz"];dx=(P["oL"][0]-P["oR"][0])*.07
    P.update(eR=(n[0]-dx,n[1]-dx*.9),eL=(n[0]+dx,n[1]-dx*.9),aR=(n[0]-dx*2.4,n[1]-dx*.2),aL=(n[0]+dx*2.4,n[1]-dx*.2))
    B=[("pesc","oR"),("pesc","oL"),("oR","cR"),("cR","mR"),("oL","cL"),("cL","mL"),("pesc","qR"),("qR","jR"),("jR","tR"),("pesc","qL"),("qL","jL"),("jL","tL"),("pesc","nariz"),("nariz","eR"),("eR","aR"),("nariz","eL"),("eL","aL")]
    C=[(255,0,0),(255,85,0),(255,170,0),(255,255,0),(170,255,0),(85,255,0),(0,255,0),(0,255,85),(0,255,170),(0,255,255),(0,170,255),(0,85,255),(0,0,255),(85,0,255),(170,0,255),(255,0,255),(255,0,170),(255,0,85)]
    for i,(a,b) in enumerate(B):
      if pernas or a[0] not in 'qj' and b[0] not in 'qj': d.line([P[a],P[b]],fill=tuple(int(v*.6) for v in C[i]),width=8)
    for i,k in enumerate(["nariz","pesc","oR","cR","mR","oL","cL","mL","qR","jR","tR","qL","jL","tL","eR","eL","aR","aL"]):
      if not pernas and k[0] in "qjt": continue
      x,y=P[k]; d.ellipse([x-4,y-4,x+4,y+4],fill=C[i])
    return im
E=", full body front view, symmetrical, isolated on plain light grey background, realistic, highly detailed, sharp focus"
L=[("rainha","humano","knight wearing complete closed steel plate armor, steel breastplate and gorget covering whole torso, chainmail, red surcoat, gold crown, face of a stern woman, empty hands"),("cavaleiro","humano","demon knight, full dark iron plate armor, horned closed helmet, glowing red eyes, empty hands"),
("anao","anao","stout dwarf king, long grey beard, heavy bronze plate armor, big gauntlets"),("rei","humano","undead skeleton king in dark iron plate armor, spiked iron crown, skull face"),("anjo","humano","archangel man in full golden plate armor, golden helmet, no wings"),("lobo","humano","werewolf warrior, grey fur, wolf head, leather armor, clawed hands")]
L+=[("elfo","humano","elf archer woman, long silver hair, pointed ears, closed high-collar green leather and silver armor covering whole body, tall boots, empty hands"),
("fada","humano","fairy queen with big translucent golden butterfly wings spread behind her back, flower crown, long-sleeved ornate purple armored dress, high collar"),
("silvano","humano","treant, ancient walking tree man, body made of bark and wood, face carved in the trunk, branches on shoulders, moss and leaves"),
("tritao","humano","merman warrior, blue scaled skin, fish fins on head and forearms, coral and turquoise full plate armor, webbed hands, sea king"),
("kraken","humano","octopus headed sea monster lord, tentacle beard, dark blue slimy skin, barnacle encrusted heavy armor, huge arms"),
("naga","naga","naga warrior, cobra hood head, golden scaled armor on torso, lower body is one thick long snake tail coiled on the ground, no legs"),
("alien","humano","grey alien commander, large head, big black eyes, sleek dark metallic space armor suit with cyan glowing lines"),
("automato","humano","steampunk brass war robot, riveted bronze plates, round glowing furnace in the chest, glass eyes, gears, big metal hands"),
("crono","humano","time mage man, long white beard, dark blue robe with golden clockwork armor, clock emblem on chest, hooded cloak"),
("gigante","humano","frost giant, huge muscular man, blue grey skin, long icy beard, thick fur and iron armor, heavy boots, fur pants"),
("elemental","humano","elemental golem, body made of cracked dark rock with glowing orange lava veins, blue crystals on shoulders, stone fists"),
("genio","humano","djinn, blue skinned man, golden turban, black beard, ornate gold and purple arabian vest and long pants, gold bracelets, sash"),
("hibrido","humano","chimera beast man, lion head with mane and ram horns, green scaled arms with claws, leather and bronze armor, furry legs"),
("inseto","humano","giant beetle monster warrior, bulky thick black and amber chitin shell plates, wide armored torso, insect head with big compound eyes, mandibles and antennae, spiked arms, claws")]
L+=[("serafim","humano","")]
R={"crono":"old wizard man with long white beard, tight buttoned royal blue long tunic, polished golden breastplate with a clock face, blue trousers, golden boots, blue pointed hood",
"serafim":"holy paladin man, long blond hair, complete white and gold full plate armor from neck to feet, closed breastplate, golden crown, stern face",
"elemental":"rock golem monster, body built from big cracked black boulders, glowing orange lava between the stones, blue ice crystals growing on the shoulders, faceless stone head with burning eyes, no skin, no muscles",
"genio":"blue skinned djinn man wearing closed ornate purple and gold armored coat, golden turban with jewel, black beard, golden belt, purple trousers, golden boots",
"elfo":"silver-haired elf ranger in long hooded dark green coat buttoned to the neck, full silver plate armor over chest and legs, long trousers, high boots, pointed ears",
"fada":"fairy warrior queen, high neck closed purple and gold steel full plate armor covering chest arms and legs, purple long hair, flower crown, purple trousers, golden greaves",
"silvano":"wooden tree monster, humanoid made of thick brown bark and twisted roots, trunk body, wooden face with glowing green eyes, branches and leaves growing from shoulders and head, no skin",
"kraken":"cthulhu, octopus head with many long tentacles hanging from the face, dark teal slimy skin, heavy barnacle covered armor breastplate, big claws",
"naga":"snake man with cobra head and wide cobra hood, green and gold scales, golden breastplate, mermaid-like body with a single thick snake tail instead of legs, tail touching the ground",
"alien":"grey alien with huge bulbous head and giant black almond eyes, thin neck, futuristic dark armor suit with glowing cyan lines and cyan energy core"}
L=[(n,t,R.get(n,x)) for n,t,x in L]
NEG="long dress, big skirt, wings, cape, cloak, arch, throne, pillars, halo, frame, cleavage, bare chest, bare thighs, exposed skin, nude, scenery, dark background, text, watermark"
if __name__=="__main__":
    out=sys.argv[1]; so=sys.argv[2:]; os.makedirs(out,exist_ok=True); dt=torch.bfloat16
    p=StableDiffusionControlNetPipeline.from_pretrained("m",controlnet=ControlNetModel.from_pretrained("cn",torch_dtype=dt),torch_dtype=dt,safety_checker=None,feature_extractor=None,image_encoder=None,requires_safety_checker=False); p.scheduler=LCMScheduler.from_config(p.scheduler.config); p.set_progress_bar_config(disable=True)
    for s in range(2):
        for n,t,x in L:
            if so and n not in so or os.path.exists(f"{out}/{n}{s}.png"): continue
            a=time.time(); p(x+E,image=desenha(juntas(t),pernas=t!='naga'),width=512,height=640,num_inference_steps=7,guidance_scale=2.0,negative_prompt=NEG,controlnet_conditioning_scale=float(os.environ.get('CS','1')),generator=torch.Generator().manual_seed(11+s*7+int(os.environ.get('SD','0')))).images[0].save(f"{out}/{n}{s}.png"); print(n,s,round(time.time()-a,1),flush=True)
