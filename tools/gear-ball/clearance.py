#!/usr/bin/env python3
"""
Move the fitted sketches as little as possible until every gap of the gear train is about 0.2 mm (about 50 s).

    python tools/gear-ball/clearance.py    -> fit-out/gear-ball/final.json (copy into FINAL in mesh_check.py and BALL in ball.ts)
"""
import copy
import json
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from mesh_check import FINAL, main, np  # noqa: E402
from concurrent.futures import ProcessPoolExecutor
V=['crown.tipR','crown.tipA','crown.tr','crown.rootA','crown.rootR','cross.ax','cross.ay','cross.bx','cross.by','cross.cx','cross.cy','arm.w','arm.tip','bracket.tx','bracket.ty','centre.h']
S=np.array([.006,.02,.006,.02,.004]+[.004]*6+[.004,.006,.003,.003,.002])
base=copy.deepcopy(FINAL); base['rim']=.005; base['arm']['w']=.066; base['arm']['tip']=.405
q=json.load(open('fit-out/gear-ball/sketch_fit.json'))['shapes']
KEEP={'lb','tb','fa','fb','hx','hy','er','rr','cr','nr','dr'}
for t in q:
    for k,v in q[t].items():
        if k not in KEEP and (t,k) not in (('cross','ex'),('cross','ey')): base[t][k]=v
def mk(z):
    P=copy.deepcopy(base)
    for k,d in zip(V,z*S): a,b=k.split('.'); P[a][b]+=float(d)
    return P
def f(z):
    try: r=main(mk(z),steps=61,quiet=True)
    except Exception: return 1e9,{}
    pen=sum(max(0,.22-r[k])**2 for k in r)
    return .02*float(z@z)+20*pen, r
if __name__=='__main__':
    rng=np.random.default_rng(1); m=np.zeros(len(V)); s=.6*np.ones(len(V)); best=(f(m)[0],m)
    with ProcessPoolExecutor(10) as e:
        for g in range(32):
            Z=[m+s*rng.standard_normal(len(V)) for _ in range(98)]
            R=list(e.map(f,Z,chunksize=7)); o=np.argsort([r[0] for r in R])
            if R[o[0]][0]<best[0]: best=(R[o[0]][0],Z[o[0]])
            E=np.array([Z[i] for i in o[:16]]); m=.3*m+.7*E.mean(0); s=.3*s+.7*E.std(0)+.01
        z=best[1]
    print(best[0],dict(zip(V,np.round(z*S,4)))); P=mk(z); main(P,steps=361)
    json.dump(P,open('fit-out/gear-ball/final.json','w'),indent=1); print(json.dumps({k:({a:round(b,4) for a,b in v.items()} if isinstance(v,dict) else v) for k,v in P.items()}))
