"""Lay the app's final meshes over the five shop photos. usage: layover.py [out-name]
Cameras come from fit_final.py (poses only; the geometry was fitted to 6571 and 6575 alone)."""
import json,os,subprocess,sys,numpy as np,cv2
from fit_dense import photo,ignore
from model import camera
O='fit-out/aj-clover/'; tag=sys.argv[1] if len(sys.argv)>1 else 'final'
KINDS=['frame','arm','centre','strip','petal','half','middle']
y=np.load(O+'joint1.npy'); POSE={'6571':y[:7],'6575':y[7:14],**{k:np.load(O+f'hold_{k}.npy')[:7] for k in ('czR','czB','czY')}}
cams=[]
for k,p in POSE.items():
    M,tx,ty,s,D=camera(p); h,w=photo(k)[1].shape
    cams.append(dict(out=O+f'r_{k}',R=np.stack([M[0],-M[1],-M[2]]).ravel().tolist(),t=[0,0,float(D)],f=float(s*D),cx=float(tx),cy=float(ty),W=w,H=h))
json.dump(cams,open(O+'cams.json','w'))
v='../../../node_modules/vitest/vitest.mjs'
r=subprocess.run(['node',v,'run','--disable-console-intercept','-c','tools/aj-clover-mastermorphix-plus/vitest.config.ts','render'],env={**os.environ,'CAMS':O+'cams.json'},capture_output=True,text=True,encoding='utf8')
print('\n'.join(l for l in r.stdout.splitlines() if 'built' in l or 'triangles' in l)); 
if r.returncode: print(r.stdout[-3000:],r.stderr[-2000:]); sys.exit(1)
rows=[]
for k in POSE:
    im,m=photo(k); R=cv2.imread(O+f'r_{k}.ppm'); q=cv2.imread(O+f'r_{k}_mask.pgm',0); ids=cv2.imread(O+f'r_{k}_id.pgm',0)
    ok=ignore(k,im)==0; P=(m>0)&ok; Q=(q==255)&ok
    d=2*(P&Q).sum()/(P.sum()+Q.sum()); iou=(P&Q).sum()/(P|Q).sum()
    # per family: how much of the rendered sticker is sticker on the photo
    fam=' '.join(f"{n}:{(P&Q&(ids==i+1)).sum()/max(1,(Q&(ids==i+1)).sum()):.2f}" for i,n in enumerate(KINDS))
    n=lambda a:sum(1 for s in cv2.connectedComponentsWithStats(a.astype(np.uint8),connectivity=4)[2][1:] if s[4]>.0002*a.size)
    print(f'{k}: Dice {d:.3f} IoU {iou:.3f}  blobs photo {n(P)} render {n(Q)}  {fam}')
    e=cv2.morphologyEx(Q.astype(np.uint8),cv2.MORPH_GRADIENT,np.ones((2,2))); o=im.copy(); o[e>0]=(255,0,255)
    rows.append(cv2.resize(np.hstack([im,R,cv2.addWeighted(im,.5,R,.5,0),o]),(2400,600),interpolation=cv2.INTER_AREA))
cv2.imwrite(O+f'layover_{tag}.png',np.vstack(rows))
