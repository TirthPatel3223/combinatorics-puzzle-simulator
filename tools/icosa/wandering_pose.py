import sys; sys.path.insert(0,'tools/icosa')
import numpy as np
from mark import ring, V, F, unit
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Rot
v=V[0]; f=ring(v,F,5,F[0])           # hexagons clockwise
P=1.02653; ed=.44064
c=[unit(f[i]+f[(i+1)%5]) for i in range(5)]           # directions of pentagon edges' ... between hexagons = pentagon corner side
rc=ed/2/np.sin(np.pi/5)
cor=[v*P+rc*unit(x-(x@v)*v) for x in c]     # corners of the pentagon: between two hexagons, clockwise from f0/f1
mid=[v*P+rc*np.cos(np.pi/5)*unit(x-(x@v)*v) for x in f]
w=ring(v,V,5,c[0])                    # neighbouring pentagons beyond corner i
near=lambda q,p: sorted([q*P+rc*unit(d-(d@q)*q) for a in [ring(q,F,5,F[0])] for i in range(5) for d in [unit(a[i]+a[(i+1)%5])]],key=lambda x:np.linalg.norm(x-p))
pts=[]; 
def add(kind,p,xy): pts.append((kind,p,xy))
hexs=[(803,315),(934,705),(589,958),(243,705),(378,315)]; caps=[(795,540),(710,772),(457,772),(378,539),(591,395)]
for i in range(5): add('h',f[i],hexs[i]); add('c',cor[i],caps[i])
add('p',v*P,(587,604)); add('g',mid[2],(587,750)); add('g',mid[1],(737,660)); add('g',mid[3],(437,660))
top=near(w[4],cor[4]); add('c',top[0],(583,185)); s=sorted(top[1:3],key=lambda x:-(x@f[0])); add('c',s[0],(790,123)); add('c',s[1],(390,123))
K=[k for k,_,_ in pts]; Q=np.array([p for _,p,_ in pts]); px=np.array([x for _,_,x in pts],float)
def proj(x,Q=Q,K=K):
    h=np.array([dict(c=x[9],h=x[10],p=x[11],g=0.)[k] for k in K]); X=(Q+h[:,None]*Q/np.linalg.norm(Q,axis=1,keepdims=True))@Rot.from_rotvec(x[:3]).as_matrix().T
    k=1-X[:,2]*x[6]; return np.stack([x[3]+np.exp(x[5])*((X[:,0]+x[7])/k-x[7]), x[4]-np.exp(x[5])*((X[:,1]+x[8])/k-x[8])],1)
best=None
for r in Rot.random(40,random_state=1).as_rotvec():
    z=least_squares(lambda x: np.concatenate([(proj(x)-px).ravel()/5, x[7:9]*3]),np.r_[r,600,600,np.log(450),.1,0,0,.2,.2,.2],bounds=(np.r_[[-9]*3,0,0,3,.005,-3,-3,0,0,0],np.r_[[9]*3,1200,1200,9,.4,3,3,.6,.6,.6]),x_scale=np.r_[1,1,1,300,300,1,.1,1,1,.1,.1,.1],max_nfev=80)
    if best is None or z.cost<best.cost: best=z
x=best.x; print('cost',best.cost); print('scale',np.exp(x[5]),'D',1/x[6],'heights cap/hex/pent',np.round(x[9:12],3)); print(np.round(proj(x)-px,1).tolist())
# pixel per unit at the pentagon's caps
s=np.exp(x[5]); 
for n,p,h in (('corner cap',cor[1],x[9]),('hex knob',f[2],x[10]),('pent',v*P,x[11])):
    X=(p+h*unit(p))@Rot.from_rotvec(x[:3]).as_matrix().T; print(n,'px/unit',round(s/(1-X[2]*x[6]),1))
