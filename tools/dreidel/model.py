"""Prototype of the Dreidel cell structure: label any point of the cube by its cell signature."""
import numpy as np, itertools
CORNERS = np.array(list(itertools.product((-1,1),repeat=3)),float)
COS = 1/np.sqrt(3)
def normals():
    return np.array([[1,0,0],[2/3,2/3,-1/3],[0,1,0],[-1/3,2/3,2/3],[0,0,1],[2/3,-1/3,2/3]])
NK = normals()
def label(P, s=1/3, cos=COS, apex=None):
    """P: (n,3) points. returns int64 signature codes and cone index (-1 outside)"""
    n=len(P)
    cone=-np.ones(n,int); 
    best=np.full(n,-1e9)
    for i,c in enumerate(CORNERS):
        a = s*c if apex is None else apex*c
        v=P-a; d=np.linalg.norm(v,axis=1)+1e-12
        cosang=(v@c)/(np.sqrt(3)*d)
        inside=cosang>=cos-1e-12
        m=inside&(cosang>best)
        cone[m]=i; best[m]=cosang[m]
    code=np.zeros(n,np.int64)
    for i,c in enumerate(CORNERS):
        m=cone==i
        if not m.any(): continue
        Q=P[m]*c  # corner frame
        bits=np.zeros(m.sum(),np.int64)
        for k,nk in enumerate(NK):
            bits|=((Q@nk>=s).astype(np.int64)<<k)
        code[m]=1000+i*100+bits
    m=cone<0
    Q=P[m]
    bits=np.zeros(m.sum(),np.int64)
    for ax in range(3):
        bits=bits*3+ (np.where(Q[:,ax]>s,2,np.where(Q[:,ax]<-s,0,1)))
    code[m]=bits
    return code,cone
if __name__=='__main__':
    # count cells by dense sampling of the whole cube
    rng=np.random.default_rng(0)
    P=rng.uniform(-1,1,(2000000,3))
    code,cone=label(P)
    u,cnt=np.unique(code,return_counts=True)
    print('cells',len(u),'inside cones',(u>=1000).sum(),'outside',(u<1000).sum())
    vol=cnt/len(P)*8
    big=np.sort(vol)[::-1]
    print('smallest vols',np.sort(vol)[:12])
