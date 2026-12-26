"""Joint fit on photos 6571+6575 and pose-only checks on the held-out Cubezz edge-on photos."""
import sys,numpy as np
from concurrent.futures import ProcessPoolExecutor
import fit_dense as F
from fit_dense import *
from scipy.spatial.transform import Rotation as Rot
O='fit-out/aj-clover/'
def shift(p,a,b):
    q=lambda m:np.array([np.nonzero(m)[1].mean(),np.nonzero(m)[0].mean()])
    p=p.copy(); p[3:5]+=q(photo(b)[1])-q(photo(a)[1]); return p
def joint(ft):
    y=np.load(O+'joint.npy').copy(); y[19]=1.0
    y,ps,s,mg,c=polish(y,['6571','6575'],True,ft,sts=(4,3),fixed_k=True)
    return ft,y,s,mg,c,[dice(p,s,mg,k,1) for p,k in zip(ps,('6571','6575'))]
def hold(a):
    name,s,mg=a; x=np.load(O+'hold_czY.npy'); x0=np.r_[shift(x[:7],'czY',name),s,x[13:15]]
    x,ps,_,mg2,c=polish(x0,[name],False,3.0,sts=(10,5,3))
    return name,x,c,dice(ps[0],s,mg2,name,1),mg2,[dice(ps[0],q,mg2,name,1) for q in PERT(s)]
def PERT(s):
    o=[]
    for i,v in ((2,.06),(2,-.06),(0,.6),(3,.08)): q=s.copy(); q[i]+=v; q[4]=q[2]; o.append(q)
    return o
if __name__=='__main__':
    with ProcessPoolExecutor(5) as ex:
        r=list(ex.map(joint,[3.0,None]))
        for ft,y,s,mg,c,d in r: print('joint t=',ft,'shape',s.round(4),'mg',mg.round(4),'mse %.5f'%c,'dice',np.round(d,4),y[:7].round(2),y[7:14].round(2),flush=True)
        _,y,s,mg,_,_=r[0]; np.save(O+'joint1.npy',y)
        for n,x,c,d,mg2,pd in ex.map(hold,[(n,s,mg) for n in ('czR','czB','czY')]):
            print('HOLD-OUT',n,'mse %.5f dice %.4f'%(c,d),'mg',mg2.round(4),x[:7].round(2),'perturbed r+,r-,t+,b+',np.round(pd,3),flush=True); np.save(O+'hold_%s.npy'%n,x)
