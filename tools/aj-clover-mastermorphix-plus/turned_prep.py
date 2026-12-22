"""Colour classes of the half-turned photo 6573 at low resolution, and the camera of 6575 (same setup)."""
import json,numpy as np,cv2
from fit_dense import P
from model import camera
im=cv2.imread(P+'plus_lm6573.jpg'); y=np.load('fit-out/aj-clover/joint1.npy'); M,tx,ty,s,D=camera(y[7:14])
h=cv2.cvtColor(im,cv2.COLOR_BGR2HSV).astype(int); H,S,V=h[...,0],h[...,1],h[...,2]
c=np.zeros(im.shape[:2],np.uint8)            # 0 other, 1 G, 2 B, 3 Y, 4 R
sat=(S>95)&(V>95); c[sat&(H>45)&(H<92)]=1; c[sat&(H>=92)&(H<125)]=2; c[sat&(H>=20)&(H<=45)]=3; c[sat&((H<12)|(H>168))]=4
c[650:]=np.where(c[650:]==3,255,c[650:])     # yellow light on the table under the puzzle: ignored
q=5; low=c[q//2::q,q//2::q]
json.dump(dict(W=low.shape[1],H=low.shape[0],cls=low.ravel().tolist(),R=np.stack([M[0],-M[1],-M[2]]).ravel().tolist(),D=float(D),f=float(s*D/q),cx=float(tx/q),cy=float(ty/q)),open('fit-out/aj-clover/turned.json','w'))
