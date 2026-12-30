"""Which corner-twist classes of the OS Cube hold an all-in and an all-out state.

Corner = (type, twist). Type A shows N N S, type B shows N S S; the odd face is the
one that differs. twist = steps clockwise from the U/D face to the odd face.
The twist sum mod 3 never changes under face turns, so each class is its own puzzle.
"""
from itertools import combinations, product
P=[(x,y,z) for x in(1,-1) for y in(1,-1) for z in(1,-1)]
def order(p):            # faces (axes) clockwise seen from outside, from the y axis
    x,y,z=p; return (1,0,2) if x*y*z>0 else (1,2,0)
def pol(p,A,t):          # polarity on axes x,y,z
    o=order(p)[t]; return tuple((1 if A else -1)*(-1 if a==o else 1) for a in range(3))
PAIRS=[]
for i,p in enumerate(P):
    for a in range(3):
        if p[a]>0:
            q=list(p);q[a]=-1;PAIRS.append((i,P.index(tuple(q)),a))
if __name__=='__main__':
    n={}
    for As in combinations(range(8),4):
        for tw in product(range(3),repeat=8):
            m=[pol(P[i],i in As,tw[i]) for i in range(8)]
            out=sum(m[i][a]==m[j][a] for i,j,a in PAIRS)
            d=n.setdefault(sum(tw)%3,{}); d[out]=d.get(out,0)+1
    for k in sorted(n): print('class',k,'states',sum(n[k].values()),'tiles pairs out:',dict(sorted(n[k].items())))
