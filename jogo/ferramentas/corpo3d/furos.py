import numpy as np
from scipy.ndimage import label
def tampa(k): # k 0..1; fecha só furos pequenos dentro da figura
    k=k.copy(); L,n=label(k<.6); t=np.bincount(L.ravel()); b=set(np.r_[L[0],L[-1],L[:,0],L[:,-1]])
    for i in range(1,n+1):
        if i not in b and t[i]<.004*k.size: k[L==i]=1
    return k

def pronta(png,k):
    import os; from PIL import Image
    f=png.replace(".png","_m.png")
    return np.asarray(Image.open(f).convert("L").resize(k.shape[::-1]),"f4")/255 if os.path.exists(f) else k
