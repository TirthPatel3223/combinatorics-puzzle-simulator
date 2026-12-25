# python tools/cloveroctahedron/bound.py
# Most blades that can be turned at once. Blade angle -> which overlapping discs it leaves clear (blades.gen.ts).
# The disc turned later needs the blade of the one turned earlier to be clear of it: so for two overlapping turned discs, order + clear.
import numpy as np, itertools
from scipy.optimize import milp, LinearConstraint, Bounds
V=[(0,1,0),(0,-1,0),(1,0,0),(-1,0,0),(0,0,1),(0,0,-1)]
D=[(i,j) for i in range(6) for j in range(6) if abs(np.dot(V[i],V[j]))<1e-9]
ix={d:k for k,d in enumerate(D)}; neg=lambda i:i^1
def nb(d):
    i,j=d; o=[k for k in range(6) if k//2 not in(i//2,j//2)]
    return ('r',(j,i)),('r',(i,neg(j))),('s',(i,o[0])),('s',(i,o[1]))
n=24
E=sorted({tuple(sorted((a,ix[b]))) for a in range(n) for _,b in nb(D[a])}); assert len(E)==48
# states: H (half turn: both ring), S0,S1 (one side), R0,R1 (one ring: subsumed by H)
nv=n*3+2*len(E)+n   # x[d,s], c[e,dir], t[d]
ei={e:k for k,e in enumerate(E)}
A=[];lo=[];hi=[]
def add(row,l,h):
    r=np.zeros(nv); 
    for k,v in row: r[k]+=v
    A.append(r);lo.append(l);hi.append(h)
X=lambda d,s:3*d+s; Cc=lambda e,k:72+2*e+k; T=lambda d:72+96+d
for d in range(n): add([(X(d,s),1) for s in range(3)],0,1)
for (a,b),k in ei.items():
    add([(X(a,s),1) for s in range(3)]+[(X(b,s),1) for s in range(3)]+[(Cc(k,0),-1),(Cc(k,1),-1)],-9,1)
    for w,(p,q) in enumerate(((a,b),(b,a))):  # p before q, p clears q
        kind=[t for t,x in nb(D[p]) if ix[x]==q][0]
        ok=[0] if kind=='r' else [1+[ix[x] for t,x in nb(D[p]) if t=='s'].index(q)]
        add([(Cc(k,w),1)]+[(X(p,s),-1) for s in ok],-9,0)
        add([(T(p),1),(T(q),-1),(Cc(k,w),24)],-99,23)
c=np.zeros(nv); c[:72]=-1
r=milp(c,constraints=LinearConstraint(np.array(A),lo,hi),integrality=np.r_[np.ones(168),np.zeros(24)],bounds=Bounds(np.zeros(nv),np.r_[np.ones(168),np.full(24,23)]),options=dict(time_limit=55))
print(r.message,'best',-r.fun,'bound',-r.mip_dual_bound)
