"""Fit the gear footprints (cones through the centre) to the rectified sticker pattern of one photo."""
import sys; sys.path.insert(0,'tools/gearmegaminx')
from refine import *
import json
cv2.setNumThreads(1)
def edt(m): return cv2.distanceTransform(m.astype(np.uint8),cv2.DIST_L2,cv2.DIST_MASK_PRECISE)
F=face((1,0,PHI)); SS=S
XYZ=to3(F,GRID)   # face normal (1,0,phi): X-Z edge cog, corners (1,+-1,1), centre Z, bases (0,+-1,1) small tiles
INP=Path(PENT).contains_points(GRID.reshape(-1,2)).reshape(H,W)
D_EDGE=edt(INP)/SS
def smooth(t): return np.clip(t,0,1)   # straight flanks (a smoothstep flank fits worse)
def tooth(a,n,phase,tipf,rootf):
    st=2*np.pi/n; u=np.abs(((a-phase)/st+.5)%1-.5)
    return 1-smooth((u-tipf/2)/max(1e-6,.5-rootf/2-tipf/2))
P0=dict(cogRoot=.205,cogTip=.34,cogTooth=.095,cogTipR=.03,corTip=.245,corRoot=.348,corTipF=.30,corRootF=.25,centre=.22,
        baseHalf=.25,baseClear=.35,margin=.04,rr=.03,bev=.015)
def bodies(q,rot=0.,only=False):
    x,y,z=XYZ[...,0],XYZ[...,1],XYZ[...,2]
    # cog about (1,0,1): local e1=y, e2=(z-x)/sqrt2 (towards the centre), e3
    def loc(a,b,c): # edge axis (a+b)/sqrt2, c along the ridge
        h=(a+b)/2**.5; return c/h,(a-b)/2**.5/h
    U,V=loc(z,x,y); r=np.hypot(U,V); a=np.arctan2(V,U)
    # disc plus six parallel-sided teeth with rounded ends (a trapezoid tooth gives rays that taper too much)
    aa=((a-rot-np.pi/6+np.pi/6)%(np.pi/3))-np.pi/6; along=r*np.cos(aa); across=np.abs(r*np.sin(aa)); hw=q['cogTooth']/2; cr=min(q['cogTipR'],hw)
    dx=np.maximum(along-(q['cogTip']-cr),0); dy=np.maximum(across-(hw-cr),0)
    cog=(r<q['cogRoot'])|((np.hypot(dx,dy)<cr)|((dy==0)&(dx==0)))
    if only: return dict(cog=cog)
    ring={}
    for nm,c,p1,p2 in (('x',x,y,z),('y',y,z,x),('z',z,x,y)):
        p1=np.abs(p1);p2=np.abs(p2);c=np.abs(c)
        t=q['corRoot']+(q['corTip']-q['corRoot'])*tooth(np.arctan2(p2,p1),20,np.pi/4,q['corTipF'],q['corRootF'])
        ring[nm]=c/np.hypot(p1,p2)>t       # inside the 20-tooth ring of that axis
    cor=ring['x']&ring['y']&ring['z']
    cen=(np.abs(x)/z<q['centre'])&(np.abs(y)/z<q['centre'])
    def base(a,b,c,ra,rb):
        U,V=loc(a,b,c)
        return (np.abs(U)<q['baseHalf'])&(np.hypot(U,V)>q['baseClear'])&ra&rb
    ba=base(z,x,y,ring['z'],ring['x'])&(GRID[...,1]<1.2); bb=base(z,np.abs(y),x,ring['z'],ring['y'])
    return dict(cog=cog,corner=cor,centre=cen,bracket=ba,leg=bb)
def sticker(b,q):
    b=b&INP; d=np.minimum(edt(np.pad(b,1))[1:-1,1:-1]/SS,D_EDGE-q['bev'])
    m,rr=q['margin'],q['rr']
    core=d>m+rr
    if not core.any(): return np.zeros(b.shape,np.float32)
    o=edt(~core)/SS
    return np.clip((rr-o)*SS/1.5+.5,0,1).astype(np.float32)
