"""Count the cells the 20 corner cuts make at several depths. python tools/pentagram/cells.py"""
import numpy as np
from collections import Counter, defaultdict
PHI=(1+5**.5)/2; E=np.arctan(.5)
ring=lambda a,s:[np.cos(E)*np.sin(np.radians(a)),s*np.sin(E),np.cos(E)*np.cos(np.radians(a))]
F=np.array([[0,1,0]]+[ring(a,1) for a in (0,72,144,216,288)]+[[0,-1,0]]+[ring(a,-1) for a in (36,108,180,252,324)])
adj=lambda i,j:.4<F[i]@F[j]<.9
AX=np.array([F[i]+F[j]+F[k] for i in range(12) for j in range(i) for k in range(j) if adj(i,j) and adj(j,k) and adj(i,k)])
AX/=np.linalg.norm(AX,axis=1)[:,None]
R=1/(AX@F.T).max(); CRIT=R*PHI/3
if __name__=='__main__':
    print('circumradius',R,'critical depth',CRIT)
    rng=np.random.default_rng(1); bits=1<<np.arange(20)
    for d in (CRIT-.02,CRIT,CRIT+.02):
        c=Counter()
        for _ in range(12):
            p=rng.uniform(-R,R,(2_000_000,3)); p=p[(p@F.T).max(1)<=1]
            s=((p@AX.T)>d)@bits; u,n=np.unique(s,return_counts=True)
            for a,b in zip(u,n): c[int(a)]+=int(b)
        # surface cells: signatures on the 12 faces
        surf=set()
        for f in range(12):
            q=rng.uniform(-R,R,(1_000_000,3)); q=q-np.outer(q@F[f]-1,F[f]); q=q[(q@F.T).max(1)<=1+1e-9]
            surf|=set((((q@AX.T)>d)@bits).tolist())
        tot=sum(c.values()); fam=defaultdict(list)
        g=np.round(AX@AX.T,3)
        for s,n in c.items():
            I=[i for i in range(20) if s>>i&1]
            fam[(len(I),tuple(sorted(g[np.ix_(I,I)][np.triu_indices(len(I),1)])),s in surf)].append(n)
        print('depth %.4f'%d,'cells',len(c))
        for k,v in sorted(fam.items()): print('  caps',k[0],'visible' if k[2] else 'hidden ','count',len(v),'volume share each %.6f'%(np.mean(v)/tot))
