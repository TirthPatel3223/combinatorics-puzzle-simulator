import sys, numpy as np
import fit_orbits as fo, fit_top as ft
from scipy.optimize import differential_evolution
def build(p):
    h,psi,dB,c=p
    return h, fo.orbit(np.radians(30),np.radians(psi),dB)+fo.orbit(0,np.radians(90),c)
def obj(p):
    h,pl=build(p)
    return (3*fo.score_planes(pl,h)+ft.score_top(pl,h))/4
if __name__=='__main__':
    b=[(1.3,1.8),(15,50),(-0.1,0.3),(0.1,0.7)]
    for seed in (1,2,3):
        r=differential_evolution(obj,b,seed=seed,maxiter=120,popsize=16,tol=1e-7,polish=False,workers=-1,updating='deferred')
        h,pl=build(r.x)
        print('seed',seed,'joint %.3f'%r.fun,'side %.2f top %.2f'%(fo.score_planes(pl,h),ft.score_top(pl,h)),np.round(r.x,3),flush=True)
    for p in ([1.5,30,0.07,0.30],[1.5,30,0.06,0.30],[1.5,30,0.08,0.30]):
        h,pl=build(p); print(p,'joint %.3f'%obj(p),'side %.2f top %.2f'%(fo.score_planes(pl,h),ft.score_top(pl,h)))
