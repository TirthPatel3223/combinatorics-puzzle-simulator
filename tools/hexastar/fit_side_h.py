import sys
from fit_side import *
from scipy.optimize import differential_evolution
for kind in ('face','vertex'):
    for h in (1.45,1.6,1.75,2.0):
        f=lambda p: score(planes(kind,p[0],p[1]),h)
        r=differential_evolution(f,[(0.15,4.0),(-0.6,1.2)],seed=2,maxiter=40,popsize=20,tol=1e-6,polish=False)
        print(kind,'h=%.2f tau=%.3f d=%.3f score=%.2f'%(h,r.x[0],r.x[1],r.fun),flush=True)
