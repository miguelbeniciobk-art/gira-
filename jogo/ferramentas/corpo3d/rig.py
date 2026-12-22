# malha + pose conhecida -> personagem com esqueleto, pesos e textura. uso: rig.py nome pose saida.json
import sys,json,base64,io,numpy as np,trimesh,fast_simplification
from PIL import Image,ImageFilter
from pose import juntas
def rig(npz,tipo,png0,faces=11000):
    d=np.load(npz); V=d["v"][:,[1,2,0]].astype(float); F=d["f"]; C=d["c"].astype(float)/255; img=d["img"]; alfa=d["alfa"]
    m=trimesh.Trimesh(V,F,process=False); cc=trimesh.graph.connected_components(m.face_adjacency,nodes=np.arange(len(F))); big=max(cc,key=len); F=F[big]
    V2,F2=fast_simplification.simplify(V.astype("f4"),F,target_count=faces); 
    from scipy.spatial import cKDTree
    T=cKDTree(V); _,i=T.query(V2,k=4); C2=C[i].mean(1); m=trimesh.Trimesh(V2,F2,process=True); _,i=cKDTree(V2).query(m.vertices); C=C2[i]; V=np.asarray(m.vertices); F=np.asarray(m.faces)
    if trimesh.Trimesh(V,F,process=False).volume<0: F=F[:,::-1]
    m=trimesh.Trimesh(V,F,process=False); Nn=np.asarray(m.vertex_normals)
    # imagem <-> malha pelas caixas
    ys,xs=np.where(alfa>110); u0,u1,v0,v1=xs.min(),xs.max(),ys.min(),ys.max(); lo,hi=V.min(0),V.max(0)
    U=lambda X:(u0+(X-lo[0])/(hi[0]-lo[0])*(u1-u0))/512; VV=lambda Y:(v1-(Y-lo[1])/(hi[1]-lo[1])*(v1-v0))/512
    if tipo=='dragao': return dragao(V,F,C,Nn,U,VV,img,alfa,lo,hi,(u0,u1,v0,v1),m)
    # juntas: da imagem original 512x640 para a quadrada (mesma conta de tri.py)
    import openvino as ov
    im=Image.open(png0).convert("RGB"); x=np.asarray(im.resize((1024,1024)),"float32")/255-.5; k=ov.compile_model("isnet.onnx","CPU")(x.transpose(2,0,1)[None])[0][0,0]; k=(k-k.min())/(k.max()-k.min()); M=Image.fromarray((np.clip((k-.35)/.4,0,1)*255).astype("uint8")).resize(im.size,Image.LANCZOS); bb=M.point(lambda v:255*(v>100)).getbbox()
    w,h=bb[2]-bb[0],bb[3]-bb[1]; S=int(max(w,h)/.88)
    J={}
    for n,(a,b) in juntas(tipo).items():
        px=((a*im.size[0]-bb[0])+(S-w)//2)/S*512; py=((b*im.size[1]-bb[1])+(S-h)//2)/S*512
        X=lo[0]+(px-u0)/(u1-u0)*(hi[0]-lo[0]); Y=hi[1]-(py-v0)/(v1-v0)*(hi[1]-lo[1]); J[n]=[X,Y]
    H=hi[1]-lo[1]; esp=dict(nariz=.075,pesc=.07,o=.05,c=.032,m=.025,q=.075,j=.045,t=.04)
    def prof(X,Y,e,r=.03):
        s=(np.hypot(V[:,0]-X,V[:,1]-Y)<r*H)&(Nn[:,2]>.1)
        while s.sum()<4 and r<.2: r*=1.4; s=(np.hypot(V[:,0]-X,V[:,1]-Y)<r*H)&(Nn[:,2]>.1)
        return np.percentile(V[s,2],70)-e*H
    P={n:np.array([x,y,prof(x,y,esp.get(n,esp.get(n[0],.05)))]) for n,(x,y) in J.items()}
    q=(P["qR"]+P["qL"])/2; pe=P["pesc"]; pe[2]=(pe[2]+q[2])/2
    for a in("o","c","m","q","j"): # suaviza a profundidade dos dois lados
        z=(P[a+"R"][2]+P[a+"L"][2])/2; P[a+"R"][2]=.5*P[a+"R"][2]+.5*z; P[a+"L"][2]=.5*P[a+"L"][2]+.5*z
    topo=np.array([P["nariz"][0],hi[1]-.02*H,P["nariz"][2]]); base=lo[1]
    B=[]; add=lambda n,p,a,b,r:B.append((n,p,np.array(a,float),np.array(b,float),r))
    qc=q+[0,.02*H,0]; add("hips",-1,qc,q+(pe-q)*.22,.10); add("spine",0,q+(pe-q)*.3,q+(pe-q)*.58,.10); add("chest",1,q+(pe-q)*.62,q+(pe-q)*.95,.115)
    cab=pe+(P["nariz"]-pe)*.45; add("neck",2,pe,cab,.05); add("head",3,cab,topo,.085)
    for s in "RL":
        cl=len(B); add("clav"+s,2,pe+(P["o"+s]-pe)*.25,P["o"+s],.055); add("up"+s,cl,P["o"+s],P["c"+s],.05); add("fore"+s,cl+1,P["c"+s],P["m"+s],.042); mao=P["m"+s]+(P["m"+s]-P["c"+s])*.36; add("hand"+s,cl+2,P["m"+s],mao,.04)
    for s in "RL":
        t=len(B); add("thigh"+s,0,P["q"+s],P["j"+s],.072); an=P["t"+s].copy(); add("shin"+s,t,P["j"+s],an,.05); add("foot"+s,t+1,an,[an[0],base+.015*H,an[2]+.09*H],.045)
    if tipo=="anjo":
        for s,g in(("R",-1),("L",1)):
            t=lo[0] if g<0 else hi[0]; sv=np.abs(V[:,0]-t)<.05*H; tp=V[sv].mean(0); rz=pe+[g*.05*H,-.03*H,-.09*H]; md=rz*.5+tp*.5+[0,.02*H,0]; add("asa"+s+"1",2,rz,md,.075); add("asa"+s+"2",len(B)-1,md,tp,.13)
    nb=len(B); D=np.zeros((len(V),nb))
    for i,(n,p,a,b,r) in enumerate(B):
        ab=b-a; t=np.clip(((V-a)@ab)/(ab@ab),0,1); D[:,i]=np.linalg.norm(V-(a+t[:,None]*ab),axis=1)/(r*H)
    W=1/(D**5+1e-4)
    iN={b[0]:i for i,b in enumerate(B)}
    for s,g in(("R",-1),("L",1)): # um lado nunca puxa o outro
        lado=np.clip((V[:,0]-q[0])*-g/(.02*H)+1,0,1)
        for n in("up","fore","hand","thigh","shin","foot","clav")+(("asa",) if 0 else ()): W[:,iN[n+s]]*=1-lado*.98
    if tipo=="anjo": # penas: atrás do corpo e acima da cintura
        ac=np.clip((V[:,1]-(pe[1]-.16*H))/(.04*H),0,1)*np.clip(((pe[2]-.035*H)-V[:,2])/(.02*H)+.5,0,1)
        for n,i in iN.items():
            if n[:3]=="asa": W[:,i]*=ac*np.clip((V[:,0]-q[0])*(-1 if "R" in n else 1)/(.02*H)+.3,0,1)
            elif n[:2] in("up","fo","ha","he","ne"): W[:,i]*=1-.97*ac*(D[:,[iN["asaR1"],iN["asaR2"],iN["asaL1"],iN["asaL2"]]].min(1)<1.6)
    # capa e panos: longe de todos os ossos ou atrás do corpo
    corpoZ=np.interp(V[:,1],[base,P["jR"][1],q[1],pe[1]],[(P["tR"][2]+P["tL"][2])/2,(P["jR"][2]+P["jL"][2])/2,q[2],pe[2]])
    capa=(np.clip((D.min(1)-1.75)/.6,0,1)*np.clip((corpoZ-V[:,2])/(.03*H)-1.2,0,1))*(V[:,1]<pe[1]-.05*H)
    top=pe-[0,.08*H,.1*H]; yb=V[capa>.5,1].min() if (capa>.5).sum()>40 else None
    if yb is not None:
        pt=[top+(np.array([q[0],yb,V[capa>.5,2].mean()])-top)*k for k in(0,.4,.72,1)]
        for i in range(3): B.append((f"capa{i}",2 if i==0 else nb+i-1,pt[i],pt[i+1],.1))
        k=np.clip((top[1]-V[:,1])/(top[1]-yb),0,1); Wc=np.stack([np.clip(1-np.abs(k-c)/.38,0,1) for c in(.15,.5,.88)],1)+1e-6; Wc/=Wc.sum(1,keepdims=True)
        W/=W.sum(1,keepdims=True); W=np.concatenate([W*(1-capa[:,None]),Wc*capa[:,None]],1)
    W/=W.sum(1,keepdims=True)
    return fecha(V,F,C,Nn,U,VV,img,alfa,W,B,m,q,base,H)
def fecha(V,F,C,Nn,U,VV,img,alfa,W,B,m,q,base,H,gira=False,tipo="humano"):
    import scipy.sparse as sp
    e=m.edges_unique; A=sp.coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),(len(V),)*2).tocsr(); A=sp.diags(1/np.maximum(np.asarray(A.sum(1)).ravel(),1))@A
    for _ in range(5): W=.45*W+.55*(A@W)
    ix=np.argsort(-W,1)[:,:4]; ww=np.take_along_axis(W,ix,1); ww/=ww.sum(1,keepdims=True); ww=np.round(ww*255).astype(int); ww[:,0]+=255-ww.sum(1)
    # textura só onde a frente está à vista
    G=np.full((256,256),-9.); gx=np.clip((U(V[:,0])*255).astype(int),0,255); gy=np.clip((VV(V[:,1])*255).astype(int),0,255)
    P3=V[F]; 
    for k in np.random.default_rng(0).dirichlet([1,1,1],60): c=np.einsum("j,ijk->ik",k,P3); a=np.clip((U(c[:,0])*255).astype(int),0,255);b=np.clip((VV(c[:,1])*255).astype(int),0,255); np.maximum.at(G,(b,a),c[:,2])
    vis=np.clip((V[:,2]-G[gy,gx]+.06*H)/(.03*H),0,1); mix=np.clip((Nn[:,2]-.12)/.3,0,1)*vis
    a=(np.asarray(Image.fromarray(alfa).filter(ImageFilter.GaussianBlur(2)))/255.); mix*=np.clip((a[np.clip((VV(V[:,1])*511).astype(int),0,511),np.clip((U(V[:,0])*511).astype(int),0,511)]-.5)*3,0,1)
    esc=1/H; O=np.array([q[0],base,q[2]]); Vo=V; V=(V-O)*esc; G_=(lambda p:np.stack([-p[...,2],p[...,1],p[...,0]],-1)) if gira else (lambda p:p); V=G_(V)
    bio=io.BytesIO(); Image.fromarray(img).save(bio,"WEBP",quality=84); b64=lambda x:base64.b64encode(x.tobytes()).decode()
    return dict(tipo=tipo,nv=len(V),v=b64(np.round(V*16000).astype("<i2")),f=b64(F.astype("<u2")),uv=b64(np.round(np.stack([U(Vo[:,0]),1-VV(Vo[:,1])],1).clip(0,1)*65535).astype("<u2")),c=b64(np.c_[np.round(C*255),np.round(mix*255)].clip(0,255).astype("u1")),si=b64(ix.astype("u1")),sw=b64(ww.astype("u1")),tex="data:image/webp;base64,"+base64.b64encode(bio.getvalue()).decode(),
        ossos=[dict(n=n,p=p,a=[round(float(x),4) for x in G_((a-O)*esc)],b=[round(float(x),4) for x in G_((b-O)*esc)]) for n,p,a,b,r in B])
