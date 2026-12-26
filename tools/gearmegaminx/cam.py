"""Camera and face-plane helpers for the LanLan Gear Megaminx photo fits."""
import numpy as np, cv2
from scipy.optimize import least_squares, minimize
PHI=(1+5**.5)/2
P='dev-assets/dodeca9/lanlan-gear-megaminx/photos/'
OUT='fit-out/gearmegaminx/'
# 12 faces: normal (1,0,PHI)-type; each has an in-plane frame: origin = middle of its axis edge, v = towards the opposite vertex, u = along the axis edge
def faces():
    out=[]
    for ax in range(3):
        for s1 in (1,-1):
            for s2 in (1,-1):
                n=np.zeros(3); n[ax]=PHI*s1; n[(ax+1)%3]=s2     # axis edge about +-ax ; n=(1,0,PHI): ax=2, other=0
                e=np.zeros(3); e[ax]=PHI*s1                    # axis-edge midpoint
                far=np.zeros(3); far[(ax+1)%3]=PHI*s2; far[ax]=s1/PHI
                v=far-e; v/=np.linalg.norm(v)
                u=np.zeros(3); u[(ax+2)%3]=1
                nn=n/np.linalg.norm(n)
                if np.dot(np.cross(u,v),nn)<0: u=-u
                out.append(dict(n=nn,e=e,u=u,v=v,ax=ax,s1=s1,s2=s2))
    return out
FACES=faces()
def face(n):
    n=np.array(n,float); n/=np.linalg.norm(n)
    return max(FACES,key=lambda f:np.dot(f['n'],n))
def to3(f,uv):
    uv=np.asarray(uv,float)
    return f['e']+uv[...,:1]*f['u']+uv[...,1:2]*f['v']
# camera: params = rvec(3), t(3), logf ; principal point pp
def project(p,X,pp):
    R,_=cv2.Rodrigues(np.asarray(p[:3],float))
    Y=X.reshape(-1,3)@R.T+np.asarray(p[3:6])
    f=np.exp(p[6])
    return (np.stack([Y[:,0]/Y[:,2],Y[:,1]/Y[:,2]],1)*f+pp).reshape(X.shape[:-1]+(2,))
def fit_picks(picks,pp,f0,tz=None,fix_f=False):
    X=np.array([k for k,_ in picks],float); x=np.array([v for _,v in picks],float)
    best=None
    for ff in (f0*.6,f0,f0*1.7):
        K=np.array([[ff,0,pp[0]],[0,ff,pp[1]],[0,0,1]],float)
        for m in (cv2.SOLVEPNP_EPNP,cv2.SOLVEPNP_SQPNP):
            ok,rv,tv=cv2.solvePnP(X,x,K,None,flags=m)
            if tv[2]<0: continue
            p0=np.r_[rv.ravel(),tv.ravel(),np.log(ff)]
            r=least_squares(lambda p:np.r_[(project(p,X,pp)-x).ravel(),2*(p[6]-np.log(f0))],p0,loss='soft_l1',f_scale=6,x_scale=[.01,.01,.01,.02,.02,.3,.05])
            if best is None or r.cost<best.cost: best=r
    return best.x,project(best.x,X,pp)-x
PENT=np.array([[1/PHI,0],[1,0],[0,0],[-1,0],[-1/PHI,0]])  # filled below
_h=np.hypot(PHI,1)   # axis edge to opposite vertex
def pent():
    f=face((1,0,PHI)); V=[(0,1/PHI,PHI),(1,1,1),(PHI,0,1/PHI),(1,-1,1),(0,-1/PHI,PHI)]
    return np.array([[np.dot(np.array(v)-f['e'],f['u']),np.dot(np.array(v)-f['e'],f['v'])] for v in V])
PENT=pent()
if __name__=='__main__':
    print(PENT)
