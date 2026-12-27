"""Moves camera, step L and cut radius until the model's cuts run along the photo's dark lines. Prints how dark they are, and how dark cuts moved by 0.04 are."""
import cv2,sys,json
from scipy.optimize import minimize
from scipy.ndimage import map_coordinates
from grooves import *; from model import *
def lines(n,plus,L,step=8,ds=None):
    P=[];lab=[]
    for q,m in cuts(ds or discs(n,L),L,plus).items():
        k=np.nonzero(m)[0]; k=k[k%step==0]; P.append(np.array(q)+U[k])
    return np.vstack(P)
def outer(p,c): return np.linalg.norm(p[:,None]-c[None],axis=2).min(1)>.985
def refine(n,plus,L=None,ds=None,free=True):
    img,H,L0=load(n); L=L or 1.39
    V=img.max(2).astype(np.float32); k=.012/np.abs(np.linalg.det(H))**.5 if 0 else None
    c=np.array([d[0] for d in (ds or discs(n,L))]); px=1/np.sqrt(abs(np.linalg.det(H[:2,:2])))
    blur=[cv2.GaussianBlur(np.minimum(V,160),(0,0),px*s) for s in (.035,.02,.012)]
    H0=H@np.eye(3); sc=np.array([.03,.03,.03,.03,.03,.03,.01,.01])
    def un(x):
        B=np.array([[1+x[0],x[1],x[2]],[x[3],1+x[4],x[5]],[x[6],x[7],1]]); return B@H0
    def val(x,g,L,pts,w):
        p=apply(np.linalg.inv(un(x[:8]*sc)),pts); return np.average(map_coordinates(g,[p[:,1],p[:,0]],order=1,mode='nearest'),weights=w)
    x=np.zeros(8); hist=[]
    def solve(L,x,blurs):
        pts=lines(n,plus,L,ds=None if ds is None else ds); w=np.where(outer(pts,c),.0,1.)
        for g in blurs: x=minimize(val,x,args=(g,L,pts,w),method='Powell',options=dict(maxiter=6,xtol=.02,ftol=1e-3)).x
        return val(x,blur[-1],L,pts,w),x
    f,x=solve(L,x,blur)
    if free:
        r=[]
        for l in (1.36,1.375,1.39,1.405,1.42):
            r.append((solve(l,x,blur[1:])[0],l))
        a=np.polyfit([q[1] for q in r],[q[0] for q in r],2); L=float(np.clip(-a[1]/2/a[0],1.36,1.42)); f,x=solve(L,x,blur)
    H1=un(x*sc); H1/=H1[2,2]
    return img,H1,L,f
if __name__=='__main__':
    n=sys.argv[2]; plus='plus' in n or n in('geranium-v','geranium-w','butterfly-geranium')
    img,H,L,f=refine(n,plus); print(f'{n:22s} L {L:.4f}  darkness {f:.1f}',flush=True)
    json.dump(dict(H=H.tolist(),L=L),open(f'{D}/fit/{n}-g.json','w'))
