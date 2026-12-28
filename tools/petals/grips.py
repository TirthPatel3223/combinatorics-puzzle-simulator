"""Every unit circle inside the outline whose rim is cut all the way round in the model, and how dark the photo is along it."""
import sys,json,itertools
from grooves import *; from model import *; from refine import refine
from scipy.ndimage import map_coordinates
n=sys.argv[2]; plus=n in PLUS; L=1.3925; S=L/PHI
img,H,L1,f=refine(n,plus,L=L,free=False); json.dump(dict(H=H.tolist(),L=L),open(f'{D}/fit/{n}-g.json','w'))
ds=discs(n,L); P=cuts(ds,L,plus); real=np.array([d[0] for d in ds[:REAL.get(n,99)]])
V=np.minimum(img.max(2),160).astype(np.float32); V=cv2.GaussianBlur(V,(0,0),1)
def dark(q,k):
    p=apply(np.linalg.inv(H),np.array(q)+U[k]); return map_coordinates(V,[p[:,1],p[:,0]],order=1)
print(n,'darkness along the cuts',round(f,1))
cand={}
base=[d[0] for d in ds]
steps=[np.zeros(2)]+[pol(r,18*a) for r in (S,L,S/PHI,2*np.sin(np.radians(36))*L,2*np.sin(np.radians(36))*S) for a in range(20)]
for b in base:
    for s in steps: q=b+s; cand[tuple(np.round(q,3))]=q
for q in cand.values():
    rim=q+U; dd=np.linalg.norm(rim[:,None]-real[None],axis=2).min(1)
    inside=dd<1.0005
    if inside.mean()<.75 or np.linalg.norm(real-q,axis=1).min()<.01: continue
    m=np.zeros(Q,bool)
    for k,v in P.items():
        if abs(k[0]-q[0])+abs(k[1]-q[1])<2e-3: m|=v
    # rims of the circles met in one point do not matter: allow tiny gaps
    fr=(m|~inside).mean(); g=dark(q,inside); d2=(g<95).mean()
    if fr>.55 or d2>.7: print('  ',np.round(q,3),'inside',round(inside.mean(),3),'cut in the model',round(fr,3),'dark on the photo',round(float(d2),3))
