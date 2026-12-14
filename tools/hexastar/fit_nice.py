import sys, numpy as np
import fit_orbits as fo
from scipy.optimize import differential_evolution
PSI=float(sys.argv[1]) if len(sys.argv)>1 else 30.0
def build(p):
    h,dA,dB,c1,c2=p
    pl=fo.orbit(0,np.radians(PSI),dA)+fo.orbit(np.radians(30),np.radians(PSI),dB)
    for c in (c1,c2): pl+=fo.orbit(0,np.radians(90),c)
    return h,pl
def obj(p):
    h,pl=build(p); return fo.score_planes(pl,h)
if __name__=='__main__':
    b=[(1.2,1.9),(0,1),(0,1),(0,0.9),(0,0.9)]
    for seed in (1,2,3):
        r=differential_evolution(obj,b,seed=seed,maxiter=150,popsize=16,tol=1e-7,polish=False,workers=-1,updating='deferred')
        print('psi',PSI,'seed',seed,'score %.3f'%r.fun,np.round(r.x,3),flush=True)
