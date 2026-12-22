# recorta golpes da captura -> rotações de mundo por osso, já virado para +Z, com o deslocamento do quadril
import numpy as np,json,base64,mov
from scipy.spatial.transform import Rotation as R
from scipy.ndimage import gaussian_filter1d
SRC=dict(hips="root",spine="lowerback",chest="thorax",neck="lowerneck",head="head",**{a+S:s+b for S,s in(("R","r"),("L","l")) for a,b in(("clav","clavicle"),("up","humerus"),("fore","radius"),("hand","wrist"),("thigh","femur"),("shin","tibia"),("foot","foot"))})
CH=dict(up="radius",fore="wrist",hand="hand",thigh="tibia",shin="foot",foot="toes",clav="humerus")
def clipe(f,a,b,laco=False,vira=None):
    m=mov.glb(f) if f.endswith("glb") else mov.bvh(f); n=m["n"]; ix=lambda x:n.index(x); i,j=int(a*30),min(int(b*30),len(m["P"])-1); H=np.ptp(m["rest"][:,1])
    fw=m["W"][ix("root")][i:j+1].apply([0,0,1]).mean(0) if vira is None else np.array(vira,float); Y=R.from_euler("y",-np.arctan2(fw[0],fw[2])); P=m["P"][:,ix("root")]; p=Y.apply(P[i:j+1]-P[i]*[1,0,1])/H
    chao=m["P"][i:j+1,:,1].min()/H; p[:,1]-=chao; p[:,[0,2]]*=0 if laco is True else 1; rest=m["rest"]; Q=[];D=[]
    for o,s in SRC.items():
        q=(Y*m["W"][ix(s)][i:j+1]).as_quat()
        for k in range(1,len(q)):
            if (q[k]*q[k-1]).sum()<0:q[k]=-q[k]
        q=gaussian_filter1d(q,.7,axis=0,mode="nearest")
        if laco=='vai': q=np.r_[q,q[-2:0:-1]]
        elif laco: # emenda fim e começo
            k=min(10,len(q)//3); w=np.linspace(0,1,k)[:,None]; e=q[:k]*np.sign((q[:k]*q[-k:]).sum(1,keepdims=True)); q[-k:]=q[-k:]*(1-w)+e*w
        Q.append(q/np.linalg.norm(q,axis=1,keepdims=True)); c=CH.get(o[:-1]); D.append(None if not c or o[-1] not in "RL" else (rest[ix(s[0]+c)]-rest[ix(s)]).tolist())
    if laco=='vai': p=np.r_[p,p[-2:0:-1]]
    q=np.stack(Q,1); th=rest[ix("rthumb")]-rest[ix("rhand")] if "rthumb" in n else None
    return dict(n=len(q),laco=bool(laco),q=base64.b64encode(np.round(q*32767).astype("<i2").tobytes()).decode(),p=base64.b64encode(np.round(p*10000).astype("<i2").tobytes()).decode()),D,rest[ix("lfemur")][1]
B="mocap/";E7=B+"02_07__swordplay__120fps.bvh";E8=B+"02_08__swordplay__120fps.bvh";E9=B+"02_09__swordplay__120fps.bvh"
PS=B+"02_05-punch-strike.glb";UR=B+"28_11-bear-human-subject.glb";AR=B+"111_33-throwing.glb";BL=B+"144_26-right-blocks.glb";CO=B+"run.bvh";DR=B+"54_12-dragon-human-subject.glb"
def passada(f,a0,a1): # acha o ciclo que melhor emenda
    m=mov.bvh(f); W=np.stack([w.as_quat() for w in m["W"]],1); best=(9e9,)
    for i in range(int(a0*30),int(a1*30)):
        for T in range(17,30):
            e=(1-np.abs((W[i]*W[i+T]).sum(-1))).sum()+.6*(1-np.abs((W[i+1]*W[i+T+1]).sum(-1))).sum()
            if e<best[0]: best=(e,i/30,(i+T)/30)
    print("corrida",best); return best[1:]
ra,rb=passada(CO,1.2,5.5)
L=dict(guarda=(E7,17.3,18.7,"vai"),corte1=(E7,.3,2.3),corte2=(E7,6.5,8.2),corte3=(E9,3.7,5.3),bloqueio=(E7,6.1,7.0),corre=(CO,ra,rb,True),punhos=(PS,7.2,8.2,"vai"),soco=(PS,9.4,11.2),garra=(PS,3.5,5.6),garra2=(PS,1.0,2.5),arremesso=(AR,5.0,7.6),escudo=(BL,.7,1.4),conjura=(DR,1.2,3.0),ruge=(UR,16.4,18.8))
if __name__=="__main__":
    out={};D=None
    for k,v in L.items(): out[k],d,_=clipe(*v); D=D or d
    json.dump(dict(ossos=list(SRC),dir=D,clipes=out),open("m3d/clipes.json","w")); print({k:v["n"] for k,v in out.items()},len(json.dumps(out))//1024,"KB"); print(dict(zip(SRC,D)))