def pattern(q,rot=0.):
    return {k:sticker(b,q) for k,b in bodies(q,rot).items()}
def lm(f,x,h,lo,hi,n=8):
    """Levenberg-Marquardt with absolute finite-difference steps (the pattern is rasterised, so tiny steps see nothing)."""
    r=f(x); c=r@r; mu=1e-2
    for _ in range(n):
        J=np.array([(f(x+np.eye(len(x))[i]*h[i])-f(x-np.eye(len(x))[i]*h[i]))/2 for i in range(len(x))]).T
        A=J.T@J; g=J.T@r; ok=False
        for _t in range(6):
            d=-np.linalg.solve(A+mu*np.diag(np.diag(A)+1e-9*A.max()),g); y=np.clip(x+d*h,lo,hi); ry=f(y); cy=ry@ry
            if cy<c: ok=True; gain=1-cy/c; x,r,c=y,ry,cy; mu/=4; break
            mu*=5
        if not ok or gain<2e-3: break
    return x
def load(k):
    d=PH[k]; img=cv2.imread(P+d['file']); h,w=img.shape[:2]; pp=np.array([w/2,h/2]); p=np.load(OUT+k+'-cam.npy')
    return [rect(mask_img(img,*d.get('thr',(70,130))),p,face(n),pp) for n in d['faces']]
if __name__=='__main__':
    k=sys.argv[1]; R=load(k); keys=list(P0); q0=np.array([P0[a] for a in keys]); 
    if len(sys.argv)>2: q0=np.array([json.load(open(sys.argv[2])).get(a,P0[a]) for a in keys])
    zone=INP&(GRID[...,1]>0.02)
    G=lambda a,s:cv2.GaussianBlur(a,(0,0),s)
    nb=len(R)
    lo=np.array([dict(margin=.02,rr=.008,bev=0,cogTipR=.005,cogTooth=.03,corTipF=.02,corRootF=.02).get(a,.1) for a in keys]+[-.3]*nb)
    hi=np.array([dict(margin=.08,rr=.09,bev=.06,cogTipR=.08,cogTooth=.2,corTipF=.6,corRootF=.7).get(a,.6) for a in keys]+[.3]*nb)
    step=np.array([.05 if a.endswith('F') else .008 for a in keys]+[.03]*nb)
    def fun(z,s):
        x=np.clip(z*step,lo,hi); q=dict(zip(keys,x)); bs=bodies(q); base=sum(sticker(b,q) for a,b in bs.items() if a!='cog'); r=[]
        for i in range(nb):
            r.append((G(base+sticker(bodies(q,x[len(keys)+i],True)['cog'],q),s)-B[i])[zone])
        return np.concatenate(r)/np.sqrt(zone.sum()*nb)
    x=np.r_[q0,np.zeros(nb)]
    for s in ((3,1.5,1.0) if len(sys.argv)<3 else (1.5,1.0)):
        B=[G(r,s) for r in R]
        for it in range(2):
            x=lm(lambda y:fun(y/step,s),x,step*(1 if it==0 else .5),lo,hi)
        json.dump(dict(zip(keys,map(float,x[:len(keys)]))),open(OUT+k+'-fit.json','w'))
        print(s,(fun(x/step,s)**2).sum(),flush=True)
    q=dict(zip(keys,map(float,x[:len(keys)]))); print(json.dumps(q)); print('rots',np.degrees(x[len(keys):]))
    json.dump(q,open(OUT+k+'-fit.json','w'))
    rows=[]
    for i in range(nb):
        pt=pattern(q,x[len(keys)+i]); m=sum(pt.values()); a=R[i]
        rows.append(np.dstack([a*255,m*255,m*0]).astype('uint8'))
        z=zone; A=a[z]>.5;Bm=m[z]>.5; print('dice',i,2*(A&Bm).sum()/(A.sum()+Bm.sum()))
    cv2.imwrite(OUT+k+'-fit.png',cv2.resize(np.hstack(rows),None,fx=1.4,fy=1.4))
