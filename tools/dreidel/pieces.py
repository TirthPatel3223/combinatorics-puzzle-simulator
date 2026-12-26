import numpy as np, sys
sys.path.insert(0,'tools/dreidel')
from model import label
from scipy import ndimage as ndi
M=240
g=(np.arange(M)+0.5)/M*2-1
X,Y,Z=np.meshgrid(g,g,g,indexing='ij')
P=np.stack([X.ravel(),Y.ravel(),Z.ravel()],1)
code,cone=label(P)
code=code.reshape(M,M,M)
# connected components per signature
comp=np.zeros((M,M,M),np.int32); n=0; info=[]
for c in np.unique(code):
    m=code==c
    lab,k=ndi.label(m)   # 6-connectivity
    for j in range(1,k+1):
        mm=lab==j; n+=1; comp[mm]=n
        info.append((c,mm.sum()))
print('connected cells:',n)
vols=np.array([v for _,v in info])*(2/M)**3
print('min/max volume',vols.min(),vols.max())
small=[(c,round(v,5)) for (c,_),v in zip(info,vols) if v<0.02]; print('tiny',small[:10])
# face z=1 stickers: components on the top layer
top=comp[:,:,-1]
ids=np.unique(top); print('cells touching face z=+1:',len(ids))
# surface cells over whole cube
surf=set()
for a in range(3):
    for sl in (0,-1):
        sub=np.take(comp,sl,axis=a); surf|=set(np.unique(sub))
print('cells touching the surface:',len(surf),' interior-only:',n-len(surf))
# faces per cell (number of cube faces each surface cell touches)
cnt={}
for a in range(3):
    for sl in (0,-1):
        for i in np.unique(np.take(comp,sl,axis=a)): cnt[i]=cnt.get(i,0)+1
from collections import Counter
print('cells by #faces touched',Counter(cnt.values()))
print('stickers total',sum(cnt.values()))
