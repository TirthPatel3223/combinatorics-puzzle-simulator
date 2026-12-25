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