# ---- the cuts, from grooves read off the photo: how far from an edge's middle they cross it, how close they come to a face's middle
if '--cuts' in sys.argv:
    import json, fit as FT, models
    up=lambda n,x: x-(x@n)*n
    def cutd(w,t,a,p): al=p@a; return np.sqrt(max(p@p-al*al,1e-12))*np.cos(w)-(al-t)*np.sin(w)
    hexd=f[0]; rh=ed; ah=ed*np.cos(np.pi/6)
    def onface(n,d,toward,ap,t,inward=0.):   # point on face n by the edge towards axis `toward`, t along the edge anticlockwise
        a=unit(up(n,toward)); return n*d+a*(ap-inward)+np.cross(n,a)*t
    fn=ring(f[0],V,3,v); hn=ring(f[0],F,3,F[1])
    ap=rc*np.cos(np.pi/5); res=[]
    ccw=lambda n,a,b: np.sign(np.cross(n,a)@b)
    def con(x):
        wf,tf,wv,tv=x; r=[]
        # pentagon face: hexagon cuts of its neighbours
        for g in (f[1],f[4]): r.append((cutd(wf,tf,g,onface(v,P,f[0],ap,ccw(v,f[0],g)*.05)),1))
        r.append((cutd(wf,tf,f[0],v*P+unit(up(v,f[0]))*.15),.3))
        for q in fn:            # hexagon face: pentagon cuts cross the edges to the hexagons on either side
            for g in hn:
                if q@g>.7: r.append((cutd(wv,tv,q,onface(f[0],1.,g,ah,ccw(f[0],g,q)*.05)),1)); r.append((cutd(wf,tf,g,onface(f[0],1.,q,ah,ccw(f[0],q,g)*.05)),1))
            r.append((cutd(wv,tv,q,f[0]+unit(up(f[0],q))*.2),1))
        for g in hn: r.append((cutd(wf,tf,g,f[0]+unit(up(f[0],g))*.2),1))
        return np.array([a*b for a,b in r])
    best2=min((least_squares(con,[a,b,c,d],bounds=([.1,-3,.1,-3],[1.5,.98,1.5,.98])) for a in (.5,.9) for b in (-.3,.4) for c in (.5,.9) for d in (-.3,.4)),key=lambda z:z.cost)
    print('cones wf tf wv tv',np.round(best2.x,3),'worst',np.abs(con(best2.x)).max().round(3))
    k=350/1200; q=Rot.from_rotvec(x[:3]).as_quat(); cam=[x[3]*k,x[4]*k,np.exp(x[5])*k,1/x[6],x[7]*x[6],x[8]*x[6]]
    models.ph('wander2','tuttcone','museum/7315-02.jpg'); models.MODELS['tuttcone'].params.update(wf=(.3,1.4),wv=(.2,1.4),tf=(-3,.95),tv=(-3,.95))
    st=dict(q=[q[3],*q[:3]],cam=cam,w=[.018,.018],th=dict(p=1.0265,wf=best2.x[0],tf=best2.x[1],wv=best2.x[2],tv=best2.x[3]))
    r=FT.fit('wander2',start=st); print(r['dice'],r['all'],{a:round(b,3) for a,b in r['th'].items()},np.round(r['cam'],2))
if '--flat' in sys.argv:
    import cv2
    img=cv2.resize(cv2.imread('dev-assets/icosa26/museum/7315-02.jpg'),(1200,1200),interpolation=cv2.INTER_CUBIC); N=560; L=.5
    def flat(n,d,toward):
        a=unit(toward-(toward@n)*n); b=np.cross(n,a); g=np.linspace(-L,L,N); X,Y=np.meshgrid(g,-g); P3=n*d+X[...,None]*(-b)+Y[...,None]*a
        uv=proj(x,Q=P3.reshape(-1,3),K=['g']*(N*N)).reshape(N,N,2).astype(np.float32); return cv2.remap(img,uv[...,0],uv[...,1],cv2.INTER_LINEAR)
    fl=[flat(f[i],1.,v) for i in range(5)]; hexm=np.median(np.stack(fl),0).astype(np.uint8); hexn=np.min(np.stack(fl).max(-1,keepdims=True),0).repeat(3,-1)
    pen=flat(v,P,f[0]); out=np.hstack([fl[2],fl[1],hexm,pen])
    for o in range(4):
        for r in (.1,.2,.3,.4): cv2.circle(out,(N*o+N//2,N//2),int(r*N/(2*L)),(255,0,255),1)
    cv2.imwrite('fit-out/icosa/b.png',np.vstack([out,np.hstack([fl[0],fl[3],fl[4],hexn])]))
