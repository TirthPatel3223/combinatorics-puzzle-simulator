"""Truncated icosahedron (edge 1) and the 20 hexagon-axis cuts; checks which planes explain the sticker pattern."""
import numpy as np, itertools
P=(1+5**.5)/2
def verts():
    out=set()
    for b in [(0,1,3*P),(1,2+P,2*P),(P,2,P**3)]:
        for s in itertools.product((1,-1),repeat=3):
            v=[b[i]*s[i]/2 for i in range(3)]
            for k in range(3): out.add(tuple(round(v[(i+k)%3],9)+0. for i in range(3)))
    return np.array(sorted(out))
V=verts()
pent=[]
for a,b in itertools.product((1,-1),repeat=2):
    for k in range(3):
        v=np.array([0,a*1,b*P]); pent.append(np.roll(v,k))
hexa=[np.array(s)/1. for s in itertools.product((1,-1),repeat=3)]
for a,b in itertools.product((1,-1),repeat=2):
    for k in range(3): hexa.append(np.roll(np.array([0,a*P,b/P]),k))
def fix(ax,n):
    ax=np.array(ax,float); ax/=np.linalg.norm(ax,axis=1)[:,None]; return ax
pent,hexa=fix(pent,5),fix(hexa,6)
def face(n):
    h=V@n; i=np.where(h>h.max()-1e-6)[0]; return i
if __name__=='__main__':
    print(len(V),np.linalg.norm(V[0]),[len(face(n)) for n in pent],[len(face(n)) for n in hexa])
    for name,A in(('pent',pent),('hex',hexa)):
        hs=np.round(V@A[0],5); print(name,[(h,int((hs==h).sum())) for h in sorted(set(hs),reverse=True)])
    R=np.linalg.norm(V[0]); hs=sorted(set(np.round(V@hexa[0],6)),reverse=True); d=hs[1]
    print('d',d,'R',R,'cap angle vertex',np.degrees(np.arccos(d/R)))
    print('hex angles',sorted(set(np.round(np.degrees(np.arccos(np.clip(hexa@hexa[0],-1,1))),2))))
