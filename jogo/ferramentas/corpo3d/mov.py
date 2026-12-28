# lê captura de movimento (BVH da CMU ou esqueleto GLB) -> rotações de mundo por junta
import numpy as np,json,struct
from scipy.spatial.transform import Rotation as R
def bvh(f):
    T=open(f).read().split("MOTION"); J=[];st=[];n=0
    for l in T[0].splitlines():
        w=l.split()
        if not w: continue
        if w[0] in("ROOT","JOINT"): J.append(dict(n=w[1],p=st[-1] if st else -1,ch=[])); cur=len(J)-1; fim=False
        elif w[0]=="End": J.append(dict(n=J[cur]["n"]+"_fim",p=st[-1],ch=[])); cur=len(J)-1
        elif w[0]=="{": st.append(cur)
        elif w[0]=="}": st.pop()
        elif w[0]=="OFFSET": J[cur]["o"]=np.array(w[1:4],float)
        elif w[0]=="CHANNELS": J[cur]["ch"]=w[2:]
    L=T[1].split("\n"); dt=float(L[2].split()[-1]); M=np.array([l.split() for l in L[3:] if l.strip()],float); k=round(1/30/dt); M=M[::k]
    c=0; W=[];P=[]
    for j in J:
        loc=np.zeros((len(M),3)); ax="";ang=[]
        for h in j["ch"]:
            if h.endswith("position"): loc[:,"XYZ".index(h[0])]=M[:,c]
            else: ax+=h[0]; ang.append(M[:,c])
            c+=1
        r=R.from_euler(ax,np.stack(ang,1),degrees=True) if ang else R.identity(len(M))
        if j["p"]<0: W.append(r); P.append(loc+j["o"])
        else: W.append(W[j["p"]]*r); P.append(P[j["p"]]+W[j["p"]].apply(j["o"]))
    rest=[]
    for j in J: rest.append(j["o"] if j["p"]<0 else rest[j["p"]]+j["o"])
    return dict(n=[j["n"] for j in J],p=[j["p"] for j in J],W=W,P=np.stack(P,1),rest=np.array(rest),fps=30)
def glb(f):
    b=open(f,"rb").read(); n=struct.unpack("<I",b[12:16])[0]; g=json.loads(b[20:20+n]); bn=b[28+n:]
    def ac(i):
        a=g["accessors"][i];v=g["bufferViews"][a["bufferView"]];q={"SCALAR":1,"VEC3":3,"VEC4":4,"MAT4":16}[a["type"]];tp={5126:"f4",5122:"i2",5123:"u2"}[a["componentType"]]
        x=np.frombuffer(bn,tp,a["count"]*q,v.get("byteOffset",0)+a.get("byteOffset",0)).reshape(-1,q); return x/32767 if tp=="i2" and a.get("normalized") else x
    N=g["nodes"]; pai={c:i for i,x in enumerate(N) for c in x.get("children",[])}; A=g["animations"][0]; T=max(float(ac(s["input"])[-1,0]) for s in A["samplers"]); t=np.arange(0,T,1/30)
    rot={};tr={}
    for ch in A["channels"]:
        s=A["samplers"][ch["sampler"]];ti=ac(s["input"])[:,0];o=ac(s["output"]).astype(float);i=ch["target"]["node"]
        if ch["target"]["path"]=="rotation":
            for k in range(1,len(o)):
                if (o[k]*o[k-1]).sum()<0:o[k]=-o[k]
            rot[i]=R.from_quat(np.stack([np.interp(t,ti,o[:,k]) for k in range(4)],1))
        elif ch["target"]["path"]=="translation": tr[i]=np.stack([np.interp(t,ti,o[:,k]) for k in range(3)],1)
    ordem=[]; 
    def vai(i): ordem.append(i); [vai(c) for c in N[i].get("children",[])]
    [vai(i) for i in range(len(N)) if i not in pai]
    ix={k:j for j,k in enumerate(ordem)};W=[];P=[];RW=[];RP=[]
    for i in ordem:
        x=N[i];q=R.from_quat(x.get("rotation",[0,0,0,1]));o=np.array(x.get("translation",[0,0,0]),float);r=rot.get(i) or R.from_quat(np.tile(q.as_quat(),(len(t),1)));l=tr.get(i,np.tile(o,(len(t),1)))
        if i in pai: p=ix[pai[i]]; W.append(W[p]*r);P.append(P[p]+W[p].apply(l));RW.append(RW[p]*q);RP.append(RP[p]+RW[p].apply(o))
        else: W.append(r);P.append(l);RW.append(q);RP.append(o)
    W=[w*q.inv() for w,q in zip(W,RW)]  # relativo ao repouso
    return dict(n=[N[i].get("name","") for i in ordem],p=[ix[pai[i]] if i in pai else -1 for i in ordem],W=W,P=np.stack(P,1),rest=np.array(RP),fps=30)
