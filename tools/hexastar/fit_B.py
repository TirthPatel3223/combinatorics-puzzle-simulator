import sys, numpy as np
import fit_orbits as fo
from scipy.optimize import differential_evolution
def build(p):
    h,psi,dB,c1,c2=p
    pl=fo.orbit(np.radians(30),np.radians(psi),dB)
    for c in (c1,c2): pl+=fo.orbit(0,np.radians(90),c)
    return h,pl
def obj(p):
    h,pl=build(p); return fo.score_planes(pl,h)
if __name__=='__main__':
    b=[(1.2,1.9),(15,45),(0,0.3),(0,0.9),(0,0.9)]
    for seed in (1,2,3):
        r=differential_evolution(obj,b,seed=seed,maxiter=150,popsize=16,tol=1e-7,polish=False,workers=-1,updating='deferred')
        print('seed',seed,'score %.3f'%r.fun,np.round(r.x,3),flush=True)
    # reference: nice values
    for p in ([1.5,30,0.07,0.30,0.30],[1.5,30,0.07,0.30,0.43]):
        h,pl=build(p); print(p,round(fo.score_planes(pl,h),3))
