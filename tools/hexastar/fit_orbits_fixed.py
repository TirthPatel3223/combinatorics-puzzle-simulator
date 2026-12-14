"""Orbits with fixed azimuths (0 = corner direction, 30 = face direction); free tilt/offset/height."""
import sys, numpy as np
import fit_orbits as fo
from scipy.optimize import differential_evolution
PHIS=[float(x) for x in sys.argv[1].split(',')]
def obj(p):
    h=p[0]; planes=[]
    for i,phi in enumerate(PHIS):
        psi,d=p[1+2*i:3+2*i]
        planes+=fo.orbit(np.radians(phi),np.radians(psi),d)
    return fo.score_planes(planes,h)
if __name__=='__main__':
    b=[(1.2,1.9)]+[(0,90),(0,1.0)]*len(PHIS)
    for seed in (1,2):
        r=differential_evolution(obj,b,seed=seed,maxiter=120,popsize=14,tol=1e-7,polish=False,workers=-1,updating='deferred')
        print(PHIS,'seed',seed,'score %.3f h=%.3f'%(r.fun,r.x[0]),np.round(r.x[1:],3),flush=True)
