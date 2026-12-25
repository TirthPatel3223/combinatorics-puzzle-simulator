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
def smooth(t): t=np.clip(t,0,1); return t*t*(3-2*t)
def tooth(a,n,phase,tipf,rootf):
    st=2*np.pi/n; u=np.abs(((a-phase)/st+.5)%1-.5)
    return 1-smooth((u-tipf/2)/max(1e-6,.5-rootf/2-tipf/2))
P0=dict(cogRoot=.215,cogTip=.335,cogTipF=.18,cogRootF=.40,corTip=.245,corRoot=.348,corTipF=.30,corRootF=.25,centre=.22,centreR=.03,
        baseHalf=.25,baseClear=.35,margin=.045,rr=.03)
def bodies(q,rot=0.):
    x,y,z=XYZ[...,0],XYZ[...,1],XYZ[...,2]
    # cog about (1,0,1): local e1=y, e2=(z-x)/sqrt2 (towards the centre), e3
    def loc(a,b,c): # edge axis (a+b)/sqrt2, c along the ridge
        h=(a+b)/2**.5; return c/h,(a-b)/2**.5/h
    U,V=loc(z,x,y); r=np.hypot(U,V); a=np.arctan2(V,U)
    cog=r<q['cogRoot']+(q['cogTip']-q['cogRoot'])*tooth(a-rot,6,np.pi/6,q['cogTipF'],q['cogRootF'])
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
    b=b&INP; d=np.minimum(edt(np.pad(b,1))[1:-1,1:-1]/SS,D_EDGE)
    m,rr=q['margin'],q['rr']
    core=d>m+rr
    if not core.any(): return np.zeros(b.shape,np.float32)
    o=edt(~core)/SS
    return np.clip((rr-o)*SS/1.5+.5,0,1).astype(np.float32)
def pattern(q,rot=0.):
    return {k:sticker(b,q) for k,b in bodies(q,rot).items()}
def load(k):
    d=PH[k]; img=cv2.imread(P+d['file']); h,w=img.shape[:2]; pp=np.array([w/2,h/2]); p=np.load(OUT+k+'-cam.npy')
    return [rect(mask_img(img,*d.get('thr',(70,130))),p,face(n),pp) for n in d['faces']]
if __name__=='__main__':
    k=sys.argv[1]; R=load(k); keys=list(P0); q0=np.array([P0[a] for a in keys]); 
    if len(sys.argv)>2: q0=np.array([json.load(open(sys.argv[2]))[a] for a in keys])
    zone=INP&(GRID[...,1]>0.02)
    G=lambda a,s:cv2.GaussianBlur(a,(0,0),s)
    nb=len(R)
    def ev(x,s,full=False):
        q=dict(zip(keys,x[:len(keys)])); 
        if q['margin']<.01 or q['rr']<.004 or min(q['cogTipF']+q['cogRootF'],q['corTipF']+q['corRootF'])<0 or max(q['cogTipF']+q['cogRootF'],q['corTipF']+q['corRootF'])>.98: return 9
        t=0
        base=None
        for i in range(nb):
            pt=pattern(q,x[len(keys)+i]) if base is None else {**base,'cog':sticker(bodies(q,x[len(keys)+i])['cog'],q)}
            base=pt; m=sum(pt.values()); t+=((G(m,s)-B[i])**2)[zone].mean()
        return t/nb
    x=np.r_[q0,np.zeros(nb)]
    step=np.r_[np.full(len(keys),.012),np.full(nb,.04)]
    for a in ('cogTipF','cogRootF','corTipF','corRootF'): step[keys.index(a)]=.06
    for s in (4,2,1.2):
        B=[G(r,s) for r in R]
        for it in range(3):
            sim=np.vstack([x]+[x+np.eye(len(x))[i]*step[i] for i in range(len(x))])
            r=minimize(ev,x,args=(s,),method='Nelder-Mead',options=dict(initial_simplex=sim,maxfev=320,adaptive=True,xatol=1e-5,fatol=1e-7)); x=r.x; step=step*.7
            print(s,it,r.fun,flush=True)
    q=dict(zip(keys,map(float,x[:len(keys)]))); print(json.dumps(q)); print('rots',np.degrees(x[len(keys):]))
    json.dump(q,open(OUT+k+'-fit.json','w'))
    rows=[]
    for i in range(nb):
        pt=pattern(q,x[len(keys)+i]); m=sum(pt.values()); a=R[i]
        rows.append(np.dstack([a*255,m*255,m*0]).astype('uint8'))
        z=zone; A=a[z]>.5;Bm=m[z]>.5; print('dice',i,2*(A&Bm).sum()/(A.sum()+Bm.sum()))
    cv2.imwrite(OUT+k+'-fit.png',cv2.resize(np.hstack(rows),None,fx=1.4,fy=1.4))
