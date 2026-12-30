"""Fits a pinhole camera to picked corners and casts the prototype through it."""
import sys,cv2,numpy as np
from scipy.optimize import least_squares
from geometry import *
def project(q,X,c):
    R=cv2.Rodrigues(q[:3])[0];Y=X@R.T+[q[3],q[4],np.exp(q[5])];f=np.exp(q[6]);return f*Y[:,:2]/Y[:,2:]*[1,1]+c
def fit(X,x,c,seed=0):
    X=np.array(X);x=np.array(x,float);best=None;r=np.random.default_rng(seed)
    for _ in range(60):
        q0=np.r_[r.normal(size=3)*1.5,0,0,np.log(9),np.log(1300)]
        def res(q):
            Y=X@cv2.Rodrigues(q[:3])[0].T
            return np.r_[(project(q,X,c)-x).ravel(),(q[6]-np.log(1000))*1.0,np.minimum(0,Y[:,2]+np.exp(q[5])-1)*1000]
        try:s=least_squares(res,q0,max_nfev=300)
        except Exception:continue
        if best is None or s.cost<best.cost:best=s
    e=np.linalg.norm(project(best.x,X,c)-x,axis=1);return best.x,e
class Body:
    def __init__(s,P):
        s.P=P
        if P.kind=='pyraminx': s.pl=[(a,1.) for a in P.ax];s.parts=[[0,1,2,3]]
        else:
            s.pl=[(a,1.) for a in P.ax]+[(P.dirax(f,5),1.) for f in range(3)]+[(P.dirax(f,3),1.) for f in range(3)]
            s.parts=[[0,1,2,3,4,5]]
            # A petal: the hexahedron with the plane its notch crosses swapped.
            s.parts+=[[0,1,2,3+f,3+(f+1)%3,6+f] for f in range(3)]
        s.N=np.array([n for n,_ in s.pl]);s.d=np.array([d for _,d in s.pl])
    def gap(s,p):
        g=p@s.N.T-s.d
        return np.min([g[...,p].max(-1) for p in s.parts],0)
    def cast(s,o,d):
        den=d@s.N.T;T=(s.d-o@s.N.T)/np.where(abs(den)<1e-9,1e-9,den);T=np.where(T>0,T,1e9);idx=np.argsort(T,-1)
        t=np.full(len(d),np.inf);face=np.full(len(d),-1)
        for k in range(T.shape[1]):
            j=idx[:,k];tt=T[np.arange(len(d)),j];p=o+d*(tt+1e-5)[:,None];ok=(face<0)&(tt<1e8)&(s.gap(p)<0)
            t[ok]=tt[ok];face[ok]=j[ok]
        return t,face
def lines(P,r):
    """Full and partial lines of a face whose pattern is turned by r steps (flower), or 'n','f','r0'.. (pyraminx)."""
    if P.kind=='flower':
        return [(x+r)%7 for x in(0,2,5)],[((4+r)%7,(2+r)%7),((3+r)%7,(5+r)%7)]
    if r=='n':return [0,2,4],[]
    if r=='f':return [1,3,5],[]
    return [r,(r+3)%6],[((r+2)%6,r),((r+4)%6,r),((r+1)%6,(r+3)%6),((r+5)%6,(r+3)%6)]
def cutmask(P,pat,p,w):
    F=len(P.ax);L=[P.layer(a,p) for a in P.ax];ln=[lines(P,r) for r in pat];black=np.zeros(len(p),bool)
    def governs(f): # f's own lines count here
        ok=np.ones(len(p),bool)
        for j,g in enumerate(P.nb[f]):
            k=[i for i,x in enumerate(P.nb[g]) if x==f][0]*2
            if k not in ln[g][0]: ok&=~(L[g]>0)
        return ok
    for f in range(F): black|=(abs(L[f])<w)&governs(f)
    for f in range(F):
        full,part=ln[f];g=governs(f)&(L[f]>0)
        for k in full: black|=(abs(P.layer(P.dirax(f,k),p))<w)&g
        for k,j in part: black|=(abs(P.layer(P.dirax(f,k),p))<w)&g&(P.layer(P.dirax(f,j),p)>0)
    return black
def draw(P,pat,q,c,shape,w=.03,colors=None):
    B=Body(P);h,wd=shape[:2];f=np.exp(q[6]);yy,xx=np.mgrid[0:h,0:wd];d=np.stack([(xx-c[0])/f,(yy-c[1])/f,np.ones_like(xx,float)],-1).reshape(-1,3)
    R=cv2.Rodrigues(q[:3])[0];o=-R.T@np.array([q[3],q[4],np.exp(q[5])]);d=d@R
    t,face=B.cast(o,d);img=np.full((h*wd,3),255,np.uint8);ok=face>=0;p=o+d[ok]*t[ok][:,None]
    pal=np.array(colors or [(240,200,90),(90,200,60),(230,150,180),(60,60,220),(60,170,240),(80,230,180),(90,90,250),(100,190,250),(120,240,200),(200,200,200),(200,200,200),(200,200,200)],np.uint8)
    col=pal[face[ok]%len(pal)].copy();col[cutmask(P,pat,p,w)]=0;img[ok]=col;return img.reshape(h,wd,3)
def view(photo,P,pat,X,x,out,zoom=1.6,**k):
    a=cv2.imread(photo);c=np.array([a.shape[1]/2,a.shape[0]/2]);q,e=fit(X,x,c);print(photo,'residual px',np.round(e,1),'f',round(np.exp(q[6])))
    r=draw(P,pat,q,c,a.shape,**k);s=np.hstack([a,r,cv2.addWeighted(a,.5,r,.5,0)]);cv2.imwrite(out,cv2.resize(s,None,fx=zoom*.7,fy=zoom*.7));return q
