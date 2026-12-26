import sys,numpy as np
from scipy.optimize import least_squares
from model import *
LM={'6571':dict(top=(342,168),bot=(193,587),i12=(498,512),o12=(445,200),i13=(537,405),o13=(300,615),i23=(438,438),o23=(650,487))}
# axes: a1 (1,-1,t)=2, a2 (t,-1,1)=0, a3 (1,-t,1)=1, a1' (-1,1,t)=5
def tri(c1,c2,r,face,b):
    C,R=dome(b); c3=C[face]
    # points on spheres (c1,r),(c2,r),(c3,R)
    ex=(c2-c1); L=np.linalg.norm(ex); ex=ex/L; i=ex@(c3-c1); ey=c3-c1-i*ex; j=np.linalg.norm(ey); ey/=j; ez=np.cross(ex,ey)
    x=L/2; y=(r*r-R*R+i*i+j*j)/(2*j)-i/j*x; z=np.sqrt(max(r*r-x*x-y*y,1e-12))
    return c1+x*ex+y*ey+z*ez, c1+x*ex+y*ey-z*ez
def pts(sh):
    t,d,r,b=sh; A=axes(t)*d; o={}
    def two(i,j,v,f=0):
        P=tri(A[i],A[j],r,f,b); P=sorted(P,key=lambda q:np.linalg.norm(q-v)); return P
    o['o12'],o['i12']=two(2,0,VERTS[2]); o['o13'],o['i13']=two(2,1,VERTS[3]); o['o23'],o['i23']=two(0,1,VERTS[1])
    o['top'],o['bot']=two(2,5,VERTS[2]); return o
def pose0():
    up=np.array([1,1,0])/2**.5; n=NORMALS[0]; M=np.stack([np.cross(up,n),up,n]); return Rot.from_matrix(M)
def fit(lm,fixt=None):
    best=None
    for d in (1.0,1.6,3):
      for b in (.3,.5):
        def res(x):
            sh=[fixt or x[7],x[8],x[9],x[10]]; P=pts(sh); return np.concatenate([project(x[:7],P[k])-lm[k] for k in lm])
        x0=np.r_[pose0().as_rotvec(),470,440,np.log(200),np.log(8),3,d,np.sqrt(d*d+1-2*d*.85),b]
        s=least_squares(res,x0,bounds=([-9]*3+[0,0,3,1.2,1,.7,.2,.05],[9]*3+[900,900,8,4,9,12,12,.9]),x_scale=np.r_[.1,.1,.1,20,20,.1,.3,.3,.3,.3,.1])
        rms=np.sqrt((s.fun**2).mean())
        if best is None or rms<best[0]: best=(rms,s.x,s.fun)
    return best
if __name__=='__main__':
    for ft in (None,3.0,1e-6):
        r=fit(LM['6571'],ft); print(ft,'rms px %.2f'%r[0],r[1].round(3)); 
        if ft==3.0: np.save('fit-out/aj-clover/lm0.npy',r[1]); print(r[2].round(1))