def dragao(V,F,C,Nn,U,VV,img,alfa,lo,hi,cx,m):
    u0,u1,v0,v1=cx; H=hi[1]-lo[1]; X=lambda px:lo[0]+(px-u0)/(u1-u0)*(hi[0]-lo[0]); Y=lambda py:hi[1]-(py-v0)/(v1-v0)*(hi[1]-lo[1])
    def p(px,py,z=None,r=.035):
        x,y=X(px),Y(py); s=np.hypot(V[:,0]-x,V[:,1]-y)<r*H
        while s.sum()<6: r*=1.4; s=np.hypot(V[:,0]-x,V[:,1]-y)<r*H
        z0=V[s,2]; return np.array([x,y,(np.percentile(z0,8)+np.percentile(z0,92))/2 if z is None else z(z0)])
    perto=lambda z:np.percentile(z,80); B=[]; add=lambda n,pa,a,b,r:B.append((n,pa,a,b,r)); mid=p(332,235)[2]; ce=lambda x,y:np.array([X(x),Y(y),mid])
    add("hips",-1,ce(328,292),ce(330,262),.13); add("spine",0,ce(332,250),ce(335,215),.125); add("chest",1,ce(334,205),ce(322,168),.125); add("neck",2,ce(318,162),ce(312,128),.07); add("head",3,ce(314,120),ce(362,118),.085)
    fw=V[(V[:,1]>Y(230))&(V[:,2]<mid-.13*H)]; ponta=fw[np.argsort(fw[:,2])[:max(5,len(fw)//12)]].mean(0) if len(fw)>20 else ce(300,60)-[0,0,.4*H]; rz=ce(300,165)-[0,0,.10*H]
    a,b,c=p(278,170,perto),p(240,100,perto),p(110,62,perto); add("asaR1",2,a,b,.13); add("asaR2",5,b,c,.24); md=rz*.5+ponta*.5+[0,.05*H,0]; add("asaL1",2,rz,md,.12); add("asaL2",7,md,ponta,.22)
    t=[p(275,238),p(210,262),p(150,295),p(95,345)]; add("cauda0",0,t[0],t[1],.06); add("cauda1",9,t[1],t[2],.055); add("cauda2",10,t[2],t[3],.055)
    a,b,c,d=p(285,270,perto),p(205,325),p(188,372),p(190,425); add("thighR",0,a,b,.085); add("shinR",12,b,c,.06); add("footR",13,c,d,.06)
    a,b,c,d=p(365,300),p(420,368),p(355,408),p(355,475); add("thighL",0,a,b,.09); add("shinL",15,b,c,.07); add("footL",16,c,d,.06)
    D=np.zeros((len(V),len(B)))
    for i,(n,_,a,b,r) in enumerate(B): ab=b-a; k=np.clip(((V-a)@ab)/(ab@ab),0,1); D[:,i]=np.linalg.norm(V-(a+k[:,None]*ab),axis=1)/(r*H)
    W=1/(D**5+1e-4); n=[b[0] for b in B]
    alto=np.clip((V[:,1]-Y(245))/(.05*H),0,1)
    for i,x in enumerate(n):
        if x.startswith("asa"): W[:,i]*=alto*(np.clip((V[:,2]-mid)*(1 if "R" in x else -1)/(.03*H)+.5,0,1))
        if x.startswith("cauda") or x[:4] in("thig","shin","foot"): W[:,i]*=1-alto
    W/=W.sum(1,keepdims=True); return fecha(V,F,C,Nn,U,VV,img,alfa,W,B,m,ce(328,292),lo[1],H,True,"dragao")
if __name__=="__main__":
    r=rig(f"m3d/{sys.argv[1]}.npz",sys.argv[2],sys.argv[3] if len(sys.argv)>3 else None); s=json.dumps(r); open(f"m3d/{sys.argv[1]}.json","w").write(s); print(sys.argv[1],r["nv"],len(s)//1024,"KB",[(o["n"],o["a"]) for o in r["ossos"]][4:9])
