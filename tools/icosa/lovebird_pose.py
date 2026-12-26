"""Lays the Lovebird's faces flat (museum photo 5649-01, posed by nine corners marked by hand), to trace its outlines."""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
import numpy as np, cv2
from mark import ring, pose, V, F, unit
from scipy.spatial.transform import Rotation as Rot
P=1.02653; ed=.44064; rc=ed/2/np.sin(np.pi/5); up=lambda n,x: x-(x@n)*n
f0=F[0]; p0,p2,p1=ring(f0,V,3,V[0])
hx=lambda a,b: max((f for f in F if f@f0<.99 and f@f0>.7),key=lambda f:f@a+f@b)
hAB,hCD,hEF=hx(p1,p2),hx(p0,p1),hx(p0,p2)
c=lambda p,a,b: p*P+rc*unit(up(p,a+b))
r=ring(p0,F,5,f0)      # clockwise: f0, then ...
i=[k for k in range(5) if r[k]@hCD>.99][0]; ccw=1 if i==1 else -1
blue,yel=r[(2*ccw)%5],r[(3*ccw)%5]
pts=[c(p2,f0,hAB),c(p1,f0,hAB),c(p1,f0,hCD),c(p0,f0,hCD),c(p0,f0,hEF),c(p2,f0,hEF),c(p0,hCD,blue),c(p0,blue,yel),c(p0,yel,hEF)]
px=np.array([(540,350),(838,328),(992,567),(860,840),(560,865),(412,608),(985,1060),(768,1238),(512,1135)],float)
q,cam,err=pose(np.array(pts),px); print('off by',np.round(err,1),np.round(cam,2))
img=cv2.resize(cv2.imread('dev-assets/icosa26/museum/5649-01.jpg'),(1400,1400),interpolation=cv2.INTER_CUBIC); R=Rot.from_quat([*q[1:],q[0]]).as_matrix(); N=900; L=.5
def project(X):
    X=X@R.T; cx,cy,s,D,sa,sb=cam; k=1-X[...,2]/D; return np.stack([cx+s*((X[...,0]+sa*D)/k-sa*D),cy-s*((X[...,1]+sb*D)/k-sb*D)],-1)
def flat(n,d,toward,flip=1):
    a=unit(up(n,toward)); b=np.cross(n,a); g=np.linspace(-L,L,N); X,Y=np.meshgrid(g,-g); uv=project(n*d+flip*X[...,None]*(-b)+Y[...,None]*a).astype(np.float32); return cv2.remap(img,uv[...,0],uv[...,1],cv2.INTER_CUBIC)
if __name__=='__main__':
    # straight up: the middle of an edge to a pentagon; all six ways round of the light blue face
    hexs=[flat(f0,1.,p,s) for p in (p0,p1,p2) for s in (1,-1)]; h=np.median(np.stack(hexs),0).astype(np.uint8)
    pens=[flat(p0,P,f,s) for f in r for s in (1,-1)]; p=np.median(np.stack(pens),0).astype(np.uint8); one=flat(p0,P,f0)
    for im in (h,p,one):
        for t in range(-4,5):
            k=int(N/2+t*.1*N); cv2.line(im,(k,0),(k,N),(255,0,255),1); cv2.line(im,(0,k),(N,k),(255,0,255),1)
    cv2.imwrite('fit-out/icosa/b.png',np.hstack([h,p,one]))
