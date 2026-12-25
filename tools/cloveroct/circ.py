import sys; sys.path.insert(0,'tools/cloveroct')
from fit_main import *
n=1500
big=np.array([(390,145),(490,250),(565,330),(600,430),(602,510),(587,600),(565,660),(520,710),(475,765),(427,805)],float)
sm=np.array([(200,135),(227,230),(230,310),(225,410),(215,430)],float)
# pixel -> barycentric
A,B,C=[pix(np.eye(3)[i:i+1],n)[0] for i in range(3)]
M=np.linalg.inv(np.array([[A[0],B[0],C[0]],[A[1],B[1],C[1]],[1,1,1]]))
w=lambda P:(M@np.c_[P,np.ones(len(P))].T).T   # (bottom x, right y, left z)
def circ(P):
    s=least_squares(lambda q:np.hypot(*(P-q[:2]).T)-q[2],[P[:,0].mean()-150,P[:,1].mean(),250]); return s.x,s.fun
for P in (big,sm):
    c,r=circ(P); print('circle',c.round(1),'res',r.round(1)); print('  centre bary',w(c[None,:2])[0].round(4),'radius model',(c[2]/np.linalg.norm(A-B)*np.sqrt(2)).round(4))
# TL vertex = +z (left); the disc lies on edge z-x: axis (sin,0,cos)
XB,XS=w(big),w(sm)*1.0
print(XB.round(3)); print(XS.round(3))
def fam(kind,q,X):
    a=np.array([np.sin(q[0]),0,np.cos(q[0])])
    if kind=='sphere': return np.linalg.norm(X-q[1]*a,axis=1)-q[2]
    if kind=='cone': 
        Y=X-q[1]*a; return (np.arccos(Y@a/np.linalg.norm(Y,axis=1))-q[2])
    if kind=='tsphere': return np.linalg.norm(X-q[1]*a,axis=1)-q[2]
m=np.array([1,-1,1])  # the small arcs near +z on this face come from discs on the edges to -x and -y
def both(kind,q):
    # small arc from the disc on edge (+z,-y): axis (0,-sin,cos): mirror of (sin,0,cos) under x<->-y
    Y=XS[:, [1,0,2]]*np.array([-1,1,1]); Z=XS*np.array([-1,1,1])
    return Y,Z
for kind,q0s in (('sphere',[(.4,1,.5),(.4,2,1.3)]),('cone',[(.4,0,.5),(.4,-1,.3),(.4,.5,1)])):
    for q0 in q0s:
        for wh in (0,1):
            f=lambda q:np.r_[fam(kind,q,XB),fam(kind,q,both(kind,q)[wh])]
            s=least_squares(f,q0); print(kind,wh,'rms*1000',(1000*np.sqrt(np.mean(s.fun**2))).round(1),np.degrees(s.x[0]).round(2),s.x[1:].round(4), 'big only',end=' ')
            s=least_squares(lambda q:fam(kind,q,XB),q0); print((1000*np.sqrt(np.mean(s.fun**2))).round(1),np.degrees(s.x[0]).round(2),s.x[1:].round(4))
