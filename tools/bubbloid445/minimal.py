"""Minimal cut-sphere description of every piece of the 4x4x5, from the move behaviour."""
import numpy as np, itertools, pickle
from pieces3d import classify
from model import spheres
m,X,sig,count,ng=classify(ppu=12)
sp=spheres(m)
C=np.unique(np.round(np.array([s[2] for s in sp]),5),axis=0)
u,inv=np.unique(sig.ravel(),return_inverse=True)
nK=len(u)
D=np.sqrt(((X[:,None,:]-C[None])**2).sum(-1))
inside=D<m.R-1e-9
outside=D>m.R+1e-9
res={}
for k in range(nK):
    sel=inv==k
    ain=inside[sel].all(0); aout=outside[sel].all(0)
    valid=[(j,True) for j in np.nonzero(ain)[0]]+[(j,False) for j in np.nonzero(aout)[0]]
    # points satisfying all valid constraints
    ok=np.ones(len(X),bool)
    for j,s in valid: ok&=(inside[:,j] if s else outside[:,j])
    # greedy minimal: add the constraint removing most outside points
    cur=np.ones(len(X),bool); chosen=[]
    wrong=lambda c:(c&~sel).sum()
    while wrong(cur)>wrong(ok):
        best=min(valid,key=lambda v:wrong(cur&(inside[:,v[0]] if v[1] else outside[:,v[0]])))
        cur&=(inside[:,best[0]] if best[1] else outside[:,best[0]]); chosen.append(best)
    res[k]=dict(balls=[(C[j],s) for j,s in chosen],size=int(sel.sum()),wrongfrac=wrong(cur)/max(1,sel.sum()))
pickle.dump((m.half,res),open('minimal.pkl','wb'))
from collections import Counter
print(Counter(len(v['balls']) for v in res.values()))
print(max(v['wrongfrac'] for v in res.values()))
