"""Forward model of the AJ Clover Mastermorphix Plus: 12 cut spheres on the triakis-tetrahedron axes
(1,-1,t)..., the two extra end cuts of every lens, a domed tetrahedron body, a pinhole camera."""
import numpy as np
from scipy.spatial.transform import Rotation as Rot

NORMALS = np.array([[1,-1,1],[-1,1,1],[-1,-1,-1],[1,1,-1]])/np.sqrt(3)
VERTS = np.array([[-1,1,-1],[1,-1,-1],[1,1,1],[-1,-1,1]],float)

def axes(t):
    out=[]
    for n in np.sign(NORMALS):
        for k in range(3):
            v=n.astype(float).copy(); v[k]*=t; out.append(v/np.linalg.norm(v))
    return np.array(out)

# neighbour pairs at t=3: same face, or the two axes of one tetrahedron edge
A3=axes(3.0)
PAIRS=[(i,j) for i in range(12) for j in range(i+1,12) if abs(A3[i]@A3[j]-7/11)<1e-6]

def extras(A):
    """For every lens (i,j) the two directions at the same angle to both as a face's third axis."""
    c=A[0]@A[1]; out=[]
    for i,j in PAIRS:
        cij=A[i]@A[j]
        b=(A[i]+A[j]); w=np.cross(A[i],A[j])
        al=c/(1+cij); q=1-al*al*(b@b); be=np.sqrt(max(q,0)/(w@w))
        out.append((i,j,al*b+be*w)); out.append((i,j,al*b-be*w))
    return out

def dome(b,k=1.0):
    """Face dome: ellipsoid of revolution about the face normal through the 3 vertices, apex b above the
    flat face, axial/lateral ratio k (k=1: sphere). Centre and lateral radius; divide axial parts by k."""
    b2=b/k; R=(8/3+b2*b2)/(2*b2); return NORMALS*(1/np.sqrt(3)+b-k*R), R
def squash(v,n,k): return v+(v@n)[...,None]*n*(1/k-1)
def dome_depth(X,f,b,k):
    """Approximate distance below dome f (positive inside)."""
    C,R=dome(b,k); q=squash(X-C[f],NORMALS[f],k); l=np.linalg.norm(q,axis=-1)
    g=np.linalg.norm(squash(q,NORMALS[f],k),axis=-1)/l; return (R-l)/g

def camera(p):  # rotvec(3), tx, ty, logf, logdist
    return Rot.from_rotvec(p[:3]).as_matrix(), p[3], p[4], np.exp(p[5]), np.exp(p[6])

def project(p,X):
    M,tx,ty,s,D=camera(p); Y=X@M.T; k=s*D/(D-Y[...,2])   # s = px per unit at the centre
    return np.stack([tx+k*Y[...,0], ty-k*Y[...,1]],-1)

def rays(p,uv):
    M,tx,ty,s,D=camera(p)
    d=np.stack([(uv[...,0]-tx)/(s*D),-(uv[...,1]-ty)/(s*D),-np.ones(uv.shape[:-1])],-1)
    o=np.array([0,0,D]); return o@M, d@M

def hit(p,uv,b,kk=1.0):
    """First hit of the body (intersection of 4 balls): point, face, inside flag, silhouette value."""
    o,d=rays(p,uv); C,R=dome(b,kk); D0=d
    a=D0[...,0]*0; t0=np.full(a.shape,-np.inf); t1=np.full(a.shape,np.inf); f=np.zeros(a.shape,int)
    for k in range(4):
        oc=squash(o-C[k],NORMALS[k],kk); e=squash(D0,NORMALS[k],kk); a=(e*e).sum(-1); B=e@oc; q=B*B-a*(oc@oc-R*R); sq=np.sqrt(np.maximum(q,0))
        lo=np.where(q>0,(-B-sq)/a,np.inf); hi=np.where(q>0,(-B+sq)/a,-np.inf)
        f=np.where(lo>t0,k,f); t0=np.maximum(t0,lo); t1=np.minimum(t1,hi)
    ok=t0<t1; T=np.where(ok,t0,0)
    return o+T[...,None]*d, f, ok

def sdist(X,f,shape):
    """Signed distances on the surface: to the nearest cut (all cuts), and to the body ridge."""
    t,d,r,b,r2,kk=shape
    A=axes(t); g=np.stack([np.linalg.norm(X-d*a,axis=-1)-r for a in A],-1)
    cut=np.abs(g).min(-1)
    for i,j,e in extras(A):
        h=np.linalg.norm(X-d*e,axis=-1)-r2
        ins=(g[...,i]<0)&(g[...,j]<0)
        cut=np.where(ins,np.minimum(cut,np.abs(h)),cut)
    v=np.stack([dome_depth(X,q,b,kk) for q in range(4)],-1)
    np.put_along_axis(v,f[...,None],9,-1)
    return cut,v.min(-1)
