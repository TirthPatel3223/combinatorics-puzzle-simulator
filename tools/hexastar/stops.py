import numpy as np
from scipy.optimize import linprog
import fit_orbits as fo
h=1.507; psi=np.radians(30)
A=fo.orbit(0,psi,0.338); B=fo.orbit(np.radians(30),psi,0.07)
H=[(np.array([0,0,1.0]),0.301),(np.array([0,0,-1.0]),0.301)]
P=A+B+H
# prism constraints: side faces n.x<=apo, |z|<=h/2
def prism_ab():
    rows=[];rhs=[]
    for k in range(6):
        a=np.radians(30+60*k); rows.append([np.cos(a),np.sin(a),0]); rhs.append(fo.APO)
    rows+= [[0,0,1],[0,0,-1]]; rhs+=[h/2,h/2]
    return np.array(rows),np.array(rhs)
AUB,BUB=prism_ab()
def crosses_cap(plane,cap_n,cap_d):
    n,d=plane
    # maximise cap_n.x subject to prism and n.x=d  -> > cap_d means plane reaches the cap interior
    r=linprog(-cap_n,A_ub=AUB,b_ub=BUB,A_eq=[n],b_eq=[d],bounds=[(None,None)]*3,method='highs')
    return r.status==0 and -r.fun>cap_d+1e-6
def rot(axis,th):
    a=axis/np.linalg.norm(axis);K=np.array([[0,-a[2],a[1]],[a[2],0,-a[0]],[-a[1],a[0],0]])
    return np.eye(3)+np.sin(th)*K+(1-np.cos(th))*K@K
def match(rp,sets,tol=2e-3):
    return all(any(np.linalg.norm(n-m)<tol and abs(d-e)<tol for m,e in sets) for n,d in rp)
def stops(cap_n,cap_d):
    capP=[p for p in P if crosses_cap(p,cap_n,cap_d) and not (np.linalg.norm(p[0]-cap_n)<1e-6 and abs(p[1]-cap_d)<1e-6)]
    res=[]
    for deg in np.arange(1,360):
        R=rot(cap_n,np.radians(deg))
        rp=[(R@n,d) for n,d in capP]
        if match(rp,P): res.append(int(deg))
    return len(capP),res
if __name__=='__main__':
    for lab,orb in (('A',A),('B',B)):
        n0,d0=orb[0]
        print(lab,n0.round(3),d0,stops(n0,d0))
